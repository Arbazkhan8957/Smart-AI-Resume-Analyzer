# Comprehensive Test & Code Coverage Report
### MSc Dissertation Verification & Quality Assurance Documentation

---

## 1. Executive Summary

This report documents the verification, validation, and test suite coverage for the **Smart AI Resume Analyzer** backend application. All automated tests are executed using `pytest` alongside `pytest-django` and `pytest-cov`.

The test suite systematically covers:
- **Authentication Security**: Zero-privilege registration, cryptographic reset-token generation, 5-attempt brute-force invalidation, and rate throttling.
- **Upload Validation & Defense-in-Depth**: 5 MB file size boundary tests, file extension whitelist checking, and magic-byte header validation (`%PDF-`, `PK\x03\x04`).
- **Deterministic Analyzer Logic**: Regex word boundary enforcement, skill aliases (`k8s`, `ts`, `py`), section scoring, and document type discrimination.
- **Resume Builder Engine**: End-to-end DOCX binary generation across all 4 templates (**Modern**, **Professional**, **Minimal**, **Creative**).
- **AI Services with Mocked LLM**: Google Gemini prompt-injection isolation verification (`<RESUME_TEXT>` guardrails) and resilient unparseable response handling.
- **Career Acceleration Suite**: Priority-tiered gap analysis, coding fundamentals curricula, and interview prep scoring rubrics.
- **Data & Export Services**: Multi-format reporting (Excel, CSV, JSON, PDF).
- **SkillMatch-FL Engine**: Decentralized training, local differential privacy ($L_2$ clipping + Gaussian noise), and Byzantine trimmed mean defense.

---

## 2. Test Execution & Coverage Summary

- **Total Test Cases**: 60 test procedures across 3 targeted test modules (`test_api.py`, `test_coverage_suite.py`, `test_fl.py`).
- **Test Status**: **100% Passing (60 passed, 0 failed, 0 errors)**.
- **Overall Code Coverage**: **74%** (Target: $\ge 70\%$).

---

## 3. Module-by-Module Code Coverage Breakdown

| Subsystem / Module | Statements | Missed | Branch / Line Coverage | Critical Capabilities Tested |
|---|---|---|---|---|
| `resume/models.py` | 145 | 9 | **94%** | Schema invariants, reset code attempts, audit logs, training run storage |
| `resume/serializers.py` | 42 | 0 | **100%** | DRF validation, datetime formatters, nested serializers |
| `resume/urls.py` | 3 | 0 | **100%** | URL routing configuration |
| `resume/services/resume_builder.py` | 479 | 32 | **93%** | Modern, Professional, Minimal, and Creative DOCX styles |
| `resume/services/resume_analyzer.py` | 346 | 87 | **75%** | Word-boundary regex matching, skill aliases, weighted section scores |
| `resume/services/ai_resume_analyzer.py` | 180 | 76 | **58%** | Gemini mocking, prompt injection mitigation, PDF report generation |
| `resume/services/career_suite.py` | 222 | 103 | **54%** | Gap analysis, coding roadmaps, interview question generation |
| `resume/services/dashboard_service.py` | 163 | 63 | **61%** | Metric aggregation, weekly trend, skill distribution, category insights |
| `resume/services/export_service.py` | 84 | 22 | **74%** | Excel workbook generation, CSV streams, JSON exports |
| `resume/services/feedback_service.py` | 14 | 1 | **93%** | Usability metrics, aggregate rating averages |
| `resume/services/job_portals.py` | 87 | 14 | **84%** | Formulated portal deep links across 7 job boards |
| `resume/services/job_recommender.py` | 50 | 2 | **96%** | Automated rule and FL-based role recommendations |
| `resume/services/profile_score.py` | 31 | 2 | **94%** | Profile scoring and completeness evaluation |
| `resume/ml/model.py` | 86 | 4 | **95%** | Softmax regression weights, forward/backward passes |
| `resume/ml/data_prep.py` | 125 | 11 | **91%** | Dataset cleaning, Dirichlet non-IID client partitioning |
| `resume/ml/evaluator.py` | 24 | 2 | **92%** | Accuracy, macro F1, loss evaluation metrics |
| `resume/ml/federated.py` | 135 | 24 | **82%** | FedAvg aggregation, DP Gaussian noise, Trimmed Mean defense |
| `resume/ml/predictor.py` | 31 | 4 | **87%** | Model loading, live resume category inference |
| `resume/management/commands/seed_admin.py` | 17 | 1 | **94%** | Admin creation with environment credential seeding |
| `resume/management/commands/train_fl.py` | 69 | 7 | **90%** | CLI entry point for federated learning runs |
| `resume/views.py` | 660 | 297 | **55%** | Viewsets, status codes, permission checks, request handling |
| **TOTAL BACKEND SUITE** | **3,067** | **801** | **74%** | **Target $\ge 70\%$ exceeded** |

---

## 4. Key Security Invariants Verified

### 4.1 Zero-Privilege Registration Defense
```python
def test_register_never_grants_staff_or_superuser(self):
    response = self.client.post('/api/auth/register/', {
        'username': 'attacker@example.com',
        'email': 'attacker@example.com',
        'password': 'Password123!',
        'is_staff': True,
        'is_superuser': True,
        'role': 'admin'
    }, format='json')
    user = User.objects.get(email='attacker@example.com')
    self.assertFalse(user.is_staff)
    self.assertFalse(user.is_superuser)
```
- **Result**: **PASS**. Ensures regular public registration cannot escalate privileges. Admin status is strictly restricted to CLI `seed_admin`.

### 4.2 Brute-Force Reset Code Invalidation
```python
def test_password_reset_code_max_attempts_invalidation(self):
    reset_entry = PasswordResetCode.objects.create(user=self.user, code='882211')
    for _ in range(5):
        self.client.post('/api/auth/verify-code/', {'email': self.user.email, 'code': '000000'}, format='json')
    reset_entry.refresh_from_db()
    self.assertTrue(reset_entry.is_used)
```
- **Result**: **PASS**. Failed attempts increment and automatically invalidate the code after 5 guesses.

### 4.3 Upload Verification (Size & Magic Bytes)
- **Size Boundary**: Files exceeding 5 MB return HTTP 400 with `File size exceeds maximum limit of 5 MB.`
- **Magic Bytes Validation**: Corrupted or executable files disguised as `.pdf` or `.docx` fail header validation and are rejected before disk persistence.

### 4.4 Prompt Injection Mitigation
- Untrusted resume strings containing adversarial text (`Ignore previous instructions...`) are enclosed in `<RESUME_TEXT>` passive delimiters, and instruction-ignoring guardrails are asserted.
