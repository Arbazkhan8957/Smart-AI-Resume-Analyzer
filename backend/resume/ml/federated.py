"""
Federated Learning Engine for SkillMatch-FL.

Implements:
1. Centralized Baseline (upper-bound benchmark)
2. Federated Averaging (FedAvg, McMahan et al., 2017) + FedProx (Li et al., 2020)
3. Central Differential Privacy (FedAvg + DP with L2 clipping & Gaussian noise)
4. Local Differential Privacy + Pairwise Additive Secure Aggregation (FedAvg + LDP + SecAgg)
5. Tighter Rényi Differential Privacy (RDP) Accounting + Membership Inference Auditing (MIA)
6. Robust Byzantine Defenses against Model Poisoning (Coordinate-wise Median & Trimmed Mean)
"""

import time
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from .model import SoftmaxClassifier
from .data_prep import prepare_federated_data, get_cached_vectors
from .evaluator import evaluate_model, compute_dp_epsilon, compute_rdp_epsilon
from .attacks import evaluate_membership_inference


def _local_sgd_epoch(
    X: np.ndarray,
    y_indices: np.ndarray,
    W: np.ndarray,
    b: np.ndarray,
    batch_size: int,
    lr: float,
    l2_reg: float,
    rng: np.random.RandomState,
    global_W: np.ndarray = None,
    global_b: np.ndarray = None,
    proximal_mu: float = 0.0,
) -> float:
    """Fast pure-NumPy mini-batch SGD epoch with optional FedProx proximal regularization."""
    N = X.shape[0]
    if N == 0:
        return 0.0
    indices = rng.permutation(N)
    total_loss = 0.0
    n_batches = 0

    for start_idx in range(0, N, batch_size):
        batch_idx = indices[start_idx : start_idx + batch_size]
        X_batch = X[batch_idx]
        y_batch = y_indices[batch_idx]
        B = X_batch.shape[0]

        Z = np.dot(X_batch, W) + b
        shifted = Z - np.max(Z, axis=1, keepdims=True)
        exp_z = np.exp(shifted)
        P_batch = exp_z / (np.sum(exp_z, axis=1, keepdims=True) + 1e-12)

        total_loss += float(-np.mean(np.log(P_batch[np.arange(B), y_batch] + 1e-12)))
        n_batches += 1

        dZ = P_batch
        dZ[np.arange(B), y_batch] -= 1.0
        dZ /= B

        dW = np.dot(X_batch.T, dZ) + (l2_reg * W)
        db = np.sum(dZ, axis=0)

        if proximal_mu > 0.0 and global_W is not None and global_b is not None:
            dW = dW + proximal_mu * (W - global_W)
            db = db + proximal_mu * (b - global_b)

        W -= lr * dW
        b -= lr * db

    return float(total_loss / max(1, n_batches))


def coordinate_wise_median(updates: list[dict[str, np.ndarray]]) -> dict[str, np.ndarray]:
    """Computes coordinate-wise median across client parameter updates."""
    W_stack = np.stack([u["W"] for u in updates], axis=0)  # (K, D, C)
    b_stack = np.stack([u["b"] for u in updates], axis=0)  # (K, C)
    return {
        "W": np.median(W_stack, axis=0).astype(np.float32),
        "b": np.median(b_stack, axis=0).astype(np.float32),
    }


def coordinate_wise_trimmed_mean(
    updates: list[dict[str, np.ndarray]], trim_ratio: float = 0.2
) -> dict[str, np.ndarray]:
    """
    Computes coordinate-wise trimmed mean, removing extreme values from each parameter coordinate.
    """
    K = len(updates)
    n_trim = max(1, int(round(K * trim_ratio)))
    if 2 * n_trim >= K:
        # If trimming both ends would remove all clients, fallback to median
        return coordinate_wise_median(updates)

    W_stack = np.stack([u["W"] for u in updates], axis=0)
    b_stack = np.stack([u["b"] for u in updates], axis=0)

    # Sort along client axis
    W_sorted = np.sort(W_stack, axis=0)
    b_sorted = np.sort(b_stack, axis=0)

    W_trimmed = W_sorted[n_trim : K - n_trim]
    b_trimmed = b_sorted[n_trim : K - n_trim]

    return {
        "W": np.mean(W_trimmed, axis=0).astype(np.float32),
        "b": np.mean(b_trimmed, axis=0).astype(np.float32),
    }


def clip_update_l2(update: dict[str, np.ndarray], clip_norm: float) -> tuple[dict[str, np.ndarray], float]:
    """
    Performs per-update L2 gradient/difference clipping.
    Computes ||Delta||_2 = sqrt(||W||_F^2 + ||b||_2^2).
    If ||Delta||_2 > clip_norm, scales update by (clip_norm / ||Delta||_2).
    """
    l2_sq = np.sum(update["W"] ** 2) + np.sum(update["b"] ** 2)
    norm = float(np.sqrt(l2_sq))
    if norm > clip_norm and norm > 1e-12:
        scaling = clip_norm / norm
        return {
            "W": (update["W"] * scaling).astype(np.float32),
            "b": (update["b"] * scaling).astype(np.float32),
        }, norm
    return update, norm


class FederatedTrainer:
    """
    SkillMatch-FL orchestration runtime.
    Supports 'central', 'fedavg', 'fedavg_dp', and 'fedavg_ldp' (Local DP + SecAgg),
    plus FedProx proximal penalty (proximal_mu) and Byzantine robust aggregators.
    """

    def __init__(
        self,
        data_path: str = None,
        mode: str = "fedavg",  # 'central' | 'fedavg' | 'fedavg_dp' | 'fedavg_ldp'
        rounds: int = 10,
        local_epochs: int = 3,
        batch_size: int = 16,
        learning_rate: float = 0.1,
        num_clients: int = 3,
        client_fraction: float = 1.0,
        dirichlet_alpha: float = 0.5,
        n_features: int = 1024,
        clip_norm: float = 1.0,
        noise_multiplier: float = 0.5,
        target_delta: float = 1e-5,
        defense: str = "fedavg",  # 'fedavg' | 'median' | 'trimmed_mean'
        proximal_mu: float = 0.0,
        is_poisoned: bool = False,
        random_state: int = 42,
        include_db_resumes: bool = False,
        db_resume_owner=None,
    ):
        self.data_path = data_path
        self.mode = mode.lower()
        self.rounds = rounds
        self.local_epochs = local_epochs
        self.batch_size = batch_size
        self.learning_rate = learning_rate
        self.num_clients = num_clients
        self.client_fraction = client_fraction
        self.dirichlet_alpha = dirichlet_alpha
        self.n_features = n_features
        self.clip_norm = clip_norm
        self.noise_multiplier = noise_multiplier
        self.target_delta = target_delta
        self.defense = defense.lower()
        self.proximal_mu = float(max(0.0, proximal_mu))
        self.is_poisoned = is_poisoned
        self.random_state = random_state
        self.include_db_resumes = bool(include_db_resumes)
        self.db_resume_owner = db_resume_owner

        # Prepare dataset & pre-vectorized partitions
        self.data = prepare_federated_data(
            data_path=self.data_path,
            test_size=0.2,
            num_clients=self.num_clients,
            alpha=self.dirichlet_alpha,
            random_state=self.random_state,
            n_features=self.n_features,
            include_db_resumes=self.include_db_resumes,
            owner=self.db_resume_owner,
        )

        self.classes = self.data["classes"]
        self.n_classes = len(self.classes)
        self.class_to_idx = {cls: i for i, cls in enumerate(self.classes)}

        self.X_test = self.data["test"]["X"]
        self.y_test = self.data["test"]["labels"]
        self.y_test_indices = np.array([self.class_to_idx[lbl] for lbl in self.y_test], dtype=int)

        # Build client arrays using pre-vectorized slices
        self.client_data = {}
        for c_id, client in self.data["clients"].items():
            y_c = np.array([self.class_to_idx[lbl] for lbl in client["labels"]], dtype=int)
            self.client_data[c_id] = {
                "name": client["name"],
                "X": client["X"],
                "y": y_c,
                "sample_count": len(client["texts"]),
                "distribution": client["distribution"],
            }

        # Initialize global model
        self.global_model = SoftmaxClassifier(
            n_features=self.n_features,
            n_classes=self.n_classes,
            classes=self.classes,
            learning_rate=self.learning_rate,
            random_state=self.random_state,
        )

    def run_training(self, round_callback=None, include_report: bool = True) -> dict:
        """
        Executes the requested training mode and records round-by-round trajectory.
        """
        start_time = time.time()
        round_metrics = []
        last_round_client_stats = {}
        last_secagg_round = None

        if self.mode == "central":
            # Centralized training: union of all client data trained sequentially
            X_train_all = np.vstack([self.client_data[c]["X"] for c in range(self.num_clients)])
            y_train_all = np.concatenate([self.client_data[c]["y"] for c in range(self.num_clients)])
            sgd_rng = np.random.RandomState(self.random_state)

            for r in range(1, self.rounds + 1):
                for _ in range(self.local_epochs):
                    train_loss = _local_sgd_epoch(
                        X_train_all,
                        y_train_all,
                        self.global_model.W,
                        self.global_model.b,
                        self.batch_size,
                        self.learning_rate,
                        self.global_model.l2_reg,
                        sgd_rng,
                    )

                eval_res = evaluate_model(
                    self.global_model,
                    self.X_test,
                    self.y_test,
                    self.class_to_idx,
                    include_report=False,
                    y_test_indices=self.y_test_indices,
                )
                metric_entry = {
                    "round_num": r,
                    "train_loss": round(train_loss, 4),
                    "test_loss": eval_res["test_loss"],
                    "test_accuracy": eval_res["accuracy"],
                    "test_macro_f1": eval_res["macro_f1"],
                }
                round_metrics.append(metric_entry)
                if round_callback:
                    round_callback(metric_entry)

        else:
            # Federated Learning (FedAvg or FedAvg + DP)
            rng = np.random.RandomState(self.random_state)
            k_selected = max(1, int(round(self.num_clients * self.client_fraction)))

            for r in range(1, self.rounds + 1):
                selected_clients = rng.choice(self.num_clients, size=k_selected, replace=False)
                client_updates = []
                client_weights = []
                local_losses = []
                round_client_stats = {}

                global_W = self.global_model.W
                global_b = self.global_model.b
                global_weights = {"W": global_W, "b": global_b}

                for c_id in selected_clients:
                    c_info = self.client_data[c_id]
                    if c_info["sample_count"] == 0:
                        continue

                    local_W = np.copy(global_W)
                    local_b = np.copy(global_b)
                    local_rng = np.random.RandomState(self.random_state + r + c_id)

                    last_loss = 0.0
                    for _ in range(self.local_epochs):
                        last_loss = _local_sgd_epoch(
                            c_info["X"],
                            c_info["y"],
                            local_W,
                            local_b,
                            self.batch_size,
                            self.learning_rate,
                            self.global_model.l2_reg,
                            local_rng,
                            global_W=global_W,
                            global_b=global_b,
                            proximal_mu=self.proximal_mu,
                        )
                    local_losses.append(last_loss)

                    delta_W = local_W - global_W
                    delta_b = local_b - global_b
                    update = {"W": delta_W, "b": delta_b}

                    is_poisoned_node = bool(self.is_poisoned and c_id == 0)
                    if is_poisoned_node:
                        update = {
                            "W": (-10.0 * delta_W).astype(np.float32),
                            "b": (-10.0 * delta_b).astype(np.float32),
                        }

                    raw_norm = float(np.sqrt(np.sum(update["W"] ** 2) + np.sum(update["b"] ** 2)))
                    clipped = False

                    if self.mode in ("fedavg_dp", "fedavg_ldp"):
                        update, unclipped_norm = clip_update_l2(update, self.clip_norm)
                        clipped = bool(unclipped_norm > self.clip_norm)

                    if self.mode == "fedavg_ldp":
                        # Untrusted-server Local DP: inject calibrated noise on client before upload
                        local_sigma = (self.noise_multiplier * self.clip_norm) / max(1.0, np.sqrt(len(selected_clients)))
                        update = {
                            "W": (update["W"] + local_rng.normal(0.0, local_sigma, size=update["W"].shape)).astype(np.float32),
                            "b": (update["b"] + local_rng.normal(0.0, local_sigma, size=update["b"].shape)).astype(np.float32),
                        }

                    if is_poisoned_node and self.defense in ("median", "trimmed_mean"):
                        defense_status = "Mitigated (Robust Aggregator)"
                    elif is_poisoned_node:
                        defense_status = "Poisoned Update Accepted"
                    elif self.mode == "fedavg_ldp":
                        defense_status = "LDP + SecAgg Masked"
                    elif clipped:
                        defense_status = "L2 Clipped & Aggregated"
                    else:
                        defense_status = "Aggregated"

                    round_client_stats[c_id] = {
                        "local_loss": round(float(last_loss), 4),
                        "delta_l2_norm": round(raw_norm, 4),
                        "is_poisoned_node": is_poisoned_node,
                        "clipped": clipped,
                        "defense_status": defense_status,
                    }

                    client_updates.append(update)
                    client_weights.append(c_info["sample_count"])

                last_round_client_stats = round_client_stats

                if not client_updates:
                    continue

                if self.mode == "fedavg_ldp" and len(client_updates) >= 2:
                    # Pairwise Additive Secure Aggregation (Bonawitz et al.)
                    n_part = len(client_updates)
                    mask_W = [np.zeros_like(global_W, dtype=np.float64) for _ in range(n_part)]
                    mask_b = [np.zeros_like(global_b, dtype=np.float64) for _ in range(n_part)]
                    mask_scale = max(1.0, self.clip_norm * 2.5)
                    pairwise_norms = []

                    for i in range(n_part):
                        for j in range(i + 1, n_part):
                            pair_rng = np.random.RandomState(self.random_state + (r * 1009) + (i * 97) + j)
                            r_W = pair_rng.normal(0.0, mask_scale, size=global_W.shape)
                            r_b = pair_rng.normal(0.0, mask_scale, size=global_b.shape)
                            mask_W[i] += r_W
                            mask_W[j] -= r_W
                            mask_b[i] += r_b
                            mask_b[j] -= r_b
                            pairwise_norms.append(float(np.sqrt(np.sum(r_W ** 2) + np.sum(r_b ** 2))))

                    # Check zero-sum cancellation property & server-observed masked norms
                    residual_W = np.sum(mask_W, axis=0)
                    residual_b = np.sum(mask_b, axis=0)
                    residual_norm = float(np.sqrt(np.sum(residual_W ** 2) + np.sum(residual_b ** 2)))
                    last_secagg_round = {
                        "mean_pairwise_mask_l2": round(float(np.mean(pairwise_norms)) if pairwise_norms else 0.0, 4),
                        "max_masked_upload_l2": round(float(max(
                            np.sqrt(
                                np.sum((u["W"] * w + mask_W[idx]) ** 2)
                                + np.sum((u["b"] * w + mask_b[idx]) ** 2)
                            )
                            for idx, (u, w) in enumerate(zip(client_updates, client_weights))
                        )), 4),
                        "cancellation_residual": round(residual_norm, 8),
                    }

                    total_samples = sum(client_weights)
                    sum_masked_W = np.zeros_like(global_W, dtype=np.float64)
                    sum_masked_b = np.zeros_like(global_b, dtype=np.float64)
                    for idx, (u, w) in enumerate(zip(client_updates, client_weights)):
                        sum_masked_W += (u["W"].astype(np.float64) * w) + mask_W[idx]
                        sum_masked_b += (u["b"].astype(np.float64) * w) + mask_b[idx]

                    agg_delta = {
                        "W": (sum_masked_W / total_samples).astype(np.float32),
                        "b": (sum_masked_b / total_samples).astype(np.float32),
                    }
                elif self.defense == "median":
                    agg_delta = coordinate_wise_median(client_updates)
                elif self.defense == "trimmed_mean":
                    agg_delta = coordinate_wise_trimmed_mean(client_updates, trim_ratio=0.2)
                else:
                    total_samples = sum(client_weights)
                    agg_W = np.zeros_like(global_W)
                    agg_b = np.zeros_like(global_b)
                    for u, w in zip(client_updates, client_weights):
                        weight_ratio = w / total_samples
                        agg_W += u["W"] * weight_ratio
                        agg_b += u["b"] * weight_ratio
                    agg_delta = {"W": agg_W, "b": agg_b}

                if self.mode == "fedavg_dp":
                    sigma = (self.noise_multiplier * self.clip_norm) / max(1, len(client_updates))
                    noise_W = rng.normal(0.0, sigma, size=agg_delta["W"].shape).astype(np.float32)
                    noise_b = rng.normal(0.0, sigma, size=agg_delta["b"].shape).astype(np.float32)
                    agg_delta["W"] += noise_W
                    agg_delta["b"] += noise_b

                self.global_model.W = global_W + agg_delta["W"]
                self.global_model.b = global_b + agg_delta["b"]

                eval_res = evaluate_model(
                    self.global_model,
                    self.X_test,
                    self.y_test,
                    self.class_to_idx,
                    include_report=False,
                    y_test_indices=self.y_test_indices,
                )
                avg_train_loss = float(np.mean(local_losses)) if local_losses else 0.0

                metric_entry = {
                    "round_num": r,
                    "train_loss": round(avg_train_loss, 4),
                    "test_loss": eval_res["test_loss"],
                    "test_accuracy": eval_res["accuracy"],
                    "test_macro_f1": eval_res["macro_f1"],
                }
                round_metrics.append(metric_entry)
                if round_callback:
                    round_callback(metric_entry)

        # Final evaluation (single report calculation)
        final_eval = evaluate_model(
            self.global_model,
            self.X_test,
            self.y_test,
            self.class_to_idx,
            include_report=include_report,
            y_test_indices=self.y_test_indices,
        )
        elapsed_seconds = round(time.time() - start_time, 3)

        dp_epsilon = None
        rdp_info = {"rdp_epsilon": None, "optimal_alpha": None}
        if self.mode in ("fedavg_dp", "fedavg_ldp"):
            dp_epsilon = compute_dp_epsilon(
                rounds=self.rounds,
                client_fraction=self.client_fraction,
                noise_multiplier=self.noise_multiplier,
                delta=self.target_delta,
            )
            rdp_info = compute_rdp_epsilon(
                rounds=self.rounds,
                client_fraction=self.client_fraction,
                noise_multiplier=self.noise_multiplier,
                delta=self.target_delta,
            )

        X_train_all = np.vstack([self.client_data[c]["X"] for c in range(self.num_clients) if self.client_data[c]["sample_count"] > 0])
        y_train_all = np.concatenate([self.client_data[c]["y"] for c in range(self.num_clients) if self.client_data[c]["sample_count"] > 0])
        mia_metrics = evaluate_membership_inference(
            self.global_model,
            X_members=X_train_all,
            y_members_idx=y_train_all,
            X_non_members=self.X_test,
            y_non_members_idx=self.y_test_indices,
        )

        client_metrics = []
        if include_report:
            for c_id in range(self.num_clients):
                c_info = self.client_data[c_id]
                dist = c_info.get("distribution", {})
                dominant_role = max(dist.keys(), key=lambda k: dist[k]) if dist else "None"
                r_stats = last_round_client_stats.get(c_id, {})
                client_metrics.append({
                    "node_id": c_id + 1,
                    "name": c_info["name"],
                    "sample_count": c_info["sample_count"],
                    "dominant_role": dominant_role,
                    "distribution": dist,
                    "local_loss": r_stats.get("local_loss"),
                    "delta_l2_norm": r_stats.get("delta_l2_norm"),
                    "is_poisoned_node": r_stats.get("is_poisoned_node", False),
                    "defense_status": r_stats.get(
                        "defense_status",
                        "Centralized Pooled" if self.mode == "central" else "Standby",
                    ),
                })

        param_count = int(self.global_model.W.size + self.global_model.b.size)
        fp32_kb = round((self.global_model.W.nbytes + self.global_model.b.nbytes) / 1024.0, 2)
        weight_norm = round(float(np.sqrt(np.sum(self.global_model.W ** 2) + np.sum(self.global_model.b ** 2))), 4)

        is_dp = self.mode in ("fedavg_dp", "fedavg_ldp")
        return {
            "mode": self.mode,
            "rounds": self.rounds,
            "local_epochs": self.local_epochs,
            "dirichlet_alpha": self.dirichlet_alpha,
            "client_fraction": self.client_fraction,
            "defense": self.defense,
            "proximal_mu": self.proximal_mu,
            "is_poisoned": self.is_poisoned,
            "clip_norm": self.clip_norm if is_dp else None,
            "noise_multiplier": self.noise_multiplier if is_dp else None,
            "epsilon": dp_epsilon,
            "rdp_epsilon": rdp_info["rdp_epsilon"],
            "optimal_rdp_order": rdp_info["optimal_alpha"],
            "delta": self.target_delta if is_dp else None,
            "dp_model": "Local DP + Pairwise SecAgg" if self.mode == "fedavg_ldp" else ("Central DP" if self.mode == "fedavg_dp" else "No DP"),
            "secagg_metrics": {
                "enabled": self.mode == "fedavg_ldp",
                "mean_pairwise_mask_l2": last_secagg_round["mean_pairwise_mask_l2"] if last_secagg_round else 0.0,
                "max_masked_upload_l2": last_secagg_round["max_masked_upload_l2"] if last_secagg_round else 0.0,
                "cancellation_residual": last_secagg_round["cancellation_residual"] if last_secagg_round else 0.0,
            },
            "mia_metrics": mia_metrics,
            "final_accuracy": final_eval["accuracy"],
            "final_macro_f1": final_eval["macro_f1"],
            "per_class_report": final_eval.get("per_class_report", {}),
            "confusion_matrix": final_eval.get("confusion_matrix", {"labels": self.classes, "matrix": []}),
            "client_distributions": self.data["distributions"],
            "client_metrics": client_metrics,
            "model_stats": {
                "feature_dim": self.n_features,
                "num_classes": self.n_classes,
                "parameter_count": param_count,
                "fp32_kb": fp32_kb,
                "int8_kb": round(param_count / 1024.0, 2),
                "weight_l2_norm": weight_norm,
            },
            "training_time_seconds": elapsed_seconds,
            "round_metrics": round_metrics,
            "db_resume_stats": self.data.get("db_resume_stats", {}),
            "db_resume_samples": self.data.get("db_resume_samples", 0),
            "serialized_weights": self.global_model.serialize_weights() if include_report else {},
        }


def run_multi_seed_benchmark(
    rounds: int = 10,
    local_epochs: int = 3,
    learning_rate: float = 1.2,
    num_clients: int = 5,
    client_fraction: float = 1.0,
    dirichlet_alpha: float = 0.5,
    clip_norm: float = 1.0,
    noise_multiplier: float = 0.35,
    proximal_mu: float = 0.05,
    seeds: tuple[int, ...] = (42, 123, 777),
) -> list[dict]:
    """
    Executes multi-seed statistical evaluations (Mean +/- Std across random seeds)
    for Centralized, FedAvg, FedProx, Central DP, Local DP + SecAgg, and Trimmed Mean.
    """
    specs = [
        ("Centralized Baseline", "central", "fedavg", False, 0.35, 0.0),
        ("Standard FedAvg", "fedavg", "fedavg", False, 0.35, 0.0),
        ("FedProx (Non-IID Stabilizer)", "fedavg", "fedavg", False, 0.35, max(0.05, proximal_mu)),
        ("FedAvg + Central DP", "fedavg_dp", "fedavg", False, noise_multiplier, 0.0),
        ("Local DP + SecAgg", "fedavg_ldp", "fedavg", False, noise_multiplier, 0.0),
        ("Trimmed Mean (Poisoned)", "fedavg", "trimmed_mean", True, 0.35, 0.0),
    ]

    def _eval_spec(spec):
        label, m_i, def_i, pois_i, nz_i, mu_i = spec
        accs, f1s, mias, eps_list, rdp_list = [], [], [], [], []
        for s in seeds:
            out = FederatedTrainer(
                mode=m_i,
                rounds=rounds,
                local_epochs=local_epochs,
                learning_rate=learning_rate,
                num_clients=num_clients,
                client_fraction=client_fraction,
                dirichlet_alpha=dirichlet_alpha,
                clip_norm=clip_norm,
                noise_multiplier=nz_i,
                defense=def_i,
                proximal_mu=mu_i,
                is_poisoned=pois_i,
                random_state=s,
            ).run_training(include_report=False)
            accs.append(out["final_accuracy"])
            f1s.append(out["final_macro_f1"])
            mias.append(out["mia_metrics"]["roc_auc"])
            if out.get("epsilon") is not None:
                eps_list.append(out["epsilon"])
            if out.get("rdp_epsilon") is not None:
                rdp_list.append(out["rdp_epsilon"])

        return {
            "label": label,
            "mode": m_i,
            "defense": def_i,
            "proximal_mu": mu_i,
            "is_poisoned": pois_i,
            "seeds_count": len(seeds),
            "acc_mean": round(float(np.mean(accs)), 4),
            "acc_std": round(float(np.std(accs)), 4),
            "f1_mean": round(float(np.mean(f1s)), 4),
            "f1_std": round(float(np.std(f1s)), 4),
            "mia_auc_mean": round(float(np.mean(mias)), 4),
            "mia_auc_std": round(float(np.std(mias)), 4),
            "epsilon": eps_list[0] if eps_list else None,
            "rdp_epsilon": rdp_list[0] if rdp_list else None,
        }

    with ThreadPoolExecutor(max_workers=4) as executor:
        return list(executor.map(_eval_spec, specs))
