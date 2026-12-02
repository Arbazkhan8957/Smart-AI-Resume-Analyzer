"""Multi-resume batch parser & HR candidate ranking service."""

import csv
import io
import math
import re
from collections import Counter
from typing import Any, Dict, List

from resume.data.job_roles import JOB_ROLES
from resume.services.resume_analyzer import ResumeAnalyzer


def _tokenize(text: str) -> List[str]:
    return re.findall(r"[a-zA-Z0-9+#.-]{2,}", (text or "").lower())


def _cosine_text_similarity(text_a: str, text_b: str) -> float:
    c_a = Counter(_tokenize(text_a))
    c_b = Counter(_tokenize(text_b))
    if not c_a or not c_b:
        return 0.0
    common = set(c_a.keys()) & set(c_b.keys())
    num = sum(c_a[k] * c_b[k] for k in common)
    den = math.sqrt(sum(v * v for v in c_a.values())) * math.sqrt(sum(v * v for v in c_b.values()))
    return round((num / den) * 100.0, 1) if den > 0 else 0.0


def _resolve_required_skills(category: str, role: str, job_description: str) -> List[str]:
    if category in JOB_ROLES and role in JOB_ROLES[category]:
        return list(JOB_ROLES[category][role].get("required_skills", []))
    for _, roles in JOB_ROLES.items():
        if role in roles:
            return list(roles[role].get("required_skills", []))
    tokens = _tokenize(job_description)
    stop = {"the", "and", "with", "for", "that", "this", "from", "you", "will", "have", "are", "our"}
    return list(dict.fromkeys(t for t in tokens if t not in stop))[:14]


class BatchResumeRanker:
    """Evaluates and ranks up to 12 uploaded PDF/DOCX resumes against one JD/role."""

    def rank_files(
        self,
        files: List[Any],
        *,
        job_role: str = "Full Stack Developer",
        job_role_category: str = "",
        job_description: str = "",
    ) -> Dict[str, Any]:
        analyzer = ResumeAnalyzer()
        req_skills = _resolve_required_skills(job_role_category, job_role, job_description)
        jd_reference = (job_description or "").strip() or f"{job_role} {' '.join(req_skills)}"

        ranked: List[Dict[str, Any]] = []
        skipped: List[Dict[str, str]] = []

        for f_obj in files[:12]:
            fname = getattr(f_obj, "name", "resume.pdf")
            ext = fname.lower()
            try:
                text = analyzer.extract_text_from_pdf(f_obj) if ext.endswith(".pdf") else analyzer.extract_text_from_docx(f_obj)
            except Exception as exc:
                skipped.append({"filename": fname, "reason": str(exc)})
                continue

            if not text or not text.strip():
                skipped.append({"filename": fname, "reason": "Empty or unreadable document text"})
                continue

            res = analyzer.analyze_resume(text, req_skills)
            ats_score = float(res.get("ats_score", 0.0))
            jd_sim = _cosine_text_similarity(text, jd_reference)
            kw_score = float(res.get("keyword_match", {}).get("score", 0.0))
            composite = round((ats_score * 0.6) + (jd_sim * 0.4), 1)
            verdict = "Strong Shortlist" if composite >= 72 else ("Review" if composite >= 52 else "Weak Fit")

            ranked.append({
                "filename": fname,
                "candidate_name": res.get("name") or fname.rsplit(".", 1)[0],
                "email": res.get("email") or "",
                "composite_score": composite,
                "ats_score": round(ats_score, 1),
                "keyword_score": round(kw_score, 1),
                "jd_similarity": jd_sim,
                "matched_skills": res.get("keyword_match", {}).get("matched_skills", []),
                "missing_skills": res.get("keyword_match", {}).get("missing_skills", []),
                "verdict": verdict,
                "preview": text.strip()[:260],
            })

        ranked.sort(key=lambda item: (-item["composite_score"], -item["ats_score"]))
        for idx, item in enumerate(ranked, start=1):
            item["rank"] = idx

        return {
            "target_role": job_role,
            "total_uploaded": len(files),
            "ranked_count": len(ranked),
            "skipped": skipped,
            "candidates": ranked,
        }

    def export_csv(self, candidates: List[Dict[str, Any]]) -> str:
        output = io.StringIO()
        cols = ["rank", "candidate_name", "filename", "email", "composite_score", "ats_score", "keyword_score", "jd_similarity", "verdict", "matched_skills", "missing_skills"]
        writer = csv.DictWriter(output, fieldnames=cols)
        writer.writeheader()
        for c in candidates:
            row = dict(c)
            row["matched_skills"] = ", ".join(c.get("matched_skills") or [])
            row["missing_skills"] = ", ".join(c.get("missing_skills") or [])
            writer.writerow({k: row.get(k, "") for k in cols})
        return output.getvalue()

    def export_xlsx(self, candidates: List[Dict[str, Any]]) -> bytes:
        import xlsxwriter

        buf = io.BytesIO()
        wb = xlsxwriter.Workbook(buf, {"in_memory": True})
        ws = wb.add_worksheet("Ranked Candidates")
        hdr = wb.add_format({"bold": True, "bg_color": "#FCE5EB", "border": 1})
        cols = ["Rank", "Candidate", "File", "Email", "Composite %", "ATS %", "Keyword %", "JD Cosine %", "Verdict", "Matched Skills", "Missing Skills"]
        for c_idx, title in enumerate(cols):
            ws.write(0, c_idx, title, hdr)

        for r_idx, c in enumerate(candidates, start=1):
            vals = [
                c.get("rank", r_idx),
                c.get("candidate_name", ""),
                c.get("filename", ""),
                c.get("email", ""),
                c.get("composite_score", 0),
                c.get("ats_score", 0),
                c.get("keyword_score", 0),
                c.get("jd_similarity", 0),
                c.get("verdict", ""),
                ", ".join(c.get("matched_skills") or []),
                ", ".join(c.get("missing_skills") or []),
            ]
            for c_idx, val in enumerate(vals):
                ws.write(r_idx, c_idx, val)
        wb.close()
        buf.seek(0)
        return buf.getvalue()
