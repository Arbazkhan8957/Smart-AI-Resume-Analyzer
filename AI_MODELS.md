# AI Models in Smart AI Resume Analyzer

Smart AI Resume Analyzer integrates production-grade natural language processing, large language models, and privacy-preserving federated machine learning. This document outlines the models actively utilized in the application.

---

## 1. Google Gemini (Large Language Model)

- **Provider**: Google DeepMind / Google AI Studio
- **Models Utilized**: `gemini-1.5-flash` / `gemini-2.5-flash`
- **Configuration**: Configured via `GEMINI_API_KEY` or `GOOGLE_API_KEY` in `backend/.env`.
- **Key Capabilities & Roles**:
  - **Comprehensive Resume Assessment**: Evaluates career trajectories, quantifiable impact, education, and role alignment.
  - **ATS & Scoring Extraction**: Parses objective resume scores (0–100) and ATS alignment metrics.
  - **Prompt-Injection Guardrails**: All candidate-supplied resume text is encapsulated inside strict `<RESUME_TEXT>` delimiters with instruction-disregard guardrails to prevent jailbreaking.
  - **Career Acceleration Suite**: Powers interview question generation, response scoring against rubrics, and the interactive Career Coach dialogue.

---

## 2. SkillMatch-FL: Federated Learning Architecture

- **Engine**: Pure Python, NumPy, Scikit-Learn (`backend/resume/ml/`)
- **Architecture**:
  - **HashingVectorizer Feature Space**: Fixed 1,024-dimensional feature hash space. Because hash functions operate deterministically on client text without maintaining or transferring global vocabularies, candidate privacy is preserved at the feature boundary.
  - **Softmax Regression / Linear Classifier**: Multi-class softmax classification over career sectors (e.g., Software Engineering, Data Science, HR, Finance). Weights and biases are vectorized as pure NumPy parameter arrays suitable for aggregation.
  - **FedAvg Aggregation**: Simulated decentralized training across multiple institutions (colleges/hubs) under non-IID Dirichlet distribution ($\alpha$).
  - **Differential Privacy (DP)**: Client-side per-update $L_2$ norm clipping ($C$) with Gaussian perturbation ($\sigma$) ensuring bounded privacy loss $(\varepsilon, \delta)$.
  - **Byzantine Resilience**: Coordinate-wise trimmed mean aggregation to reject anomalous or adversarial model weight updates.
- **Inference**: Integrated directly into live job recommendations via `/api/fl/predict/` and `/api/jobs/recommend/`.

---

## 3. spaCy NLP Pipeline (`en_core_web_sm`)

- **Model**: `en_core_web_sm` (English small pipeline)
- **Role**:
  - Tokenization, entity extraction, part-of-speech tagging.
  - Candidate name detection and contact information extraction.
  - Word boundary and alias parsing for deterministic skill matching (e.g., distinguishing `Java` from `JavaScript`, `Go` from general text).
- **Setup Command**:
  ```bash
  python -m spacy download en_core_web_sm
  ```

---

## Data Privacy & Confidentiality Guarantee

1. **Local Privacy**: Feature vectors and model updates can undergo differential privacy guarantees before leaving client boundaries.
2. **No Extraneous LLM Endpoints**: Only Google Gemini is queried when configured; no external unverified third-party brokers (such as OpenRouter or untrusted proxies) are contacted.
3. **Auditability**: All training rounds, accuracy metrics, and loss convergence are persisted locally to `TrainingRun` and `RoundMetric` database models for inspection.