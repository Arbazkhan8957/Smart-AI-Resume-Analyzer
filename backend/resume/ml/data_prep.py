"""
Data Preparation & Non-IID Dirichlet Partitioning for SkillMatch-FL.

Simulates decentralized college clients with heterogeneous (non-IID) resume label
distributions, mirroring real-world federated learning conditions where different
campuses have specialized departments (e.g. one college focuses on CS, another on HR).
"""

import os
import re
import csv
import threading
import numpy as np
from pathlib import Path


DEFAULT_DATA_DIR = Path(__file__).resolve().parent.parent.parent / "ml_data"
CLIENT_NAMES = [
    "Client 1 (College Alpha - Tech Institute)",
    "Client 2 (College Beta - Polytechnic)",
    "Client 3 (College Gamma - State University)",
    "Client 4 (College Delta - Engineering Hub)",
    "Client 5 (College Epsilon - Business School)",
]

_DATA_CACHE_LOCK = threading.Lock()
_RAW_DATASET_CACHE = {}
_VECTORIZED_DATASET_CACHE = {}


def _resolve_dataset_path(data_path: str = None) -> str:
    if data_path is None or not os.path.exists(data_path):
        candidate_primary = DEFAULT_DATA_DIR / "resumes.csv"
        candidate_sample = DEFAULT_DATA_DIR / "synthetic_sample.csv"
        if candidate_primary.exists():
            return str(candidate_primary)
        if candidate_sample.exists():
            return str(candidate_sample)
        raise FileNotFoundError(
            f"No resume dataset found. Please place resumes.csv or synthetic_sample.csv in {DEFAULT_DATA_DIR}"
        )
    return str(Path(data_path).resolve())


def clean_text(text: str) -> str:
    """
    Cleans raw resume text for tokenization and vectorization.
    - Converts to lowercase
    - Removes URLs and email addresses
    - Replaces punctuation/symbols with single spaces
    - Collapses multiple whitespaces
    """
    if not isinstance(text, str):
        text = str(text or "")
    text = text.lower()
    # Remove URLs
    text = re.sub(r"https?://\S+|www\.\S+", " ", text)
    # Remove emails
    text = re.sub(r"\b[\w\.-]+@[\w\.-]+\.\w+\b", " ", text)
    # Remove non-alphanumeric characters (keep words and numbers)
    text = re.sub(r"[^\w\s]", " ", text)
    # Collapse multiple whitespaces
    text = re.sub(r"\s+", " ", text).strip()
    return text


def load_dataset(data_path: str = None) -> tuple[list[str], list[str], list[str]]:
    """
    Loads labeled resume CSV from ml_data/, cached by resolved file path and modification time.
    """
    resolved = _resolve_dataset_path(data_path)
    mtime = os.path.getmtime(resolved)
    cache_key = (resolved, mtime)

    with _DATA_CACHE_LOCK:
        cached = _RAW_DATASET_CACHE.get(cache_key)
        if cached is not None:
            texts, labels, unique_classes = cached
            return list(texts), list(labels), list(unique_classes)

    texts = []
    labels = []

    with open(resolved, mode="r", encoding="utf-8", errors="replace") as f:
        reader = csv.DictReader(f)
        fieldnames = [c.strip() for c in (reader.fieldnames or [])]

        cat_col = next(
            (c for c in ["category", "Category", "label", "Label", "role", "Role", "job_role"] if c in fieldnames),
            None,
        )
        text_col = next(
            (c for c in ["text", "Text", "resume_text", "Resume_str", "Resume", "content"] if c in fieldnames),
            None,
        )

        if not cat_col or not text_col:
            raise ValueError(
                f"CSV must contain category and text columns. Found columns: {fieldnames}"
            )

        for row in reader:
            raw_text = row.get(text_col, "")
            raw_cat = row.get(cat_col, "")
            cleaned = clean_text(raw_text)
            cleaned_cat = raw_cat.strip()
            if cleaned and cleaned_cat:
                texts.append(cleaned)
                labels.append(cleaned_cat)

    if not texts:
        raise ValueError(f"No valid records loaded from {resolved}")

    unique_classes = sorted(list(set(labels)))
    with _DATA_CACHE_LOCK:
        _RAW_DATASET_CACHE.clear()
        _RAW_DATASET_CACHE[cache_key] = (tuple(texts), tuple(labels), tuple(unique_classes))
    return texts, labels, unique_classes


def get_cached_vectors(data_path: str = None, n_features: int = 1024):
    """
    Returns cached (texts, labels, classes, X_all_float32) for zero-copy slice reuse across FL runs.
    """
    from .model import TextVectorizer

    resolved = _resolve_dataset_path(data_path)
    mtime = os.path.getmtime(resolved)
    vec_key = (resolved, mtime, n_features)

    with _DATA_CACHE_LOCK:
        cached = _VECTORIZED_DATASET_CACHE.get(vec_key)
        if cached is not None:
            return cached

    texts, labels, classes = load_dataset(resolved)
    vectorizer = TextVectorizer(n_features=n_features)
    X_all = vectorizer.transform(texts)
    bundle = (texts, labels, classes, X_all)

    with _DATA_CACHE_LOCK:
        _VECTORIZED_DATASET_CACHE.clear()
        _VECTORIZED_DATASET_CACHE[vec_key] = bundle
    return bundle


_ROLE_CLASS_ALIASES = {
    "frontend developer": "Frontend Developer",
    "ui designer": "Frontend Developer",
    "ux designer": "Frontend Developer",
    "ui/ux designer": "Frontend Developer",
    "data scientist": "Data Scientist",
    "data analyst": "Data Scientist",
    "machine learning engineer": "Data Scientist",
    "ai/ml engineer": "Data Scientist",
    "devops engineer": "DevOps Engineer",
    "cloud architect": "DevOps Engineer",
    "site reliability engineer": "DevOps Engineer",
    "security analyst": "DevOps Engineer",
    "cybersecurity analyst": "DevOps Engineer",
    "penetration tester": "DevOps Engineer",
    "hr specialist": "HR Specialist",
    "project manager": "HR Specialist",
    "product manager": "HR Specialist",
    "software engineer": "Software Engineer",
    "backend developer": "Software Engineer",
    "full stack developer": "Software Engineer",
    "mobile app developer": "Software Engineer",
    "game developer": "Software Engineer",
}


def map_role_to_fl_class(target_role: str = "", target_category: str = "") -> str | None:
    """Maps a Resume target_role / target_category to one of the 5 canonical FL classes."""
    role_l = (target_role or "").strip().lower()
    cat_l = (target_category or "").strip().lower()
    if not role_l and not cat_l:
        return None
    if role_l in _ROLE_CLASS_ALIASES:
        return _ROLE_CLASS_ALIASES[role_l]
    combined = f"{role_l} {cat_l}"
    if any(k in combined for k in ("data scientist", "data science", "machine learning", "data analyst", "ml", "ai")):
        return "Data Scientist"
    if any(k in combined for k in ("frontend", "react", "ui/ux", "ui designer", "ux designer")):
        return "Frontend Developer"
    if any(k in combined for k in ("devops", "cloud", "sre", "reliability", "cyber", "security", "penetration")):
        return "DevOps Engineer"
    if any(k in combined for k in ("hr", "human resource", "recruit", "talent", "project manager", "product manager")):
        return "HR Specialist"
    if any(k in combined for k in ("software", "backend", "full stack", "mobile", "game", "developer", "engineer")):
        return "Software Engineer"
    return None


def _flatten_resume_field(block) -> str:
    if isinstance(block, dict):
        parts = []
        for v in block.values():
            parts.append(_flatten_resume_field(v))
        return " ".join(p for p in parts if p)
    if isinstance(block, list):
        return " ".join(_flatten_resume_field(item) for item in block if item)
    return str(block or "").strip()


def get_db_resume_training_samples(owner=None) -> tuple[list[str], list[str], dict]:
    """
    Extracts PII-redacted labeled resume samples from saved Django Resume records
    so federated models can learn incrementally from user-submitted resumes.
    """
    texts: list[str] = []
    labels: list[str] = []
    class_counts: dict[str, int] = {}
    total_db = 0
    skipped = 0

    try:
        from resume.models import Resume
        from resume.services.pii_redactor import redact_pii_for_cloud

        qs = Resume.objects.all().order_by("-id")
        if owner is not None and not getattr(owner, "is_staff", False):
            qs = qs.filter(owner=owner)

        for r_obj in qs[:500]:
            total_db += 1
            mapped_label = map_role_to_fl_class(r_obj.target_role, r_obj.target_category)
            if not mapped_label:
                skipped += 1
                continue

            # Exclude direct contact fields (name, email, phone, URLs) before cleaning
            raw_parts = [
                r_obj.target_role or "",
                r_obj.summary or "",
                _flatten_resume_field(r_obj.skills),
                _flatten_resume_field(r_obj.experience),
                _flatten_resume_field(r_obj.projects),
                _flatten_resume_field(r_obj.education),
            ]
            combined = " ".join(p for p in raw_parts if p).strip()
            redacted, _ = redact_pii_for_cloud(combined)
            cleaned = clean_text(redacted)
            if len(cleaned.split()) < 4:
                skipped += 1
                continue

            texts.append(cleaned)
            labels.append(mapped_label)
            class_counts[mapped_label] = class_counts.get(mapped_label, 0) + 1
    except Exception:
        pass

    return texts, labels, {
        "total_db_resumes": total_db,
        "eligible_count": len(texts),
        "skipped_count": skipped,
        "class_counts": class_counts,
    }


def split_train_test(
    texts: list[str],
    labels: list[str],
    test_size: float = 0.2,
    random_state: int = 42,
) -> tuple[list[str], list[str], list[str], list[str]]:
    """
    Performs a deterministic stratified split across classes.
    """
    rng = np.random.RandomState(random_state)
    unique_classes = sorted(list(set(labels)))
    
    train_texts, train_labels = [], []
    test_texts, test_labels = [], []

    for cls in unique_classes:
        indices = [i for i, lbl in enumerate(labels) if lbl == cls]
        rng.shuffle(indices)
        n_test = max(1, int(round(len(indices) * test_size)))
        test_idx = indices[:n_test]
        train_idx = indices[n_test:]

        # Edge case: if class has only 1 sample, put in train
        if not train_idx:
            train_idx = test_idx
            test_idx = []

        for idx in train_idx:
            train_texts.append(texts[idx])
            train_labels.append(labels[idx])
        for idx in test_idx:
            test_texts.append(texts[idx])
            test_labels.append(labels[idx])

    # Shuffle the combined train and test splits deterministically
    train_order = rng.permutation(len(train_texts))
    train_texts = [train_texts[i] for i in train_order]
    train_labels = [train_labels[i] for i in train_order]

    test_order = rng.permutation(len(test_texts))
    test_texts = [test_texts[i] for i in test_order]
    test_labels = [test_labels[i] for i in test_order]

    return train_texts, train_labels, test_texts, test_labels


def partition_dirichlet_non_iid(
    train_texts: list[str],
    train_labels: list[str],
    num_clients: int = 3,
    alpha: float = 0.5,
    random_state: int = 42,
) -> dict:
    """
    Partitions training data across simulated clients using Dirichlet distribution.
    - alpha -> 0.0: Highly non-IID (extreme label skew; college specializes in single role).
    - alpha -> 100.0: Approaches uniform IID across all clients.
    
    Returns structured client subsets and a label distribution matrix for viva explanation.
    """
    rng = np.random.RandomState(random_state)
    unique_classes = sorted(list(set(train_labels)))
    client_indices = {i: [] for i in range(num_clients)}

    for cls in unique_classes:
        cls_indices = np.array([i for i, lbl in enumerate(train_labels) if lbl == cls])
        rng.shuffle(cls_indices)

        # Sample proportions from Dirichlet distribution
        proportions = rng.dirichlet(np.repeat(alpha, num_clients))
        
        # Determine exact sample counts per client for this class
        counts = np.round(proportions * len(cls_indices)).astype(int)
        
        # Adjust rounding errors so sum(counts) == len(cls_indices)
        diff = len(cls_indices) - counts.sum()
        if diff != 0:
            counts[rng.choice(num_clients)] += diff

        # Distribute slices to each client
        current_idx = 0
        for client_id in range(num_clients):
            cnt = max(0, counts[client_id])
            slice_indices = cls_indices[current_idx : current_idx + cnt]
            client_indices[client_id].extend(slice_indices.tolist())
            current_idx += cnt

    # Ensure every client has at least 1 sample (safety fallback for small test datasets)
    for client_id in range(num_clients):
        if not client_indices[client_id]:
            donor_client = max(client_indices.keys(), key=lambda k: len(client_indices[k]))
            if len(client_indices[donor_client]) > 1:
                stolen = client_indices[donor_client].pop()
                client_indices[client_id].append(stolen)

    # Build client datasets and calculate label distributions
    clients = {}
    distributions = {}

    for client_id in range(num_clients):
        c_name = CLIENT_NAMES[client_id] if client_id < len(CLIENT_NAMES) else f"Client {client_id+1}"
        c_idxs = client_indices[client_id]
        rng.shuffle(c_idxs)

        c_texts = [train_texts[i] for i in c_idxs]
        c_labels = [train_labels[i] for i in c_idxs]

        # Calculate class distribution summary
        counts_dict = {cls: c_labels.count(cls) for cls in unique_classes}

        clients[client_id] = {
            "id": client_id,
            "name": c_name,
            "texts": c_texts,
            "labels": c_labels,
            "sample_count": len(c_texts),
            "distribution": counts_dict,
        }
        distributions[c_name] = counts_dict

    return {
        "clients": clients,
        "distributions": distributions,
        "classes": unique_classes,
        "num_clients": num_clients,
        "alpha": alpha,
    }


def prepare_federated_data(
    data_path: str = None,
    test_size: float = 0.2,
    num_clients: int = 3,
    alpha: float = 0.5,
    random_state: int = 42,
    n_features: int = None,
    include_db_resumes: bool = False,
    owner=None,
) -> dict:
    """
    High-level orchestration: loads data, splits train/test, and creates non-IID client partitions.
    When include_db_resumes is True, appends PII-redacted labeled DB Resume records to the
    training partition only (leaving the held-out test split pure for fair benchmarking).
    """
    X_all = None
    if n_features is not None:
        texts, labels, classes, X_all = get_cached_vectors(data_path=data_path, n_features=n_features)
        texts = list(texts)
        labels = list(labels)
    else:
        texts, labels, classes = load_dataset(data_path)

    rng = np.random.RandomState(random_state)
    unique_classes = sorted(list(set(labels)))

    train_idx_all, test_idx_all = [], []
    for cls in unique_classes:
        indices = [i for i, lbl in enumerate(labels) if lbl == cls]
        rng.shuffle(indices)
        n_test = max(1, int(round(len(indices) * test_size)))
        test_slice = indices[:n_test]
        train_slice = indices[n_test:]
        if not train_slice:
            train_slice = test_slice
            test_slice = []
        train_idx_all.extend(train_slice)
        test_idx_all.extend(test_slice)

    db_resume_stats = {
        "total_db_resumes": 0,
        "eligible_count": 0,
        "skipped_count": 0,
        "class_counts": {},
    }
    if include_db_resumes:
        db_texts, db_labels, db_resume_stats = get_db_resume_training_samples(owner=owner)
        if db_texts:
            orig_len = len(texts)
            texts.extend(db_texts)
            labels.extend(db_labels)
            train_idx_all.extend(range(orig_len, len(texts)))
            if X_all is not None:
                from .model import TextVectorizer
                X_db = TextVectorizer(n_features=n_features).transform(db_texts)
                X_all = np.vstack([X_all, X_db])

    train_order = rng.permutation(len(train_idx_all))
    train_idx_all = [train_idx_all[i] for i in train_order]
    test_order = rng.permutation(len(test_idx_all))
    test_idx_all = [test_idx_all[i] for i in test_order]

    train_texts = [texts[i] for i in train_idx_all]
    train_labels = [labels[i] for i in train_idx_all]
    test_texts = [texts[i] for i in test_idx_all]
    test_labels = [labels[i] for i in test_idx_all]

    # Dirichlet non-IID split preserving global dataset indices for O(1) vector slicing
    part_rng = np.random.RandomState(random_state)
    part_classes = sorted(list(set(train_labels)))
    client_rel_indices = {i: [] for i in range(num_clients)}

    for cls in part_classes:
        cls_positions = np.array([i for i, lbl in enumerate(train_labels) if lbl == cls])
        part_rng.shuffle(cls_positions)
        proportions = part_rng.dirichlet(np.repeat(alpha, num_clients))
        counts = np.round(proportions * len(cls_positions)).astype(int)
        diff = len(cls_positions) - counts.sum()
        if diff != 0:
            counts[part_rng.choice(num_clients)] += diff

        cursor = 0
        for cid in range(num_clients):
            cnt = max(0, counts[cid])
            client_rel_indices[cid].extend(cls_positions[cursor : cursor + cnt].tolist())
            cursor += cnt

    for cid in range(num_clients):
        if not client_rel_indices[cid]:
            donor = max(client_rel_indices.keys(), key=lambda k: len(client_rel_indices[k]))
            if len(client_rel_indices[donor]) > 1:
                client_rel_indices[cid].append(client_rel_indices[donor].pop())

    clients = {}
    distributions = {}
    for cid in range(num_clients):
        c_name = CLIENT_NAMES[cid] if cid < len(CLIENT_NAMES) else f"Client {cid + 1}"
        rel_idxs = client_rel_indices[cid]
        part_rng.shuffle(rel_idxs)

        c_texts = [train_texts[i] for i in rel_idxs]
        c_labels = [train_labels[i] for i in rel_idxs]
        counts_dict = {cls: c_labels.count(cls) for cls in part_classes}

        c_entry = {
            "id": cid,
            "name": c_name,
            "texts": c_texts,
            "labels": c_labels,
            "sample_count": len(c_texts),
            "distribution": counts_dict,
        }
        if X_all is not None:
            orig_idxs = [train_idx_all[i] for i in rel_idxs]
            c_entry["X"] = X_all[orig_idxs] if orig_idxs else np.zeros((0, n_features), dtype=np.float32)

        clients[cid] = c_entry
        distributions[c_name] = counts_dict

    test_entry = {
        "texts": test_texts,
        "labels": test_labels,
        "sample_count": len(test_texts),
    }
    if X_all is not None:
        test_entry["X"] = X_all[test_idx_all] if test_idx_all else np.zeros((0, n_features), dtype=np.float32)

    return {
        "clients": clients,
        "distributions": distributions,
        "classes": part_classes,
        "num_clients": num_clients,
        "alpha": alpha,
        "test": test_entry,
        "total_samples": len(texts),
        "train_samples": len(train_texts),
        "db_resume_samples": db_resume_stats.get("eligible_count", 0),
        "db_resume_stats": db_resume_stats,
    }
