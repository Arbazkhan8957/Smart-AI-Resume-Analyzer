"""
Live Real Job Listings Aggregator (Remotive + Arbeitnow public feeds).

Fetches live open engineering/data/product positions, strips HTML safely,
deduplicates across sources, and computes real resume-vs-JD skill overlap.
"""

import html
import logging
import re
import threading
import time
from typing import Any, Dict, List
import requests

from .job_recommender import score_jd_against_resume

logger = logging.getLogger(__name__)

_CACHE_LOCK = threading.Lock()
_FEED_CACHE: Dict[str, Any] = {}
_CACHE_TTL_SECONDS = 300


def _clean_html(raw: str) -> str:
    if not raw:
        return ""
    text = re.sub(r"<[^>]+>", " ", str(raw))
    text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def _fetch_remotive(search_query: str = "") -> tuple[List[Dict[str, Any]], str | None]:
    params = {"limit": 30}
    if search_query:
        params["search"] = search_query
    try:
        resp = requests.get(
            "https://remotive.com/api/remote-jobs",
            params=params,
            timeout=6,
            headers={"User-Agent": "SmartAIResumeAnalyzer/2.0"},
        )
        resp.raise_for_status()
        data = resp.json()
        items = []
        for raw in (data.get("jobs") or [])[:30]:
            desc = _clean_html(raw.get("description", ""))
            tags = [str(t).strip() for t in (raw.get("tags") or []) if str(t).strip()]
            items.append({
                "id": f"remotive_{raw.get('id', '')}",
                "title": (raw.get("title") or "").strip(),
                "company": (raw.get("company_name") or "").strip(),
                "location": (raw.get("candidate_required_location") or "Remote").strip(),
                "remote": True,
                "job_type": (raw.get("job_type") or "full_time").replace("_", " ").title(),
                "salary": (raw.get("salary") or "").strip(),
                "tags": tags[:8],
                "url": (raw.get("url") or "").strip(),
                "source": "Remotive",
                "published_at": (raw.get("publication_date") or "")[:10],
                "description": desc,
                "snippet": desc[:260] + ("..." if len(desc) > 260 else ""),
            })
        return items, None
    except Exception as exc:
        logger.warning("Remotive live jobs fetch failed: %s", exc)
        return [], f"Remotive unavailable: {exc}"


def _fetch_arbeitnow() -> tuple[List[Dict[str, Any]], str | None]:
    try:
        resp = requests.get(
            "https://www.arbeitnow.com/api/job-board-api",
            timeout=6,
            headers={"User-Agent": "SmartAIResumeAnalyzer/2.0"},
        )
        resp.raise_for_status()
        data = resp.json()
        items = []
        for idx, raw in enumerate((data.get("data") or [])[:35]):
            desc = _clean_html(raw.get("description", ""))
            tags = [str(t).strip() for t in (raw.get("tags") or []) if str(t).strip()]
            items.append({
                "id": f"arbeitnow_{raw.get('slug') or idx}",
                "title": (raw.get("title") or "").strip(),
                "company": (raw.get("company_name") or "").strip(),
                "location": (raw.get("location") or ("Remote" if raw.get("remote") else "Hybrid")).strip(),
                "remote": bool(raw.get("remote", False)),
                "job_type": ", ".join(raw.get("job_types") or []) or "Full Time",
                "salary": "",
                "tags": tags[:8],
                "url": (raw.get("url") or "").strip(),
                "source": "Arbeitnow",
                "published_at": str(raw.get("created_at") or "")[:10],
                "description": desc,
                "snippet": desc[:260] + ("..." if len(desc) > 260 else ""),
            })
        return items, None
    except Exception as exc:
        logger.warning("Arbeitnow live jobs fetch failed: %s", exc)
        return [], f"Arbeitnow unavailable: {exc}"


def fetch_live_jobs(
    query: str = "",
    location: str = "",
    remote_only: bool = False,
    resume_text: str = "",
    limit: int = 18,
) -> Dict[str, Any]:
    """
    Aggregates live job listings across Remotive + Arbeitnow, caches briefly,
    filters + deduplicates, and optionally ranks by live resume match %.
    """
    clean_query = (query or "").strip()
    cache_key = clean_query.lower() or "__all__"
    now = time.time()

    with _CACHE_LOCK:
        cached = _FEED_CACHE.get(cache_key)
        if cached and (now - cached["ts"]) < _CACHE_TTL_SECONDS:
            raw_jobs = list(cached["jobs"])
            warnings = list(cached["warnings"])
        else:
            raw_jobs = None
            warnings = []

    if raw_jobs is None:
        rem_jobs, rem_err = _fetch_remotive(clean_query)
        arb_jobs, arb_err = _fetch_arbeitnow()
        warnings = [w for w in (rem_err, arb_err) if w]

        merged: List[Dict[str, Any]] = []
        seen_keys: set[tuple[str, str]] = set()
        for item in rem_jobs + arb_jobs:
            title = item.get("title", "")
            comp = item.get("company", "")
            if not title or not comp:
                continue
            dedup_key = (re.sub(r"\s+", " ", title.lower()), re.sub(r"\s+", " ", comp.lower()))
            if dedup_key in seen_keys:
                continue
            seen_keys.add(dedup_key)
            merged.append(item)

        raw_jobs = merged
        if raw_jobs:
            with _CACHE_LOCK:
                if len(_FEED_CACHE) > 20:
                    _FEED_CACHE.clear()
                _FEED_CACHE[cache_key] = {"ts": now, "jobs": raw_jobs, "warnings": warnings}

    q_tokens = [t for t in re.split(r"\s+", clean_query.lower()) if len(t) > 1]
    loc_lower = (location or "").strip().lower()
    filtered: List[Dict[str, Any]] = []

    for job in raw_jobs:
        if remote_only and not job.get("remote"):
            continue
        if loc_lower and loc_lower not in ("all", "any") and loc_lower not in job.get("location", "").lower():
            # Keep Worldwide / Anywhere remote jobs when searching specific locations if remote isn't excluded
            if not (job.get("remote") and any(w in job.get("location", "").lower() for w in ("worldwide", "anywhere", "remote"))):
                continue
        if q_tokens:
            hay = f"{job.get('title', '')} {' '.join(job.get('tags', []))} {job.get('description', '')[:450]}".lower()
            if not any(tok in hay for tok in q_tokens):
                continue

        entry = dict(job)
        if resume_text and resume_text.strip():
            jd_blob = f"{job.get('title', '')} {' '.join(job.get('tags', []))} {job.get('description', '')}"
            fit = score_jd_against_resume(jd_blob, resume_text, target_role=job.get("title", ""))
            entry["match_score"] = fit["match_score"]
            entry["verdict"] = fit["verdict"]
            entry["matched_skills"] = fit["matched_skills"][:6]
            entry["missing_skills"] = fit["missing_skills"][:6]
        else:
            entry["match_score"] = None
            entry["matched_skills"] = []
            entry["missing_skills"] = job.get("tags", [])[:5]
        filtered.append(entry)

    if resume_text and resume_text.strip():
        filtered.sort(key=lambda x: (x.get("match_score") or 0.0), reverse=True)

    return {
        "jobs": filtered[:limit],
        "total_found": len(filtered),
        "sources": sorted(list({j.get("source") for j in filtered if j.get("source")})),
        "warnings": warnings,
    }
