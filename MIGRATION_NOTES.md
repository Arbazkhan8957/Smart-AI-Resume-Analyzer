# Migration Notes: Smart AI Resume Analyzer (Streamlit -> React + Tailwind + Django REST)

This document records the exact transition of every file, business logic rule, formula, bug fix, and design decision from the original Streamlit application to the production-grade React + Tailwind CSS + Django REST Framework architecture.

---

## 1. File & Module Mapping Matrix

| Original Source File | Target Location | Migration Status & Notes |
|---|---|---|
| `app.py` | `frontend/src/App.jsx`, `frontend/src/pages/*`, `backend/resume/views.py` | Decomposed into modular React pages (Home, Analyzer, Builder, Dashboard, JobSearch, Feedback, About) and Django REST viewsets/API endpoints. |
| `ui_components.py` | `frontend/src/components/*` | Ported to reusable React components with Apple Design physical motion, micro-interactions, and glassmorphism. |
| `config/job_roles.py` | `backend/resume/data/job_roles.py` | **Copied verbatim**. 6 categories, 17 roles, full required & recommended skills, descriptions, and section definitions. |
| `config/courses.py` | `backend/resume/data/courses.py` | **Copied verbatim**. 85 role-specific courses (5 per role), 7 resume videos, 9 interview videos, helper query functions. |
| `jobs/suggestions.py` | `backend/resume/data/suggestions.py` | **Copied verbatim**. 55+ job title suggestions with icons, comprehensive location datasets (States, Cities, Work Modes). |
| `jobs/companies.py` | `backend/resume/data/companies.py` | **Copied verbatim**. 13 featured companies across 3 industry tiers (Tech Giants, Indian Tech, Global Corps), market insights datasets. |
| `jobs/job_portals.py` | `backend/resume/services/job_portals.py` | Ported verbatim. Exact URL templates for 7 portals (LinkedIn, Naukri, Foundit, FreshersWorld, TimesJobs, Instahyre, Indeed) with experience level parameters. |
| `jobs/linkedin_scraper.py` | `backend/resume/services/linkedin_scraper.py` | Ported as an asynchronous background worker task with status/progress polling (`/api/jobs/linkedin/<task_id>/`). |
| `jobs/webdriver_utils.py` | `backend/resume/services/webdriver_utils.py` | Chrome headless management, binary resolution, platform fallback order. |
| `utils/resume_analyzer.py` | `backend/resume/services/resume_analyzer.py` | Exact parsing algorithms: document type classification (resume, marksheet, certificate, id_card), keyword match %, section score (0-100), format deduction engine (100 baseline), regex contact extraction, and ATS score formula. |
| `utils/ai_resume_analyzer.py` | `backend/resume/services/ai_resume_analyzer.py` | Ported with Google Gemini (`gemini-2.5-flash`), exact system prompt, section parsers, score regex matchers, fallback rules. |
| `utils/resume_builder.py` | `backend/resume/services/resume_builder.py` | Ported DOCX generator using `python-docx` supporting Modern, Professional, Minimal, and Creative styling presets. |
| `dashboard/dashboard.py` | `backend/resume/services/dashboard_service.py` & `frontend/src/pages/Dashboard.jsx` | Ported analytics, KPI computations, week-over-week deltas, skill categorization CTE, Plotly visualizations. |
| `dashboard/components.py` | `backend/resume/services/dashboard_service.py` & `frontend/src/components/ui/MetricCard.jsx` | Streamlit metric helpers replaced by responsive React metric cards. |
| `dashboard/recruiter_panel.py` | `backend/resume/services/export_service.py` | Recruiter batch export functionality folded into clean DRF data export services. |
| `feedback/feedback.py` | `backend/resume/services/feedback_service.py` & `frontend/src/pages/Feedback.jsx` | Feedback submission, 1-5 slider scoring, database storage, aggregate KPI calculations. |
| `resume_analytics/analyzer.py` | `backend/resume/services/profile_score.py` | Ported as an optional standalone NLP endpoint `POST /api/profile-score/` using spaCy `en_core_web_sm` to preserve complete analytical functionality (Section 6.11). |
| `style/style.css` | `frontend/src/index.css` | 90KB of custom CSS, animated gradients, keyframes, scrollbar styling, card elevations integrated with Tailwind CSS v3. |
| `assets/logo.jpg` | `frontend/public/assets/logo.jpg` & `backend/static/resume/img/logo.jpg` | Copied asset. |
| `assets/sidebar_animation.json` | `frontend/public/assets/sidebar_animation.json` | Bundled local animation asset (supports inline SVG fallback & Lottie). |
| `utils/Admin.png` | `frontend/public/assets/Admin.png` | Copied asset. |
| `resume_data.db` | `backend/legacy_resume_data.db` | Retained for `python manage.py import_legacy`. |
| `feedback/feedback.db` | `backend/legacy_feedback.db` | Retained for `python manage.py import_legacy`. |
| `setup_chromedriver.py` | `backend/resume/management/commands/setup_chromedriver.py` | Ported as a standard Django management command. |

---

## 2. Bug Fixes & Architectural Enhancements (Section 19)

1. **Score Display Multiplier (Bug 19.1)**:
   - *Original*: In admin and dashboard views, scores that were already stored on a 0–100 scale were multiplied by 100 before rendering with a `%` sign, displaying erroneous values like `8500%`.
   - *Fix*: Displayed as `N/100` or `N%` directly without redundant multiplication.
2. **Job Match Score Parsing (Bug 19.2)**:
   - *Original*: Custom job description match score was referenced in Streamlit UI conditionals but never parsed or set from Gemini's response.
   - *Fix*: Implemented regex extraction (`(\d{1,3})%` or `(\d{1,3})/100`) from the `## Job Match Analysis` section of Gemini's response and returned in the API payload.
3. **Analysis Trend Chart Real Data (Bug 19.3)**:
   - *Original*: Showed mock conceptual data with an advisory disclaimer.
   - *Fix*: Connected to real daily counts aggregated from `ai_analysis` over the last 7 days with zero-filled missing days.
4. **Admin Password Security (Bug 19.4)**:
   - *Original*: Plaintext comparison of hardcoded `admin123`.
   - *Fix*: Standard Django authentication with hashed passwords (PBKDF2), initial credentials seeded from `ADMIN_DEFAULT_PASSWORD` in `.env`.
5. **Dynamic Poppler Resolution (Bug 19.5)**:
   - *Original*: Hardcoded `C:\poppler\Library\bin`.
   - *Fix*: Reads `POPPLER_PATH` from `.env`, falling back cleanly to system `PATH`.
6. **Hardcoded Local Image Paths (Bug 19.6)**:
   - *Original*: Referenced developer personal directories (`c:/Users/shree/Downloads/...`).
   - *Fix*: Purely relative and bundled assets in `/assets/` and static directories.
7. **Client-Side Routing (Bug 19.7)**:
   - *Original*: Fragile string parsing hacks on navigation buttons (`"🔍 RESUME ANALYZER".lower()...`) and query string navigation (`?page=analyzer`).
   - *Fix*: Clean React Router v6 routes (`/`, `/analyzer`, `/builder`, `/dashboard`, `/jobs`, `/feedback`, `/about`) with deep link query parameter support (`/analyzer?tab=ai`).
8. **Builder Email Autofill Bug (Bug 19.8)**:
   - *Original*: Documented as a known bug in README due to uncontrolled Streamlit form state resets.
   - *Fix*: Fully controlled React state inputs for personal information, work experience, projects, education, and skills.
9. **Weekly Trend Axis Labels (Bug 19.9)**:
   - *Original*: Substring slicing of date strings (`[-3:]`) producing illegible labels.
   - *Fix*: Formatted weekday names (`Mon`, `Tue`, `Wed`, etc.).
10. **Dynamic Top Skills Insight (Bug 19.10)**:
    - *Original*: Hardcoded static string `"Python, Java, Express"`.
    - *Fix*: Dynamically computed top 3 skills with actual frequency counts extracted from submitted resumes.
11. **Deprecated Streamlit Re-run (Bug 19.11)**:
    - *Original*: `st.experimental_rerun()`.
    - *Fix*: Clean reactive state invalidation and data re-fetching.
12. **Dead Code Elimination (Bug 19.12)**:
    - *Original*: Redundant guard conditions in `job_search.py`, duplicate `about_section` declarations, duplicate CSS rule blocks.
    - *Fix*: Streamlined, maintainable single-source implementations.

---

## 3. Unused & Legacy Modules

The following source files from `Smart-AI-Resume-Analyzer-main.zip` were analyzed and classified:
- `utils/database.py`, `config/database.py`: Legacy custom SQLite connection wrappers and SQLAlchemy definitions (`Resume`, `Analysis`, `AIAnalysis`). Replaced by unified Django ORM models (`Resume`, `ResumeAnalysis`, `ResumeSkill`, `AIAnalysis`, `Feedback`, `AdminLog`) which maintain database independence (SQLite / PostgreSQL).
- `utils/excel_manager.py`: Legacy standalone Excel helper. Replaced by `backend/resume/services/export_service.py` supporting formatted Excel (`.xlsx`), CSV, and JSON exports.
- `utils/resume_parser.py`: Legacy parsing script that was superseded by `utils/resume_analyzer.py`. Fully unified inside `backend/resume/services/resume_analyzer.py`.
- `startup.sh`, `startup.bat`, `run_app.py`: Streamlit-specific process runners. Replaced by `docker-compose.yml`, `backend/Dockerfile`, and standard `python manage.py runserver` / `npm run dev` commands.
- `poppler.zip`, `poppler/`: Binary archives excluded from repository commits; instructions provided for setting `POPPLER_PATH` or OS packages.
