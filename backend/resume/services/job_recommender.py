"""
Job Role Recommendation Engine based on TF-IDF Cosine Similarity.

Ranks job roles from backend/resume/data/job_roles.py against an uploaded resume or resume text.
Provides explainable matching: top matching keywords and missing skills.
"""

import re
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from resume.data.job_roles import JOB_ROLES


def _normalize_text(text: str) -> str:
    if not text:
        return ""
    text = text.lower()
    text = re.sub(r"[^\w\s\+\#]", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def build_role_corpus() -> list[dict]:
    """
    Constructs searchable textual profiles for all job roles in job_roles.py.
    """
    profiles = []
    for category_name, roles in JOB_ROLES.items():
        for role_name, details in roles.items():
            req_skills = details.get("required_skills", [])
            desc = details.get("description", "")
            rec = details.get("recommended_skills", {})
            tech_rec = rec.get("technical", []) if isinstance(rec, dict) else []
            soft_rec = rec.get("soft", []) if isinstance(rec, dict) else []

            # All skills list
            all_skills = list(set(req_skills + tech_rec + soft_rec))

            # Rich text combining title, category, description, and skills
            text_tokens = [
                role_name,
                category_name,
                desc,
                " ".join(req_skills),
                " ".join(tech_rec),
                " ".join(soft_rec),
            ]
            full_text = " ".join([t for t in text_tokens if t])

            profiles.append({
                "role": role_name,
                "category": category_name,
                "description": desc,
                "required_skills": req_skills,
                "all_skills": all_skills,
                "full_text": _normalize_text(full_text),
            })
    return profiles


_CORPUS_CACHE = None

_ROLE_TO_FL_TRACK = {
    "Frontend Developer": "Frontend Developer",
    "UI Designer": "Frontend Developer",
    "UX Designer": "Frontend Developer",
    "Backend Developer": "Software Engineer",
    "Full Stack Developer": "Software Engineer",
    "Mobile App Developer": "Software Engineer",
    "Game Developer": "Software Engineer",
    "Data Scientist": "Data Scientist",
    "Data Analyst": "Data Scientist",
    "Machine Learning Engineer": "Data Scientist",
    "Cloud Architect": "DevOps Engineer",
    "DevOps Engineer": "DevOps Engineer",
    "Site Reliability Engineer": "DevOps Engineer",
    "Security Analyst": "DevOps Engineer",
    "Penetration Tester": "DevOps Engineer",
    "Project Manager": "HR Specialist",
    "Product Manager": "HR Specialist",
}

_CATEGORY_TO_FL_TRACK = {
    "Software Development and Engineering": "Software Engineer",
    "Data Science and Analytics": "Data Scientist",
    "Cloud Computing and DevOps": "DevOps Engineer",
    "Cybersecurity": "DevOps Engineer",
    "UI/UX Design": "Frontend Developer",
    "Project Management": "HR Specialist",
}


def map_role_to_fl_track(role_name: str, category_name: str = "") -> str:
    """Maps a taxonomy role/category to its corresponding SkillMatch-FL track."""
    if role_name in _ROLE_TO_FL_TRACK:
        return _ROLE_TO_FL_TRACK[role_name]
    if category_name in _CATEGORY_TO_FL_TRACK:
        return _CATEGORY_TO_FL_TRACK[category_name]
    lower = f"{role_name} {category_name}".lower()
    if any(k in lower for k in ("data", "ml", "ai", "scientist", "analyst")):
        return "Data Scientist"
    if any(k in lower for k in ("frontend", "ui", "ux", "react")):
        return "Frontend Developer"
    if any(k in lower for k in ("devops", "cloud", "sre", "security")):
        return "DevOps Engineer"
    if any(k in lower for k in ("hr", "human", "recruit", "manager")):
        return "HR Specialist"
    return "Software Engineer"


def _get_cached_role_tfidf():
    global _CORPUS_CACHE
    if _CORPUS_CACHE is None:
        profiles = build_role_corpus()
        role_texts = [p["full_text"] for p in profiles]
        vectorizer = TfidfVectorizer(
            stop_words="english",
            lowercase=True,
            ngram_range=(1, 2),
            max_features=5000,
        )
        role_vectors = vectorizer.fit_transform(role_texts)
        _CORPUS_CACHE = (profiles, vectorizer, role_vectors)
    return _CORPUS_CACHE


def recommend_roles_for_resume(
    resume_text: str,
    top_n: int = 6,
    fl_prediction: dict = None,
) -> list[dict]:
    """
    Computes Hybrid SkillMatch-FL + TF-IDF Cosine Similarity ranking between a resume
    and cached job role profiles. Falls back cleanly to TF-IDF when FL weights are omitted.
    """
    cleaned_resume = _normalize_text(resume_text)
    if not cleaned_resume:
        return []

    fl_prob_map = {}
    if isinstance(fl_prediction, dict):
        prob_list = fl_prediction.get("all_probabilities") or fl_prediction.get("predictions") or []
        for entry in prob_list:
            r_name = entry.get("role")
            if r_name:
                fl_prob_map[r_name] = float(entry.get("confidence", 0.0))

    has_fl = bool(fl_prob_map)
    profiles, vectorizer, role_vectors = _get_cached_role_tfidf()
    resume_vector = vectorizer.transform([cleaned_resume])

    # Cosine similarities: shape (1, num_roles)
    similarities = cosine_similarity(resume_vector, role_vectors)[0]
    resume_words = set(cleaned_resume.split())

    ranked_results = []
    for idx, profile in enumerate(profiles):
        sim = float(similarities[idx])
        tfidf_score = round(sim * 100.0, 1)
        fl_track = map_role_to_fl_track(profile["role"], profile["category"])
        fl_confidence = round(fl_prob_map.get(fl_track, 0.0), 1) if has_fl else None

        if has_fl:
            # Blend TF-IDF skill specificity (65%) with trained FL domain confidence (35%)
            match_score = round(0.65 * tfidf_score + 0.35 * fl_confidence, 1)
        else:
            match_score = tfidf_score

        # Identify matching and missing skills
        matching_keywords = []
        missing_keywords = []

        for skill in profile["all_skills"]:
            skill_clean = _normalize_text(skill)
            if skill_clean in cleaned_resume or all(w in resume_words for w in skill_clean.split()):
                matching_keywords.append(skill)
            else:
                missing_keywords.append(skill)

        ranked_results.append({
            "role": profile["role"],
            "category": profile["category"],
            "description": profile["description"],
            "match_score": match_score,
            "tfidf_score": tfidf_score,
            "fl_track": fl_track,
            "fl_confidence": fl_confidence,
            "ranking_engine": "Hybrid (SkillMatch-FL + TF-IDF)" if has_fl else "TF-IDF Cosine",
            "required_skills": profile["required_skills"],
            "matching_keywords": matching_keywords[:8],
            "missing_keywords": missing_keywords[:8],
        })

    # Sort descending by hybrid match score (tie-break by TF-IDF score)
    ranked_results.sort(key=lambda x: (x["match_score"], x["tfidf_score"]), reverse=True)
    return ranked_results[:top_n]


def score_jd_against_resume(
    job_description: str,
    resume_text: str,
    target_role: str = "",
) -> dict:
    """
    Shared JD-vs-Resume evaluator used by both JobJDFitView and LiveJobFeed.
    Extracts structured stack & role benchmark keywords from a JD and scores overlap.
    """
    from .resume_analyzer import ResumeAnalyzer

    analyzer = ResumeAnalyzer()
    jd_skill_dict = analyzer.extract_skills(job_description or "")
    jd_keywords: list[str] = []
    seen_lower: set[str] = set()

    def _add_kw(val):
        clean = str(val).strip()
        low = clean.lower()
        if clean and len(clean) > 1 and low not in seen_lower:
            seen_lower.add(low)
            jd_keywords.append(clean)

    if isinstance(jd_skill_dict, dict):
        for vals in jd_skill_dict.values():
            if isinstance(vals, list):
                for v in vals:
                    _add_kw(v)

    jd_lower = (job_description or "").lower()
    for roles_dict in JOB_ROLES.values():
        for r_name, r_info in (roles_dict or {}).items():
            role_match = bool(target_role and (target_role.lower() in r_name.lower() or r_name.lower() in target_role.lower()))
            if role_match or r_name.lower() in jd_lower:
                for req_sk in r_info.get("required_skills", []):
                    if req_sk.lower() in jd_lower or role_match:
                        _add_kw(req_sk)

    if not jd_keywords:
        tokens = re.findall(r'\b[A-Za-z][A-Za-z0-9+#\.-]{2,20}\b', job_description or "")
        stopwords = {
            "and", "the", "with", "for", "you", "your", "our", "will", "work",
            "team", "years", "experience", "strong", "skills", "required", "looking", "role",
        }
        for tok in tokens:
            if tok.lower() not in stopwords and tok[0].isupper():
                _add_kw(tok)
                if len(jd_keywords) >= 12:
                    break

    match_score, matched_skills, missing_skills = analyzer.calculate_keyword_match(resume_text or "", jd_keywords)
    score_val = round(float(match_score), 1)
    if score_val >= 75:
        verdict = "Strong Apply"
    elif score_val >= 50:
        verdict = "Tune 2-3 Keywords First"
    else:
        verdict = "Needs Tailoring Before Apply"

    action_tips = []
    if missing_skills:
        action_tips.append(
            f"Weave {', '.join(missing_skills[:4])} naturally into your Summary and Project bullets if you have hands-on experience."
        )
    if not re.search(r'\b\d+%|\b\d+x|\b\d+\s*(users|ms|requests|hours)', resume_text or "", re.IGNORECASE):
        action_tips.append("Add 1-2 measurable impact numbers (%, latency ms, user scale) aligned to the responsibilities in this JD.")
    if not missing_skills and score_val >= 75:
        action_tips.append("Your skill coverage aligns closely with this JD — ready to apply and prepare role interview questions.")

    return {
        "match_score": score_val,
        "verdict": verdict,
        "jd_keywords_detected": jd_keywords,
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "action_tips": action_tips,
    }
