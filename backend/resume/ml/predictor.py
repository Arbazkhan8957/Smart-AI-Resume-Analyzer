"""
Inference & Prediction Pipeline for SkillMatch-FL.

Accepts resume text, performs fixed feature vectorization, and predicts
the top-K matching job roles with confidence percentages.
"""

import threading
import numpy as np
from .model import TextVectorizer, SoftmaxClassifier
from .data_prep import clean_text

_PREDICTOR_CACHE_LOCK = threading.Lock()
_PREDICTOR_CACHE = {
    "key": None,
    "model": None,
    "model_source": None,
    "vectorizers": {},
}


def _get_vectorizer(n_features: int) -> TextVectorizer:
    vec = _PREDICTOR_CACHE["vectorizers"].get(n_features)
    if vec is None:
        vec = TextVectorizer(n_features=n_features)
        _PREDICTOR_CACHE["vectorizers"][n_features] = vec
    return vec


def invalidate_predictor_cache() -> None:
    """Clears cached model weights after a new FL training / retraining run."""
    with _PREDICTOR_CACHE_LOCK:
        _PREDICTOR_CACHE["key"] = None
        _PREDICTOR_CACHE["model"] = None
        _PREDICTOR_CACHE["model_source"] = None


def predict_roles(
    resume_text: str,
    serialized_weights: dict = None,
    top_k: int = 3,
) -> dict:
    """
    Predicts top-K job roles with confidence scores and model transparency metadata.
    Uses thread-safe in-memory model/vectorizer caching for < 2ms interactive inference.
    """
    if not resume_text or not resume_text.strip():
        raise ValueError("Resume text cannot be empty.")

    model = None
    model_source = "custom_weights"

    if serialized_weights is not None:
        model = SoftmaxClassifier.deserialize_weights(serialized_weights)
    else:
        latest_meta = None
        try:
            from resume.models import TrainingRun
            latest_meta = (
                TrainingRun.objects.filter(status="completed", final_accuracy__gte=0.65)
                .exclude(model_weights={})
                .order_by("-id")
                .values("id", "mode", "updated_at")
                .first()
            )
        except Exception:
            latest_meta = None

        cache_key = (
            ("db", latest_meta["id"], str(latest_meta["updated_at"]))
            if latest_meta
            else ("fallback_v1",)
        )

        with _PREDICTOR_CACHE_LOCK:
            if _PREDICTOR_CACHE["key"] == cache_key and _PREDICTOR_CACHE["model"] is not None:
                model = _PREDICTOR_CACHE["model"]
                model_source = _PREDICTOR_CACHE["model_source"]

        if model is None:
            if latest_meta:
                from resume.models import TrainingRun
                latest_run = TrainingRun.objects.filter(id=latest_meta["id"]).first()
                if latest_run and latest_run.model_weights:
                    model = SoftmaxClassifier.deserialize_weights(latest_run.model_weights)
                    model_source = f"db_run_{latest_run.id}_{latest_run.mode}"

            if model is None:
                from .federated import FederatedTrainer
                trainer = FederatedTrainer(
                    mode="fedavg",
                    rounds=10,
                    local_epochs=3,
                    learning_rate=1.2,
                    num_clients=5,
                )
                res = trainer.run_training()
                model = SoftmaxClassifier.deserialize_weights(res["serialized_weights"])
                model_source = "live_converged_fedavg"

            with _PREDICTOR_CACHE_LOCK:
                _PREDICTOR_CACHE["key"] = cache_key
                _PREDICTOR_CACHE["model"] = model
                _PREDICTOR_CACHE["model_source"] = model_source

    vectorizer = _get_vectorizer(model.n_features)

    cleaned = clean_text(resume_text)
    X = vectorizer.transform([cleaned])
    probs = model.predict_proba(X)[0]

    # Sort descending across requested top-k and full distribution
    sorted_indices = np.argsort(probs)[::-1]
    all_probabilities = [
        {
            "role": model.classes[idx],
            "confidence": float(round(probs[idx] * 100.0, 2)),
        }
        for idx in sorted_indices
    ]
    predictions = all_probabilities[:top_k]

    return {
        "predictions": predictions,
        "all_probabilities": all_probabilities,
        "top_role": predictions[0]["role"] if predictions else None,
        "top_confidence": predictions[0]["confidence"] if predictions else 0.0,
        "diagnostics": {
            "model_source": model_source,
            "feature_dim": int(model.n_features),
            "active_hash_dims": int(np.count_nonzero(X[0])),
            "cleaned_token_count": len(cleaned.split()),
        },
    }
