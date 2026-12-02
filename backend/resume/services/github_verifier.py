"""
Real GitHub Portfolio & Stack Verification Service.

Extracts a candidate's GitHub username from profile URLs or text, queries
GitHub's public REST API, and verifies claimed resume skills against actual
repositories, programming languages, topics, and recent activity.
"""

import logging
import re
import threading
import time
from typing import Any, Dict, List
import requests

logger = logging.getLogger(__name__)

_GH_CACHE_LOCK = threading.Lock()
_GH_CACHE: Dict[str, Any] = {}
_GH_TTL_SECONDS = 600

_RESERVED_GH_PATHS = {
    "features", "explore", "topics", "collections", "events", "sponsors",
    "login", "signup", "pricing", "enterprise", "about", "settings", "orgs",
}

_LANGUAGE_ALIASES = {
    "python": ["python", "django", "flask", "fastapi", "pytorch", "pandas", "numpy", "scikit-learn"],
    "javascript": ["javascript", "js", "react", "node", "nodejs", "node.js", "next.js", "express", "vue", "angular"],
    "typescript": ["typescript", "ts", "react", "next.js", "angular", "nestjs"],
    "java": ["java", "spring", "spring boot"],
    "c++": ["c++", "cpp"],
    "c#": ["c#", ".net", "dotnet", "unity"],
    "go": ["go", "golang"],
    "html": ["html", "html5", "css", "css3", "tailwind", "tailwind css"],
    "css": ["css", "css3", "tailwind", "tailwind css", "sass", "scss"],
    "shell": ["bash", "linux", "shell", "ci/cd", "devops"],
    "dockerfile": ["docker", "kubernetes", "k8s", "devops"],
    "hcl": ["terraform", "iac", "aws", "cloud"],
    "jupyter notebook": ["machine learning", "deep learning", "data science", "python", "pandas", "nlp"],
}


def extract_github_username(raw_input: str) -> str:
    val = (raw_input or "").strip()
    if not val:
        return ""
    match = re.search(r"(?:https?://)?(?:www\.)?github\.com/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))", val, re.IGNORECASE)
    if match:
        cand = match.group(1).strip()
        return "" if cand.lower() in _RESERVED_GH_PATHS else cand
    if re.fullmatch(r"[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})", val) and val.lower() not in _RESERVED_GH_PATHS:
        return val
    return ""


def verify_github_profile(
    github_input: str,
    claimed_skills: List[str] | None = None,
) -> Dict[str, Any]:
    username = extract_github_username(github_input)
    if not username:
        return {
            "verified": False,
            "error": "Could not extract a valid GitHub username or URL (e.g. https://github.com/username).",
        }

    now = time.time()
    cache_key = username.lower()
    with _GH_CACHE_LOCK:
        cached = _GH_CACHE.get(cache_key)
        if cached and (now - cached["ts"]) < _GH_TTL_SECONDS:
            profile = cached["profile"]
            repos = cached["repos"]
        else:
            profile = None
            repos = None

    if profile is None:
        headers = {
            "Accept": "application/vnd.github+json",
            "User-Agent": "SmartAIResumeAnalyzer/2.0",
        }
        try:
            u_resp = requests.get(f"https://api.github.com/users/{username}", headers=headers, timeout=6)
            if u_resp.status_code == 404:
                return {"verified": False, "username": username, "error": f"GitHub user '{username}' was not found."}
            if u_resp.status_code == 403:
                return {"verified": False, "username": username, "error": "GitHub API rate limit reached temporarily. Please try again in a minute."}
            u_resp.raise_for_status()
            profile = u_resp.json()

            r_resp = requests.get(
                f"https://api.github.com/users/{username}/repos",
                params={"sort": "updated", "per_page": 30},
                headers=headers,
                timeout=6,
            )
            r_resp.raise_for_status()
            repos = r_resp.json() if isinstance(r_resp.json(), list) else []

            with _GH_CACHE_LOCK:
                if len(_GH_CACHE) > 40:
                    _GH_CACHE.clear()
                _GH_CACHE[cache_key] = {"ts": now, "profile": profile, "repos": repos}
        except requests.RequestException as exc:
            logger.warning("GitHub API verify failed for %s: %s", username, exc)
            return {"verified": False, "username": username, "error": f"GitHub network lookup failed: {exc}"}

    lang_counts: Dict[str, int] = {}
    evidence_tokens: set[str] = set()
    total_stars = 0
    non_fork_repos = [r for r in repos if not r.get("fork")]

    for repo in repos:
        total_stars += int(repo.get("stargazers_count") or 0)
        lang = (repo.get("language") or "").strip()
        if lang:
            lang_counts[lang] = lang_counts.get(lang, 0) + 1
            lang_l = lang.lower()
            evidence_tokens.add(lang_l)
            for alias in _LANGUAGE_ALIASES.get(lang_l, []):
                evidence_tokens.add(alias.lower())

        for topic in repo.get("topics") or []:
            evidence_tokens.add(str(topic).strip().lower())

        name_desc = f"{repo.get('name', '')} {repo.get('description', '')}".lower()
        for kw in (
            "react", "django", "flask", "fastapi", "docker", "kubernetes", "aws",
            "postgresql", "mysql", "mongodb", "redis", "tailwind", "nextjs", "next.js",
            "pytorch", "tensorflow", "xgboost", "scikit-learn", "ml", "nlp", "api", "graphql",
        ):
            if kw in name_desc:
                evidence_tokens.add(kw)

    top_languages = [
        {"language": lang, "repo_count": cnt}
        for lang, cnt in sorted(lang_counts.items(), key=lambda x: x[1], reverse=True)[:8]
    ]

    top_repos = [
        {
            "name": r.get("name"),
            "description": (r.get("description") or "")[:140],
            "language": r.get("language") or "Mixed",
            "stars": int(r.get("stargazers_count") or 0),
            "forks": int(r.get("forks_count") or 0),
            "url": r.get("html_url"),
            "updated_at": (r.get("updated_at") or "")[:10],
        }
        for r in sorted(non_fork_repos or repos, key=lambda x: (x.get("stargazers_count") or 0, x.get("updated_at") or ""), reverse=True)[:5]
    ]

    clean_claimed = [str(s).strip() for s in (claimed_skills or []) if str(s).strip()]
    verified_skills: List[str] = []
    unverified_skills: List[str] = []
    for sk in clean_claimed:
        sk_l = sk.lower()
        matched = sk_l in evidence_tokens or any(tok in sk_l or sk_l in tok for tok in evidence_tokens if len(tok) > 2)
        if matched:
            verified_skills.append(sk)
        else:
            unverified_skills.append(sk)

    verification_score = (
        round((len(verified_skills) / len(clean_claimed)) * 100.0, 1)
        if clean_claimed
        else (min(100.0, len(non_fork_repos) * 15.0 + len(top_languages) * 10.0))
    )

    return {
        "verified": True,
        "username": profile.get("login") or username,
        "name": profile.get("name") or profile.get("login") or username,
        "avatar_url": profile.get("avatar_url"),
        "profile_url": profile.get("html_url") or f"https://github.com/{username}",
        "bio": profile.get("bio") or "",
        "public_repos": int(profile.get("public_repos") or len(repos)),
        "followers": int(profile.get("followers") or 0),
        "total_stars": total_stars,
        "top_languages": top_languages,
        "top_repos": top_repos,
        "verified_skills": verified_skills,
        "unverified_skills": unverified_skills[:12],
        "discovered_stack": sorted(list({item["language"] for item in top_languages} | {t for t in evidence_tokens if len(t) > 1}))[:14],
        "verification_score": verification_score,
    }
