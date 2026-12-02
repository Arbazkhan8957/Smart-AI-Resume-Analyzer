"""
SkillMatch-FL Model: Fixed-Feature HashingVectorizer + NumPy Softmax Classifier.

Designed for explainability in academic vivas:
- HashingVectorizer maps text to a fixed D-dimensional feature space using deterministic hashing.
  Clients never synchronize or share a vocabulary dictionary, preserving lexical privacy.
- Softmax Regression parameters (W, b) are pure NumPy arrays, making FedAvg weight averaging,
  L2 gradient clipping, and Gaussian noise injection completely transparent and verifiable.
"""

import base64
import numpy as np
from sklearn.feature_extraction.text import HashingVectorizer


class TextVectorizer:
    """
    Fixed-dimension Hashing Vectorizer.
    Clients compute feature vectors locally without communicating vocabulary tokens.
    """

    def __init__(self, n_features: int = 1024):
        self.n_features = n_features
        self.vectorizer = HashingVectorizer(
            n_features=n_features,
            alternate_sign=False,
            norm="l2",
            lowercase=True,
        )

    def transform(self, texts: list[str]) -> np.ndarray:
        """Transforms a list of texts into a dense numpy float32 feature array."""
        sparse_mat = self.vectorizer.transform(texts)
        return sparse_mat.toarray().astype(np.float32)


class SoftmaxClassifier:
    """
    Multinomial Logistic Regression (Softmax Regression) implemented in pure NumPy.
    All weights and updates can be examined, clipped, and averaged in closed form.
    """

    def __init__(
        self,
        n_features: int = 1024,
        n_classes: int = 5,
        classes: list[str] = None,
        learning_rate: float = 0.1,
        l2_reg: float = 1e-4,
        random_state: int = 42,
    ):
        self.n_features = n_features
        self.n_classes = n_classes
        self.classes = classes or [f"Class_{i}" for i in range(n_classes)]
        self.learning_rate = learning_rate
        self.l2_reg = l2_reg
        self.random_state = random_state

        rng = np.random.RandomState(random_state)
        # Xavier/Glorot Normal initialization
        limit = np.sqrt(2.0 / (n_features + n_classes))
        self.W = rng.normal(0.0, limit, size=(n_features, n_classes)).astype(np.float32)
        self.b = np.zeros(n_classes, dtype=np.float32)

    def get_weights(self) -> dict[str, np.ndarray]:
        """Returns deep copies of model parameters."""
        return {
            "W": np.copy(self.W),
            "b": np.copy(self.b),
        }

    def set_weights(self, weights: dict[str, np.ndarray]) -> None:
        """Sets model parameters from a weights dictionary."""
        self.W = np.copy(weights["W"]).astype(np.float32)
        self.b = np.copy(weights["b"]).astype(np.float32)

    @staticmethod
    def _softmax(Z: np.ndarray) -> np.ndarray:
        """Numerically stable softmax."""
        shifted = Z - np.max(Z, axis=1, keepdims=True)
        exp_z = np.exp(shifted)
        return exp_z / (np.sum(exp_z, axis=1, keepdims=True) + 1e-12)

    def forward(self, X: np.ndarray) -> np.ndarray:
        """Computes class probabilities P of shape (N, n_classes)."""
        Z = np.dot(X, self.W) + self.b
        return self._softmax(Z)

    def compute_loss(self, X: np.ndarray, y_indices: np.ndarray) -> float:
        """Computes cross-entropy loss with L2 regularization."""
        N = X.shape[0]
        if N == 0:
            return 0.0
        P = self.forward(X)
        correct_log_probs = -np.log(P[np.arange(N), y_indices] + 1e-12)
        data_loss = float(np.mean(correct_log_probs))
        reg_loss = 0.5 * self.l2_reg * float(np.sum(self.W ** 2))
        return data_loss + reg_loss

    def train_epoch(
        self,
        X: np.ndarray,
        y_indices: np.ndarray,
        batch_size: int = 16,
        learning_rate: float = None,
    ) -> float:
        """
        Executes one epoch of mini-batch SGD on local data.
        Returns average loss for the epoch.
        """
        lr = learning_rate if learning_rate is not None else self.learning_rate
        N = X.shape[0]
        if N == 0:
            return 0.0

        indices = np.arange(N)
        np.random.shuffle(indices)
        total_loss = 0.0
        n_batches = 0

        for start_idx in range(0, N, batch_size):
            batch_idx = indices[start_idx : start_idx + batch_size]
            X_batch = X[batch_idx]
            y_batch = y_indices[batch_idx]
            B = X_batch.shape[0]

            # Forward pass
            P_batch = self.forward(X_batch)
            loss = -np.mean(np.log(P_batch[np.arange(B), y_batch] + 1e-12))
            total_loss += loss
            n_batches += 1

            # Gradients for Cross Entropy + Softmax
            # dZ = (P - Y_one_hot) / B
            dZ = P_batch.copy()
            dZ[np.arange(B), y_batch] -= 1.0
            dZ /= B

            dW = np.dot(X_batch.T, dZ) + (self.l2_reg * self.W)
            db = np.sum(dZ, axis=0)

            # Gradient update
            self.W -= lr * dW
            self.b -= lr * db

        return float(total_loss / max(1, n_batches))

    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        """Returns class probabilities."""
        return self.forward(X)

    def predict(self, X: np.ndarray) -> np.ndarray:
        """Returns predicted class indices."""
        probs = self.predict_proba(X)
        return np.argmax(probs, axis=1)

    def serialize_weights(self) -> dict:
        """
        Serializes weights to base64-encoded bytes dict for storing in Django JSONField.
        Zero precision loss, highly compact.
        """
        return {
            "n_features": self.n_features,
            "n_classes": self.n_classes,
            "classes": self.classes,
            "W_b64": base64.b64encode(self.W.tobytes()).decode("ascii"),
            "b_b64": base64.b64encode(self.b.tobytes()).decode("ascii"),
            "dtype": str(self.W.dtype),
        }

    @classmethod
    def deserialize_weights(cls, data: dict, learning_rate: float = 0.1) -> "SoftmaxClassifier":
        """Restores a classifier from a serialized weights dict."""
        model = cls(
            n_features=data["n_features"],
            n_classes=data["n_classes"],
            classes=data["classes"],
            learning_rate=learning_rate,
        )
        dtype = np.dtype(data.get("dtype", "float32"))
        w_bytes = base64.b64decode(data["W_b64"].encode("ascii"))
        b_bytes = base64.b64decode(data["b_b64"].encode("ascii"))
        model.W = np.frombuffer(w_bytes, dtype=dtype).reshape(model.n_features, model.n_classes).copy()
        model.b = np.frombuffer(b_bytes, dtype=dtype).copy()
        return model
