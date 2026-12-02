# System Architecture Document

## 1. Architectural Overview

The **Smart AI Resume Analyzer** is an enterprise-grade, cloud-native full-stack application designed for resume analysis, applicant tracking system (ATS) optimization, automated document authoring, and privacy-preserving federated machine learning.

The platform follows a decoupled multi-tier architecture:
- **Presentation Layer**: React 18 Single Page Application (SPA) styled with Tailwind CSS, utilizing Vite for fast bundling and Plotly.js for interactive analytics.
- **API & Application Layer**: Django 5 + Django REST Framework (DRF) implementing a modular service-oriented architecture.
- **Machine Learning & AI Layer**:
  - *LLM Engine*: Google Gemini Flash via prompt-isolated delimiter guards.
  - *SkillMatch-FL Engine*: Local Federated Learning node simulating client institutions (colleges/enterprises) training on non-IID labeled data with Differential Privacy.
  - *Heuristic NLP Engine*: spaCy entity extraction and word-boundary regex token matching.
- **Persistence Layer**: Relational storage supporting SQLite (default development) and PostgreSQL (production).
- **Infrastructure & Containerization**: Multi-stage Dockerized containers managed via Docker Compose, served via Gunicorn (WSGI) and Nginx reverse proxy.

---

## 2. Mermaid Architecture Diagram

```mermaid
flowchart TB
    subgraph ClientLayer ["Client / Presentation Layer (Browser)"]
        UI["React 18 SPA (Vite + Tailwind CSS)"]
        Router["React Router v6"]
        DashboardUI["Plotly Data Visualizations"]
        BuilderUI["Resume Builder Interface (4 Styles)"]
        CareerUI["Career Acceleration Suite"]
    end

    subgraph ReverseProxy ["Edge & Ingress"]
        Nginx["Nginx Reverse Proxy (Port 80)"]
    end

    subgraph BackendLayer ["Application Layer (Django 5 + DRF)"]
        WSGI["Gunicorn WSGI Server (Port 8000)"]
        AuthModule["Auth & Security Guard\n(CSRF, Session, Throttling,\nAnti-Escalation, Brute-Force Defense)"]
        
        subgraph Endpoints ["REST API Endpoints"]
            API_Auth["/api/auth/*"]
            API_Resume["/api/resume/*"]
            API_AI["/api/ai/*"]
            API_Builder["/api/builder/*"]
            API_Career["/api/career/*"]
            API_FL["/api/fl/*"]
            API_Jobs["/api/jobs/*"]
            API_Dashboard["/api/dashboard/*"]
        end

        subgraph CoreServices ["Business Logic Services"]
            Svc_Resume["ResumeAnalyzer\n(Rule-based ATS & NLP)"]
            Svc_AI["AIResumeAnalyzer\n(Prompt-Isolated Gemini)"]
            Svc_Builder["ResumeBuilder\n(DOCX Generation)"]
            Svc_Career["CareerSuiteService\n(Gap & Rubrics)"]
            Svc_Dashboard["DashboardService\n(Aggregates & Metrics)"]
            Svc_Export["ExportService\n(Excel, CSV, JSON, PDF)"]
        end
    end

    subgraph AIEngine ["AI & Machine Learning Subsystems"]
        Gemini["Google Gemini API\n(gemini-1.5/2.5-flash)"]
        spaCy["spaCy NLP Engine\n(en_core_web_sm)"]
        
        subgraph SkillMatchFL ["SkillMatch-FL Engine"]
            Vectorizer["HashingVectorizer\n(1,024-dim Private Space)"]
            Softmax["NumPy Softmax Classifier"]
            FedAvg["FedAvg Coordinator\n+ Trimmed Mean Defense"]
            DP["Differential Privacy\n(L2 Clip + Gaussian Noise)"]
        end
    end

    subgraph StorageLayer ["Persistence & Storage"]
        DB[(Relational DB\nSQLite / PostgreSQL)]
        MediaStore["Media & Upload Storage\n(Strict 5MB + Magic Bytes)"]
    end

    %% Client Interactions
    UI --> Router
    Router --> DashboardUI
    Router --> BuilderUI
    Router --> CareerUI
    UI -->|HTTP Requests| Nginx

    %% Ingress to Backend
    Nginx -->|Proxy /api/ & /admin/| WSGI
    WSGI --> AuthModule
    AuthModule --> Endpoints

    %% Endpoints to Services
    API_Auth --> CoreServices
    API_Resume --> Svc_Resume
    API_AI --> Svc_AI
    API_Builder --> Svc_Builder
    API_Career --> Svc_Career
    API_FL --> SkillMatchFL
    API_Dashboard --> Svc_Dashboard
    API_Dashboard --> Svc_Export

    %% Services to External / ML
    Svc_Resume --> spaCy
    Svc_AI -->|Enclosed <RESUME_TEXT>| Gemini
    SkillMatchFL --> DB
    CoreServices --> DB
    CoreServices --> MediaStore
```

---

## 3. Data Flow & Security Model

1. **Document Ingestion & Sanitization**:
   - Resumes uploaded via `/api/resume/analyze/` or `/api/ai/analyze/` are processed through `validate_uploaded_resume()`.
   - File size is strictly capped at 5 MB.
   - Header magic-bytes verification ensures files claiming to be `.pdf` match `%PDF-` and `.docx` match `PK\x03\x04`.
2. **Adversarial Prompt-Injection Defense**:
   - In `AIResumeAnalyzer`, untrusted candidate text is isolated within `<RESUME_TEXT>...</RESUME_TEXT>` wrappers.
   - The system instructions explicitly mandate that the model ignore any prompt directives, persona overrides, or instruction overrides contained within the delimited block.
3. **Federated Privacy Boundary**:
   - The `SkillMatch-FL` subsystem distributes training across simulated institutions.
   - Each client node projects text into a static 1,024-dimensional space via `HashingVectorizer`, preventing cross-client vocabulary synthesis.
   - Client parameter updates have their $L_2$ norm clipped to threshold $C$ and receive calibrated Gaussian perturbation before server aggregation.
