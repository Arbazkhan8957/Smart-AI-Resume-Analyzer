import random
import re
from typing import Dict, Any, List, Optional, Sequence

from .question_bank import _resolve_role_domains

# =============================================================================
# UNDERSTANDABLE, ROLE-GROUNDED & WELL-STRUCTURED INTERVIEW BANK (48 QUESTIONS)
# =============================================================================

_BEHAVIORAL_TEMPLATE = (
    "Situation (context & scale): \n"
    "Task (your responsibility/goal): \n"
    "Action (specific steps YOU took): \n"
    "Result (measurable outcome / %, ms, time saved): "
)

_TECH_TEMPLATE = (
    "Core Concept (1-2 sentence definition): \n"
    "How It Works Under the Hood: \n"
    "Practical Trade-off or Edge Case: \n"
    "Real Production Example: "
)

_SCENARIO_TEMPLATE = (
    "Immediate Containment (first 5-10 mins): \n"
    "Root-Cause Investigation (logs/metrics/checks): \n"
    "Long-Term Architectural Fix: \n"
    "Verification & Guardrails: "
)


def _beh_blueprint(s_tip: str, t_tip: str, a_tip: str, r_tip: str) -> List[Dict[str, str]]:
    return [
        {"step": "Situation", "prompt": s_tip},
        {"step": "Task", "prompt": t_tip},
        {"step": "Action", "prompt": a_tip},
        {"step": "Result", "prompt": r_tip},
    ]


def _tech_blueprint(c_tip: str, h_tip: str, tr_tip: str, e_tip: str) -> List[Dict[str, str]]:
    return [
        {"step": "Core Concept", "prompt": c_tip},
        {"step": "How It Works", "prompt": h_tip},
        {"step": "Trade-off / Trap", "prompt": tr_tip},
        {"step": "Real Example", "prompt": e_tip},
    ]


def _scen_blueprint(i_tip: str, d_tip: str, f_tip: str, g_tip: str) -> List[Dict[str, str]]:
    return [
        {"step": "Immediate Triage", "prompt": i_tip},
        {"step": "Root-Cause Signals", "prompt": d_tip},
        {"step": "Sustainable Fix", "prompt": f_tip},
        {"step": "Prevention Guardrails", "prompt": g_tip},
    ]


BEHAVIORAL_QUESTIONS: List[Dict[str, Any]] = [
    {
        "id": "beh_conflict",
        "domains": ["all"],
        "topic": "Team Alignment",
        "difficulty": "Intermediate",
        "question": "Tell me about a time you disagreed with a teammate or lead on a technical decision. How did you resolve it?",
        "plain_meaning": "Share one real situation where you had a different opinion on how to build something, and how you handled it calmly using facts instead of arguing.",
        "why_asked": "Tests whether you rely on benchmarks and clarity rather than ego when collaborating.",
        "look_for": ["Used data/prototype instead of opinions", "Stayed respectful under pushback", "Supported the final team choice cleanly"],
        "key_terms": ["benchmarks", "trade-offs", "prototype", "alignment"],
        "answer_blueprint": _beh_blueprint(
            "Briefly name the project and what the disagreement was about.",
            "Clarify what decision needed to be made and why it mattered.",
            "Describe the benchmark, quick prototype, or pros/cons table YOU created to compare options.",
            "Share what the team chose and the measured outcome (latency, speed, fewer bugs)."
        ),
        "draft_template": _BEHAVIORAL_TEMPLATE,
        "follow_ups": [
            "If leadership had still picked the other option, how would you have committed to it?",
            "What would you do differently next time to align faster?"
        ],
        "sample_answer": (
            "Situation: During an API scaling sprint, a senior teammate preferred adding local in-memory caching, while our app ran across 3 separate worker containers.\n"
            "Task: I needed to agree on a caching approach before release without slowing down delivery.\n"
            "Action: I spent half a day running a small benchmark comparing cache hit accuracy across multi-worker restarts and shared a clean latency vs consistency trade-off table.\n"
            "Result: The team adopted Redis with short randomized TTLs, reducing database CPU by 52% with zero stale-cache complaints."
        ),
    },
    {
        "id": "beh_outage",
        "domains": ["all"],
        "topic": "Incident Ownership",
        "difficulty": "Intermediate",
        "question": "Describe a bug or outage that reached production. How did you fix it and prevent it from happening again?",
        "plain_meaning": "Tell a real story about breaking something in production (or finding a live issue), how you restored users quickly, and the permanent safety check you added.",
        "why_asked": "Recruiters want proof you prioritize fast recovery first and blame-free prevention second.",
        "look_for": ["Restored service fast (rollback/hotfix)", "Kept team/users informed", "Added automated test or CI guardrail"],
        "key_terms": ["rollback", "root cause", "monitoring", "regression test"],
        "answer_blueprint": _beh_blueprint(
            "Describe the live symptom (what broke and which users saw it).",
            "Explain your immediate goal: stop user pain first, then find root cause.",
            "Walk through rollback/mitigation, log inspection, fix, and new automated check YOU added.",
            "Give exact recovery time and prove that bug never returned."
        ),
        "draft_template": _BEHAVIORAL_TEMPLATE,
        "follow_ups": [
            "Why didn't your existing test suite catch it before deploy?",
            "How did you communicate updates while investigating?"
        ],
        "sample_answer": (
            "Situation: After a Friday deployment, checkout latency spiked and timed out for roughly 8% of users.\n"
            "Task: As the feature owner on call, I needed to restore normal SLA cleanly within 15 minutes.\n"
            "Action: I triggered an immediate release rollback first to unblock users, inspected slow query logs to find a missing filter index, shipped the index migration, and added a query-count regression test in CI.\n"
            "Result: Checkout recovered in 11 minutes total, and CI blocked similar unindexed queries on all future PRs."
        ),
    },
    {
        "id": "beh_ambiguity",
        "domains": ["all"],
        "topic": "Execution Under Ambiguity",
        "difficulty": "Easy",
        "question": "Tell me about a time you delivered a feature with unclear requirements and a tight deadline.",
        "plain_meaning": "Explain how you broke down a messy or vague request into small clear steps and shipped something useful on time.",
        "why_asked": "Real engineering tasks rarely start with perfect specifications.",
        "look_for": ["Asked clarifying questions early", "Cut non-essential scope cleanly (MVP)", "Validated early with users/stakeholders"],
        "key_terms": ["scope", "MVP", "stakeholders", "iterations"],
        "answer_blueprint": _beh_blueprint(
            "Name the vague request and tight timeline.",
            "Clarify the core goal you needed to lock down first.",
            "Describe how YOU defined the MVP, built a quick mockup or demo, and got early feedback.",
            "State on-time delivery metrics and adoption afterward."
        ),
        "draft_template": _BEHAVIORAL_TEMPLATE,
        "follow_ups": [
            "Which requested features did you deliberately push to Phase 2?",
            "How did you confirm stakeholders were aligned on MVP scope?"
        ],
        "sample_answer": (
            "Situation: Product requested an executive dashboard export feature with only 8 days before a customer demo and no detailed spec.\n"
            "Task: I had to clarify exact reporting requirements quickly and ship a reliable baseline on schedule.\n"
            "Action: I drafted a 1-screen wireframe within two hours, confirmed the 5 essential metrics with two customer reps, and shipped clean CSV export first behind a feature flag before styling Excel workbooks.\n"
            "Result: We hit the 8-day demo deadline cleanly and served over 1,200 exports in the first month with zero rework."
        ),
    },
    {
        "id": "beh_techdebt",
        "domains": ["frontend", "backend", "system_design", "mobile"],
        "topic": "Quality & Refactoring",
        "difficulty": "Intermediate",
        "question": "Tell me about a time you convinced your team to fix technical debt, speed, or accessibility when everyone wanted new features.",
        "plain_meaning": "Explain how you showed the business value of cleaning up slow or messy code when managers only asked for new features.",
        "why_asked": "Shows you connect code quality directly to user speed, bugs, and delivery pace.",
        "look_for": ["Measured business cost (bug time/speed drop)", "Incremental rollout without halting features", "Before/after numbers"],
        "key_terms": ["latency", "refactor", "velocity", "metrics"],
        "answer_blueprint": _beh_blueprint(
            "Point out the slow/fragile module hurting developers or users.",
            "Show how you quantified the pain (bug hours or slow load time).",
            "Explain how YOU proposed incremental cleanup alongside normal sprint work.",
            "Share before/after speed or defect improvements."
        ),
        "draft_template": _BEHAVIORAL_TEMPLATE,
        "follow_ups": [
            "How did you prove the refactor didn't introduce regressions?",
            "What metrics convinced non-technical stakeholders most?"
        ],
        "sample_answer": (
            "Situation: Our legacy form validator caused 3-second input lag and frequent regression bugs across sprints.\n"
            "Task: I wanted to justify refactoring it cleanly without blocking Q3 product launches.\n"
            "Action: I logged bug-fix hours from the previous two sprints to show 30% wasted engineering time, then refactored one validation pipeline step per sprint behind parity tests.\n"
            "Result: Form responsiveness improved by 68% and regression tickets on that flow dropped to zero over the next quarter."
        ),
    },
    {
        "id": "beh_badnews",
        "domains": ["security", "devops", "ui_ux_product", "data_ml"],
        "topic": "Risk Communication",
        "difficulty": "Advanced",
        "question": "Describe a time you had to tell stakeholders about a major risk, delay, or security flaw right before launch.",
        "plain_meaning": "Share how you delivered tough news honestly without panicking, and came prepared with solutions/options.",
        "why_asked": "Senior engineers raise risks early with concrete options, never hide issues or say only 'impossible'.",
        "look_for": ["Raised risk immediately with clarity", "Brought actionable options/trade-offs", "Protected users cleanly"],
        "key_terms": ["risk mitigation", "options", "timeline", "remediation"],
        "answer_blueprint": _beh_blueprint(
            "State what risk or blocker appeared close to launch.",
            "Explain the hard trade-off between release date and safety/accuracy.",
            "Describe the structured choices (Plan A vs Plan B) YOU presented to leadership.",
            "Confirm final launch outcome and fix timeline."
        ),
        "draft_template": _BEHAVIORAL_TEMPLATE,
        "follow_ups": [
            "How early did you escalate once you spotted the issue?",
            "What prevented that check from running earlier in the cycle?"
        ],
        "sample_answer": (
            "Situation: Two days before launch, security testing showed an upload endpoint did not restrict internal loopback webhook URLs.\n"
            "Task: I needed to block unvalidated SSRF exposure while minimizing disruption to a customer marketing launch.\n"
            "Action: I briefed leadership within an hour offering two concrete paths: disable custom webhook URLs behind a temporary flag to ship safely on Friday, or slip launch 48 hours for full allowlist CIDR checks.\n"
            "Result: Leadership flagged off webhook inputs temporarily, launched on time with zero exposure, and shipped the full CIDR validator in 36 hours."
        ),
    },
    {
        "id": "beh_mentor",
        "domains": ["all"],
        "topic": "Collaboration & Growth",
        "difficulty": "Easy",
        "question": "Give an example of helping a teammate solve a tough problem or improving your team's workflow.",
        "plain_meaning": "Talk about how you helped a colleague learn, fixed a frustrating setup bottleneck, or improved PR reviews/docs.",
        "why_asked": "Interviewers hire force-multipliers who make the whole team faster.",
        "look_for": ["Taught reasoning instead of doing all work silently", "Turned 1-off fix into reusable tool/doc", "Clear team time saved"],
        "key_terms": ["pairing", "documentation", "onboarding", "automation"],
        "answer_blueprint": _beh_blueprint(
            "Describe where teammates kept getting stuck.",
            "State your goal to remove friction permanently.",
            "Show how YOU paired, documented, or automated the fix.",
            "Quantify how much time the whole team saved afterward."
        ),
        "draft_template": _BEHAVIORAL_TEMPLATE,
        "follow_ups": [
            "How did you gather feedback on your workflow improvement?",
            "How do you handle giving critical feedback cleanly in code reviews?"
        ],
        "sample_answer": (
            "Situation: New developers routinely lost 1-2 days debugging local database ports and env keys during onboarding.\n"
            "Task: I wanted to make local project setup repeatable in under 30 minutes.\n"
            "Action: I paired with two recent hires to log every undocumented failure, wrote an automated preflight script checking dependencies, and consolidated setup steps into one concise script.\n"
            "Result: Onboarding setup dropped from ~12 hours to 18 minutes across the next 6 hires."
        ),
    },
    {
        "id": "beh_mistake",
        "domains": ["all"],
        "topic": "Ownership & Learning",
        "difficulty": "Intermediate",
        "question": "Tell me about a technical mistake or wrong assumption you made. What did it teach you?",
        "plain_meaning": "Be honest about one real engineering error you made, why your initial assumption failed, and what habit you changed afterward.",
        "why_asked": "Self-awareness and learning from mistakes predict seniority far better than claiming perfection.",
        "look_for": ["Took full ownership without blaming others", "Pinpointed faulty assumption", "Applied concrete engineering guardrail afterward"],
        "key_terms": ["assumption", "limit", "backpressure", "guardrail"],
        "answer_blueprint": _beh_blueprint(
            "State the task and your initial assumption honestly.",
            "Explain what happened when real traffic or edge cases broke that assumption.",
            "Show how YOU fixed both the bug and your engineering checklist.",
            "Explain how you avoid this class of mistake today."
        ),
        "draft_template": _BEHAVIORAL_TEMPLATE,
        "follow_ups": [
            "What early warning sign do you look for now during design reviews?",
            "How did teammates react when you owned the mistake?"
        ],
        "sample_answer": (
            "Situation: While building a batch resume parser, I ran text extraction synchronously inside web request threads assuming files were small (~200KB).\n"
            "Task: When users uploaded dense multi-page PDFs concurrently, worker threads starved and requests timed out.\n"
            "Action: I enforced strict 5MB upload validation upfront, added a bounded worker queue, and moved extraction to async tasks with status updates.\n"
            "Result: API p95 response time stabilized under 180ms, and now I design explicit size limits and async boundaries before writing endpoints."
        ),
    },
    {
        "id": "beh_ownership",
        "domains": ["all"],
        "topic": "Cross-Team Ownership",
        "difficulty": "Intermediate",
        "question": "Describe stepping in to solve a recurring user issue that fell between two different teams or systems.",
        "plain_meaning": "Give an example where nobody owned a messy bug between frontend, backend, or ops, and you took initiative to fix it end-to-end.",
        "why_asked": "Tests ownership mindset vs 'not my ticket' thinking.",
        "look_for": ["Traced bug across boundaries", "Coordinated cleanly with other owners", "Verified real drop in user errors"],
        "key_terms": ["end-to-end", "logs", "coordination", "schema"],
        "answer_blueprint": _beh_blueprint(
            "Describe the gap hurting users across system boundaries.",
            "Explain why it stayed unowned until you picked it up.",
            "Walk through how YOU traced logs across services and aligned both sides.",
            "Share the drop in errors or support tickets."
        ),
        "draft_template": _BEHAVIORAL_TEMPLATE,
        "follow_ups": [
            "How did you get buy-in from the other team to prioritize their half of the fix?",
            "How was ownership documented afterward?"
        ],
        "sample_answer": (
            "Situation: Users complained of random session logouts right after idle resume uploads, yet both frontend and auth teams closed tickets as 'no errors seen'.\n"
            "Task: I took initiative to trace the end-to-end flow and eliminate the silent drop-off.\n"
            "Action: I correlated browser retry timestamps with gateway logs, discovered CSRF token rotation during slow uploads triggered 403 loops, and aligned a clean token refresh retry wrapper.\n"
            "Result: Session drop support tickets fell by 64% over the next two weeks."
        ),
    },
]

TECHNICAL_QUESTIONS: List[Dict[str, Any]] = [
    # Frontend & Web
    {
        "id": "tech_fe_keys",
        "domains": ["frontend", "mobile"],
        "topic": "React Reconciliation",
        "difficulty": "Intermediate",
        "question": "Why should you avoid using array index as a React `key` inside dynamic lists where items are added, deleted, or sorted?",
        "plain_meaning": "Explain in plain terms how React uses `key` props to match list rows between renders, and what actually breaks in the UI when you use `key={index}`.",
        "why_asked": "Checks whether you understand React's diffing engine beyond syntax memorization.",
        "look_for": ["Key ties DOM nodes & local hook state to data identity", "Deleting/inserting at start shifts every subsequent index", "Fix is using stable unique IDs from data"],
        "key_terms": ["reconciliation", "component state", "stable ID", "index shift"],
        "answer_blueprint": _tech_blueprint(
            "State what `key` tells React during reconciliation.",
            "Trace what happens step-by-step when item 0 is deleted from `[A, B, C]` with index keys.",
            "Call out the exception: static append-only lists with no local state.",
            "Give a concrete example (e.g., wrong checkbox/input text staying on deleted row)."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "What happens if you generate `key={Math.random()}` inside render?",
            "When IS index as key acceptable?"
        ],
        "sample_answer": (
            "Core Concept: React uses the `key` prop to match list elements between previous and next renders so local state stays paired with the right record.\n"
            "How It Works: If you delete row 0 (`Alice`) using `key={index}`, row `Bob` moves from index 1 to index 0. React assumes index 0 is still the same component instance, so Alice's typed input or checkbox state leaks onto Bob.\n"
            "Trade-off / Trap: Generating random keys on every render forces React to destroy and recreate every DOM node from scratch, killing performance and losing input focus.\n"
            "Real Example: Always pass unique record IDs (`key={candidate.id}`); index is only safe when items are static and never reordered or edited."
        ),
    },
    {
        "id": "tech_fe_eventloop",
        "domains": ["frontend", "algorithms"],
        "topic": "JavaScript Event Loop",
        "difficulty": "Intermediate",
        "question": "In JavaScript, what order do synchronous code, `Promise.then()`, and `setTimeout(..., 0)` run in, and why?",
        "plain_meaning": "Trace step-by-step why Promises finish BEFORE `setTimeout(0)` even when written later in the file.",
        "why_asked": "Core JS runtime question to ensure you avoid UI stalls and async race bugs.",
        "look_for": ["Call stack drains completely first", "All Microtasks (Promises) run before any Macrotask", "setTimeout queues in Macrotask queue after microtasks"],
        "key_terms": ["Call Stack", "Microtask Queue", "Macrotask Queue", "Promise.then"],
        "answer_blueprint": _tech_blueprint(
            "Identify Call Stack, Microtask Queue, and Macrotask Queue.",
            "Trace execution order: Sync stack -> Microtask drain -> Macrotask turn.",
            "Mention microtask starvation trap (recursive Promises blocking browser paint).",
            "Walk through `console.log(1); setTimeout(2); Promise(3); log(4)` -> `1, 4, 3, 2`."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "Where does `requestAnimationFrame` fit relative to microtasks?",
            "How would you prevent a heavy loop from freezing UI input?"
        ],
        "sample_answer": (
            "Core Concept: JavaScript runs synchronous statements on one Call Stack, then clears all queued Microtasks before picking one Macrotask per event loop tick.\n"
            "How It Works: First all top-level sync statements run. Next the runtime empties the entire Microtask Queue (`Promise.then`, `queueMicrotask`), and only then executes waiting timers like `setTimeout(..., 0)` from the Macrotask Queue.\n"
            "Trade-off / Trap: Queuing infinite microtasks starves the event loop so timers and UI repaints never execute.\n"
            "Real Example: `log(1)`, `setTimeout(log(2), 0)`, `Promise.resolve().then(() => log(3))`, `log(4)` always outputs `1, 4, 3, 2`."
        ),
    },
    {
        "id": "tech_fe_vitals",
        "domains": ["frontend", "ui_ux_product"],
        "topic": "Web Performance",
        "difficulty": "Advanced",
        "question": "What do LCP, INP, and CLS measure, and how do you fix a slow React dashboard?",
        "plain_meaning": "Break down the 3 Google Core Web Vitals (loading speed, tap responsiveness, visual stability) and practical code changes that speed them up.",
        "why_asked": "Connects frontend code directly to conversion rates and mobile UX.",
        "look_for": ["LCP = largest hero load (code-split + preload)", "INP = tap/input latency (yield main thread / debounce)", "CLS = layout shift (fixed dimensions / skeletons)"],
        "key_terms": ["LCP", "INP", "CLS", "React.lazy", "skeleton"],
        "answer_blueprint": _tech_blueprint(
            "Define each metric simply (Load, Input Delay, Visual Jump).",
            "Match 1 concrete fix per metric (route splitting, debouncing heavy renders, reserving box space).",
            "Call out heavy third-party chart/PDF bundles bloating main bundle.",
            "Cite concrete bundle split or INP drop."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "Which CSS properties animate smoothly on the GPU without triggering reflow?",
            "How do you cancel stale API calls when a user types quickly?"
        ],
        "sample_answer": (
            "Core Concept: LCP tracks how fast the main content paints (<2.5s), INP measures click/keystroke responsiveness (<200ms), and CLS measures unexpected visual layout jumps (<0.1).\n"
            "How It Works: Improve LCP with `React.lazy` route splitting and image preloading; cut INP by debouncing expensive search filters and moving heavy work off the main thread; keep CLS near 0 by setting explicit aspect ratios and matching skeleton loaders.\n"
            "Trade-off / Trap: Animating `top`/`left`/`height` forces full browser layout recalculations; stick to `transform` and `opacity`.\n"
            "Real Example: Lazy-loading heavy Plotly charts only on Analytics tabs can cut initial JS download significantly on Home."
        ),
    },
    # Backend & Database
    {
        "id": "tech_be_nplus1",
        "domains": ["backend", "database"],
        "topic": "ORM Query Optimization",
        "difficulty": "Intermediate",
        "question": "What is the N+1 query problem in Django or SQL ORMs, and how do `select_related` and `prefetch_related` solve it?",
        "plain_meaning": "Explain why fetching a list of 50 items often silently triggers 51 database queries in a loop, and how eager loading collapses them into 1-2 queries.",
        "why_asked": "N+1 is the #1 cause of sluggish backend APIs as tables grow.",
        "look_for": ["Lazy foreign-key access inside loops triggers N extra queries", "select_related = SQL JOIN for ForeignKey/OneToOne", "prefetch_related = 2 batched queries for ManyToMany/reverse"],
        "key_terms": ["select_related", "prefetch_related", "SQL JOIN", "query count"],
        "answer_blueprint": _tech_blueprint(
            "Explain why 1 list query + loop causes 1 + N DB trips.",
            "Contrast `select_related` (single JOIN) vs `prefetch_related` (IN batch query).",
            "Mention over-fetching unused columns if joining wide tables blindly.",
            "Give clear code diff (`Resume.objects.select_related('owner')`)."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "How do you detect N+1 queries automatically in local dev or CI?",
            "What happens if you combine `.only()` or `.annotate(Count(...))`?"
        ],
        "sample_answer": (
            "Core Concept: N+1 occurs when fetching N parent rows in 1 query and then running N hidden SQL queries inside a loop while accessing related records.\n"
            "How It Works: In Django, `select_related('owner')` runs a single SQL JOIN for ForeignKey/OneToOne links, whereas `prefetch_related('analyses')` fetches children in one second query using `WHERE resume_id IN (...)` and maps them in Python.\n"
            "Trade-off / Trap: Using `select_related` on huge many-to-many sets multiplies duplicate rows over the wire; use `prefetch_related` + `.only()` for multi-row relations.\n"
            "Real Example: Adding `.select_related('owner').annotate(count=Count('analyses'))` dropped a 50-item API endpoint from 51 SQL queries down to 1."
        ),
    },
    {
        "id": "tech_be_idempotency",
        "domains": ["backend", "system_design"],
        "topic": "API Reliability",
        "difficulty": "Advanced",
        "question": "How do you prevent duplicate charges or records when a client retries a timed-out POST request?",
        "plain_meaning": "Explain how backends safely ignore duplicate retries caused by spotty mobile networks or timeouts.",
        "why_asked": "Tests practical distributed API engineering beyond CRUD.",
        "look_for": ["Client sends unique UUID Idempotency-Key header", "Server enforces UNIQUE key + atomic DB transaction", "Replays cached first outcome on repeat key"],
        "key_terms": ["Idempotency-Key", "transaction.atomic", "UNIQUE index", "retry"],
        "answer_blueprint": _tech_blueprint(
            "Define idempotency in plain words (same request twice -> same effect once).",
            "Trace the `Idempotency-Key` storage lookup inside `transaction.atomic()`.",
            "Call out conflict rule: reject if same key arrives with DIFFERENT payload parameters.",
            "Walk through a timeout retry example on checkout or job creation."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "What if two identical retries hit two servers at the exact same millisecond?",
            "How long should idempotency keys remain stored?"
        ],
        "sample_answer": (
            "Core Concept: An idempotent endpoint ensures retrying a timed-out POST executes the state change at most once and returns the original response.\n"
            "How It Works: Clients generate a UUID `Idempotency-Key` header per logical action. Inside `transaction.atomic()`, the backend checks/inserts that key under a `UNIQUE` DB constraint, runs the write, and saves the response JSON.\n"
            "Trade-off / Trap: Simply checking Redis `GET key` before writing has a race window if two identical packets hit concurrently; rely on a database `UNIQUE` insert lock and TTL cleanup.\n"
            "Real Example: Retrying a timed-out payment POST returns the saved 200 receipt from step one without billing the card twice."
        ),
    },
    {
        "id": "tech_db_btree",
        "domains": ["database", "backend", "data_ml"],
        "topic": "SQL Indexing",
        "difficulty": "Intermediate",
        "question": "How does column order affect a Composite B-Tree index, and why does `OFFSET` pagination slow down on deep pages?",
        "plain_meaning": "Explain why `(role, created_at)` works for filtering by `role` alone, fails for filtering by `created_at` alone, and why Page 1000 is slow with `OFFSET`.",
        "why_asked": "Database indexing decisions decide whether production queries take 2ms or 5 seconds.",
        "look_for": ["Left-to-right prefix rule (must use leading column)", "Equality columns first, Range/Sort columns after (ESR)", "Keyset cursor seek vs OFFSET scanning & discarding rows"],
        "key_terms": ["B-Tree", "leading column", "keyset pagination", "OFFSET"],
        "answer_blueprint": _tech_blueprint(
            "Compare a composite index to a phonebook sorted by `(Last Name, First Name)`.",
            "Explain why querying only the 2nd column breaks sorted lookup + how keyset seeks.",
            "Warn against wrapping indexed columns (`WHERE LOWER(email)`).",
            "Show keyset SQL: `WHERE created_at < last_ts ORDER BY created_at DESC LIMIT 20`."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "What happens if you add `CREATE INDEX` without `CONCURRENTLY` in Postgres?",
            "When would you use a GIN index instead of B-Tree?"
        ],
        "sample_answer": (
            "Core Concept: A composite B-Tree sorts keys left-to-right, just like a phonebook sorted by `(role, created_at)`.\n"
            "How It Works: Filtering by `role` jumps directly into that section, whereas filtering purely by `created_at` forces a scan across every role. Similarly, `OFFSET 50000` still scans and discards 50,000 rows, while keyset cursor seeks (`WHERE created_at < $last_cursor LIMIT 20`) stay `O(log N)`.\n"
            "Trade-off / Trap: Keyset pagination does not support jumping directly to arbitrary 'Page 42', so UIs use Next/Prev or infinite scroll.\n"
            "Real Example: Indexing `(target_role, created_at DESC)` makes role-filtered resume feeds stay ~2ms even at millions of rows."
        ),
    },
    {
        "id": "tech_be_cache",
        "domains": ["backend", "system_design"],
        "topic": "Caching & Consistency",
        "difficulty": "Intermediate",
        "question": "What causes a Cache Stampede (Thundering Herd), and how do you protect your database when hot keys expire?",
        "plain_meaning": "Explain what happens if a super-popular cached item expires while 5,000 users request it at once, and how you stop them from crashing the DB.",
        "why_asked": "Shows real understanding of Redis/cache failure modes beyond `cache.set(k, v)`.",
        "look_for": ["Concurrent cache misses overwhelm primary DB simultaneously", "TTL Jitter staggers batch expirations", "Singleflight mutex / stale-while-revalidate refreshes once"],
        "key_terms": ["TTL jitter", "singleflight", "stale-while-revalidate", "cache-aside"],
        "answer_blueprint": _tech_blueprint(
            "Define Cache Stampede simply.",
            "Explain 2-3 defenses: random TTL jitter, singleflight coalescing lock, background warmup.",
            "Mention Read-Your-Own-Writes lag or negative caching for missing IDs.",
            "Show simple formula: `ttl = 300 + random(0, 60)`."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "What if attackers request random non-existent IDs that never cache?",
            "How do you handle a user updating their profile and refreshing immediately?"
        ],
        "sample_answer": (
            "Core Concept: A Cache Stampede happens when a heavily read cache key (or batch of keys) expires at once, sending thousands of simultaneous misses straight to the database.\n"
            "How It Works: First add randomized TTL jitter (`base + rand(15, 90)s`) so keys expire smoothly over time; second apply singleflight locking so only ONE worker queries Postgres on miss while peers wait or serve briefly stale cache.\n"
            "Trade-off / Trap: Always set a short timeout on Redis/DB fallback so a transient Redis outage degrades gracefully instead of throwing 500s.\n"
            "Real Example: Adding TTL jitter on `/api/dashboard/metrics/` prevents hourly cache expiration spikes."
        ),
    },
    # Cloud / DevOps / SRE
    {
        "id": "tech_ops_probes",
        "domains": ["devops", "system_design"],
        "topic": "Kubernetes Reliability",
        "difficulty": "Intermediate",
        "question": "What is the difference between Liveness, Readiness, and Startup probes in Kubernetes?",
        "plain_meaning": "Explain cleanly what Kubernetes does when each health check fails, and why checking your database inside a Liveness probe can take down the whole cluster.",
        "why_asked": "Misconfigured probes are one of the top real causes of cascading container outages.",
        "look_for": ["Readiness pauses traffic routing without killing pod", "Liveness kills and restarts wedged containers", "Never couple Liveness to external DB health"],
        "key_terms": ["livenessProbe", "readinessProbe", "startupProbe", "cascade failure"],
        "answer_blueprint": _tech_blueprint(
            "Define Readiness (can take traffic) vs Liveness (is alive) vs Startup (still booting).",
            "Explain the exact Kubernetes action when each fails.",
            "Call out the trap: tying Liveness to DB outages restarts all healthy web pods at once.",
            "Describe safe `/health/live` (process up) vs `/health/ready` (DB/Redis reachable)."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "How do you avoid dropping in-flight HTTP requests during rolling pod shutdown?",
            "What is a PodDisruptionBudget used for?"
        ],
        "sample_answer": (
            "Core Concept: Startup protects slow-booting apps during init; Readiness controls whether Service load balancers send traffic to a pod; Liveness decides whether Kubelet kills and restarts a deadlocked process.\n"
            "How It Works: When Readiness fails, traffic drains cleanly to other pods. When Liveness fails repeatedly, Kubernetes terminates and restarts the container.\n"
            "Trade-off / Trap: If `/health/live` pings PostgreSQL and the DB blips for 8 seconds, Kubernetes restarts every app container simultaneously, creating a cold-boot outage storm.\n"
            "Real Example: Keep `/health/live` fast and process-local (`200 OK`), put dependency checks on `/health/ready`, and add a 5s `preStop` sleep during drain."
        ),
    },
    {
        "id": "tech_ops_migrations",
        "domains": ["devops", "backend"],
        "topic": "Zero-Downtime Deploys",
        "difficulty": "Advanced",
        "question": "How do you safely rename or drop a database column in production without causing errors during a rolling deploy?",
        "plain_meaning": "Explain why running `ALTER TABLE RENAME/DROP COLUMN` immediately crashes live v1 containers, and how teams roll out schema changes safely across versions.",
        "why_asked": "Tests practical deployment discipline where old and new code versions overlap.",
        "look_for": ["v1 and v2 pods coexist during rollout", "Expand-and-Contract 3-step rollout", "Backfill before contract phase"],
        "key_terms": ["Expand-and-Contract", "backward compatibility", "rolling deploy", "dual-write"],
        "answer_blueprint": _tech_blueprint(
            "Identify the overlap window where old v1 and new v2 pods both talk to the same DB.",
            "Walk through Expand -> Dual-write/Migrate code -> Contract cleanup.",
            "Highlight locking risks of heavy `ALTER TABLE` without `CONCURRENTLY` / nullable defaults.",
            "Show step-by-step example renaming `full_name` -> `display_name` safely."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "What happens if your new v2 deployment fails Canary metrics halfway through?",
            "How do you backfill millions of rows without saturating DB I/O?"
        ],
        "sample_answer": (
            "Core Concept: During rolling or Blue/Green deploys, old v1 and new v2 containers share one database simultaneously, so schema mutations must stay backward-compatible.\n"
            "How It Works: Follow Expand-and-Contract: 1) Expand by adding the new nullable column (`display_name`); 2) Deploy code writing both fields, backfill old rows in chunks, and switch reads cleanly; 3) Contract by dropping the legacy column only after zero v1 pods remain.\n"
            "Trade-off / Trap: Dropping or renaming columns in one deploy breaks live v1 requests immediately.\n"
            "Real Example: Paired with Canary rollout checks on HTTP 5xx rate, every schema release can roll back instantly without broken SQL."
        ),
    },
    # Data Science & ML
    {
        "id": "tech_ml_leakage",
        "domains": ["data_ml"],
        "topic": "Validation Hygiene",
        "difficulty": "Intermediate",
        "question": "What is Data Leakage in machine learning, and how does scikit-learn's `Pipeline` prevent it?",
        "plain_meaning": "Explain why scaling or TF-IDF encoding your entire dataset before splitting gives fake-high accuracy, and how to split cleanly.",
        "why_asked": "Separates candidates who build real generalizing models from notebook copy-pasters.",
        "look_for": ["Future/test stats leak into training preprocessing", "Split FIRST, fit preprocessors strictly on training fold", "Wrap scalers/vectorizers inside Pipeline for CV"],
        "key_terms": ["train_test_split", "Pipeline", "StandardScaler", "cross-validation"],
        "answer_blueprint": _tech_blueprint(
            "Define Data Leakage in 1 clear sentence.",
            "Show why calling `fit_transform(X_all)` leaks test mean/IDF into training.",
            "Explain `Pipeline` fitting transformers inside each CV training fold automatically.",
            "Mention temporal splits on time-series/hiring data to prevent future leaks."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "Can target encoding also cause data leakage?",
            "Why is Accuracy misleading when predicting rare 0.5% fraud or churn cases?"
        ],
        "sample_answer": (
            "Core Concept: Data leakage occurs when information from outside the training fold (like test mean, TF-IDF vocabulary, or future labels) influences model training, inflating validation scores.\n"
            "How It Works: Always split train and test sets FIRST. Put preprocessing steps (`StandardScaler`, `TfidfVectorizer`) inside a `Pipeline` so `.fit()` executes strictly on training folds while validation receives `.transform()` only.\n"
            "Trade-off / Trap: Even random k-fold leaks when rows have timestamps; use `TimeSeriesSplit` or group-aware splits per candidate.\n"
            "Real Example: Moving TF-IDF inside `Pipeline` prevented optimistic offline F1 scores from collapsing on unseen incoming resumes."
        ),
    },
    {
        "id": "tech_ml_metrics",
        "domains": ["data_ml"],
        "topic": "Imbalanced Classification",
        "difficulty": "Intermediate",
        "question": "On a fraud or rare-event dataset where only 0.5% of cases are positive, why is Precision-Recall AUC better than Accuracy or ROC-AUC?",
        "plain_meaning": "Explain why saying '99% accurate' means nothing on imbalanced data, and why Precision-Recall tells you whether your alerts are actually useful.",
        "why_asked": "Most real business ML problems (fraud, churn, defects) are heavily imbalanced.",
        "look_for": ["Always predicting 0 scores 99.5% Accuracy", "ROC False Positive Rate divides by huge negative count", "PR-AUC directly captures false alarm noise on rare positives"],
        "key_terms": ["class imbalance", "Precision", "Recall", "PR-AUC", "FPR"],
        "answer_blueprint": _tech_blueprint(
            "Show the dummy-baseline Accuracy trap (99.5% accuracy while catching 0 fraud).",
            "Contrast ROC FPR (`FP / All Negatives`) vs Precision (`TP / (TP + FP)`).",
            "Note threshold tuning based on business cost of false positive vs missed negative.",
            "Give clear example reviewing flagged candidates or fraud alerts."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "What techniques help train on skewed classes cleanly?",
            "How do you check if predicted probabilities are well-calibrated?"
        ],
        "sample_answer": (
            "Core Concept: With only 0.5% positives, predicting 'negative' for every sample scores 99.5% accuracy while catching zero actual incidents.\n"
            "How It Works: ROC-AUC divides false positives by the massive pool of true negatives, making `FPR` look tiny even when half your alerts are false alarms. Precision-Recall AUC zooms strictly onto `TP`, `FP`, and `FN` so noisy predictions drop immediately.\n"
            "Trade-off / Trap: Oversampling (SMOTE) before splitting leaks duplicates; resample inside training folds only and tune probability thresholds to real business costs.\n"
            "Real Example: Optimizing F1/PR-AUC kept manual investigator queues clean without missing critical flags."
        ),
    },
    {
        "id": "tech_ml_drift",
        "domains": ["data_ml", "system_design"],
        "topic": "Production ML Monitoring",
        "difficulty": "Advanced",
        "question": "In production ML systems, what is the difference between Data Drift and Concept Drift?",
        "plain_meaning": "Explain the difference between 'users sending new types of inputs' (Data Drift) vs 'the real-world rule connecting inputs to outcomes changing' (Concept Drift).",
        "why_asked": "Tests whether you can maintain deployed models after day one.",
        "look_for": ["Data Drift = P(X) input distribution shifted", "Concept Drift = P(Y|X) relationship changed", "Statistical PSI checks vs label feedback monitoring"],
        "key_terms": ["Covariate Drift", "Concept Drift", "PSI", "retraining"],
        "answer_blueprint": _tech_blueprint(
            "Define P(X) Data Drift vs P(Y|X) Concept Drift in simple examples.",
            "Explain how you detect each (feature histograms/PSI vs delayed label accuracy).",
            "Discuss shadow testing before promoting retrained weights.",
            "Example: shifting job skills trends vs economic downturn."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "What happens if an upstream scraper breaks silently and sends nulls?",
            "How often should production models retrain?"
        ],
        "sample_answer": (
            "Core Concept: Data (Covariate) Drift means incoming feature distributions `P(X)` changed, while Concept Drift means the relationship `P(Y|X)` mapping inputs to labels shifted.\n"
            "How It Works: Data Drift can be flagged immediately via Population Stability Index (PSI) or KS tests on live inputs, even before outcomes arrive. Concept Drift requires collecting delayed ground-truth outcomes and tracking calibration/precision decay.\n"
            "Trade-off / Trap: Blindly retraining on bad recent labels amplifies bias; validate new models via shadow deployment on clean holdout sets first.\n"
            "Real Example: New job titles (Data Drift) or pandemic remote-work hiring shifts (Concept Drift) both degrade static rankers unless monitored."
        ),
    },
    {
        "id": "tech_da_window",
        "domains": ["data_ml", "database"],
        "topic": "SQL Analytics",
        "difficulty": "Easy",
        "question": "When ranking ties like `[90, 90, 80]`, what do `ROW_NUMBER()`, `RANK()`, and `DENSE_RANK()` each output?",
        "plain_meaning": "Explain the exact numbers returned by SQL's three ranking functions so you can pick the right one for top-N leaderboard queries.",
        "why_asked": "Window functions show up in almost every Data Analyst, Data Scientist, and Backend SQL round.",
        "look_for": ["ROW_NUMBER: 1, 2, 3 (no ties)", "RANK: 1, 1, 3 (skips gaps)", "DENSE_RANK: 1, 1, 2 (no gaps)"],
        "key_terms": ["ROW_NUMBER", "RANK", "DENSE_RANK", "PARTITION BY", "CTE"],
        "answer_blueprint": _tech_blueprint(
            "Give exact output tuples for `[90, 90, 80]` right upfront.",
            "Explain `PARTITION BY role ORDER BY score DESC` + CTE wrapping.",
            "Call out SQL trap: you cannot filter `WHERE ROW_NUMBER() = 1` directly without a CTE/subquery.",
            "Use case: finding top-3 resumes per target job category."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "Why must window filters sit in an outer CTE instead of WHERE?",
            "What happens in `ROW_NUMBER()` if two tied rows have no secondary tie-breaker column?"
        ],
        "sample_answer": (
            "Core Concept: For descending scores `[90, 90, 80]`, `ROW_NUMBER()` assigns `(1, 2, 3)`, `RANK()` outputs `(1, 1, 3)` leaving a gap, and `DENSE_RANK()` outputs `(1, 1, 2)` with zero gaps.\n"
            "How It Works: Combine `OVER (PARTITION BY role ORDER BY score DESC)` inside a CTE, then filter `WHERE rk <= 3` in the outer SELECT without collapsing rows like `GROUP BY`.\n"
            "Trade-off / Trap: Always add a deterministic secondary sort column (`ORDER BY score DESC, id ASC`) with `ROW_NUMBER()` so pagination order stays stable.\n"
            "Real Example: `DENSE_RANK() <= 3` cleanly shows top-3 highest ATS tiers per job role even when scores tie."
        ),
    },
    # Cybersecurity
    {
        "id": "tech_sec_ssrf_hmac",
        "domains": ["security", "backend"],
        "topic": "Application Security",
        "difficulty": "Intermediate",
        "question": "How does an SSRF attack work, and how do you protect an endpoint that fetches user-provided URLs?",
        "plain_meaning": "Explain how attackers trick a backend server into calling private internal endpoints (like cloud metadata IPs), and the exact validation rules to block it.",
        "why_asked": "SSRF is one of the highest-impact cloud vulnerabilities in modern web backends.",
        "look_for": ["Server tricked into hitting 127.0.0.1 / 169.254.169.254", "Allowlist https + resolve DNS & block private CIDRs", "Disable automatic redirects + enforce cloud IMDSv2"],
        "key_terms": ["SSRF", "169.254.169.254", "RFC1918", "IMDSv2", "DNS rebinding"],
        "answer_blueprint": _tech_blueprint(
            "Define SSRF simply in 1 sentence.",
            "List validation layers: strict HTTPS, parse hostname, resolve IP & reject private/loopback/link-local CIDRs.",
            "Call out classic bypasses: HTTP 302 redirects, decimal IPs, and DNS rebinding.",
            "Mention AWS IMDSv2 token requirement as defense-in-depth."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "Why is checking `url.includes('github.com')` unsafe?",
            "Why should webhooks also verify signatures using `hmac.compare_digest`?"
        ],
        "sample_answer": (
            "Core Concept: SSRF occurs when an attacker supplies a URL causing your backend server to send requests to private internal services or cloud instance metadata (`169.254.169.254`) to steal IAM credentials.\n"
            "How It Works: Strictly allow `https://`, parse with the language URL parser, resolve DNS right before connecting to reject loopback (`127.0.0.0/8`, `::1`), RFC1918 private IPs, and link-local ranges, and block automatic HTTP redirects.\n"
            "Trade-off / Trap: Simple string allowlists (`url.includes('github.com')`) are trivially bypassed via `github.com.evil.tld`.\n"
            "Real Example: Coupling outbound proxy CIDR rules with IMDSv2 keeps cloud metadata inaccessible even if an application check has bugs."
        ),
    },
    {
        "id": "tech_sec_oauth",
        "domains": ["security"],
        "topic": "Authentication & Tokens",
        "difficulty": "Advanced",
        "question": "Why does OAuth 2.0 need PKCE for SPAs and mobile apps, and what is JWT algorithm confusion?",
        "plain_meaning": "Explain why frontend/mobile apps can't safely keep a client secret during OAuth login, and why JWT verification must hardcode the allowed signing algorithm.",
        "why_asked": "Tests practical modern auth implementation security.",
        "look_for": ["Public apps cannot hide static client_secret", "PKCE binds auth code to dynamic per-login code_verifier", "Server must pin expected `algorithms=['RS256']`, ignoring header `alg`"],
        "key_terms": ["PKCE", "code_verifier", "alg: none", "key confusion"],
        "answer_blueprint": _tech_blueprint(
            "Explain PKCE (`code_challenge` -> `code_verifier`) in plain steps.",
            "Explain JWT `alg: none` and RSA-public-key-as-HMAC-secret attacks.",
            "State the exact fix: hardcode allowed server signing algorithm list on decode.",
            "Note short access TTL + HttpOnly refresh cookie pattern."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "Why store tokens in `HttpOnly; Secure; SameSite` cookies instead of `localStorage`?",
            "How do you revoke a compromised stateless JWT immediately?"
        ],
        "sample_answer": (
            "Core Concept: Public SPAs and mobile binaries cannot safeguard a hardcoded `client_secret`, so PKCE generates a one-time secret `code_verifier` whose SHA-256 hash goes in the login URL.\n"
            "How It Works: Even if malware intercepts the redirect `code`, `/token` refuses exchange without the original `code_verifier`. For JWT verification, legacy libraries blindly trusted the token header's `alg` field, letting attackers pass `alg: none` or verify HS256 using the public RSA key.\n"
            "Trade-off / Trap: Never use `algorithms` from the incoming token header; hardcode `algorithms=['RS256']` server-side.\n"
            "Real Example: Storing short-lived tokens safely with PKCE + HttpOnly cookies prevents both XSS token theft and code interception."
        ),
    },
    # Mobile & Game
    {
        "id": "tech_mob_perf",
        "domains": ["mobile"],
        "topic": "Mobile Architecture",
        "difficulty": "Intermediate",
        "question": "Why do long feeds need `FlatList` or `RecyclerView` instead of `ScrollView`, and where should tokens be stored on mobile?",
        "plain_meaning": "Explain how view recycling keeps scrolling at 60fps across thousands of items, and why AsyncStorage/SharedPreferences are unsafe for secrets.",
        "why_asked": "Covers two core mobile interview pillars: UI smoothness and on-device security.",
        "look_for": ["View recycling renders visible window only vs ScrollView inflating all rows", "Heavy parsing off Main/UI thread (<16ms frames)", "Hardware Keychain / Keystore for tokens"],
        "key_terms": ["view recycling", "Main Thread", "Keychain", "Keystore"],
        "answer_blueprint": _tech_blueprint(
            "Contrast eager ScrollView allocation vs windowed view recycling.",
            "Explain Main Thread 16.6ms frame budget & background offloads.",
            "Highlight on-device encryption using iOS Keychain / Android Keystore.",
            "Mention `getItemLayout` / stable keys to eliminate scroll blank flashes."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "Why does React Native's new JSI architecture feel smoother on gestures than the old async bridge?",
            "Why must game physics multiply speed by `deltaTime`?"
        ],
        "sample_answer": (
            "Core Concept: `ScrollView` renders every single row into memory upfront, crashing or lagging on long lists, whereas `FlatList`/`RecyclerView` renders only visible screen items and recycles off-screen views.\n"
            "How It Works: Keep heavy JSON parsing and image decoding on background dispatchers so the Main/UI thread hits every 16.6ms (60Hz) frame smoothly. Store OAuth tokens exclusively in iOS Keychain or Android EncryptedSharedPreferences/Keystore.\n"
            "Trade-off / Trap: Unencrypted AsyncStorage can be extracted directly from device backups.\n"
            "Real Example: Switching a 2,000-job feed to virtualized cells with memoized row props kept memory flat under 120MB."
        ),
    },
    # UI/UX & Product
    {
        "id": "tech_ux_systems",
        "domains": ["ui_ux_product", "frontend"],
        "topic": "Design Systems & Accessibility",
        "difficulty": "Intermediate",
        "question": "How do semantic Design Tokens and WCAG contrast/focus rules make UI systems maintainable and accessible?",
        "plain_meaning": "Explain why naming tokens by purpose (`surface-card`, `text-primary`) beats hardcoding `#FFF` everywhere, and the exact WCAG contrast & modal focus rules.",
        "why_asked": "Separates craft-focused designers/engineers from people shipping broken inaccessible clones.",
        "look_for": ["Semantic vs Primitive tokens allow instant Dark Mode", "4.5:1 normal / 3:1 large text WCAG AA contrast", "Modal keyboard focus trap + Escape restore"],
        "key_terms": ["semantic tokens", "WCAG 4.5:1", "focus trap", "keyboard nav"],
        "answer_blueprint": _tech_blueprint(
            "Contrast raw primitive hex tokens vs semantic role tokens.",
            "State exact WCAG AA contrast numbers (4.5:1 normal text, 3:1 large text).",
            "Detail modal dialog keyboard behavior (focus move in, Tab trap, Escape restore).",
            "Mention honoring `prefers-reduced-motion` cleanly."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "Why is pastel rose text (#FB7185) problematic directly on white backgrounds?",
            "How do you verify accessibility automatically before shipping?"
        ],
        "sample_answer": (
            "Core Concept: Semantic tokens map design intent (`surface-panel`, `text-muted`, `action-primary`) onto underlying hex primitives so Dark Mode and high-contrast variants swap at the token layer cleanly.\n"
            "How It Works: WCAG AA requires >=4.5:1 contrast for body copy and >=3:1 for large headings/controls, plus visible `:focus-visible` rings, Escape dismissal, and trapped Tab navigation inside dialogs.\n"
            "Trade-off / Trap: Bright pastel colors often pass aesthetic taste yet fail 4.5:1 readability on white surfaces; darken text tokens (`#BE185D` / `#5E3A4A`) cleanly.\n"
            "Real Example: Tokenizing Light/Dark surfaces kept every analyzer, chart, and lab control legible without per-card color hacks."
        ),
    },
    {
        "id": "tech_pm_metrics",
        "domains": ["ui_ux_product"],
        "topic": "Product Prioritization",
        "difficulty": "Intermediate",
        "question": "How does RICE scoring prioritize roadmap features, and why is stopping an A/B test early ('peeking') risky?",
        "plain_meaning": "Explain the `(Reach x Impact x Confidence) / Effort` priority formula, plus why checking p-values daily and stopping early causes false wins.",
        "why_asked": "Core product/project decision framework separating data-driven PMs from opinion-led roadmaps.",
        "look_for": ["Formula balances value vs engineering Effort", "Pair target metrics with reliability guardrails", "Peeking inflates false-positive error well past 5%"],
        "key_terms": ["RICE", "guardrail metrics", "MDE", "peeking"],
        "answer_blueprint": _tech_blueprint(
            "Break down RICE formula clearly.",
            "Explain guardrail metrics (latency/churn must not regress while conversion rises).",
            "Explain A/B peeking & pre-committed Minimum Detectable Effect sample sizes.",
            "Give real backlog prioritization trade-off example."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            "When would you override a high RICE score for an enterprise blocker?",
            "How do you measure retention rather than vanity click metrics?"
        ],
        "sample_answer": (
            "Core Concept: RICE (`(Reach * Impact * Confidence) / Effort`) ranks roadmap candidates objectively so quick high-leverage improvements beat expensive low-confidence ideas.\n"
            "How It Works: Always pair success KPIs (e.g., activation conversion) with guardrail metrics (latency, error rate, 30-day retention). For A/B tests, lock sample sizes upfront from Minimum Detectable Effect rather than stopping the first day `p < 0.05` appears.\n"
            "Trade-off / Trap: Stopping early on random mid-week variance inflates false positives past 20-30%, shipping features that later show zero lift.\n"
            "Real Example: Prioritizing upload error validation over cosmetic themes cut user drop-offs cleanly in one sprint."
        ),
    },
]

SCENARIO_QUESTIONS: List[Dict[str, Any]] = [
    {
        "id": "scen_traffic_spike",
        "domains": ["backend", "system_design", "devops"],
        "topic": "Database Saturation Crisis",
        "difficulty": "Advanced",
        "question": "Traffic spikes 10x after a viral launch, database CPU hits 99%, and API responses take 8+ seconds. Walk through your stabilization plan.",
        "plain_meaning": "Imagine the app is melting under sudden viral users right now. What do you turn off/cache in minute 1 vs fix long term?",
        "why_asked": "Tests calm triage under real scaling pressure: stop the bleeding first, diagnose before guessing.",
        "look_for": ["Shed non-critical traffic / raise rate limits immediately", "Check pg_stat_activity for lock storms & pool saturation", "Offload reads to cache/replicas & async queues"],
        "key_terms": ["rate limiting", "connection pool", "pg_stat_activity", "read replica", "queue"],
        "answer_blueprint": _scen_blueprint(
            "Protect core paths immediately (shed heavy analytics/exports, raise edge caching).",
            "Inspect live DB locks, connection count, and top slow SQL queries.",
            "Add PgBouncer connection pooling, jittered Redis cache, and read replicas.",
            "Add load tests and autoscaling circuit breakers before next campaign."
        ),
        "draft_template": _SCENARIO_TEMPLATE,
        "follow_ups": [
            "What if PgBouncer isn't deployed yet and connections hit max_connections?",
            "How do you prevent cache stampedes once you flush/enable Redis?"
        ],
        "sample_answer": (
            "Immediate Triage: Shed non-critical endpoints (heavy PDF/Excel exports, analytics charts) via gateway rate limits so core login/upload traffic breathes.\n"
            "Root-Cause Signals: Inspect `pg_stat_activity`, connection pool queues, and missing-index sequential scans burning CPU or holding row locks.\n"
            "Sustainable Fix: Enforce transaction-level connection pooling (PgBouncer), serve hot read routes from Redis with TTL jitter, route reporting to read replicas, and queue slow parsing jobs.\n"
            "Prevention Guardrails: Run load tests at 5x baseline with query-budget assertions in staging."
        ),
    },
    {
        "id": "scen_fe_bundle",
        "domains": ["frontend", "ui_ux_product"],
        "topic": "Frontend Performance Rescue",
        "difficulty": "Intermediate",
        "question": "A dashboard's initial JS download grew to 7MB, mobile load takes 9 seconds, and async panels make buttons jump mid-tap. How do you fix it?",
        "plain_meaning": "Outline step-by-step how you shrink a bloated slow React site and stop screen layout jumping on phones.",
        "why_asked": "Directly mirrors real frontend optimization work.",
        "look_for": ["Run bundle visualizer to spot largest deps", "Route/component lazy splitting via React.lazy", "Reserve explicit height/skeleton boxes to eliminate CLS"],
        "key_terms": ["bundle visualizer", "React.lazy", "tree shaking", "skeleton", "CLS"],
        "answer_blueprint": _scen_blueprint(
            "Run Rollup/Vite visualizer & Chrome Lighthouse trace to measure worst bottlenecks.",
            "Separate heavy libraries (charts, PDF generators, editors) from critical initial bundle.",
            "Apply `React.lazy` dynamic imports, icon tree-shaking, and fixed-height skeletons.",
            "Set bundle size budgets in CI to catch bloat regressions."
        ),
        "draft_template": _SCENARIO_TEMPLATE,
        "follow_ups": [
            "Why might importing `lodash` or icon packs naively bloat bundle size?",
            "How do you avoid jarring spinners when lazy chunks load?"
        ],
        "sample_answer": (
            "Immediate Triage: Run Vite/Rollup bundle visualizer and Lighthouse mobile trace to identify the heaviest megabyte modules.\n"
            "Root-Cause Signals: Almost always giant chart libraries (`plotly.js`), PDF/doc exporters, or full icon bundles eager-loaded on `/home`.\n"
            "Sustainable Fix: Dynamic-import secondary routes and charts using `React.lazy` + `Suspense`, reserve layout dimensions via matching skeletons (stopping CLS button jumps), and preload key fonts cleanly.\n"
            "Prevention Guardrails: Enforce bundle-size limits inside GitHub CI builds."
        ),
    },
    {
        "id": "scen_sec_incident",
        "domains": ["security", "devops"],
        "topic": "SOC Incident Containment",
        "difficulty": "Advanced",
        "question": "At 2 AM, SIEM alerts show encoded PowerShell commands, unusual S3 bucket reads from an IAM key, and steady 60s outbound HTTPS beacons on a build server.",
        "plain_meaning": "An attacker likely compromised an engineer's key and a CI machine. Walk through the exact sequence to stop data theft without erasing forensic evidence.",
        "why_asked": "Tests incident response order (network containment & RAM preservation BEFORE wiping/rebooting).",
        "look_for": ["Isolate host network FIRST (do NOT power off, saves RAM)", "Disable/revoke compromised IAM key & sessions immediately", "Capture RAM/disk snapshots & audit CloudTrail blast radius"],
        "key_terms": ["network isolation", "RAM dump", "IAM revocation", "CloudTrail", "C2 beaconing"],
        "answer_blueprint": _scen_blueprint(
            "Network-quarantine the server (security group deny-all) WITHOUT pulling power.",
            "Immediately deactivate exposed IAM key, invalidate active sessions, and capture volatile memory.",
            "Audit CloudTrail logs, recent CI commits/artifacts, and pivot indicators.",
            "Rotate downstream secrets, rebuild host from clean immutable image, enforce OIDC short-lived roles."
        ),
        "draft_template": _SCENARIO_TEMPLATE,
        "follow_ups": [
            "Why avoid immediately rebooting or wiping the infected server?",
            "How do you replace long-lived static IAM keys in CI/CD pipelines?"
        ],
        "sample_answer": (
            "Immediate Triage: Quarantine the CI runner's network/VLAN immediately to sever C2 communication WITHOUT turning off power, preserving volatile RAM artifacts.\n"
            "Root-Cause Signals: Disable the leaked IAM key, snapshot disk + RAM memory, and query CloudTrail to list every accessed S3 object and assumed role.\n"
            "Sustainable Fix: Rotate all reachable repository/env secrets, check build artifacts for tampering, and rebuild compromised runners from verified images.\n"
            "Prevention Guardrails: Migrate CI from static IAM keys to ephemeral OIDC federation with egress allowlists."
        ),
    },
    {
        "id": "scen_upload_pipeline",
        "domains": ["backend", "system_design", "data_ml"],
        "topic": "High-Concurrency File Architecture",
        "difficulty": "Intermediate",
        "question": "Design a pipeline to handle 50,000 concurrent PDF/DOCX resume uploads and AI analyses without crashing API server memory.",
        "plain_meaning": "Architect an upload + background AI parsing system that never buffers thousands of files inside web worker RAM at the same time.",
        "why_asked": "Directly tests scalable system design (async decoupling, backpressure, validation).",
        "look_for": ["Presigned S3/GCS direct upload keeps API workers free", "Magic bytes + 5MB limit validation before parsing", "Worker queue + concurrency semaphore + Dead Letter Queue"],
        "key_terms": ["presigned URL", "message queue", "backpressure", "magic bytes", "DLQ"],
        "answer_blueprint": _scen_blueprint(
            "Decide what happens at upload boundary (validation + direct object storage).",
            "Explain why web servers must never run heavy OCR/AI inline under traffic bursts.",
            "Describe broker queue + bounded worker pools + status polling/SSE + DLQ.",
            "Plan idempotency, retries, and stale file cleanup."
        ),
        "draft_template": _SCENARIO_TEMPLATE,
        "follow_ups": [
            "What happens if an uploaded `.pdf` actually hides executable bytes?",
            "How does the frontend know when analysis completes cleanly?"
        ],
        "sample_answer": (
            "Immediate Triage: Enforce 5MB size + extension checks up front and issue short-lived presigned S3/GCS upload URLs so heavy file bytes bypass Django API workers.\n"
            "Root-Cause Signals: Monitor queue lag depth, parse failure rate, and LLM timeout rate separately.\n"
            "Sustainable Fix: Enqueue parse jobs into SQS/RabbitMQ/Celery; isolated workers verify `%PDF`/`PK` magic bytes cleanly, run bounded concurrency calls, store results idempotently, and route poison files to a Dead Letter Queue.\n"
            "Prevention Guardrails: Expose lightweight status polling/SSE with rate-limited per-user quotas."
        ),
    },
    {
        "id": "scen_ml_decay",
        "domains": ["data_ml", "ui_ux_product"],
        "topic": "Model Quality Regression",
        "difficulty": "Advanced",
        "question": "Three months after launch, unit tests pass yet recruiters complain a candidate matching model's top rankings feel broken. How do you investigate?",
        "plain_meaning": "Code tests are green, yet production model predictions degraded quietly over time. Walk through your debugging steps.",
        "why_asked": "Checks real production ML debugging (broken upstream features -> drift -> cohort slices -> safe retraining).",
        "look_for": ["Check upstream parser nulls/schema breaks first", "Measure feature PSI drift & score distributions", "Slice metrics per role cohort & shadow-test retrained candidate"],
        "key_terms": ["upstream schema", "PSI drift", "cohort slice", "shadow model"],
        "answer_blueprint": _scen_blueprint(
            "Audit recent data inputs for silent parsing nulls or schema mismatches first.",
            "Compare feature distributions (PSI) and score calibration against training baseline.",
            "Inspect role/domain slices where errors spiked; retrain on fresh verified feedback.",
            "Run A/B or shadow evaluation before replacing production weights."
        ),
        "draft_template": _SCENARIO_TEMPLATE,
        "follow_ups": [
            "Why might aggregate accuracy stay fine while one role category collapses?",
            "How do you roll back fast if a retrained model hurts conversion?"
        ],
        "sample_answer": (
            "Immediate Triage: Inspect recent inference feature logs immediately for silent nulls or broken parser extractions (`missing_skills` empty).\n"
            "Root-Cause Signals: Run PSI distribution drift checks on input features and break down match precision across individual role categories.\n"
            "Sustainable Fix: Patch upstream parser breaks, curate updated labeled pairs reflecting newer tech stacks, and validate the retrained model in shadow mode against golden benchmarks.\n"
            "Prevention Guardrails: Add automated daily feature-null & score-drift alerts before complaints reach users."
        ),
    },
    {
        "id": "scen_az_outage",
        "domains": ["devops"],
        "topic": "High-Availability Failover",
        "difficulty": "Advanced",
        "question": "An entire cloud Availability Zone goes dark, knocking out 35% of pods and one database replica. How does your architecture survive cleanly?",
        "plain_meaning": "Design cloud infrastructure so losing a whole data center zone barely causes errors and loses zero committed data.",
        "why_asked": "Core SRE/Cloud Architect resilience scenario.",
        "look_for": ["Pods spread across 3 AZs with topologySpreadConstraints + headroom", "Automated synchronous/semi-sync DB failover to healthy zone", "Readiness/Ingress drains failed AZ endpoints quickly"],
        "key_terms": ["Multi-AZ", "topologySpreadConstraints", "PDB", "standby failover"],
        "answer_blueprint": _scen_blueprint(
            "Verify traffic drains fast from dead AZ nodes via health checks.",
            "Confirm Primary DB survived or promoted synchronous standby safely.",
            "Outline Multi-AZ pod spreading (`maxSkew=1`), extra headroom, and cross-AZ LBs.",
            "Explain chaos drills testing single-AZ blackouts before real outages."
        ),
        "draft_template": _SCENARIO_TEMPLATE,
        "follow_ups": [
            "Why do cross-AZ database replicas cost extra network transfer, and what is the trade-off?",
            "How do you avoid over-subscribing nodes if all 35% pods reschedule at once?"
        ],
        "sample_answer": (
            "Immediate Triage: Regional load balancers stop routing to unhealthy AZ endpoints within seconds as readiness probes fail.\n"
            "Root-Cause Signals: Monitor Primary DB write availability and auto-failover replication lag (`RPO = 0` via synchronous standby in another AZ).\n"
            "Sustainable Fix: Run deployments across >=3 AZs using Kubernetes `topologySpreadConstraints`, keep ~40% node capacity headroom + Cluster Autoscaler, and set PodDisruptionBudgets cleanly.\n"
            "Prevention Guardrails: Practice periodic AZ-isolation fault injection tests cleanly off-peak."
        ),
    },
    {
        "id": "scen_mobile_sync",
        "domains": ["mobile", "frontend"],
        "topic": "Offline-First Architecture",
        "difficulty": "Intermediate",
        "question": "Users edit interview notes on trains with unstable signal across phone and laptop. Design offline sync without lost or duplicate data.",
        "plain_meaning": "Explain how an app saves edits instantaneously without internet and merges changes safely when Wi-Fi returns.",
        "why_asked": "Tests local state persistence, idempotent queues, and conflict handling.",
        "look_for": ["Local SQLite/IndexedDB write-ahead queue", "Client-generated UUIDs + idempotent sync batches", "Clear conflict policy (LWW timestamp or per-field merge)"],
        "key_terms": ["IndexedDB", "client UUID", "idempotent sync", "conflict resolution"],
        "answer_blueprint": _scen_blueprint(
            "Save immediately to local device storage so UI never blocks offline.",
            "Queue ordered mutations with client-generated UUIDs and base versions.",
            "Sync idempotently on reconnect and resolve concurrent multi-device conflicts cleanly.",
            "Show clear sync state badge (Saved offline -> Syncing -> Synced)."
        ),
        "draft_template": _SCENARIO_TEMPLATE,
        "follow_ups": [
            "Why are client UUIDs better than auto-increment integer IDs offline?",
            "What happens if two devices edit different fields of the same note?"
        ],
        "sample_answer": (
            "Immediate Triage: Write every user mutation immediately to local IndexedDB/SQLite so edits feel instant offline.\n"
            "Root-Cause Signals: Assign client-generated UUIDv4 IDs + base `version` numbers inside a pending-sync outbox.\n"
            "Sustainable Fix: Flush queued batches idempotently upon network recovery; use per-field timestamps or version compare-and-swap so phone and laptop edits merge safely instead of silently overwriting.\n"
            "Prevention Guardrails: Display transparent 'Saved locally (waiting to sync)' feedback cleanly."
        ),
    },
    {
        "id": "scen_pm_crisis",
        "domains": ["ui_ux_product"],
        "topic": "Stakeholder Trade-off",
        "difficulty": "Intermediate",
        "question": "Mid-sprint, a large customer demands a custom one-off workflow while engineering alerts show latency degrading. How do you decide what ships?",
        "plain_meaning": "Balance an urgent enterprise request against rising production risk without burning out engineers or breaking existing users.",
        "why_asked": "Tests strategic prioritization, customer discovery, and protecting product stability.",
        "look_for": ["Protect baseline SLA reliability first", "Dig into underlying customer problem (80/20 config workaround)", "Never commit brittle single-tenant code silently"],
        "key_terms": ["SLA guardrail", "customer discovery", "reusable feature", "trade-off"],
        "answer_blueprint": _scen_blueprint(
            "Contain rising latency SLA risk first (reliability protects existing revenue).",
            "Interview the customer to discover the underlying workflow goal behind their custom spec.",
            "Propose a clean reusable configuration/CSV/webhook alternative.",
            "Align updated timeline & guardrails transparently with sales and engineering."
        ),
        "draft_template": _SCENARIO_TEMPLATE,
        "follow_ups": [
            "How do you say 'not right now' to an enterprise buyer without losing the deal?",
            "What proportion of sprint capacity do you reserve for reliability?"
        ],
        "sample_answer": (
            "Immediate Triage: Protect production reliability first by dedicating immediate engineering bandwidth to stop the latency regression impacting all users.\n"
            "Root-Cause Signals: Meet the enterprise buyer quickly to learn the underlying business goal rather than building their literal custom UI spec.\n"
            "Sustainable Fix: Deliver a clean reusable webhook/JSON export configuration solving 80% of their workflow right after reliability stabilizes, rather than maintaining a fragile custom fork.\n"
            "Prevention Guardrails: Keep explicit 15-20% sprint capacity reserved for SLA health so urgent requests never starve system stability."
        ),
    },
]


def _build_resume_probes(
    target_role: str,
    claimed_skills: Optional[List[str]],
    resume_text: str,
) -> Dict[str, List[Dict[str, Any]]]:
    """Synthesize clear, understandable skill-grounded questions from the user's resume."""
    skills_clean = [str(s).strip() for s in (claimed_skills or []) if str(s).strip()]

    if not skills_clean and resume_text:
        candidates = [
            "React", "TypeScript", "Next.js", "Python", "Django", "PostgreSQL",
            "Redis", "Docker", "Kubernetes", "AWS", "Terraform", "PyTorch",
            "TensorFlow", "GraphQL", "Kafka", "Figma", "Swift", "Kotlin",
        ]
        low = resume_text.lower()
        skills_clean = [c for c in candidates if re.search(rf"\b{re.escape(c.lower())}\b", low)]

    if not skills_clean:
        return {"technical": [], "scenario": []}

    picked = list(skills_clean)
    random.shuffle(picked)
    s1 = picked[0]
    s2 = picked[1] if len(picked) > 1 else s1

    tech_probe = {
        "id": f"resume_tech_{re.sub(r'[^a-z0-9]', '', s1.lower())}",
        "domains": ["all"],
        "topic": f"Resume Deep Dive ({s1})",
        "difficulty": "Intermediate",
        "is_resume_probe": True,
        "skill_tag": s1,
        "question": f"Your resume lists {s1} for {target_role}. Explain one challenging bottleneck or bug you solved using {s1}.",
        "plain_meaning": f"Since you claimed {s1} on your resume, walk the interviewer through a real example showing you actually built and debugged with {s1} in practice.",
        "why_asked": f"Verifies hands-on depth in {s1} rather than just keyword listing.",
        "look_for": [f"Real architectural/code details in {s1}", "Measured improvement or fix verified", "Clear trade-off awareness"],
        "key_terms": [s1, "profiling", "trade-off", "latency", "production"],
        "answer_blueprint": _tech_blueprint(
            f"Briefly explain how {s1} was used in your {target_role} project.",
            f"Describe the specific slow path, bug, or limit you encountered in {s1}.",
            f"Share why you chose that fix over alternatives in {s1}.",
            "End with measurable impact (faster builds, fewer bugs, higher throughput)."
        ),
        "draft_template": _TECH_TEMPLATE,
        "follow_ups": [
            f"What mistakes do junior developers commonly make with {s1}?",
            f"If scaling this 10x today, what would you change about your {s1} setup?"
        ],
        "sample_answer": (
            f"Core Concept: In our {target_role} stack, {s1} powered our core workflow, where default configuration began bottlenecking under growing load.\n"
            f"How It Works: Using targeted profiling, I isolated redundant work inside our {s1} layer and refactored batching + caching boundaries.\n"
            f"Trade-off / Trap: Over-tuning prematurely adds complexity, so I benchmarked baseline metrics before changing configuration.\n"
            f"Real Example: Tightening our {s1} execution path improved stability and cut processing overhead significantly across daily runs."
        ),
    }

    scen_probe = {
        "id": f"resume_scen_{re.sub(r'[^a-z0-9]', '', s2.lower())}",
        "domains": ["all"],
        "topic": f"Production Triage ({s2})",
        "difficulty": "Advanced",
        "is_resume_probe": True,
        "skill_tag": s2,
        "question": f"If your {s2} integration in a live {target_role} system starts throwing intermittent errors during peak load, how do you debug it?",
        "plain_meaning": f"Walk step-by-step through how you isolate whether {s2} settings, bad inputs, or downstream limits are failing under real traffic.",
        "why_asked": f"Tests real troubleshooting instinct around {s2} failures.",
        "look_for": ["Check logs/metrics before blind restarts", "Protect users via safe fallback/retry", f"Concrete knowledge of {s2} failure modes"],
        "key_terms": [s2, "logs", "metrics", "fallback", "timeout"],
        "answer_blueprint": _scen_blueprint(
            f"Contain user errors safely (timeouts, fallback UI, or pause noisy retries) around {s2}.",
            f"Inspect recent deploys, resource saturation, and {s2} error codes.",
            f"Apply targeted root-cause fix inside {s2} configuration or code.",
            f"Add health alerts catching {s2} degradation early next time."
        ),
        "draft_template": _SCENARIO_TEMPLATE,
        "follow_ups": [
            f"What single telemetry metric around {s2} do you check first?",
            "How do you verify the fix didn't quietly degrade another part of the pipeline?"
        ],
        "sample_answer": (
            f"Immediate Triage: Check recent deploy diffs and protect upstream callers with explicit timeouts and graceful fallback handling around {s2}.\n"
            f"Root-Cause Signals: Inspect structured error logs, connection/worker saturation, and P95 latency spikes on {s2} calls.\n"
            f"Sustainable Fix: Eliminate the bottleneck (connection pooling, bounded retries with jitter, or config limits) and ship a targeted regression test.\n"
            f"Prevention Guardrails: Wire P95 latency and 5xx error alerts directly to the {s2} integration path."
        ),
    }

    return {"technical": [tech_probe], "scenario": [scen_probe]}


def _sample_category(
    pool: Sequence[Dict[str, Any]],
    domains: Sequence[str],
    difficulty: str,
    count: int,
    exclude_texts: Optional[Sequence[str]] = None,
) -> List[Dict[str, Any]]:
    excluded = {str(x).strip().lower() for x in (exclude_texts or [])}
    dom_set = set(domains)
    diff_low = (difficulty or "all").strip().lower()
    use_diff = diff_low in {"easy", "intermediate", "advanced"}

    t1, t2, t3, t4, t5 = [], [], [], [], []
    for item in pool:
        txt_low = item["question"].strip().lower()
        unseen = txt_low not in excluded
        item_doms = set(item.get("domains") or ["all"])
        domain_match = "all" in item_doms or bool(dom_set & item_doms)
        diff_match = (not use_diff) or (str(item.get("difficulty", "")).lower() == diff_low)

        if unseen and domain_match and diff_match:
            t1.append(item)
        elif unseen and domain_match:
            t2.append(item)
        elif unseen and diff_match:
            t3.append(item)
        elif unseen:
            t4.append(item)
        else:
            t5.append(item)

    chosen: List[Dict[str, Any]] = []
    seen_q = set()
    for bucket in (t1, t2, t3, t4, t5):
        shuffled = list(bucket)
        random.shuffle(shuffled)
        for cand in shuffled:
            q_txt = cand["question"]
            if q_txt not in seen_q:
                seen_q.add(q_txt)
                chosen.append(cand)
                if len(chosen) >= count:
                    return chosen
    return chosen


def get_randomized_interview_prep(
    target_role: str = "Frontend Developer",
    resume_text: str = "",
    claimed_skills: Optional[List[str]] = None,
    difficulty: str = "all",
    count_per_round: int = 4,
    exclude_questions: Optional[List[str]] = None,
) -> Dict[str, Any]:
    """
    Generate dynamically shuffled, understandable, role-matched and resume-grounded
    interview rounds with plain meanings, answer blueprints, templates, and follow-ups.
    """
    role = target_role or "Full Stack Developer"
    domains = _resolve_role_domains(role, claimed_skills)
    safe_cnt = max(2, min(6, int(count_per_round or 4)))

    probes = _build_resume_probes(role, claimed_skills, resume_text)

    beh_items = _sample_category(
        BEHAVIORAL_QUESTIONS, domains, difficulty, safe_cnt, exclude_questions
    )
    tech_pool = list(TECHNICAL_QUESTIONS) + probes["technical"]
    tech_items = _sample_category(
        tech_pool, domains, difficulty, safe_cnt, exclude_questions
    )
    if probes["technical"] and probes["technical"][0]["question"] not in {x["question"] for x in tech_items}:
        if probes["technical"][0]["question"].lower() not in {str(x).lower() for x in (exclude_questions or [])}:
            tech_items = [probes["technical"][0]] + tech_items[: max(0, safe_cnt - 1)]

    scen_pool = list(SCENARIO_QUESTIONS) + probes["scenario"]
    scen_cnt = max(2, min(safe_cnt, len(scen_pool)))
    scen_items = _sample_category(
        scen_pool, domains, difficulty, scen_cnt, exclude_questions
    )
    if probes["scenario"] and probes["scenario"][0]["question"] not in {x["question"] for x in scen_items}:
        if probes["scenario"][0]["question"].lower() not in {str(x).lower() for x in (exclude_questions or [])}:
            scen_items = [probes["scenario"][0]] + scen_items[: max(0, scen_cnt - 1)]

    question_meta: Dict[str, Dict[str, Any]] = {}
    for cat_name, items in (
        ("behavioral", beh_items),
        ("technical", tech_items),
        ("scenario", scen_items),
    ):
        for it in items:
            question_meta[it["question"]] = {
                "id": it["id"],
                "category": cat_name,
                "topic": it.get("topic", "Interview Prompt"),
                "difficulty": it.get("difficulty", "Intermediate"),
                "plain_meaning": it.get("plain_meaning", ""),
                "why_asked": it.get("why_asked", ""),
                "answer_blueprint": it.get("answer_blueprint", []),
                "draft_template": it.get("draft_template", _BEHAVIORAL_TEMPLATE),
                "follow_ups": it.get("follow_ups", []),
                "look_for": it.get("look_for", []),
                "key_terms": it.get("key_terms", []),
                "sample_answer": it.get("sample_answer", ""),
                "is_resume_probe": bool(it.get("is_resume_probe")),
                "skill_tag": it.get("skill_tag"),
            }

    return {
        "role": role,
        "matched_domains": domains,
        "difficulty_filter": difficulty or "all",
        "is_live_ai": False,
        "is_randomized": True,
        "random_seed_id": random.randint(100000, 999999),
        "behavioral": [it["question"] for it in beh_items],
        "technical": [it["question"] for it in tech_items],
        "scenario": [it["question"] for it in scen_items],
        "question_meta": question_meta,
        "pool_stats": {
            "total_behavioral": len(BEHAVIORAL_QUESTIONS),
            "total_technical": len(TECHNICAL_QUESTIONS),
            "total_scenario": len(SCENARIO_QUESTIONS),
        },
    }


def _find_question_reference(question: str) -> Optional[Dict[str, Any]]:
    q_low = (question or "").strip().lower()
    for pool in (BEHAVIORAL_QUESTIONS, TECHNICAL_QUESTIONS, SCENARIO_QUESTIONS):
        for item in pool:
            if item["question"].strip().lower() == q_low:
                return item
    q_words = set(re.findall(r"[a-z]{4,}", q_low))
    best_item = None
    best_overlap = 0
    if q_words:
        for pool in (TECHNICAL_QUESTIONS, SCENARIO_QUESTIONS, BEHAVIORAL_QUESTIONS):
            for item in pool:
                words = set(re.findall(r"[a-z]{4,}", item["question"].lower()))
                overlap = len(q_words & words)
                if overlap > best_overlap:
                    best_overlap = overlap
                    best_item = item
    return best_item if best_overlap >= 2 else None


def evaluate_interview_answer_dynamic(
    question: str,
    answer: str,
    target_role: str = "Software Engineer",
) -> Dict[str, Any]:
    """
    Evaluate an interview response dynamically across Situation, Task, Action,
    and Result signals, returning clear gap advice and formatted reference answer.
    """
    clean_ans = (answer or "").strip()
    role = target_role or "Software Engineer"
    ref_item = _find_question_reference(question)

    default_model_answer = (
        ref_item["sample_answer"]
        if ref_item and ref_item.get("sample_answer")
        else (
            f"Situation: In our {role} project, we uncovered a scaling bottleneck related to '{question[:55]}'.\n"
            "Task: I owned diagnosing root cause and delivering a fix without breaking live traffic.\n"
            "Action: I profiled slow paths, added targeted caching/index checks, and verified behavior with automated tests.\n"
            "Result: P95 latency improved by 48% and production error rate stayed at 0 under peak load."
        )
    )

    words = clean_ans.split()
    word_count = len(words)

    if word_count < 8:
        return {
            "score": 25,
            "clarity_rating": "Needs Expansion",
            "star_status": {
                "situation": False,
                "task": False,
                "action": False,
                "result": False,
            },
            "star_breakdown": {
                "situation": "Too brief to identify project context or what triggered the issue.",
                "task": "Clarify what goal or constraint you personally owned.",
                "action": "Add specific tools, architecture steps, or debugging checks you ran.",
                "result": "Include at least one measurable outcome (%, ms, time saved, uptime).",
            },
            "strengths": ["Started drafting a response"],
            "improvements": [
                "Use the 'Insert Answer Template' button above to structure Situation, Task, Action, and Result (~60-120 words).",
                "Include concrete action verbs ('I profiled', 'I designed') and quantified metrics.",
            ],
            "matched_keywords": [],
            "missing_keywords": (ref_item or {}).get("key_terms", [])[:4],
            "model_answer": default_model_answer,
        }

    ans_low = clean_ans.lower()

    has_situation = bool(
        re.search(
            r"\b(when|during|while|previous|last|team|project|production|incident|legacy|sprint|problem|bottleneck|bug|outage|traffic|concept|situation)\b",
            ans_low,
        )
    ) or word_count >= 28
    has_task = bool(
        re.search(
            r"\b(my role|tasked|responsible|needed to|objective|goal|had to|asked to|owned|ownership|deadline|constraint|sla|task|works)\b",
            ans_low,
        )
    )
    action_hits = re.findall(
        r"\b(implemented|architected|designed|built|profiled|debugged|refactored|migrated|automated|optimized|reduced|isolated|configured|indexed|tested|monitored|secured|led|coordinated|benchmarked)\b",
        ans_low,
    )
    has_action = len(action_hits) >= 1
    first_person_action = bool(re.search(r"\b(i |i've |my )\b", ans_low))
    has_metrics = bool(
        re.search(
            r"(\d+%|\$\d+|\b\d+(?:\.\d+)?\s*(?:ms|s|sec|seconds|min|minutes|hours|days|users|requests|rps|qps|x|times|kb|mb|gb)\b|\bzero\b|\bfrom \d+\s+to \d+\b)",
            ans_low,
        )
    )

    ref_terms = (ref_item or {}).get("key_terms", [])
    matched_terms = [t for t in ref_terms if t.lower() in ans_low]
    missing_terms = [t for t in ref_terms if t.lower() not in ans_low]

    score = 32
    if word_count >= 30:
        score += 10
    if word_count >= 60:
        score += 8
    if has_situation:
        score += 10
    if has_task:
        score += 10
    if has_action:
        score += min(16, 8 + len(set(action_hits)) * 3)
    if first_person_action:
        score += 4
    if has_metrics:
        score += 14
    if matched_terms:
        score += min(8, len(matched_terms) * 3)

    score = max(25, min(97, score))

    if score >= 88:
        clarity = "Exceptional"
    elif score >= 76:
        clarity = "Strong"
    elif score >= 60:
        clarity = "Solid"
    else:
        clarity = "Developing"

    strengths: List[str] = []
    if has_situation:
        strengths.append("Established clear situational context and problem scope.")
    if has_action:
        uniq_actions = ", ".join(sorted(set(action_hits))[:3])
        strengths.append(f"Used concrete execution verbs ({uniq_actions}) instead of vague summaries.")
    if has_metrics:
        strengths.append("Included measurable numbers/metrics that panels trust.")
    if matched_terms:
        strengths.append(f"Covered core concepts: {', '.join(matched_terms[:3])}.")
    if not strengths:
        strengths.append("Addressed the core prompt directly with readable phrasing.")

    improvements: List[str] = []
    if not has_task:
        improvements.append("Explicitly state your personal goal or constraint ('My goal was to cut latency without downtime').")
    if not first_person_action:
        improvements.append("Highlight your direct contribution ('I profiled...', 'I proposed...') rather than only 'we'.")
    if not has_metrics:
        improvements.append("Quantify your Result: add exact latency drops (ms), percentage gains (%), or errors prevented.")
    if missing_terms:
        improvements.append(f"Consider including key concepts: {', '.join(missing_terms[:3])}.")
    if word_count < 45:
        improvements.append("Add 1-2 sentences explaining WHY you picked that approach over alternatives.")

    return {
        "score": score,
        "clarity_rating": clarity,
        "star_status": {
            "situation": has_situation,
            "task": has_task,
            "action": has_action,
            "result": has_metrics,
        },
        "star_breakdown": {
            "situation": "Clear context and constraint framing." if has_situation else "Set the scene clearly (project scale, bottleneck, or symptom).",
            "task": "Clear goal and ownership stated." if has_task else "Clarify what exact deliverable or SLA you owned.",
            "action": f"Strong execution steps ({', '.join(sorted(set(action_hits))[:3])})." if has_action else "Detail exact engineering choices, tools, or trade-offs used.",
            "result": "Backed with quantified impact." if has_metrics else "Add concrete numbers (%, ms, hours saved, or zero errors).",
        },
        "strengths": strengths[:3],
        "improvements": improvements[:3],
        "matched_keywords": matched_terms,
        "missing_keywords": missing_terms[:4],
        "model_answer": default_model_answer,
    }
