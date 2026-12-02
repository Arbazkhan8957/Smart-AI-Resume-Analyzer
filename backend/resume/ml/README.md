# SkillMatch-FL: Federated Learning Module for Decentralized, Privacy-Preserving Resume Role Classification

SkillMatch-FL is an explainable, pure Python (NumPy + Scikit-Learn) federated learning runtime embedded into the Smart AI Resume Analyzer platform. It solves a real-world privacy dilemma: universities, colleges, and enterprise recruiting departments cannot pool sensitive student or candidate resumes into a central server due to privacy regulations (GDPR, FERPA).

SkillMatch-FL enables collaborative training of role classification models across decentralized campus clients without ever centralizing raw resume text or leaking vocabulary tokens.

---

## 1. Architectural Overview

```text
+-----------------------------------------------------------------------------------+
|                           CENTRAL FEDERATED SERVER                                |
|                                                                                   |
|   1. Broadcasts global parameters theta_t = (W, b) to participating clients       |
|   2. Receives parameter updates Delta_k = (W_k - W, b_k - b)                      |
|   3. Aggregates updates:                                                          |
|        - FedAvg: Weighted Average by sample size                                  |
|        - Robust Defenses: Coordinate-wise Median or Trimmed Mean                  |
|   4. In DP Mode: Adds calibrated Gaussian perturbation N(0, sigma^2)             |
|   5. Updates global model: theta_{t+1} = theta_t + Delta_aggregated               |
|   6. Evaluates global model on independent stratified test set                     |
+------------------------------------+----------------------------------------------+
                                     ^
                         Broadcast   |   Report Updates
                         Weights     |   Delta_k (clipped in DP)
                                     v
   +---------------------------------+----------------------------------+
   |                                 |                                  |
   v                                 v                                  v
+-----------------------+ +-----------------------+ +-----------------------+
|  Client 1 (College A) | |  Client 2 (College B) | |  Client 3 (College C) |
|  Tech Institute       | |  Polytechnic          | |  State University     |
|                       | |                       | |                       |
| Non-IID Dirichlet     | | Non-IID Dirichlet     | | Non-IID Dirichlet     |
| Label Skew            | | Label Skew            | | Label Skew            |
|                       | |                       | |                       |
| Local Hashing (D=1024)| | Local Hashing (D=1024)| | Local Hashing (D=1024)|
| Local Mini-batch SGD  | | Local Mini-batch SGD  | | Local Mini-batch SGD  |
+-----------------------+ +-----------------------+ +-----------------------+
```

---

## 2. Complete Hyperparameter Reference

| Hyperparameter | Symbol | Default | Range | Description & Viva Rationale |
| :--- | :---: | :---: | :---: | :--- |
| **`rounds`** | $R$ | `10` | $1 - 100$ | Total communication rounds between server and decentralized clients. |
| **`local_epochs`** | $E$ | `3` | $1 - 20$ | Number of local optimization passes over local dataset before sending weights to server. Higher $E$ reduces network communication but increases client drift under non-IID data. |
| **`num_clients`** | $K$ | `3` | $2 - 100$ | Number of participating client institutions (e.g. university campuses). |
| **`client_fraction`** | $C$ | `1.0` | $0.1 - 1.0$ | Fraction of clients randomly sampled to participate in each round ($q = C$). |
| **`dirichlet_alpha`** | $\alpha$ | `0.5` | $0.05 - 100.0$ | Controls label heterogeneity across clients. $\alpha \to 0$ generates extreme non-IID specialization (e.g. one college has only Software Engineers). $\alpha \to \infty$ produces uniform IID distributions. |
| **`learning_rate`** | $\eta$ | `0.1` | $0.001 - 1.0$ | Local mini-batch SGD step size for client model optimization. |
| **`n_features`** | $D$ | `1024` | $256 - 8192$ | Fixed feature dimension for `HashingVectorizer`. Ensures clients never synchronize vocabulary dictionaries. |
| **`clip_norm`** | $S$ | `1.0` | $0.1 - 10.0$ | Per-update $L_2$ norm threshold for Differential Privacy. Bounds the sensitivity $\Delta_2 \le S$. |
| **`noise_multiplier`** | $\sigma_{\text{mult}}$ | `0.5` | $0.1 - 5.0$ | Ratio of Gaussian noise standard deviation to clipping norm: $\sigma = \frac{\sigma_{\text{mult}} \cdot S}{\sqrt{K}}$. |
| **`target_delta`** | $\delta$ | `1e-5` | $10^{-6} - 10^{-4}$ | Target privacy failure probability (must satisfy $\delta \ll \frac{1}{N}$). |
| **`defense`** | - | `fedavg` | `fedavg`, `median`, `trimmed_mean` | Server aggregation strategy. `median` and `trimmed_mean` provide Byzantine robustness against model poisoning. |
| **`is_poisoned`** | - | `False` | Boolean | When enabled, Client 0 acts as a malicious Byzantine node inverting and amplifying gradient updates. |

---

## 3. Mathematical Formulations for Viva Defense

### A. Fixed-Dimension Feature Hashing (Lexical Privacy)
Instead of building a global dictionary across clients (which would reveal sensitive keywords present in student resumes), each client uses a deterministic hash function:
$$h: \text{Token} \to \{0, 1, \dots, D-1\}$$
Normalized with $L_2$ norm: $x \in \mathbb{R}^D$ where $\|x\|_2 = 1.0$.

### B. Softmax Regression Classifier (Numpy Closed-Form)
For feature vector $x \in \mathbb{R}^D$, weights $W \in \mathbb{R}^{D \times C}$, and bias $b \in \mathbb{R}^C$:
$$Z = x^T W + b$$
$$P(y = c \mid x) = \frac{\exp(Z_c - \max_j Z_j)}{\sum_{k=1}^C \exp(Z_k - \max_j Z_j)}$$
Cross-Entropy loss with $L_2$ regularization:
$$\mathcal{L} = -\frac{1}{B} \sum_{i=1}^B \sum_{c=1}^C Y_{i, c} \ln(P_{i, c} + \epsilon) + \frac{\lambda}{2} \|W\|_F^2$$
Gradients:
$$\nabla_W = X^T \left(\frac{P - Y}{B}\right) + \lambda W, \quad \nabla_b = \sum_{i=1}^B \left(\frac{P - Y}{B}\right)_i$$

### C. Federated Averaging (FedAvg)
At communication round $t$:
$$\theta_{t+1} = \theta_t + \sum_{k=1}^K \frac{n_k}{N} \Delta_t^k$$
where $n_k$ is the local sample size of client $k$, $N = \sum n_k$, and $\Delta_t^k = \theta_t^k - \theta_t$.

### D. Differential Privacy (DP-SGD on Parameter Updates)
1. **$L_2$ Sensitivity Bounding (Clipping)**:
   For update $\Delta^k = (W_k, b_k)$, the Euclidean norm is:
   $$\|\Delta^k\|_2 = \sqrt{\sum_{i,j} (W_{i,j}^k)^2 + \sum_c (b_c^k)^2}$$
   The clipped update $\tilde{\Delta}^k$ is:
   $$\tilde{\Delta}^k = \Delta^k \cdot \min\left(1, \frac{S}{\|\Delta^k\|_2}\right)$$
2. **Gaussian Noise Perturbation**:
   $$\sigma = \frac{\sigma_{\text{mult}} \cdot S}{\sqrt{K}}$$
   $$\Delta_{\text{agg}}^{\text{DP}} = \left(\frac{1}{K} \sum_{k=1}^K \tilde{\Delta}^k\right) + \mathcal{N}\left(0, \sigma^2 I\right)$$
3. **Analytical $(\epsilon, \delta)$ Bound**:
   Using sub-sampled Gaussian mechanism composition over $R$ rounds with sampling ratio $q \le 1.0$:
   $$\epsilon \approx \frac{q \sqrt{2 R \ln(1.25 / \delta)}}{\sigma_{\text{mult}}}$$

### E. Byzantine Defenses against Model Poisoning
- **Coordinate-wise Median**:
  $$\Delta_{\text{agg}, j} = \text{median}\left(\Delta_{1, j}, \Delta_{2, j}, \dots, \Delta_{K, j}\right)$$
  Tolerates up to $\lfloor \frac{K-1}{2} \rfloor$ arbitrary malicious clients without model collapse.
- **Coordinate-wise Trimmed Mean**:
  Trims the highest and lowest $\beta$ fraction of updates per parameter coordinate before averaging.

---

## 4. University Viva Q&A Cheat Sheet

### Q1: Why did you choose HashingVectorizer instead of CountVectorizer or TF-IDF for Federated Learning?
> **Answer**: In standard NLP, `CountVectorizer` or `TfidfVectorizer` requires a global vocabulary dictionary. If clients synchronized vocabularies, rare or unique tokens (e.g. personal names, project codenames, specialized course codes) would be leaked to the server or other clients. `HashingVectorizer` uses a deterministic MurmurHash3 function to map tokens directly into a fixed $D$-dimensional array ($D=1024$) without maintaining or transmitting any vocabulary table.

### Q2: Why can we simply average weights in FedAvg?
> **Answer**: For convex and locally convex objectives (like Multinomial Logistic / Softmax Regression), local gradient updates point in the direction of local empirical minima. By starting all clients from the identical global checkpoint $\theta_t$ each round and taking the weighted average $\sum \frac{n_k}{N} \Delta_t^k$, we approximate taking gradient steps on the global pooled dataset $\bigcup D_k$.

### Q3: What is non-IID data, and why is Dirichlet $\alpha=0.5$ important?
> **Answer**: Independent and Identically Distributed (IID) assumes all clients have the same label distribution. In the real world, university campuses are heavily non-IID: an engineering college has 80% software and DevOps resumes, while a business school has mostly HR and marketing resumes. We simulate this using a Dirichlet distribution $\text{Dir}(\alpha)$. Setting $\alpha=0.5$ creates realistic, severe label skew, testing the algorithm's resilience to client drift.

### Q4: How does Differential Privacy protect resumes from reconstruction attacks?
> **Answer**: Even if raw resumes never leave the campus, an attacker with access to raw global weights might perform model inversion or membership inference to determine whether a specific individual's resume was part of the training set. DP provides a rigorous mathematical guarantee: the probability of any training outcome changes by at most $e^\epsilon$ whether any single student's resume was included or removed.

### Q5: Why must updates be clipped ($L_2$ norm) before adding Gaussian noise?
> **Answer**: The amount of Gaussian noise required to guarantee differential privacy depends directly on the **global $L_2$ sensitivity** $\Delta_2$ of the query function: $\Delta_2 = \max \|\Delta_1 - \Delta_2\|_2$. Without clipping, a single client could produce an update with arbitrarily large norm, destroying the privacy guarantee. Clipping bounds the sensitivity to exactly $S = \text{clip\_norm}$.

### Q6: How does Coordinate-wise Median defeat gradient poisoning attacks?
> **Answer**: Standard FedAvg uses an arithmetic mean, which has a breakdown point of $0\%$ (a single outlier $\Delta_{\text{mal}} = -1000$ pulls the average completely away from the true gradient). Coordinate-wise Median computes the median along each dimension independently. Its breakdown point is $50\%$, meaning an adversary cannot corrupt the coordinate unless they control a strict majority of participating clients.

---

## 5. CLI Execution & Management Commands

### Run Centralized Baseline:
```bash
python manage.py train_fl --mode central --rounds 10 --epochs 3
```

### Run Decentralized FedAvg across 3 Non-IID Colleges:
```bash
python manage.py train_fl --mode fedavg --rounds 10 --epochs 3 --alpha 0.5
```

### Run FedAvg with Differential Privacy (DP-SGD):
```bash
python manage.py train_fl --mode fedavg_dp --rounds 10 --clip 1.0 --noise 0.5
```

### Run Model Poisoning Simulation with Robust Median Defense:
```bash
python manage.py train_fl --mode fedavg --poison --defense median
```

### Run Unit Tests:
```bash
python manage.py test resume.tests.test_fl
```
