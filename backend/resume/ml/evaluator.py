"""
Evaluation and Metrics Engine for SkillMatch-FL.

Computes accuracy, macro-F1, per-class classification report, communication rounds,
training time, and differential privacy bounds (epsilon, delta).
"""

import time
import numpy as np


def evaluate_model(
    model,
    X_test: np.ndarray,
    y_test: list[str],
    class_to_idx: dict[str, int],
    include_report: bool = True,
    y_test_indices: np.ndarray = None,
) -> dict:
    """
    Evaluates classifier on test dataset using fast vectorized NumPy confusion matrix math.
    Computes exact precision, recall, macro-F1, weighted avg, and confusion_matrix with zero
    per-round sklearn overhead.
    """
    if len(y_test) == 0:
        return {
            "accuracy": 0.0,
            "macro_f1": 0.0,
            "per_class_report": {},
            "confusion_matrix": {"labels": list(model.classes), "matrix": []},
            "test_loss": 0.0,
        }

    if y_test_indices is None:
        y_test_indices = np.array([class_to_idx[lbl] for lbl in y_test], dtype=int)

    probs = model.predict_proba(X_test)
    preds = np.argmax(probs, axis=1)

    N = X_test.shape[0]
    C = model.n_classes
    correct_log_probs = -np.log(probs[np.arange(N), y_test_indices] + 1e-12)
    test_loss = float(np.mean(correct_log_probs))

    # Vectorized confusion matrix (O(N), ~0.05ms instead of ~22ms sklearn overhead)
    cm = np.bincount(y_test_indices * C + preds, minlength=C * C).reshape(C, C)
    tp = np.diag(cm).astype(float)
    fp = cm.sum(axis=0).astype(float) - tp
    fn = cm.sum(axis=1).astype(float) - tp
    support = cm.sum(axis=1).astype(float)

    acc = float(tp.sum() / N)
    recall_arr = np.where(support > 0, tp / np.maximum(support, 1.0), 0.0)
    precision_arr = np.where((tp + fp) > 0, tp / np.maximum(tp + fp, 1.0), 0.0)
    denom = precision_arr + recall_arr
    f1_arr = np.where(denom > 0, (2.0 * precision_arr * recall_arr) / np.maximum(denom, 1e-12), 0.0)

    present_mask = support > 0
    macro_f1 = float(np.mean(f1_arr[present_mask])) if np.any(present_mask) else 0.0

    result = {
        "accuracy": round(acc, 4),
        "macro_f1": round(macro_f1, 4),
        "test_loss": round(test_loss, 4),
    }

    if include_report:
        class_names = [model.classes[i] for i in range(C)]
        report_dict = {}
        present_indices = np.where(present_mask)[0]
        for idx in present_indices:
            report_dict[class_names[idx]] = {
                "precision": float(precision_arr[idx]),
                "recall": float(recall_arr[idx]),
                "f1-score": float(f1_arr[idx]),
                "support": float(support[idx]),
            }
        total_support = float(support[present_mask].sum())
        report_dict["accuracy"] = acc
        report_dict["macro avg"] = {
            "precision": float(np.mean(precision_arr[present_mask])) if len(present_indices) else 0.0,
            "recall": float(np.mean(recall_arr[present_mask])) if len(present_indices) else 0.0,
            "f1-score": macro_f1,
            "support": total_support,
        }
        weights = support[present_mask] / max(1.0, total_support)
        report_dict["weighted avg"] = {
            "precision": float(np.sum(precision_arr[present_mask] * weights)) if len(present_indices) else 0.0,
            "recall": float(np.sum(recall_arr[present_mask] * weights)) if len(present_indices) else 0.0,
            "f1-score": float(np.sum(f1_arr[present_mask] * weights)) if len(present_indices) else 0.0,
            "support": total_support,
        }
        result["per_class_report"] = report_dict
        result["confusion_matrix"] = {
            "labels": class_names,
            "matrix": cm.tolist(),
        }

    return result


def compute_dp_epsilon(
    rounds: int,
    client_fraction: float,
    noise_multiplier: float,
    delta: float = 1e-5,
) -> float:
    """
    Calculates analytical approximate (epsilon, delta) Differential Privacy bound
    using the sub-sampled Gaussian mechanism standard composition theorem.
    
    Formula:
        epsilon approx (q * sqrt(2 * R * ln(1.25 / delta))) / sigma
    where:
        q = client sampling ratio (client_fraction <= 1.0)
        R = communication rounds
        sigma = noise_multiplier
        delta = target failure probability (default 1e-5)
    """
    if noise_multiplier <= 0.0:
        return float("inf")

    q = min(1.0, max(0.01, client_fraction))
    epsilon = (q * np.sqrt(2.0 * rounds * np.log(1.25 / delta))) / noise_multiplier
    return float(round(epsilon, 3))


def compute_rdp_epsilon(
    rounds: int,
    client_fraction: float,
    noise_multiplier: float,
    delta: float = 1e-5,
) -> dict:
    """
    Computes tighter (epsilon, delta)-DP guarantee via Rényi Differential Privacy (RDP)
    for the sub-sampled Gaussian mechanism (Mironov 2017; Balle et al. 2020 conversion).

    Evaluates exact integer-order RDP in log-space over discrete orders alpha in [2..64],
    composes multiplicatively across R rounds, and minimizes over alpha.
    """
    if noise_multiplier <= 0.0:
        return {"rdp_epsilon": float("inf"), "optimal_alpha": None}

    q = float(min(1.0, max(0.01, client_fraction)))
    sigma = float(noise_multiplier)
    delta_safe = float(max(1e-12, min(0.5, delta)))
    orders = [2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24, 32, 48, 64]

    import math

    best_eps = float("inf")
    best_alpha = None

    for alpha in orders:
        if q >= 1.0 - 1e-9:
            step_rdp = alpha / (2.0 * (sigma ** 2))
        else:
            # Stable log-space evaluation of sub-sampled Gaussian RDP upper bound (Mironov 2019)
            log_q = math.log(q)
            log_one_minus_q = math.log(1.0 - q)
            log_terms = [
                (alpha - 1) * log_one_minus_q + math.log(alpha * q - q + 1.0)
            ]
            lgamma_alpha1 = math.lgamma(alpha + 1)
            for k in range(2, alpha + 1):
                log_comb = lgamma_alpha1 - math.lgamma(k + 1) - math.lgamma(alpha - k + 1)
                log_mgf = (k * (k - 1)) / (2.0 * (sigma ** 2))
                log_terms.append(log_comb + (alpha - k) * log_one_minus_q + k * log_q + log_mgf)

            max_t = max(log_terms)
            log_sum = max_t + math.log(sum(math.exp(t - max_t) for t in log_terms))
            step_rdp = log_sum / (alpha - 1.0)

        total_rdp = rounds * step_rdp
        # Optimal RDP -> (epsilon, delta)-DP conversion (Balle et al., 2020)
        conv_penalty = (
            math.log(1.0 / delta_safe)
            + (alpha - 1.0) * math.log(1.0 - 1.0 / alpha)
            - math.log(alpha)
        ) / (alpha - 1.0)
        eps_candidate = max(0.0, total_rdp + conv_penalty)
        if eps_candidate < best_eps:
            best_eps = eps_candidate
            best_alpha = alpha

    return {
        "rdp_epsilon": float(round(best_eps, 3)),
        "optimal_alpha": int(best_alpha) if best_alpha is not None else None,
    }
