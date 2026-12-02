import logging
import os
from typing import Optional, Tuple

logger = logging.getLogger(__name__)

PLACEHOLDER_API_KEYS = ("", "your-gemini-api-key-here", "your-api-key-here")

# Ordered from fastest current GA/lite model for new keys to stable aliases
DEFAULT_GEMINI_MODELS: Tuple[str, ...] = (
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-flash-lite-latest",
    "gemini-flash-latest",
)


def get_gemini_api_key(override: Optional[str] = None) -> str:
    raw = override if override is not None else (os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY") or "")
    return str(raw).strip()


def is_gemini_configured(override: Optional[str] = None) -> bool:
    key = get_gemini_api_key(override)
    return bool(key and key not in PLACEHOLDER_API_KEYS)


def get_candidate_gemini_models() -> Tuple[str, ...]:
    env_model = (os.getenv("GEMINI_MODEL") or "").strip()
    ordered = []
    if env_model:
        ordered.append(env_model)
    for m in DEFAULT_GEMINI_MODELS:
        if m not in ordered:
            ordered.append(m)
    return tuple(ordered)


def get_primary_gemini_model_name() -> str:
    return get_candidate_gemini_models()[0]


class FallbackGeminiModel:
    """
    Wrapper around google.generativeai.GenerativeModel that automatically falls back
    through current Gemini models if a configured model returns 404 / unavailable.
    """

    def __init__(self, api_key: str):
        self.api_key = api_key
        self.active_model_name = get_primary_gemini_model_name()

    def generate_content(self, prompt, **kwargs):
        import google.generativeai as genai

        genai.configure(api_key=self.api_key)
        last_exc = None
        candidates = get_candidate_gemini_models()

        for idx, model_name in enumerate(candidates):
            try:
                model = genai.GenerativeModel(model_name)
                response = model.generate_content(prompt, **kwargs)
                self.active_model_name = model_name
                return response
            except Exception as exc:
                last_exc = exc
                msg = str(exc).lower()
                is_model_unavailable = (
                    "404" in msg
                    or "not found" in msg
                    or "no longer available" in msg
                    or "not supported for generatecontent" in msg
                )
                if is_model_unavailable and idx < len(candidates) - 1:
                    logger.warning("Gemini model '%s' unavailable (%s); trying fallback model.", model_name, exc)
                    continue
                raise

        if last_exc is not None:
            raise last_exc
        raise RuntimeError("No Gemini candidate models configured.")
