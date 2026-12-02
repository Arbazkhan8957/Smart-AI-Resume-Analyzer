# API Reference Specification

The Smart AI Resume Analyzer exposes a RESTful API organized into functional domains. All endpoints are prefixed with `/api/`.

---

## 1. Authentication & Session

| Endpoint | Method | Auth Required | Description | Request Body | Response |
|---|---|---|---|---|---|
| `/api/auth/csrf/` | GET | No | Retrieves CSRF cookie token. | None | `{"detail": "CSRF cookie set"}` |
| `/api/auth/login/` | POST | No | Authenticates user and initiates session. | `{"email": "...", "password": "..."}` | `{"user": {"email": "...", "is_staff": ...}}` |
| `/api/auth/logout/` | POST | Yes | Terminates user session. | None | `{"detail": "Logged out successfully"}` |
| `/api/auth/me/` | GET | Yes | Retrieves authenticated user profile. | None | `{"email": "...", "is_staff": ...}` |
| `/api/auth/register/` | POST | No | Registers standard user. Any `is_staff` or `is_superuser` fields in payload are rejected/ignored. | `{"email": "...", "password": "...", "first_name": "..."}` | `{"user": {"email": "...", "is_staff": false}}` |
| `/api/auth/forgot-password/` | POST | No | Sends 6-digit verification code. Rate-limited per IP and email. Returns generic success response. | `{"email": "..."}` | `{"detail": "If the email is registered, a 6-digit code has been sent."}` |
| `/api/auth/verify-code/` | POST | No | Validates 6-digit code. Max 5 failed attempts before code is permanently invalidated. | `{"email": "...", "code": "123456"}` | `{"valid": true}` |
| `/api/auth/reset-password/` | POST | No | Resets password after verifying active code. | `{"email": "...", "code": "123456", "new_password": "..."}` | `{"detail": "Password reset successful"}` |

---

## 2. Resume Analyzers

| Endpoint | Method | Auth Required | Description | Request Payload | Response |
|---|---|---|---|---|---|
| `/api/resume/analyze/` | POST | Optional | Rule-based ATS analysis with section subscoring, document type detection, and course recommendations. | `multipart/form-data`: `resume` (PDF/DOCX <= 5MB), `job_role` | `{"overall_score": 85, "sub_scores": {...}, "missing_skills": [...], "courses": [...]}` |
| `/api/ai/analyze/` | POST | Optional | Google Gemini semantic evaluation with `<RESUME_TEXT>` prompt injection shielding. | `multipart/form-data`: `resume`, `job_role`, `custom_job_desc` | `{"resume_score": 88, "ats_score": 82, "strengths": [...], "weaknesses": [...]}` |
| `/api/ai/download-pdf/` | POST | Optional | Generates branded PDF analytical report via ReportLab. | JSON analysis payload, `candidate_name`, `job_role` | Binary PDF stream (`application/pdf`) |
| `/api/ai/stats/` | GET | Admin | AI analyzer usage metrics, daily trend, model distribution. | None | `{"total_analyses": 45, "avg_score": 79.2, ...}` |

---

## 3. Resume Builder

| Endpoint | Method | Auth Required | Description | Request Payload | Response |
|---|---|---|---|---|---|
| `/api/builder/generate/` | POST | Optional | Generates styled DOCX document from structured JSON data across 4 selectable styles (`modern`, `professional`, `minimal`, `creative`). | `{"template_style": "modern", "personal_info": {...}, "experience": [...], "education": [...], "skills": [...]}` | Binary DOCX stream (`application/vnd.openxmlformats-officedocument.wordprocessingml.document`) |

---

## 4. Career Acceleration Suite

| Endpoint | Method | Auth Required | Description | Request Payload | Response |
|---|---|---|---|---|---|
| `/api/career/gap-analysis/` | POST | Optional | Priority-ranked skill gaps (high, medium, nice-to-have) and quantifiable metric audits. | `{"resume_text": "...", "job_role": "...", "skills": [...]}` | `{"health_score": 78, "missing_skills": {...}, "quantifiable_metrics": {...}}` |
| `/api/career/coding-fundamentals/` | POST | Optional | Curated domain curriculum tracks and challenges. | `{"job_role": "...", "missing_skills": [...], "target_skills": [...]}` | `{"tracks": [...], "recommended_projects": [...]}` |
| `/api/career/interview-prep/` | POST | Optional | Gemini-generated technical and behavioral questions for the specified role. | `{"job_role": "...", "experience_level": "Mid"}` | `{"technical": [...], "behavioral": [...]}` |
| `/api/career/interview-evaluate/` | POST | Optional | Evaluates candidate answer against scoring rubric (0-100) with detailed feedback. | `{"question": "...", "answer": "...", "job_role": "..."}` | `{"score": 85, "strengths": [...], "improvement_areas": [...]}` |
| `/api/career/coach-chat/` | POST | Optional | Conversational AI career coach. | `{"message": "...", "history": [...]}` | `{"reply": "..."}` |
| `/api/career/bullet-enhance/` | POST | Optional | Rewrites bullet points to include strong action verbs and quantifiable metrics. | `{"bullet_text": "..."}` | `{"enhanced_bullet": "..."}` |

---

## 5. SkillMatch-FL: Federated Learning

| Endpoint | Method | Auth Required | Description | Request Payload | Response |
|---|---|---|---|---|---|
| `/api/fl/runs/` | GET | Admin | Lists all historical FL experiment runs and their hyperparameters. | None | `[{"run_id": "...", "mode": "fedavg", "final_accuracy": 0.88, ...}]` |
| `/api/fl/runs/<pk>/` | GET | Admin | Detailed round-by-round convergence metrics (train/test loss, accuracy, macro F1). | None | `{"run": {...}, "metrics": [{"round_num": 1, "test_accuracy": 0.62}, ...]}` |
| `/api/fl/predict/` | POST | Optional | Infers resume career category using the latest global FL model. | `{"text": "..."}` | `{"category": "Software Development and Engineering", "confidence": 0.94}` |
| `/api/fl/train/` | POST | Admin | Triggers a simulated FL training run in the background. | `{"mode": "fedavg_dp", "rounds": 5, "epochs": 2, "alpha": 0.5, "noise_multiplier": 0.5}` | `{"status": "started", "run_id": "..."}` |
| `/api/jobs/recommend/` | POST | Optional | Combines FL category prediction with live job board search parameters. | `{"resume_text": "...", "location": "..."}` | `{"predicted_field": "...", "recommendations": [...]}` |

---

## 6. Jobs, Companies & Market Insights

| Endpoint | Method | Auth Required | Description | Query Parameters | Response |
|---|---|---|---|---|---|
| `/api/job-roles/` | GET | No | Available job roles and skill profiles. | None | `[{"role": "Python Developer", "skills": [...]}, ...]` |
| `/api/courses/` | GET | No | Curated certification courses per role. | `?role=...` | `[{"name": "...", "url": "..."}, ...]` |
| `/api/videos/` | GET | No | Curated YouTube interview & resume tips. | None | `[{"title": "...", "url": "..."}, ...]` |
| `/api/companies/` | GET | No | Featured tech employers and career links. | None | `[{"name": "Google", "url": "..."}, ...]` |
| `/api/jobs/portal-search/` | GET | No | Formulated search URLs for 7 major portals. | `?role=...&location=...` | `{"linkedin": "...", "naukri": "...", ...}` |

---

## 7. Dashboard, Analytics & Feedback

| Endpoint | Method | Auth Required | Description | Request / Query | Response |
|---|---|---|---|---|---|
| `/api/dashboard/metrics/` | GET | No | High-level aggregate KPIs (Total Resumes, Avg ATS Score, etc.). | None | `{"total_resumes": 120, "avg_ats_score": 78.4, ...}` |
| `/api/dashboard/charts/` | GET | No | Time-series and categorical chart data. | None | `{"weekly_trend": {...}, "skill_distribution": {...}}` |
| `/api/dashboard/insights/` | GET | No | Automated analytical insights and highlights. | None | `[{"key": "top_category", "title": "..."}, ...]` |
| `/api/dashboard/export/` | GET | Admin | Bulk data export in Excel, CSV, or JSON. | `?format=xlsx\|csv\|json` | Binary or text stream |
| `/api/feedback/` | POST | Optional | Submits user feedback. | `{"rating": 5, "usability_score": 5, "feature_satisfaction": 5}` | `{"status": "created"}` |
| `/api/feedback/stats/` | GET | No | Public aggregate feedback statistics. | None | `{"total_responses": 34, "avg_rating": 4.8}` |
| `/api/health/` | GET | No | System liveness probe. | None | `{"status": "healthy"}` |
