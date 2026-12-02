# Database Schema & Entity Relationship Model

## 1. Entity Relationship (ER) Diagram

```mermaid
erDiagram
    User ||--o{ Resume : "uploads"
    User ||--o{ AIAnalysis : "owns"
    User ||--o{ PasswordResetCode : "requests"
    Resume ||--o{ ResumeAnalysis : "analyzed_by_rule_engine"
    Resume ||--o{ AIAnalysis : "analyzed_by_gemini"
    TrainingRun ||--o{ RoundMetric : "produces"

    User {
        int id PK
        string username "Unique email or handle"
        string email "Unique email address"
        string password "Hashed password (PBKDF2/SHA256)"
        boolean is_staff "Admin panel privileges"
        boolean is_superuser "Root superuser privileges"
        datetime date_joined
    }

    Resume {
        int id PK
        int user_id FK "Optional reference to User"
        string file_name "Uploaded document name"
        text extracted_text "Sanitized parsed text"
        datetime uploaded_at
    }

    ResumeAnalysis {
        int id PK
        int resume_id FK "Cascade reference to Resume"
        string document_type "resume | marksheet | certificate | id_card"
        float overall_score "Aggregate ATS score (0-100)"
        float contact_score "Contact info subscore"
        float summary_score "Professional summary subscore"
        float skills_score "Keyword & alias skill subscore"
        float experience_score "Work experience subscore"
        float education_score "Degree & academics subscore"
        float formatting_score "Layout & spacing subscore"
        string predicted_field "Domain/Industry classification"
        string recommended_role "Suggested job title"
        string target_role "User-selected target position"
        datetime created_at
    }

    AIAnalysis {
        int id PK
        int owner_id FK "Reference to User"
        int resume_id FK "Reference to Resume"
        string model_used "Google Gemini"
        int resume_score "Parsed AI score (0-100)"
        string job_role "Target role analyzed"
        datetime created_at
    }

    Feedback {
        int id PK
        int rating "Overall rating (1-5)"
        int usability_score "Usability assessment (1-5)"
        int feature_satisfaction "Feature rating (1-5)"
        text missing_features "Requested additions"
        text improvement_suggestions "Actionable suggestions"
        text user_experience "Qualitative feedback"
        datetime timestamp
    }

    AdminLog {
        int id PK
        string admin_email "Admin user email"
        string action "Audit action description"
        datetime timestamp
    }

    PasswordResetCode {
        int id PK
        int user_id FK "Reference to User"
        string code "6-digit cryptographically random code"
        int attempts "Failed guess counter (invalidated at 5)"
        boolean is_used "Single-use flag"
        datetime created_at "Expiry valid for 15 minutes"
    }

    TrainingRun {
        int id PK
        string run_id "Unique UUID identifier"
        string mode "centralized | fedavg | fedavg_dp"
        int rounds "Total federation rounds"
        int local_epochs "Epochs per client per round"
        int num_clients "Participating client nodes"
        float client_fraction "Sample fraction per round"
        float dirichlet_alpha "Non-IID label skew parameter"
        boolean dp_enabled "Differential Privacy flag"
        float clip_norm "L2 gradient clipping bound C"
        float noise_multiplier "Gaussian noise scale sigma"
        float final_accuracy "Evaluation accuracy (0.0 - 1.0)"
        float final_macro_f1 "Macro-averaged F1 score"
        datetime created_at
    }

    RoundMetric {
        int id PK
        int run_id FK "Reference to TrainingRun"
        int round_num "Round sequence index"
        float train_loss "Mean client training loss"
        float test_loss "Global model validation loss"
        float test_accuracy "Global model validation accuracy"
        float test_macro_f1 "Global model validation macro F1"
    }
```

---

## 2. Table Specifications & Constraints

### 2.1 `auth_user`
- Managed via Django's standard authentication framework.
- Passwords are encrypted with PBKDF2 with SHA-256 hash stretching.
- Default users created via registration have `is_staff=False` and `is_superuser=False` strictly enforced.

### 2.2 `resume`
- Foreign key `user_id` is nullable to permit guest or anonymous resume scanning while preserving data attribution for authenticated candidates.
- Indexed on `uploaded_at` for time-series dashboard aggregation.

### 2.3 `resume_analysis`
- Stores granular breakdowns of rule-based ATS metrics across 6 distinct evaluation dimensions.
- Links 1:1 or 1:many to `resume` via `models.CASCADE`.

### 2.4 `password_reset_code`
- **Security Invariants**:
  - Code generation utilizes Python's cryptographically secure pseudo-random number generator (`secrets.SystemRandom().randint(100000, 999999)`).
  - Attempt counter (`attempts`) increments on every mismatched verification. When `attempts >= 5`, the code is marked `is_used = True` (permanently invalidated).
  - Lifetime expiration enforced after 15 minutes from `created_at`.

### 2.5 `training_run` & `round_metric`
- Records empirical parameters for Federated Learning experiments.
- Captures Dirichlet non-IID partition parameters ($\alpha$), Differential Privacy guarantees ($C, \sigma$), and round-by-round convergence curves for post-training auditing and thesis reporting.
