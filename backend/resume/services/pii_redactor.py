"""Privacy-preserving PII anonymization before external cloud LLM calls."""

import re
from typing import Any, Dict, Tuple


_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_URL_RE = re.compile(r"(?:https?://|www\.)\S+", re.IGNORECASE)
_PHONE_RE = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4}\b")
_PIN_ZIP_RE = re.compile(r"\b(?:PIN|ZIP|Postal(?:\s+Code)?)\s*[:#-]?\s*\d{5,6}\b", re.IGNORECASE)


def redact_pii_for_cloud(text: str) -> Tuple[str, Dict[str, Any]]:
    """
    Replaces direct identifiers (email, phone, URLs, postal codes) with indexed
    placeholders so external LLM scanners evaluate skills without leaking identity.
    """
    source = text or ""
    counts = {"emails": 0, "phones": 0, "links": 0, "postal_codes": 0}

    def _sub_factory(bucket: str, label: str):
        def _repl(_match):
            counts[bucket] += 1
            return f"[REDACTED_{label}_{counts[bucket]}]"
        return _repl

    redacted = _EMAIL_RE.sub(_sub_factory("emails", "EMAIL"), source)
    redacted = _URL_RE.sub(_sub_factory("links", "LINK"), redacted)
    redacted = _PHONE_RE.sub(_sub_factory("phones", "PHONE"), redacted)
    redacted = _PIN_ZIP_RE.sub(_sub_factory("postal_codes", "POSTAL"), redacted)

    total_redacted = sum(counts.values())
    meta = {
        "masked": True,
        "counts": counts,
        "total_redacted": total_redacted,
        "redacted_preview": redacted[:600],
    }
    return redacted, meta
