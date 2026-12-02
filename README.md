# Smart AI Resume Analyzer 🚀
### Intelligent Career Acceleration, Federated Learning & Resume Analytics Platform

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Python 3.10+](https://img.shields.io/badge/python-3.10+-blue.svg)](https://www.python.org/downloads/)
[![React 18](https://img.shields.io/badge/React-18.x-61dafb.svg)](https://reactjs.org/)
[![Django 5.x](https://img.shields.io/badge/Django-5.x-092e20.svg)](https://www.djangoproject.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.x-38bdf8.svg)](https://tailwindcss.com/)
[![CI](https://github.com/arbazkhan5085/Smart-AI-Resume-Analyzer/actions/workflows/ci.yml/badge.svg)](https://github.com/arbazkhan5085/Smart-AI-Resume-Analyzer/actions)

Smart AI Resume Analyzer is a production-grade, full-stack career platform combining Applicant Tracking System (ATS) resume diagnostics, generative AI career coaching via Google Gemini, multi-template DOCX resume generation, and a privacy-preserving **Federated Learning (SkillMatch-FL)** engine for decentralized career categorization.

---

## 🌟 Key Capabilities

1. **Deterministic & Rule-Based ATS Analyzer**
   - Word-boundary regex skill matcher with alias normalization (e.g. `k8s` → `Kubernetes`, `ts` → `TypeScript`, `py` → `Python`).
   - Weighted ATS scoring (Contact 10%, Summary 10%, Skills 30%, Experience 20%, Education 10%, Formatting 20%).
   - Multi-format parsing (PDF via `pdfplumber`/`pypdf`, DOCX via `python-docx`, with OCR fallback via `pytesseract` + `poppler`).
   - Automated document classification (Resume, Marksheet, Certificate, ID Card).
   - Curated skill gaps, course recommendations, and interview prep video recommendations.

2. **Gemini-Powered AI Resume Intelligence**
   - In-depth qualitative evaluation using Google Gemini (`gemini-1.5-flash` / `gemini-2.5-flash`).
   - Strict `<RESUME_TEXT>` delimiter encapsulation and prompt-injection defense against adversarial candidate inputs.
   - Branded PDF analytical report generation via ReportLab.
   - Job Description keyword alignment analysis and role fit estimation.

3. **Smart Resume Builder**
   - 4 professionally styled DOCX templates: **Modern**, **Professional**, **Minimal**, and **Creative**.
   - Modular form architecture supporting Personal Info, Summary, Experience, Projects, Education, and Skills.

4. **Career Acceleration Suite**
   - **Gap Analysis**: Detailed breakdown of missing skills sorted by priority (high, medium, nice-to-have) and quantifiable metric scoring.
   - **Coding Fundamentals**: Dynamic skill curriculum covering concepts, challenges, and mastery roadmaps.
   - **Interview Prep & Evaluation**: Targeted technical and behavioral question generation with AI-driven rubric scoring.
   - **AI Career Coach**: Interactive conversational advisor for resume polish and job hunt guidance.
   - **Action Verb & Bullet Enhancer**: Rewrites resume bullet points into high-impact, quantifiable accomplishment statements.

5. **SkillMatch-FL: Privacy-Preserving Federated Learning**
   - Simulated cross-institution training (e.g. across 3 college campuses) under non-IID Dirichlet distribution ($\alpha$).
   - 1,024-dimensional `HashingVectorizer` fixed feature space preventing vocabulary leakage across clients.
   - Pure Python/NumPy Softmax Classifier with FedAvg aggregation.
   - Client-side Local Differential Privacy ($L_2$ norm clipping $C$ + Gaussian noise $\sigma$).
   - Coordinate-wise trimmed mean Byzantine defense against malicious or faulty client nodes.
   - Live recommendation endpoint `/api/jobs/recommend/` and `/api/fl/predict/`.

---

## ⚙️ Environment Variables

Create a `.env` file in the `backend/` directory (or copy from `backend/.env.example`). The table below outlines all supported configuration variables:

| Variable | Required | Default | Description |
|---|---|---|---|
| `DJANGO_SECRET_KEY` | **Yes** (in production) | `django-insecure-dev...` | Secret key used for cryptographic signing. Required when `DEBUG=False`. |
| `DEBUG` | No | `False` | Enables/disables debug mode (`True`/`False`). Defaults to `False`. |
| `ALLOWED_HOSTS` | No | `localhost,127.0.0.1,0.0.0.0` | Comma-separated allowed domain names or IP addresses. |
| `GEMINI_API_KEY` | Optional | `""` | Google Gemini API key for AI Resume Analyzer and Career Suite. |
| `EMAIL_BACKEND` | No | `django.core.mail.backends.console.EmailBackend` | Email backend (`smtp.EmailBackend` for production SMTP delivery). |
| `EMAIL_HOST` | No | `smtp.gmail.com` | SMTP host for password reset verification emails. |
| `EMAIL_PORT` | No | `587` | SMTP port (587 for TLS, 465 for SSL). |
| `EMAIL_USE_TLS` | No | `True` | Whether to use TLS encryption. |
| `EMAIL_HOST_USER` | No | `""` | SMTP sender username / email. |
| `EMAIL_HOST_PASSWORD` | No | `""` | SMTP sender password or app password. |
| `DEFAULT_FROM_EMAIL` | No | `noreply@smartresumeai.com` | From address for outgoing transactional emails. |
| `POSTGRES_DB` | Optional | `""` (Uses SQLite) | PostgreSQL database name. If left blank, SQLite is used automatically. |
| `POSTGRES_USER` | Optional | `postgres` | PostgreSQL username. |
| `POSTGRES_PASSWORD` | Optional | `""` | PostgreSQL password. |
| `POSTGRES_HOST` | Optional | `db` | PostgreSQL host (`db` in Docker, `localhost` locally). |
| `POSTGRES_PORT` | Optional | `5432` | PostgreSQL port. |
| `DEFAULT_ADMIN_EMAIL` | No | `admin@gmail.com` | Initial superuser username for `seed_admin` management command. |
| `DEFAULT_ADMIN_PASSWORD` | No | `Arbaz@786` | Initial superuser password for `seed_admin` management command. |

---

## 🚀 Local Development Setup

### Prerequisites
- Python 3.10+ (tested with Python 3.12)
- Node.js 18+ and npm
- *(Optional for OCR)*: Tesseract OCR and Poppler utilities installed on system PATH.

### 1. Backend Setup

```bash
cd backend

# Create and activate a virtual environment
python -m venv venv
# On Windows:
venv\Scripts\activate
# On Linux/macOS:
source venv/bin/activate

# Install Python dependencies
pip install -r requirements.txt

# Download required spaCy English language model
python -m spacy download en_core_web_sm

# Configure environment variables
copy .env.example .env     # Windows
cp .env.example .env       # Linux/macOS

# Run database migrations
python manage.py migrate

# Seed initial admin account
python manage.py seed_admin

# Start development server
python manage.py runserver 127.0.0.1:8000
```

### 2. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Start Vite development server
npm run dev
```

Visit [http://localhost:5173](http://localhost:5173) in your web browser.

---

## 🧪 Running Tests & Coverage

The backend utilizes `pytest` with `pytest-django` and `pytest-cov`. Backend tests verify auth security (staff escalation prevention, 5-attempt reset code invalidation), upload validation (5MB max limit, magic bytes inspection), analyzer logic, builder template outputs, and mocked Gemini AI services:

```bash
cd backend
python -m pytest --cov=resume --cov-report=term-missing
```

CI runs automatically on GitHub Actions on all pushes and PRs, executing backend pytest (with >= 70% coverage enforcement) and frontend build verification (`npm ci && npm run build`).

---

## 🐳 Docker Deployment

The application is fully containerized with Docker and Docker Compose. The frontend is built in a multi-stage Node build and served via Nginx with SPA routing, while the backend is served via Gunicorn:

```bash
# Start backend (gunicorn) and frontend (nginx) with SQLite
docker compose up --build

# Or start with optional PostgreSQL database service enabled:
docker compose --profile postgres up --build
```

- **Frontend**: [http://localhost:80](http://localhost:80)
- **Backend API**: [http://localhost:8000/api/](http://localhost:8000/api/)
- **Django Admin**: [http://localhost:8000/admin/](http://localhost:8000/admin/)

---

## 📜 Credits & Provenance

### Original Project
This project originated from the concept and Streamlit prototype **Smart Resume Analyzer** by **Het Patel ([@Hunterdii](https://github.com/Hunterdii))**. The original Streamlit implementation demonstrated initial heuristic resume parsing, YouTube video recommendations, and course links.

### Newly Built in This Project
The following modules, architectures, and features were conceived, architected, and built entirely new for this production release:

1. **Decoupled Modern Full-Stack Architecture**:
   - Replaced Streamlit UI with a modern **React 18 + Vite + Tailwind CSS** Single Page Application featuring responsive design, dark/light theme switching, and interactive Plotly visualization widgets.
   - Built a scalable REST API using **Django 5 & Django REST Framework** with clean service-layer separation.
2. **Hardened Authentication & Security Layer**:
   - Zero-privilege registration: regular user registration explicitly rejects and strips any `is_staff` or `is_superuser` escalation requests. Admin accounts are provably restricted to CLI `seed_admin`.
   - Cryptographically secure 6-digit forgot-password reset flow using Python's `secrets` module, enforced brute-force invalidation after 5 incorrect attempts, and per-IP/per-email throttling.
   - Delimiter-isolated prompt injection protection (`<RESUME_TEXT>` passive evaluation tags).
3. **Upload Validation & Inspection**:
   - 5 MB maximum file upload limit enforcement.
   - File extension whitelisting (`.pdf`, `.docx`).
   - Magic bytes header verification (`%PDF-` for PDFs, `PK\x03\x04` for DOCX) preventing file spoofing.
4. **Smart Resume Builder (4 Templates)**:
   - Dynamic document generation engine supporting **Modern**, **Professional**, **Minimal**, and **Creative** DOCX styles with styled tables, accent colors, and custom fonts.
5. **Career Acceleration Suite**:
   - Skill Gap Analysis with priority categorizations and quantifiable metric audits.
   - Coding Fundamentals curriculum and interview prep generator with rubric-based automated evaluation.
   - AI Career Coach conversational assistant.
   - Action Verb and accomplishment statement enhancer.
6. **SkillMatch-FL: Federated Learning Module**:
   - Decentralized resume classification across simulated university clients.
   - Fixed 1,024-dimensional feature hashing (`HashingVectorizer`) ensuring zero cross-client vocabulary leakage.
   - Multi-class Softmax regression implemented with pure NumPy parameters.
   - Local Differential Privacy via $L_2$ gradient clipping and Gaussian perturbation.
   - Coordinate-wise trimmed mean Byzantine defense against untrusted clients.
   - Live recommendation endpoints `/api/jobs/recommend/` and `/api/fl/predict/`.
7. **Production DevOps & Continuous Integration**:
   - Multi-stage `frontend/Dockerfile` with Nginx reverse proxying.
   - Production WSGI backend container with Gunicorn and `DEBUG=False` default.
   - Optional PostgreSQL support switchable via environment variables.
   - Automated GitHub Actions CI workflow running backend pytest with $\ge 70\%$ test coverage and frontend compilation checks.
