"""
Empirical Privacy Auditing & Membership Inference Attack (MIA) Engine for SkillMatch-FL.

Implements loss-based and confidence-based Membership Inference Attacks
(Yeom et al., CSF 2018; Shokri et al., IEEE S&P 2017) to quantify empirically
how much private training membership leaks under Centralized, FedAvg, Central DP,
and Local DP + Secure Aggregation configurations.
"""

from __future__ import annotations
import numpy as np


def _exact_roc_auc(scores: np.ndarray, labels: np.ndarray) -> float:
    """Computes exact ROC-AUC via average rank (Mann-Whitney U), handling ties cleanly."""
    pos_mask = labels == 1
    neg_mask = labels == 0
    n_pos = int(np.sum(pos_mask))
    n_neg = int(np.sum(neg_mask))
    if n_pos == 0 or n_neg == 0:
        return 0.5

    order = np.argsort(scores, kind="mergesort")
    sorted_scores = scores[order]
    sorted_labels = labels[order]

    # Assign tie-averaged 1-based ranks
    n = len(sorted_scores)
    ranks = np.empty(n, dtype=np.float64)
    i = 0
    while i < n:
        j = i + 1
        while j < n and sorted_scores[j] == sorted_scores[i]:
            j += 1
        avg_rank = 0.5 * ((i + 1) + j)
        ranks[i:j] = avg_rank
        i = j

    pos_rank_sum = float(np.sum(ranks[sorted_labels == 1]))
    auc = (pos_rank_sum - (n_pos * (n_pos + 1) / 2.0)) / (n_pos * n_neg)
    return float(np.clip(auc, 0.0, 1.0))


def evaluate_membership_inference(
    model,
    X_members: np.ndarray,
    y_members_idx: np.ndarray,
    X_non_members: np.ndarray,
    y_non_members_idx: np.ndarray,
    max_samples: int = 240,
) -> dict:
    """
    Runs a balanced Threshold Loss Membership Inference Attack (MIA) comparing
    member training samples against unseen held-out non-member samples.

    Returns:
      - roc_auc: Probability attacker ranks a random member above a non-member (0.50 = random guess)
      - advantage: Yeom membership advantage max_t |TPR(t) - FPR(t)| in [0, 1]
      - attack_accuracy: Best balanced accuracy across empirical loss thresholds
      - member_mean_loss / non_member_mean_loss / loss_gap
      - member_mean_conf / non_member_mean_conf
      - leakage_risk: 'Low (Strong Privacy)' | 'Moderate' | 'Elevated Leakage'
    """
    n_m = int(len(X_members))
    n_nm = int(len(X_non_members))
    if n_m == 0 or n_nm == 0:
        return {
            "roc_auc": 0.5,
            "advantage": 0.0,
            "attack_accuracy": 0.5,
            "member_mean_loss": 0.0,
            "non_member_mean_loss": 0.0,
            "loss_gap": 0.0,
            "member_mean_conf": 0.0,
            "non_member_mean_conf": 0.0,
            "eval_count_per_split": 0,
            "leakage_risk": "Low (Strong Privacy)",
        }

    k = min(n_m, n_nm, max_samples)
    rng = np.random.RandomState(42)
    m_idx = rng.choice(n_m, size=k, replace=False) if n_m > k else np.arange(n_m)
    nm_idx = rng.choice(n_nm, size=k, replace=False) if n_nm > k else np.arange(n_nm)

    X_m, y_m = X_members[m_idx], y_members_idx[m_idx]
    X_nm, y_nm = X_non_members[nm_idx], y_non_members_idx[nm_idx]

    p_m = model.predict_proba(X_m)
    p_nm = model.predict_proba(X_nm)

    loss_m = -np.log(p_m[np.arange(len(y_m)), y_m] + 1e-12)
    loss_nm = -np.log(p_nm[np.arange(len(y_nm)), y_nm] + 1e-12)

    conf_m = np.max(p_m, axis=1)
    conf_nm = np.max(p_nm, axis=1)

    # Higher score (-loss) predicts higher likelihood of training-set membership
    scores = np.concatenate([-loss_m, -loss_nm])
    labels = np.concatenate([np.ones(len(loss_m), dtype=np.int32), np.zeros(len(loss_nm), dtype=np.int32)])

    roc_auc = _exact_roc_auc(scores, labels)

    # Evaluate Yeom Advantage max |TPR - FPR| along sorted thresholds
    order = np.argsort(-scores)  # descending score
    sorted_lbl = labels[order]
    tp_cum = np.cumsum(sorted_lbl == 1)
    fp_cum = np.cumsum(sorted_lbl == 0)
    tpr = tp_cum / max(1, len(loss_m))
    fpr = fp_cum / max(1, len(loss_nm))
    diff = np.abs(tpr - fpr)
    advantage = float(np.max(diff)) if len(diff) > 0 else 0.0
    best_acc = float(0.5 + 0.5 * advantage)

    mem_loss = float(np.mean(loss_m))
    non_loss = float(np.mean(loss_nm))

    if roc_auc < 0.56 and advantage < 0.14:
        risk = "Low (Strong Privacy)"
    elif roc_auc < 0.64 and advantage < 0.28:
        risk = "Moderate"
    else:
        risk = "Elevated Leakage"

    return {
        "roc_auc": round(roc_auc, 4),
        "advantage": round(advantage, 4),
        "attack_accuracy": round(best_acc, 4),
        "member_mean_loss": round(mem_loss, 4),
        "non_member_mean_loss": round(non_loss, 4),
        "loss_gap": round(non_loss - mem_loss, 4),
        "member_mean_conf": round(float(np.mean(conf_m)), 4),
        "non_member_mean_conf": round(float(np.mean(conf_nm)), 4),
        "eval_count_per_split": int(k),
        "leakage_risk": risk,
    }
