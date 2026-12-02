import random
from typing import Dict, Any, List, Optional, Sequence

# =============================================================================
# EXTENSIVE ROLE-SPANNING TECHNICAL INTERVIEW QUESTION BANK (62 QUESTIONS)
# =============================================================================

QUESTION_POOLS: Dict[str, List[Dict[str, Any]]] = {
    'frontend': [
        {
            "id": "fe_q1",
            "category": "Frontend & JavaScript",
            "difficulty": "Intermediate",
            "question": "What is the order of execution for: synchronous call stack, Promise.then() callback, and setTimeout(fn, 0)?",
            "options": [
                "Sync Code -> setTimeout -> Promise.then",
                "Sync Code -> Promise.then (Microtask) -> setTimeout (Macrotask)",
                "Promise.then -> Sync Code -> setTimeout",
                "setTimeout -> Sync Code -> Promise.then"
            ],
            "correct_index": 1,
            "explanation": "The synchronous call stack drains first. Then all jobs in the Microtask Queue (Promises, queueMicrotask) run before the browser yields to the Macrotask Queue (setTimeout, setInterval)."
        },
        {
            "id": "fe_q2",
            "category": "Frontend & React",
            "difficulty": "Intermediate",
            "question": "In React 18, what occurs when multiple useState setters are invoked consecutively inside a single event handler?",
            "options": [
                "Each setter triggers an immediate synchronous re-render",
                "Only the last setter executes, dropping earlier state updates",
                "React automatic batching groups them into a single re-render cycle",
                "It raises an unhandled infinite render warning"
            ],
            "correct_index": 2,
            "explanation": "React 18 introduced Automatic Batching across promises, timeouts, and native event handlers, grouping multiple state dispatches into a single render to maximize UI performance."
        },
        {
            "id": "fe_q3",
            "category": "Frontend & Web Performance",
            "difficulty": "Advanced",
            "question": "Which CSS property modifications run purely on the GPU Compositor thread without triggering Reflow (Layout) or Repaint?",
            "options": [
                "top, left, and position offsets",
                "width, height, and border-width",
                "transform and opacity",
                "margin, padding, and float"
            ],
            "correct_index": 2,
            "explanation": "transform and opacity can be composited directly by the GPU thread, bypassing both Layout (geometry calculation) and Paint (rasterization), ensuring smooth 60fps animations."
        },
        {
            "id": "fe_q4",
            "category": "Frontend & JavaScript",
            "difficulty": "Easy",
            "question": "What is the fundamental functional difference between Debouncing and Throttling?",
            "options": [
                "Debounce delays execution until a quiet period of inactivity; Throttle enforces a maximum execution frequency over fixed intervals",
                "Throttle delays execution until user stops typing; Debounce executes every 100ms continuously",
                "Debounce is for Node.js backends; Throttle is only for React UI components",
                "They are exact synonyms with identical execution patterns"
            ],
            "correct_index": 0,
            "explanation": "Debouncing postpones execution until events cease for N milliseconds (ideal for search autocomplete). Throttling enforces a rate ceiling, running at most once every N milliseconds (ideal for scroll listeners)."
        },
        {
            "id": "fe_q5",
            "category": "Frontend & React",
            "difficulty": "Advanced",
            "question": "Why can blindly wrapping every function in useCallback and every computation in useMemo degrade React performance?",
            "options": [
                "useCallback converts JavaScript into asynchronous WebAssembly",
                "The memory allocation for dependency arrays and closure comparisons can exceed the trivial cost of re-creating cheap values",
                "React disables reconciliation when useMemo is present",
                "It causes server-side rendering hydration mismatches"
            ],
            "correct_index": 1,
            "explanation": "Hooks carry memory overhead for closures and dependency array comparisons. Unless passed to a memoized child component (React.memo) or guarding heavy compute, premature memoization can hurt performance."
        },
        {
            "id": "fe_q6",
            "category": "Frontend & Security",
            "difficulty": "Intermediate",
            "question": "What is the primary mechanism to mitigate Stored Cross-Site Scripting (XSS) attacks in modern single-page applications?",
            "options": [
                "Disabling all HTTP POST requests on the client",
                "Context-aware output encoding, Content Security Policy (CSP) headers, and avoiding raw dangerouslySetInnerHTML",
                "Storing sensitive session tokens directly in window.localStorage",
                "Using base64 encoding for all frontend state variables"
            ],
            "correct_index": 1,
            "explanation": "Frameworks like React automatically escape JSX expressions. Preventing XSS also requires avoiding unsanitized HTML injection, enforcing CSP headers, and keeping session tokens in HttpOnly cookies."
        },
        {
            "id": "fe_q7",
            "category": "Frontend & Web Architecture",
            "difficulty": "Intermediate",
            "question": "What happens when an HTTP request encounters a CORS Preflight check?",
            "options": [
                "The server returns an HTTP 500 error",
                "The browser sends an HTTP OPTIONS request to verify permitted origins, methods, and headers before dispatching the actual request",
                "The browser clears the user's cookies and local storage",
                "The DNS resolver re-routes the request through a proxy"
            ],
            "correct_index": 1,
            "explanation": "For non-simple HTTP requests (e.g., Authorization headers or JSON Content-Type), the browser dispatches an OPTIONS preflight request to verify server CORS headers before sending the actual request."
        },
        {
            "id": "fe_q8",
            "category": "Frontend & React",
            "difficulty": "Easy",
            "question": "Why is using array index as a React `key` prop problematic in lists that support reordering, insertion, or deletion?",
            "options": [
                "Array indices cause syntax errors in JSX strict mode",
                "React tracks component identity by key; shifted indices bind stale DOM/hook state to the wrong data items",
                "Keys must be random Math.random() numbers on every render",
                "Indices prevent CSS Flexbox from wrapping list items"
            ],
            "correct_index": 1,
            "explanation": "When items are inserted or deleted at the start of a list, every subsequent item gets a different index key, causing React to mismatch uncontrolled inputs and component state across sibling nodes."
        },
    ],

    'backend': [
        {
            "id": "be_q1",
            "category": "Backend & ORM",
            "difficulty": "Intermediate",
            "question": "In Django or relational ORMs, what causes the N+1 query problem and how is it resolved?",
            "options": [
                "Over-indexing tables; resolved by dropping composite indexes",
                "Executing 1 parent query followed by N child queries inside a loop; resolved via select_related or prefetch_related",
                "Having more than N foreign keys in one table; resolved by JSONB columns",
                "Using SQLite in place of PostgreSQL"
            ],
            "correct_index": 1,
            "explanation": "N+1 occurs when an ORM lazily queries related rows item-by-item in a loop. In Django, select_related executes a SQL JOIN while prefetch_related performs a single batched IN-lookup."
        },
        {
            "id": "be_q2",
            "category": "Backend & API Design",
            "difficulty": "Intermediate",
            "question": "What is the role of an Idempotency Key in payment or order creation APIs?",
            "options": [
                "Encrypting cardholder numbers in transit",
                "Preventing duplicate charges when network timeouts cause client retries by returning the stored outcome for matching keys",
                "Bypassing rate limiting headers on the API gateway",
                "Compressing JSON request bodies"
            ],
            "correct_index": 1,
            "explanation": "When a client retries a timed-out POST request with the same Idempotency Key, the server recognizes it already processed that operation and replays the original outcome instead of duplicating the write."
        },
        {
            "id": "be_q3",
            "category": "Backend & Concurrency",
            "difficulty": "Advanced",
            "question": "In Python web backends, why does the GIL not prevent high concurrency in async I/O frameworks (ASGI / FastAPI)?",
            "options": [
                "The GIL is permanently disabled whenever async/await syntax is used",
                "Blocking socket and disk I/O operations release the GIL while awaiting external responses, allowing event loops to switch tasks",
                "Python compiles async coroutines into native Go goroutines",
                "ASGI spawns a new OS virtual machine for every single HTTP socket"
            ],
            "correct_index": 1,
            "explanation": "Network I/O system calls release the GIL while waiting on kernels/sockets. An async event loop suspends waiting coroutines and drives other ready coroutines smoothly on a single thread."
        },
        {
            "id": "be_q4",
            "category": "Backend & Caching",
            "difficulty": "Intermediate",
            "question": "What is the Cache Stampede (Thundering Herd) problem, and how is it mitigated?",
            "options": [
                "Redis disk storage filling completely; mitigated by deleting indexes",
                "Hot keys expiring simultaneously causing thousands of requests to hit the DB at once; mitigated with random TTL jitter, singleflight locks, or stale-while-revalidate",
                "A network cable fault on the cache replica",
                "Memory fragmentation inside browser workers"
            ],
            "correct_index": 1,
            "explanation": "When a high-traffic cache key expires (or bursts expire together), concurrent misses slam the origin database. Adding randomized TTL jitter and request coalescing (singleflight) prevents overload."
        },
        {
            "id": "be_q5",
            "category": "Backend & Auth",
            "difficulty": "Intermediate",
            "question": "What is the primary architectural trade-off of stateless JWT access tokens compared to stateful server sessions?",
            "options": [
                "JWT payloads cannot be base64-decoded by clients",
                "Stateless JWTs verify locally without DB reads, but immediate token revocation before expiry requires shared state (e.g., short TTL + Redis denylist)",
                "Stateful sessions are vulnerable over TLS",
                "JWTs only serialize integer fields"
            ],
            "correct_index": 1,
            "explanation": "Signed JWTs allow distributed microservices to verify signatures without database calls. However, logging a compromised token out immediately requires short expiry windows plus refresh-token rotation or a shared revocation list."
        },
        {
            "id": "be_q6",
            "category": "Backend & Resilience",
            "difficulty": "Advanced",
            "question": "How does the Circuit Breaker pattern protect backend services when a downstream dependency hangs?",
            "options": [
                "It reboots the entire Kubernetes cluster on any HTTP 500",
                "After consecutive failures cross a threshold, it trips Open to fail fast immediately without waiting on timeouts, then probes recovery in Half-Open state",
                "It stores failed requests indefinitely in local RAM",
                "It disables authentication checks to reduce request time"
            ],
            "correct_index": 1,
            "explanation": "Failing fast when Open stops worker threads from piling up waiting for a hung downstream dependency, preventing cascading outages across upstream services."
        },
        {
            "id": "be_q7",
            "category": "Backend & Networking",
            "difficulty": "Easy",
            "question": "Why should outbound HTTP clients in backend services always configure both connect and read timeouts?",
            "options": [
                "To convert HTTP requests into UDP datagrams",
                "Because without timeouts, slow or hung downstream peers exhaust worker threads/sockets permanently until the whole server locks up",
                "Timeouts compress response payloads automatically",
                "Databases reject queries from clients with no timeout header"
            ],
            "correct_index": 1,
            "explanation": "Wait states without explicit deadlines cause thread-pool exhaustion under partial network degradation, turning a localized downstream outage into a full system stall."
        },
        {
            "id": "be_q8",
            "category": "Backend & APIs",
            "difficulty": "Easy",
            "question": "For pagination on rapidly changing social feeds or activity logs, why is Cursor-based (keyset) pagination superior to OFFSET pagination?",
            "options": [
                "SQL engines forbid OFFSET values above 100",
                "OFFSET scans and discards skipped rows (O(N)) and produces duplicate/skipped items on inserts; keyset cursors seek directly via indexed IDs/timestamps",
                "Cursor pagination requires zero database indexes",
                "OFFSET cannot sort columns in descending order"
            ],
            "correct_index": 1,
            "explanation": "Large OFFSET queries force the database to walk past earlier rows and drift whenever new records arrive. Keyset pagination (`WHERE created_at < last_ts ORDER BY created_at DESC LIMIT 20`) stays O(log N) and consistent."
        },
    ],

    'database': [
        {
            "id": "db_q1",
            "category": "Database & Indexing",
            "difficulty": "Intermediate",
            "question": "In a composite B-Tree index on (tenant_id, status, created_at), which WHERE clause CANNOT efficiently use this index?",
            "options": [
                "WHERE tenant_id = 42 AND status = 'ACTIVE' ORDER BY created_at DESC",
                "WHERE tenant_id = 42",
                "WHERE status = 'ACTIVE' AND created_at > '2026-01-01'",
                "WHERE tenant_id = 42 AND status = 'ACTIVE'"
            ],
            "correct_index": 2,
            "explanation": "B-Tree composite indexes follow the Left-to-Right prefix rule. Skipping the leading column (tenant_id) prevents binary traversal of the tree."
        },
        {
            "id": "db_q2",
            "category": "Database & Transactions",
            "difficulty": "Intermediate",
            "question": "What is the key difference between Optimistic and Pessimistic Concurrency Control?",
            "options": [
                "Optimistic locks tables exclusively on reads; Pessimistic never acquires locks",
                "Pessimistic acquires row locks up front (SELECT FOR UPDATE); Optimistic checks a version column at commit time and retries on conflict",
                "Pessimistic works only in NoSQL stores",
                "Optimistic eliminates all retry logic under high write contention"
            ],
            "correct_index": 1,
            "explanation": "Pessimistic locking serializes conflicting writes upfront using database row locks. Optimistic locking minimizes lock duration under low contention using compare-and-swap version checks."
        },
        {
            "id": "db_q3",
            "category": "Database & Scaling",
            "difficulty": "Advanced",
            "question": "Why is Connection Pooling (such as PgBouncer) crucial when scaling high-traffic PostgreSQL services?",
            "options": [
                "SQL tables refuse more than 5 rows without a pooler",
                "Each native PostgreSQL connection allocates a separate OS backend process and handshake overhead; a pooler multiplexes many short requests over warm sockets",
                "Poolers automatically translate SQL queries into Python",
                "Without a pooler, indexes become unsorted"
            ],
            "correct_index": 1,
            "explanation": "Spawning hundreds of idle client connections consumes excessive RAM and context-switching overhead in PostgreSQL. Transaction-level pooling lets thousands of serverless/app workers share a bounded set of DB connections."
        },
        {
            "id": "db_q4",
            "category": "Database & Storage",
            "difficulty": "Intermediate",
            "question": "What is the main operational trade-off when adopting Horizontal Database Sharding?",
            "options": [
                "Sharding splits columns into separate files",
                "Sharding distributes rows across independent database nodes for write scale, making cross-shard JOINs and distributed ACID transactions complex",
                "Sharding stores tables exclusively in browser RAM",
                "Sharding disables primary key uniqueness"
            ],
            "correct_index": 1,
            "explanation": "Sharding scales writes past a single machine ceiling, but queries spanning multiple shard keys lose local JOIN speed and single-node transactional atomicity."
        },
        {
            "id": "db_q5",
            "category": "Database & Internals",
            "difficulty": "Advanced",
            "question": "How does MVCC (Multi-Version Concurrency Control) allow readers and writers to proceed concurrently in PostgreSQL?",
            "options": [
                "Readers wait in a single global FIFO queue behind every writer",
                "Updates write new tuple versions tagged with transaction IDs so each reader sees a consistent snapshot without blocking writers",
                "PostgreSQL disables indexes during active writes",
                "All SELECT queries read unvalidated dirty uncommitted bytes"
            ],
            "correct_index": 1,
            "explanation": "Under MVCC, writers do not overwrite data in place; they append new row versions while VACUUM later reclaims dead tuples no longer visible to any active transaction snapshot."
        },
        {
            "id": "db_q6",
            "category": "Database & Query Tuning",
            "difficulty": "Easy",
            "question": "What happens to a standard B-Tree index on column `email` if your SQL query uses `WHERE LOWER(email) = 'a@b.com'`?",
            "options": [
                "The database automatically rewrites the query in lowercase and stays O(log N)",
                "The B-Tree index is bypassed unless a matching functional/expression index `LOWER(email)` or case-insensitive collation exists",
                "The database converts the B-Tree into a Hash index at runtime",
                "SQL syntax rejects functions inside WHERE clauses"
            ],
            "correct_index": 1,
            "explanation": "Wrapping an indexed column in a function hides raw sorted key values from the B-Tree planner unless an expression index on that exact function exists."
        },
    ],

    'system_design': [
        {
            "id": "sd_q1",
            "category": "System Design & Distributed Systems",
            "difficulty": "Advanced",
            "question": "According to the CAP Theorem, when a network partition (P) isolates distributed nodes, what choice must the system make?",
            "options": [
                "Between Latency and Encryption",
                "Between Consistency (reject writes/reads to avoid stale views: CP) and Availability (serve every reachable request despite possible staleness: AP)",
                "Between SQL and XML",
                "To automatically shut down all load balancers"
            ],
            "correct_index": 1,
            "explanation": "Network partitions happen in real distributed infrastructure. During a partition, a datastore either refuses potentially stale writes/reads (CP) or accepts diverging updates to remain available (AP)."
        },
        {
            "id": "sd_q2",
            "category": "System Design & Scalability",
            "difficulty": "Intermediate",
            "question": "Why are durable Message Queues (Kafka, SQS, RabbitMQ) used to offload resume parsing or email workflows from HTTP handlers?",
            "options": [
                "HTTP requests cannot carry text fields longer than 500 characters",
                "Queues smooth burst spikes, isolate slow downstream work from request threads, and enable retries with Dead Letter Queues",
                "Queues replace relational storage completely",
                "Message brokers compile frontend bundles automatically"
            ],
            "correct_index": 1,
            "explanation": "Asynchronous job queues keep API response latency low during traffic spikes while providing backpressure control and retry guarantees when workers restart."
        },
        {
            "id": "sd_q3",
            "category": "System Design & Consistency",
            "difficulty": "Advanced",
            "question": "How do systems prevent Read-Your-Own-Writes staleness immediately after a user updates profile data in a Primary/Replica setup?",
            "options": [
                "Disable read replicas across all endpoints permanently",
                "Route the writing user's reads to the Primary node for a brief consistency window or track replication commit tokens (LSN)",
                "Force every user browser to reload 5 times",
                "Turn off TCP acknowledgements"
            ],
            "correct_index": 1,
            "explanation": "Because asynchronous replicas lag by milliseconds, pinning a writer's subsequent reads to Primary (or checking replica LSN catch-up) prevents users from seeing stale un-updated screens."
        },
        {
            "id": "sd_q4",
            "category": "System Design & Partitioning",
            "difficulty": "Intermediate",
            "question": "Why is Consistent Hashing preferred over naive `hash(key) % N` when routing requests across dynamic cache nodes?",
            "options": [
                "Modulo hashing is unsupported in 64-bit CPUs",
                "Adding or removing a node with naive modulo remaps nearly all keys simultaneously, whereas Consistent Hashing only moves ~1/N keys",
                "Consistent Hashing guarantees O(1) sorting of arbitrary strings",
                "Consistent Hashing eliminates network latency across continents"
            ],
            "correct_index": 1,
            "explanation": "Consistent Hashing places nodes and keys on a hash ring (often with virtual nodes). When a cache server joins or leaves, only keys mapped to that immediate arc redistribute, preventing cluster-wide cache misses."
        },
        {
            "id": "sd_q5",
            "category": "System Design & Rate Limiting",
            "difficulty": "Intermediate",
            "question": "Which advantage does the Sliding Window Counter (or Token Bucket) algorithm have over a simple Fixed Window Counter for API rate limiting?",
            "options": [
                "It uses zero RAM on API gateways",
                "It eliminates boundary burst spikes where a client fires 2x quota across the edge of two adjacent minute windows",
                "It bypasses HTTP 429 status codes",
                "It works only for WebSockets"
            ],
            "correct_index": 1,
            "explanation": "Fixed windows allow 100 requests at 12:00:59 and another 100 at 12:01:01 (200 in 2 seconds). Token Bucket and Sliding Window smooth bursts evenly across rolling time bounds."
        },
        {
            "id": "sd_q6",
            "category": "System Design & Reliability",
            "difficulty": "Easy",
            "question": "What is the role of a Dead Letter Queue (DLQ) in event-driven pipelines?",
            "options": [
                "Deleting user accounts after 30 days",
                "Isolating poisoned or repeatedly failing messages after max retries so they do not block healthy queue throughput forever",
                "Encrypting database backups before archive",
                "Balancing TLS handshakes across zones"
            ],
            "correct_index": 1,
            "explanation": "Without a DLQ, a single malformed message can trigger endless retry loops that stall consumer groups. Moving it to a DLQ keeps main queues flowing while alerting engineers to inspect payloads."
        },
    ],

    'devops': [
        {
            "id": "ops_q1",
            "category": "DevOps & Kubernetes",
            "difficulty": "Intermediate",
            "question": "In Kubernetes, what is the critical behavioral distinction between Liveness and Readiness probes?",
            "options": [
                "Liveness monitors RAM limits; Readiness manages persistent disk volumes",
                "Failed Liveness triggers Kubelet to kill and restart the container; failed Readiness removes the pod endpoint from Service load-balancing",
                "Readiness only works in Docker Compose",
                "Both probes delete the Deployment manifest"
            ],
            "correct_index": 1,
            "explanation": "A failing Readiness probe temporarily pauses incoming traffic (helpful during startup warmup or heavy load), whereas a failing Liveness probe signals a deadlocked process requiring container restart."
        },
        {
            "id": "ops_q2",
            "category": "DevOps & CI/CD",
            "difficulty": "Intermediate",
            "question": "Why should teams keep database schema migrations backward-compatible during Blue/Green or Rolling deployments?",
            "options": [
                "SQLite cannot add new columns after table creation",
                "Old v1 pods and new v2 pods run concurrently during rollout; dropping or renaming a column immediately crashes live v1 requests",
                "Kubernetes blocks SQL ports during pod creation",
                "Docker images cannot store schema files"
            ],
            "correct_index": 1,
            "explanation": "Zero-downtime rollouts use an Expand-and-Contract pattern: add new nullable columns/code support first, finish traffic cutover, and only drop deprecated columns once no v1 instances remain."
        },
        {
            "id": "ops_q3",
            "category": "DevOps & Infrastructure",
            "difficulty": "Intermediate",
            "question": "Why is remote state locking (e.g., S3 + DynamoDB or GCS lock) essential in shared Terraform pipelines?",
            "options": [
                "It compresses Terraform CLI binaries",
                "It prevents concurrent CI jobs from mutating state simultaneously, avoiding corrupted state files and duplicate cloud infrastructure",
                "It removes the need for IAM credentials",
                "It runs Docker containers inside state JSON"
            ],
            "correct_index": 1,
            "explanation": "Mutual-exclusion state locks guarantee two `terraform apply` jobs cannot overwrite the same remote state simultaneously."
        },
        {
            "id": "ops_q4",
            "category": "DevOps & Containers",
            "difficulty": "Easy",
            "question": "How do Docker containers isolate workloads with much lower startup overhead than full Virtual Machines?",
            "options": [
                "Containers emulate x86 hardware BIOS inside JavaScript",
                "Containers share the host Linux kernel and use namespaces (visibility isolation) and cgroups (resource caps) instead of booting a guest OS",
                "Containers bypass CPU scheduling entirely",
                "Containers only run single-line bash commands"
            ],
            "correct_index": 1,
            "explanation": "By leveraging kernel namespaces and cgroups rather than hypervisor hardware virtualization plus separate guest OS kernels, containers start in milliseconds with minimal overhead."
        },
        {
            "id": "ops_q5",
            "category": "DevOps & Observability",
            "difficulty": "Advanced",
            "question": "Why do SRE teams measure P95/P99 latency percentiles instead of relying purely on average (mean) response time?",
            "options": [
                "Mean values cannot be computed in Prometheus",
                "Averages hide severe tail latency affecting high-value/heavy users; 95% fast hits can mask 5% timing out after 10+ seconds",
                "P99 is always mathematically smaller than the mean",
                "Mean latency ignores HTTP 200 responses"
            ],
            "correct_index": 1,
            "explanation": "Latency distributions are heavily skewed. P99 reveals worst-case user pain (GC pauses, lock contention, cold starts) that mean averages wash out."
        },
        {
            "id": "ops_q6",
            "category": "DevOps & Docker",
            "difficulty": "Easy",
            "question": "What is the main advantage of multi-stage Docker builds for compiled or frontend applications?",
            "options": [
                "They skip dependency installation completely",
                "Build compilers and dev dependencies stay in intermediate stages, leaving a tiny runtime-only final image with fewer security vulnerabilities",
                "They double container startup memory usage",
                "Multi-stage builds expose source code .env files automatically"
            ],
            "correct_index": 1,
            "explanation": "Multi-stage Dockerfiles copy only compiled artifacts/dist bundles into a slim or distroless final stage, shrinking image size (often 1GB+ down to <100MB) and attack surface."
        },
    ],

    'algorithms': [
        {
            "id": "algo_q1",
            "category": "Algorithms & Data Structures",
            "difficulty": "Intermediate",
            "question": "Which data structure combination achieves true O(1) time for both `get(key)` and `put(key, value)` in an LRU Cache?",
            "options": [
                "Sorted Array + Binary Search",
                "Hash Map (key -> node pointer) + Doubly Linked List (O(1) head promotion & tail eviction)",
                "Binary Search Tree + Stack",
                "Queue + Linear Scan"
            ],
            "correct_index": 1,
            "explanation": "The Hash Map handles O(1) key lookup while node references allow detaching any item and moving it to the most-recently-used head of a Doubly Linked List in O(1) time."
        },
        {
            "id": "algo_q2",
            "category": "Algorithms & Linked Lists",
            "difficulty": "Intermediate",
            "question": "How does Floyd's Tortoise and Hare algorithm detect a linked-list cycle in O(1) auxiliary memory?",
            "options": [
                "By hashing every node address into a Set",
                "Slow pointer advances 1 step while fast pointer advances 2 steps; if cyclic, fast laps and equals slow",
                "By reversing the linked list twice",
                "By sorting node pointers in-place"
            ],
            "correct_index": 1,
            "explanation": "Because the fast pointer closes the relative gap by 1 node per iteration inside a loop, it is mathematically guaranteed to meet the slow pointer in O(N) time and O(1) extra space."
        },
        {
            "id": "algo_q3",
            "category": "Algorithms & Hashing",
            "difficulty": "Advanced",
            "question": "Under what condition does Hash Table lookup degrade from O(1) average to O(N) worst case?",
            "options": [
                "When table capacity exceeds 1,000 items",
                "Pathological hash collisions mapping keys into the same bucket without balanced-tree bucket fallbacks",
                "When keys are stored in UTF-8 encoding",
                "During parallel read-only lookups"
            ],
            "correct_index": 1,
            "explanation": "Uniform hashing distributes keys evenly (O(1) expected). Adversarial or poor hash collisions cluster keys in a single bucket chain (O(N) unless converted to balanced trees like Java HashMap)."
        },
        {
            "id": "algo_q4",
            "category": "Algorithms & Graphs",
            "difficulty": "Intermediate",
            "question": "Which algorithm orders software build tasks with directional dependencies (and detects circular dependency errors)?",
            "options": [
                "Binary Search",
                "Topological Sort (Kahn's BFS in-degree or DFS post-order on a DAG)",
                "QuickSelect",
                "Bucket Sort"
            ],
            "correct_index": 1,
            "explanation": "Kahn's algorithm repeatedly processes nodes with 0 remaining prerequisites (in-degree 0). If processed count is less than total vertices, a dependency cycle exists."
        },
        {
            "id": "algo_q5",
            "category": "Algorithms & Heaps",
            "difficulty": "Intermediate",
            "question": "To maintain the Top-K largest elements dynamically from a stream of N items where K << N, what is the optimal complexity using a Min-Heap of size K?",
            "options": [
                "O(N log N) time and O(N) space",
                "O(N log K) time and O(K) space",
                "O(N^2) time and O(1) space",
                "O(K^2) time and O(N) space"
            ],
            "correct_index": 1,
            "explanation": "Keeping a Min-Heap capped at size K allows evicting the smallest among current top-K candidates in O(log K) per element, avoiding sorting all N items."
        },
        {
            "id": "algo_q6",
            "category": "Algorithms & Strings/Arrays",
            "difficulty": "Easy",
            "question": "When solving 'Longest Substring Without Repeating Characters' in O(N) time, which two structures work together?",
            "options": [
                "Nested loops over all substrings + Bubble Sort",
                "Sliding Window (left/right pointers) + Hash Map/Set tracking latest character positions",
                "Recursion + Adjacency Matrix",
                "Stack + Depth-First Search"
            ],
            "correct_index": 1,
            "explanation": "Each character is visited at most twice by left and right pointers while the Hash Map lets left jump cleanly past duplicate occurrences in O(1)."
        },
    ],

    'security': [
        {
            "id": "sec_q1",
            "category": "Cybersecurity & Incident Response",
            "difficulty": "Intermediate",
            "question": "During a suspected live host compromise, why isolate the network FIRST instead of pulling the power plug?",
            "options": [
                "Pulling the plug voids server hardware warranties",
                "Network containment stops lateral movement while preserving volatile RAM evidence (running processes, keys, injected memory)",
                "Powering off formats the root partition automatically",
                "Antivirus scans only run during boot shutdown"
            ],
            "correct_index": 1,
            "explanation": "Volatile artifacts in RAM (fileless malware, decrypted C2 configs, open sockets) disappear permanently on power loss. Isolate the NIC/VLAN first, acquire memory/triage artifacts, then remediate."
        },
        {
            "id": "sec_q2",
            "category": "Cybersecurity & AppSec",
            "difficulty": "Intermediate",
            "question": "How does SSRF (Server-Side Request Forgery) endanger cloud deployments on AWS/GCP/Azure?",
            "options": [
                "It injects SQL statements into static PNG images",
                "Attackers trick a backend fetcher into calling internal loopback or cloud metadata IPs (e.g., 169.254.169.254) to steal temporary IAM credentials",
                "It disables TLS browser icons",
                "It steals CSS stylesheets from CDN nodes"
            ],
            "correct_index": 1,
            "explanation": "Unvalidated user URLs fetched by servers can reach non-public internal services and instance metadata endpoints unless private CIDR ranges/redirects are strictly blocked and IMDSv2 is enforced."
        },
        {
            "id": "sec_q3",
            "category": "Cybersecurity & Threat Frameworks",
            "difficulty": "Easy",
            "question": "In MITRE ATT&CK, what separates a Tactic from a Technique?",
            "options": [
                "Tactics name vendor products; Techniques name CVE numbers",
                "Tactics represent the adversary's tactical goal ('Why', e.g., Persistence); Techniques describe the concrete mechanism ('How', e.g., Scheduled Task)",
                "Techniques apply only to Windows servers",
                "They are exact synonyms"
            ],
            "correct_index": 1,
            "explanation": "ATT&CK structures adversary behavior vertically by Tactics (stage goals across the kill chain) and under each Tactic lists specific Techniques and sub-techniques."
        },
        {
            "id": "sec_q4",
            "category": "Cybersecurity & Cryptography",
            "difficulty": "Advanced",
            "question": "Why should webhook HMAC signatures and secret tokens be compared with `hmac.compare_digest` (constant-time equality) rather than `==`?",
            "options": [
                "`==` throws TypeError on hex strings in Python",
                "Standard byte-by-byte string equality exits early on the first mismatch, leaking token prefixes via timing side-channel measurements",
                "`compare_digest` automatically hashes plaintext passwords with bcrypt",
                "`==` ignores case sensitivity on SHA-256 digests"
            ],
            "correct_index": 1,
            "explanation": "Constant-time comparison evaluates all bytes regardless of where the first difference happens, neutralizing statistical remote timing attacks."
        },
        {
            "id": "sec_q5",
            "category": "Cybersecurity & SOC",
            "difficulty": "Intermediate",
            "question": "What network flow signature strongly indicates automated C2 (Command & Control) beaconing?",
            "options": [
                "A single 4GB ISO download from a CDN mirror",
                "Periodic outbound HTTP/DNS requests to a low-reputation host at low-jitter regular intervals with uniform small payloads",
                "Local ARP broadcast chatter inside one subnet",
                "High CPU utilization during backup compression"
            ],
            "correct_index": 1,
            "explanation": "Implants poll C2 infrastructure on predictable timers (e.g., every 60s +/- small jitter), producing distinct periodicity spikes in inter-arrival time analysis."
        },
        {
            "id": "sec_q6",
            "category": "Cybersecurity & Databases",
            "difficulty": "Easy",
            "question": "Why do parameterized prepared statements stop SQL Injection even when inputs contain quotes and SQL keywords?",
            "options": [
                "They remove all spaces from user names",
                "The database driver separates the compiled SQL AST command structure from bound parameter literals, preventing data from becoming executable syntax",
                "They encrypt queries in Base64",
                "They drop temporary tables after each query"
            ],
            "correct_index": 1,
            "explanation": "Bound parameters are never interpolated into the SQL parser grammar; even `'; DROP TABLE users;--` is treated strictly as an inert literal value."
        },
    ],

    'data_ml': [
        {
            "id": "ml_q1",
            "category": "Data Science & ML Evaluation",
            "difficulty": "Intermediate",
            "question": "Why does fitting StandardScaler or TF-IDF on the ENTIRE dataset before splitting into train/test cause invalid validation accuracy?",
            "options": [
                "StandardScaler runs slower on combined arrays",
                "Test-set distribution statistics (mean, variance, IDF weights) leak into training, creating optimistically biased validation scores (Data Leakage)",
                "Scikit-learn deletes duplicate rows during scaling",
                "Test targets become non-differentiable"
            ],
            "correct_index": 1,
            "explanation": "Preprocessing transformers MUST `.fit()` solely on training folds and `.transform()` validation/test folds inside a Pipeline to simulate genuinely unseen production inputs."
        },
        {
            "id": "ml_q2",
            "category": "Data Science & Metrics",
            "difficulty": "Intermediate",
            "question": "On a fraud dataset where only 0.2% of rows are positive, why is Precision-Recall AUC (PR-AUC) far more informative than Accuracy or ROC-AUC?",
            "options": [
                "Accuracy cannot exceed 90% on imbalanced datasets",
                "Predicting 'not fraud' on every row yields 99.8% accuracy and ROC-AUC ignores false-positive overload when negatives dominate",
                "PR-AUC requires zero labeled training samples",
                "ROC-AUC works exclusively on regression targets"
            ],
            "correct_index": 1,
            "explanation": "Under severe class imbalance, False Positive Rate (`FP / All Negatives`) barely moves even with huge false alarms. Precision-Recall measures the direct signal quality on the rare positive class."
        },
        {
            "id": "ml_q3",
            "category": "Data Analytics & SQL",
            "difficulty": "Easy",
            "question": "For equal tied salary rows [90k, 90k, 80k] ordered descending, what values do `ROW_NUMBER()`, `RANK()`, and `DENSE_RANK()` assign?",
            "options": [
                "All three return (1, 1, 2)",
                "ROW_NUMBER: (1, 2, 3) | RANK: (1, 1, 3) | DENSE_RANK: (1, 1, 2)",
                "ROW_NUMBER: (1, 1, 3) | RANK: (1, 2, 3) | DENSE_RANK: (1, 1, 2)",
                "ROW_NUMBER: (1, 2, 3) | RANK: (1, 2, 2) | DENSE_RANK: (1, 2, 3)"
            ],
            "correct_index": 1,
            "explanation": "ROW_NUMBER breaks ties arbitrarily sequentially; RANK shares ties and skips numbers after ties (1, 1, 3); DENSE_RANK shares ties without leaving gaps (1, 1, 2)."
        },
        {
            "id": "ml_q4",
            "category": "Machine Learning & Regularization",
            "difficulty": "Intermediate",
            "question": "How does L1 (Lasso) regularization differ structurally from L2 (Ridge) regularization in linear models?",
            "options": [
                "L1 uses gradient ascent instead of descent",
                "L1 penalty (`|w|`) pushes noisy feature weights exactly to zero (feature selection/sparsity), whereas L2 (`w^2`) shrinks weights proportionally near zero",
                "L2 only works on categorical strings",
                "L1 increases overfitting when features grow large"
            ],
            "correct_index": 1,
            "explanation": "L1 produces a diamond constraint geometry with corners on coordinate axes, naturally zeroing irrelevant features, while L2 distributes shrinkage smoothly across correlated predictors."
        },
        {
            "id": "ml_q5",
            "category": "MLOps & Production",
            "difficulty": "Advanced",
            "question": "In deployed ML pipelines, what distinguishes Data (Covariate) Drift from Concept Drift?",
            "options": [
                "Data Drift is a GPU hardware fault; Concept Drift is a Python dependency error",
                "Data Drift means input feature distributions P(X) shifted; Concept Drift means the underlying relationship P(Y|X) changed (e.g., user behavior changes)",
                "Concept Drift happens only before model training",
                "They mean identical things in ML monitoring"
            ],
            "correct_index": 1,
            "explanation": "Even if input feature ranges stay unchanged, economic or behavioral changes can alter P(Y|X) (Concept Drift), requiring label feedback loops and model retraining."
        },
        {
            "id": "ml_q6",
            "category": "Deep Learning & Architectures",
            "difficulty": "Advanced",
            "question": "Why do Transformers rely on Layer Normalization and Residual (skip) connections around self-attention and FFN blocks?",
            "options": [
                "To convert text tokens into PNG spectrograms",
                "Residual paths give gradients a direct highway during backprop while LayerNorm stabilizes activation variance per token regardless of batch size",
                "They eliminate attention matrices altogether",
                "To sort vocabulary embeddings alphabetically"
            ],
            "correct_index": 1,
            "explanation": "Residual additions mitigate vanishing gradients in deep stacked blocks, and LayerNorm normalizes across hidden dimensions per sequence item without cross-batch dependency issues."
        },
    ],

    'mobile': [
        {
            "id": "mob_q1",
            "category": "Mobile & UI Performance",
            "difficulty": "Intermediate",
            "question": "Why should long feeds in iOS/Android/React Native use `FlatList`, `RecyclerView`, or `UICollectionView` instead of a plain `ScrollView`?",
            "options": [
                "ScrollView disables vertical touch inertia",
                "ScrollView instantiates and renders every child view into memory at once, whereas virtualized lists recycle only visible viewport cells",
                "FlatList compiles views on the server",
                "RecyclerView removes image caching"
            ],
            "correct_index": 1,
            "explanation": "View recycling keeps memory flat and frame rates near 60/120fps even across thousands of feed items by detaching off-screen views and rebinding them for incoming cells."
        },
        {
            "id": "mob_q2",
            "category": "Mobile & Concurrency",
            "difficulty": "Intermediate",
            "question": "What happens when heavy JSON decoding, database I/O, or image resizing runs on the Mobile Main/UI thread?",
            "options": [
                "The battery charges slower",
                "Frame rendering stalls past 16.6ms (60Hz), causing dropped frames, UI freezes, and Android ANR / iOS watchdog kills",
                "Dark mode toggles automatically",
                "Network TLS handshakes upgrade to HTTP/3"
            ],
            "correct_index": 1,
            "explanation": "The Main thread handles touch dispatch, layout, and GPU draw passes every 8-16ms. Heavy computation belongs on background dispatch queues, Kotlin Coroutines `Dispatchers.Default`, or JSI/Worklets."
        },
        {
            "id": "mob_q3",
            "category": "Mobile & Security",
            "difficulty": "Easy",
            "question": "Where should OAuth refresh tokens and sensitive secrets be persisted in native iOS/Android applications?",
            "options": [
                "Plaintext JSON in SharedPreferences or AsyncStorage",
                "OS hardware-backed encrypted storage (iOS Keychain / Android Keystore EncryptedSharedPreferences)",
                "Inside app bundle Info.plist constants",
                "In URL query parameters across WebViews"
            ],
            "correct_index": 1,
            "explanation": "Unencrypted app storage can be extracted on rooted/jailbroken devices or device backups; hardware-backed Keychain/Keystore secures keys inside device enclave boundaries."
        },
        {
            "id": "mob_q4",
            "category": "Mobile & Sync Architecture",
            "difficulty": "Advanced",
            "question": "When building an offline-first mobile app, why are client-generated UUIDs + monotonic sync timestamps safer than relying purely on auto-increment server integer IDs?",
            "options": [
                "Mobile SQLite does not support integer columns",
                "Clients can create records, link foreign keys, and show instant optimistic UI while offline without conflicting IDs across devices on reconnect",
                "UUIDs compress photos automatically",
                "Auto-increment IDs fail TLS certificate pinning"
            ],
            "correct_index": 1,
            "explanation": "Using deterministic/random UUIDv4 or ULIDs client-side allows nested offline edits to reference stable IDs before syncing idempotently with the backend."
        },
        {
            "id": "mob_q5",
            "category": "Game & Graphics Engineering",
            "difficulty": "Intermediate",
            "question": "Why must real-time game movement integrate physics velocities using `deltaTime` (`pos += vel * dt`) instead of fixed per-frame increments?",
            "options": [
                "GPUs reject integer addition shaders",
                "Fixed increments make game speed tie directly to monitor refresh rates (a 120Hz screen moves twice as fast as 60Hz)",
                "deltaTime eliminates floating-point rounding completely",
                "It disables vertical sync automatically"
            ],
            "correct_index": 1,
            "explanation": "Multiplying velocity by elapsed frame `dt` (or stepping a fixed physics accumulator) guarantees identical real-world movement speed across 30fps, 60fps, and 144Hz devices."
        },
    ],

    'ui_ux_product': [
        {
            "id": "ux_q1",
            "category": "UI/UX & Accessibility",
            "difficulty": "Easy",
            "question": "Under WCAG 2.1 Level AA, what is the minimum contrast ratio required for normal body text against its background?",
            "options": [
                "2.0 : 1",
                "4.5 : 1 (and 3.0 : 1 for large text >= 18pt / 14pt bold)",
                "10.0 : 1 for every element",
                "Contrast ratio only applies to print PDFs"
            ],
            "correct_index": 1,
            "explanation": "4.5:1 ensures text remains readable for users with moderate visual impairments and under bright mobile glare without forcing stark pure-black-on-pure-white everywhere."
        },
        {
            "id": "ux_q2",
            "category": "Design Systems & Tokens",
            "difficulty": "Intermediate",
            "question": "Why do mature design systems separate Primitive Tokens (e.g. `rose-600`) from Semantic Tokens (e.g. `surface-danger`, `action-primary`)?",
            "options": [
                "Semantic tokens reduce PNG file sizes",
                "Components reference intent rather than raw color hexes, making Dark Mode, high-contrast themes, and rebrands a token-layer swap instead of component rewrites",
                "Browsers cannot parse hex codes directly in CSS variables",
                "Semantic tokens bypass keyboard focus styles"
            ],
            "correct_index": 1,
            "explanation": "Semantic aliasing lets one surface switch cleanly between light, dark, and high-contrast palettes without hunting raw hex literals across hundreds of UI files."
        },
        {
            "id": "ux_q3",
            "category": "Product Management & Metrics",
            "difficulty": "Intermediate",
            "question": "In the RICE prioritization framework, how are roadmap features scored for ranking?",
            "options": [
                "Revenue + Implementation - Bugs",
                "(Reach x Impact x Confidence) / Effort",
                "(Effort x Cost) / Reach",
                "Executive votes multiplied by sprint duration"
            ],
            "correct_index": 1,
            "explanation": "RICE balances expected user impact and estimation confidence in the numerator against engineering/design Effort cost in the denominator to expose high-leverage wins."
        },
        {
            "id": "ux_q4",
            "category": "UI Engineering & Core Web Vitals",
            "difficulty": "Intermediate",
            "question": "What triggers Cumulative Layout Shift (CLS) spikes when users load content feeds or async widgets?",
            "options": [
                "Using semantic `<button>` elements",
                "Injecting images, banners, or async cards above existing text without reserving fixed aspect-ratio or skeleton dimensions",
                "Enabling gzip compression on JSON APIs",
                "Using system monospace fonts inside code blocks"
            ],
            "correct_index": 1,
            "explanation": "Reserving space via explicit width/height/aspect-ratio boxes and layout-matched skeletons prevents sudden content jumps that cause accidental misclicks."
        },
        {
            "id": "ux_q5",
            "category": "Agile & Delivery Engineering",
            "difficulty": "Easy",
            "question": "What makes a Product Backlog item 'INVEST' compliant in Agile sprint planning?",
            "options": [
                "Instant, Nested, Vertical, Expensive, Strict, Technical",
                "Independent, Negotiable, Valuable, Estimable, Small, Testable",
                "Internal, Non-blocking, Visual, Encrypted, Scalable, Timed",
                "Only bugs count toward sprint capacity"
            ],
            "correct_index": 1,
            "explanation": "Stories that are Independent, Valuable, Small enough for one sprint, and paired with clear acceptance tests avoid mid-sprint blockers and hidden scope."
        },
    ],
}

# Additional deep interview questions across all 10 domains (total 86+ questions)
_EXTRA_QUESTIONS_BY_DOMAIN: Dict[str, List[Dict[str, Any]]] = {
    "frontend": [
        {
            "id": "fe_q9",
            "category": "Frontend & React",
            "difficulty": "Intermediate",
            "question": "Why should data-fetching `useEffect` hooks attach an `AbortController` signal or active boolean guard?",
            "options": [
                "To automatically compress JSON responses inside the DOM",
                "To cancel stale in-flight responses when user queries change rapidly, preventing out-of-order race conditions overwriting newer UI state",
                "Because React 18 blocks fetch calls without abort signals",
                "To persist responses across hard page refreshes"
            ],
            "correct_index": 1,
            "explanation": "If Request A resolves slower than newer Request B, blindly calling `setState(A)` overwrites newer search results with stale data unless aborted or ignored."
        },
        {
            "id": "fe_q10",
            "category": "Frontend & JavaScript",
            "difficulty": "Advanced",
            "question": "How does `Promise.all` differ from `Promise.allSettled` when handling concurrent API requests?",
            "options": [
                "Promise.all runs tasks sequentially while allSettled runs in parallel",
                "Promise.all rejects immediately on the first failing promise, whereas Promise.allSettled waits for every promise and returns each fulfilled/rejected status",
                "Promise.allSettled retries rejected requests three times automatically",
                "They behave identically in async/await try blocks"
            ],
            "correct_index": 1,
            "explanation": "Use `Promise.allSettled` for independent dashboard panels or batch webhooks where partial failures should not discard successful sibling results."
        },
    ],
    "backend": [
        {
            "id": "be_q9",
            "category": "Backend & Python",
            "difficulty": "Intermediate",
            "question": "In Python functions, why can using a mutable object like `def add(item, target=[]):` cause subtle cross-request bugs?",
            "options": [
                "Python allocates default lists in read-only memory",
                "Default arguments bind once when `def` executes, causing subsequent calls without an argument to share and mutate the exact same list instance",
                "Empty lists automatically cast to tuples after two calls",
                "Python garbage collection deletes default parameters after each iteration"
            ],
            "correct_index": 1,
            "explanation": "Mutable default parameters leak state across invocations and requests; always initialize defaults to `None` and instantiate inside the function body."
        },
        {
            "id": "be_q10",
            "category": "Backend & Transactions",
            "difficulty": "Advanced",
            "question": "When performing sequential steps inside a payment or webhook handler (debit balance -> create ledger -> emit audit log), why wrap DB writes inside `transaction.atomic()`?",
            "options": [
                "To execute all SQL statements over UDP instead of TCP",
                "To ensure either all database mutations commit together or everything rolls back cleanly on any failure, preventing partial corrupted state",
                "To convert relational rows into NoSQL JSON documents",
                "To bypass database foreign key validation"
            ],
            "correct_index": 1,
            "explanation": "ACID atomicity guarantees partial multi-table mutations never persist half-written when exceptions or timeouts interrupt a workflow."
        },
        {
            "id": "be_q11",
            "category": "Backend & API Security",
            "difficulty": "Intermediate",
            "question": "What HTTP status code should an API return for transient overload/rate-limiting (`Retry-After`) versus an unauthorized missing credential?",
            "options": [
                "200 OK with error JSON for both",
                "429 Too Many Requests for rate limiting; 401 Unauthorized for missing/invalid auth credentials (and 403 Forbidden for insufficient permissions)",
                "500 Internal Server Error for all client rejections",
                "404 Not Found for every rejected request"
            ],
            "correct_index": 1,
            "explanation": "Proper semantic HTTP codes allow API gateways, clients, and retry backoff logic to distinguish rate limits (`429`), login expiration (`401`), and permission denial (`403`)."
        },
    ],
    "database": [
        {
            "id": "db_q7",
            "category": "Database & SQL Joins",
            "difficulty": "Intermediate",
            "question": "Why does placing `WHERE right_table.status = 'ACTIVE'` after a `LEFT JOIN right_table` silently behave like an `INNER JOIN`?",
            "options": [
                "SQL engines treat WHERE and ON identically for left tables",
                "Unmatched left rows have NULL for right_table columns, which fail `right_table.status = 'ACTIVE'` in WHERE and get filtered out unless placed inside the ON clause",
                "LEFT JOIN ignores WHERE clauses completely",
                "RIGHT JOIN must always precede ORDER BY"
            ],
            "correct_index": 1,
            "explanation": "Conditions referencing nullable outer-joined tables inside `WHERE` eliminate NULL-padded unmatched rows; put right-side filters inside the `LEFT JOIN ... ON` predicate instead."
        },
        {
            "id": "db_q8",
            "category": "Database & SQL Aggregation",
            "difficulty": "Easy",
            "question": "How does `COUNT(*)` differ from `COUNT(column_name)` in SQL queries?",
            "options": [
                "COUNT(*) is deprecated in PostgreSQL",
                "COUNT(*) counts every matching row including NULLs, whereas COUNT(column_name) counts only rows where column_name is NOT NULL",
                "COUNT(column_name) counts distinct values only",
                "They always return identical counts even on nullable columns"
            ],
            "correct_index": 1,
            "explanation": "Aggregate column functions ignore NULL values; use `COUNT(*)` to count total rows regardless of nullability."
        },
    ],
    "system_design": [
        {
            "id": "sd_q7",
            "category": "System Design & Messaging",
            "difficulty": "Intermediate",
            "question": "What is 'At-Least-Once' delivery semantics in message queues, and what must consumer services implement because of it?",
            "options": [
                "Messages are delivered at most zero times; consumers need zero checks",
                "Transient broker ack losses may redeliver the same message twice, requiring idempotent consumer processing",
                "Queue partitions drop messages older than 1ms",
                "Brokers sort all events alphabetically before sending"
            ],
            "correct_index": 1,
            "explanation": "True exactly-once across external systems is prohibitively expensive; real queues guarantee at-least-once delivery and rely on idempotency keys/upserts at the sink."
        },
        {
            "id": "sd_q8",
            "category": "System Design & Scalability",
            "difficulty": "Advanced",
            "question": "When should you choose a Write-Through cache versus Write-Behind (Write-Back) cache?",
            "options": [
                "Write-Behind never persists data to databases",
                "Write-Through updates cache and DB synchronously for strong durability; Write-Behind buffers writes in cache and flushes asynchronously for extreme write throughput at risk of node-loss window",
                "Write-Through only works for static CSS assets",
                "They have identical latency and failure profiles"
            ],
            "correct_index": 1,
            "explanation": "Write-Behind coalesces hot counters (views, analytics likes) to cut DB load, whereas financial ledgers favor synchronous Write-Through durability."
        },
    ],
    "devops": [
        {
            "id": "ops_q7",
            "category": "DevOps & Kubernetes",
            "difficulty": "Advanced",
            "question": "How does a PodDisruptionBudget (PDB) protect availability during voluntary node upgrades or cluster autoscaling?",
            "options": [
                "It restarts crashed pods every 1 second",
                "It limits how many pods of a Deployment can be voluntarily evicted simultaneously, guaranteeing a minimum number/percentage remain serving",
                "It encrypts etcd volumes with KMS keys",
                "It caps monthly cloud network egress spend"
            ],
            "correct_index": 1,
            "explanation": "Without a PDB (`minAvailable` or `maxUnavailable`), node drain commands can evict all replicas simultaneously during rolling maintenance."
        },
        {
            "id": "ops_q8",
            "category": "DevOps & Networking",
            "difficulty": "Intermediate",
            "question": "Why configure a `preStop` lifecycle hook sleep (e.g., 5 seconds) inside Kubernetes pods behind load balancers?",
            "options": [
                "To delay container image pulling",
                "Endpoint removal from kube-proxy/Ingress propagates asynchronously while SIGTERM hits the container; a brief preStop wait avoids dropping in-flight traffic",
                "Linux kernels require 5 seconds before closing TCP port 80",
                "To pre-warm DNS caches inside the container"
            ],
            "correct_index": 1,
            "explanation": "Because endpoint de-registration and SIGTERM happen in parallel, immediate shutdown causes transient 502 Bad Gateway errors until load balancers stop routing to the terminating pod."
        },
    ],
    "algorithms": [
        {
            "id": "algo_q7",
            "category": "Algorithms & Search",
            "difficulty": "Intermediate",
            "question": "In Binary Search, why write `mid = left + Math.floor((right - left) / 2)` instead of `Math.floor((left + right) / 2)` in fixed-width integer languages?",
            "options": [
                "The subtraction formula runs 10x faster on modern CPUs",
                "Adding `left + right` directly can overflow 32-bit signed integers when indices exceed INT_MAX / 2",
                "`(left + right) / 2` always skips index 0",
                "Modulo arithmetic breaks array indexing"
            ],
            "correct_index": 1,
            "explanation": "Although JS Numbers are 64-bit floats, standard systems languages (C++, Java, Rust, Go) risk signed overflow on `(left + right)` for billion-element ranges."
        },
        {
            "id": "algo_q8",
            "category": "Algorithms & Graphs",
            "difficulty": "Intermediate",
            "question": "Between Breadth-First Search (BFS) and Depth-First Search (DFS), which finds the shortest path (fewest hops) in an unweighted graph?",
            "options": [
                "DFS always finds the shortest path first",
                "BFS explores nodes level-by-level by distance from source, guaranteeing minimum edge count on first reach",
                "Both guarantee shortest path equally",
                "Neither can traverse cyclic graphs even with a visited set"
            ],
            "correct_index": 1,
            "explanation": "BFS visits all distance-k neighbors before touching distance-(k+1), whereas DFS explores arbitrarily deep paths first."
        },
        {
            "id": "algo_q9",
            "category": "Algorithms & Heaps",
            "difficulty": "Advanced",
            "question": "What is the time complexity of building a Binary Heap bottom-up (Floyd's `heapify`) over an unsorted array of N items?",
            "options": [
                "O(N log N)",
                "O(N) linear time because most nodes sit near the leaves with small sift-down distances",
                "O(log N)",
                "O(N^2)"
            ],
            "correct_index": 1,
            "explanation": "Half of the nodes are leaves (height 0), a quarter have height 1, and summing the geometric series converges strictly to O(N), faster than N repeated pushes `O(N log N)`."
        },
    ],
    "security": [
        {
            "id": "sec_q7",
            "category": "Cybersecurity & OAuth",
            "difficulty": "Intermediate",
            "question": "Why is OAuth 2.0 Authorization Code flow paired with PKCE (Proof Key for Code Exchange) mandatory for SPAs and mobile apps?",
            "options": [
                "To bypass TLS HTTPS certificates locally",
                "Public clients cannot safeguard a static client_secret; PKCE binds the authorization code exchange to a per-flow cryptographic `code_verifier`, blocking code interception attacks",
                "PKCE encrypts SQL database backups automatically",
                "It eliminates user passwords globally"
            ],
            "correct_index": 1,
            "explanation": "Even if an attacker intercepts the redirect authorization code on mobile deep links or browser history, they lack the secret `code_verifier` needed at `/token`."
        },
        {
            "id": "sec_q8",
            "category": "Cybersecurity & Tokens",
            "difficulty": "Advanced",
            "question": "How did legacy JWT libraries fall victim to the `alg: none` or HMAC/RSA key-confusion vulnerability?",
            "options": [
                "JWT strings cannot contain Base64 hyphens",
                "Verifying tokens using the unverified header's `alg` claim allowed attackers to strip signatures (`alg: none`) or sign HMAC tokens with a known RSA public key",
                "JWT expiration `exp` fields ignored leap years",
                "JSON parsers executed JavaScript methods inside claims"
            ],
            "correct_index": 1,
            "explanation": "Always hardcode/allowlist the server's expected signing algorithm(s) during `jwt.decode` rather than trusting the attacker-controlled JWT header."
        },
    ],
    "data_ml": [
        {
            "id": "ml_q7",
            "category": "Data Science & Evaluation",
            "difficulty": "Intermediate",
            "question": "In Stratified K-Fold cross-validation for imbalanced classification, what does stratification preserve across every fold?",
            "options": [
                "Equal memory consumption per CPU core",
                "Matching class target proportions across each training and validation split",
                "Zero correlation between numerical columns",
                "Deterministic gradient descent learning rates"
            ],
            "correct_index": 1,
            "explanation": "Without stratification on small or imbalanced datasets, a validation fold could accidentally contain zero positive examples."
        },
        {
            "id": "ml_q8",
            "category": "Data Engineering & SQL",
            "difficulty": "Intermediate",
            "question": "Why are Common Table Expressions (CTEs) paired with Window Functions (`OVER (PARTITION BY ... ORDER BY ...)`) preferred over nested correlated subqueries?",
            "options": [
                "Window functions run without any CPU overhead",
                "Window functions compute rankings or running totals across partitions in one sorted scan without collapsing row granularity like GROUP BY",
                "Correlated subqueries fail syntax checks in MySQL 8",
                "CTEs automatically materialize permanent tables across disks"
            ],
            "correct_index": 1,
            "explanation": "Correlated subqueries can re-execute per outer row (`O(N^2)`), while window functions express per-group top-N and rolling metrics cleanly in a single pass."
        },
    ],
    "mobile": [
        {
            "id": "mob_q6",
            "category": "Mobile & Architecture",
            "difficulty": "Intermediate",
            "question": "What triggers excessive bridge overhead in React Native, and how does the New Architecture (JSI / Fabric) eliminate it?",
            "options": [
                "PNG compression; fixed by disabling Retina resolution",
                "Legacy JSON serialization across an asynchronous bridge on every scroll/gesture frame; JSI allows synchronous C++ HostObject memory invocation without serialization",
                "HTTP/1.1 keep-alive headers; fixed by WebSockets",
                "Unicode fonts inside button labels"
            ],
            "correct_index": 1,
            "explanation": "Direct C++ HostObject bindings (JSI) + Worklets keep 60/120fps gesture animations off the JS queue without marshaling JSON strings per frame."
        },
        {
            "id": "mob_q7",
            "category": "Game Engineering & Memory",
            "difficulty": "Advanced",
            "question": "Why do real-time games use Object Pooling for bullets, particles, or enemy projectiles instead of calling `new` / `instantiate` and `destroy` every frame?",
            "options": [
                "Object pools reduce texture pixel resolution automatically",
                "Continuous allocation triggers Garbage Collection stop-the-world pauses (`frame hitches`); reusing pre-allocated inactive objects eliminates GC spikes",
                "GPUs cannot render newly allocated meshes",
                "Dictionaries run faster than arrays in C#"
            ],
            "correct_index": 1,
            "explanation": "Deactivating and resetting pooled entities keeps heap churn near zero so frame times stay flat under heavy combat scenes."
        },
    ],
    "ui_ux_product": [
        {
            "id": "ux_q6",
            "category": "Product & Experimentation",
            "difficulty": "Intermediate",
            "question": "When running an A/B pricing or onboarding experiment, why is 'Peeking' (stopping early the first day p < 0.05 appears) statistically invalid?",
            "options": [
                "A/B tests only work with three variants minimum",
                "Repeated significance checks across growing samples inflate false-positive Type I error rates well above 5% unless sequential alpha spending or fixed sample sizes are enforced",
                "Google Analytics deletes events inspected before 7 days",
                "Control groups naturally convert higher on Tuesdays"
            ],
            "correct_index": 1,
            "explanation": "Random noise fluctuates past significance boundaries mid-test; commit upfront to Minimum Detectable Effect sample sizes or proper sequential testing bounds."
        },
        {
            "id": "ux_q7",
            "category": "UI Engineering & Accessibility",
            "difficulty": "Intermediate",
            "question": "For a modal dialog (`role=\"dialog\"`), which three keyboard behaviors are essential for WCAG accessibility?",
            "options": [
                "Autoplay audio, disable scrolling forever, hide cursor",
                "Move focus inside on open, trap `Tab` / `Shift+Tab` inside dialog controls, close on `Escape` and restore focus to the trigger button",
                "Force full-screen zoom on mobile Safari",
                "Bind Spacebar to close the page tab"
            ],
            "correct_index": 1,
            "explanation": "Without focus trapping and focus restoration, keyboard and screen-reader users lose track of controls behind the backdrop overlay."
        },
    ],
}

for _dom, _extra_q_list in _EXTRA_QUESTIONS_BY_DOMAIN.items():
    QUESTION_POOLS.setdefault(_dom, []).extend(_extra_q_list)


# =============================================================================
# CURATED ARCHITECTURE & ENGINEERING BLUEPRINTS POOL (20 MODULES)
# =============================================================================

CANONICAL_TRACKS_POOL: List[Dict[str, Any]] = [
    {
        "id": "tr_event_loop",
        "domain": "frontend",
        "title": "JavaScript Event Loop, Microtasks & Render Timing",
        "level": "Intermediate",
        "language": "javascript",
        "runnable_js": True,
        "key_concepts": ["Call Stack vs Web APIs", "Microtask queue starvation risk", "Macrotask vs requestAnimationFrame"],
        "code_snippet": "console.log('1: Sync start');\nsetTimeout(() => console.log('4: Macrotask timer'), 0);\nPromise.resolve()\n  .then(() => console.log('2: Microtask A'))\n  .then(() => console.log('3: Microtask B'));\nconsole.log('1.5: Sync end');",
        "common_interview_trap": "Assuming setTimeout(fn, 0) executes before pending Promises. All microtasks drain before the browser paints or enters the next macrotask."
    },
    {
        "id": "tr_react_hooks",
        "domain": "frontend",
        "title": "React 18 Stale Closure Safe Interval & Ref Pattern",
        "level": "Advanced",
        "language": "javascript",
        "runnable_js": False,
        "key_concepts": ["Stale closures in empty-dep effects", "useRef mutable container pattern", "Clean effect teardown"],
        "code_snippet": "const savedCb = useRef(callback);\nuseEffect(() => { savedCb.current = callback; }, [callback]);\nuseEffect(() => {\n  const id = setInterval(() => savedCb.current(), 1000);\n  return () => clearInterval(id);\n}, []);",
        "common_interview_trap": "Passing [] to useEffect with a setInterval reads initial state forever unless updated through a ref or functional state setter `setCount(c => c + 1)`."
    },
    {
        "id": "tr_lru_cache",
        "domain": "algorithms",
        "title": "O(1) LRU Cache Using Insertion-Ordered Map",
        "level": "Intermediate",
        "language": "javascript",
        "runnable_js": True,
        "key_concepts": ["O(1) lookup via Hash Map", "Delete-and-reinsert promotes recency", "Evict first iterator key on capacity"],
        "code_snippet": "class MiniLRU {\n  constructor(cap = 2) { this.cap = cap; this.m = new Map(); }\n  get(k) {\n    if (!this.m.has(k)) return -1;\n    const v = this.m.get(k); this.m.delete(k); this.m.set(k, v); return v;\n  }\n  put(k, v) {\n    if (this.m.has(k)) this.m.delete(k);\n    else if (this.m.size >= this.cap) this.m.delete(this.m.keys().next().value);\n    this.m.set(k, v);\n  }\n}\nconst c = new MiniLRU(2); c.put('a', 1); c.put('b', 2); c.get('a'); c.put('c', 3);\nconsole.log('Evicted b?:', c.get('b'), 'Kept a?:', c.get('a'));",
        "common_interview_trap": "Forgetting that updating an existing key in `put` must refresh its recency too AND must not evict a separate entry when size equals capacity."
    },
    {
        "id": "tr_db_indexing",
        "domain": "database",
        "title": "Composite B-Tree Indexing & Keyset Pagination",
        "level": "Intermediate",
        "language": "sql",
        "runnable_js": False,
        "key_concepts": ["Equality columns before range columns (ESR rule)", "Covering index (INCLUDE) avoids heap fetch", "Keyset seeks outperform OFFSET"],
        "code_snippet": "CREATE INDEX CONCURRENTLY idx_resumes_role_created\nON resumes (target_role, created_at DESC)\nINCLUDE (ats_score);\n\n-- Fast seek without OFFSET drift:\nSELECT id, ats_score FROM resumes\nWHERE target_role = 'Backend Developer' AND created_at < $1\nORDER BY created_at DESC LIMIT 20;",
        "common_interview_trap": "Running `CREATE INDEX` without `CONCURRENTLY` on hot PostgreSQL production tables locks writes across the table until the build completes."
    },
    {
        "id": "tr_occ_lock",
        "domain": "backend",
        "title": "Optimistic Concurrency Control & Atomic State Transition",
        "level": "Advanced",
        "language": "python",
        "runnable_js": False,
        "key_concepts": ["Atomic compare-and-set WHERE guard", "Zero read locks during HTTP I/O", "Idempotency protection on retries"],
        "code_snippet": "updated = ResumeAnalysis.objects.filter(\n    id=pk, version=expected_version\n).update(status='FINALIZED', version=F('version') + 1)\n\nif updated == 0:\n    raise ConflictError('Concurrent modification detected')",
        "common_interview_trap": "Checking `obj.status == 'PENDING'` in Python memory and calling `.save()` later creates a Time-of-Check to Time-of-Use race condition under concurrent workers."
    },
    {
        "id": "tr_circuit_breaker",
        "domain": "backend",
        "title": "Microservice Exponential Backoff with Equal Jitter",
        "level": "Intermediate",
        "language": "javascript",
        "runnable_js": True,
        "key_concepts": ["Capped exponential growth", "Random jitter stops thundering herds", "Fail fast beyond max retries"],
        "code_snippet": "function nextRetryDelay(attempt, baseMs = 100, capMs = 3000) {\n  const exp = Math.min(capMs, baseMs * Math.pow(2, attempt));\n  return Math.round(exp / 2 + Math.random() * (exp / 2));\n}\nfor (let i = 0; i < 5; i++) {\n  console.log('Attempt', i, 'wait ms:', nextRetryDelay(i));\n}",
        "common_interview_trap": "Using fixed intervals or deterministic `2^n` backoff without random jitter synchronizes retries across thousands of clients and knocks the recovering backend back offline."
    },
    {
        "id": "tr_redis_cache",
        "domain": "system_design",
        "title": "Cache-Aside with TTL Jitter Against Cache Stampedes",
        "level": "Intermediate",
        "language": "python",
        "runnable_js": False,
        "key_concepts": ["Lazy population on cache miss", "Randomized TTL offset staggers expiry", "Graceful fallback when Redis degrades"],
        "code_snippet": "def get_profile(user_id):\n    key = f'profile:{user_id}'\n    cached = redis.get(key)\n    if cached:\n        return json.loads(cached)\n    fresh = db_fetch_profile(user_id)\n    jitter = random.randint(15, 90)\n    redis.setex(key, 300 + jitter, json.dumps(fresh))\n    return fresh",
        "common_interview_trap": "Warming 100,000 cache records with an identical 3600s TTL causes an identical simultaneous expiry hurricane one hour later."
    },
    {
        "id": "tr_k8s_probes",
        "domain": "devops",
        "title": "Kubernetes Health Probes & Graceful PreStop Drain",
        "level": "Intermediate",
        "language": "yaml",
        "runnable_js": False,
        "key_concepts": ["Startup vs Readiness vs Liveness isolation", "Keep Liveness process-local", "PreStop sleep prevents in-flight 502s"],
        "code_snippet": "readinessProbe:\n  httpGet: { path: /api/health/ready/, port: 8000 }\n  periodSeconds: 5\nlivenessProbe:\n  httpGet: { path: /api/health/live/, port: 8000 }\n  periodSeconds: 15\nlifecycle:\n  preStop:\n    exec: { command: ['/bin/sh', '-c', 'sleep 5'] }",
        "common_interview_trap": "Checking PostgreSQL inside `livenessProbe`: if the DB stalls for 10 seconds, Kubernetes restarts every app pod simultaneously even though the pods are healthy."
    },
    {
        "id": "tr_tf_state",
        "domain": "devops",
        "title": "Zero-Drift Terraform Remote State & Locking",
        "level": "Intermediate",
        "language": "hcl",
        "runnable_js": False,
        "key_concepts": ["Encrypted remote state bucket", "Atomic state locking prevents races", "Plan artifact promotion in CI"],
        "code_snippet": "terraform {\n  backend \"s3\" {\n    bucket         = \"prod-tfstate-lock\"\n    key            = \"core/network.tfstate\"\n    region         = \"ap-south-1\"\n    use_lockfile   = true\n    encrypt        = true\n  }\n}",
        "common_interview_trap": "Applying manual AWS console hotfixes without importing them causes Terraform to overwrite or destroy production networking on the next run."
    },
    {
        "id": "tr_ssrf_guard",
        "domain": "security",
        "title": "SSRF Defense: DNS Resolution & Private IP CIDR Block",
        "level": "Advanced",
        "language": "javascript",
        "runnable_js": True,
        "key_concepts": ["Reject loopback/link-local metadata IPs", "Allowlist https protocol only", "Re-validate resolved IP before socket connect"],
        "code_snippet": "function isUnsafeHost(ip) {\n  return /^(127\\.|10\\.|169\\.254\\.|192\\.168\\.|172\\.(1[6-9]|2\\d|3[01])\\.)/.test(ip) || ip === '::1';\n}\n['127.0.0.1', '169.254.169.254', '10.0.5.12', '8.8.8.8'].forEach(ip => {\n  console.log(ip, 'blocked?', isUnsafeHost(ip));\n});",
        "common_interview_trap": "Only checking URL strings like `url.includes('localhost')` fails against decimal IPs (`2130706433`), IPv6 mapped `::ffff:127.0.0.1`, DNS rebinding, or HTTP 302 redirects."
    },
    {
        "id": "tr_hmac_verify",
        "domain": "security",
        "title": "Constant-Time Webhook Signature & Replay Guard",
        "level": "Intermediate",
        "language": "python",
        "runnable_js": False,
        "key_concepts": ["Verify timestamp freshness window", "Compute HMAC over timestamp + raw body", "Use constant-time comparison"],
        "code_snippet": "if abs(time.time() - float(ts)) > 300:\n    raise PermissionDenied('Expired webhook timestamp')\nsigned_payload = f'{ts}.'.encode() + request.body\nexpected = hmac.new(SECRET, signed_payload, hashlib.sha256).hexdigest()\nif not hmac.compare_digest(expected, received_sig):\n    raise PermissionDenied('Invalid webhook signature')",
        "common_interview_trap": "Skipping timestamp validation allows attackers who intercept one valid request to replay it days later against the endpoint."
    },
    {
        "id": "tr_ml_pipeline",
        "domain": "data_ml",
        "title": "Leak-Free Scikit-Learn ColumnTransformer & CV Pipeline",
        "level": "Intermediate",
        "language": "python",
        "runnable_js": False,
        "key_concepts": ["Fit scalers strictly inside each CV fold", "Handle unseen categories safely", "Separate numeric vs text transforms"],
        "code_snippet": "pipe = Pipeline([\n    ('prep', ColumnTransformer([\n        ('num', StandardScaler(), num_cols),\n        ('txt', TfidfVectorizer(max_features=500), 'skills_text'),\n    ])),\n    ('clf', LogisticRegression(class_weight='balanced', max_iter=1000)),\n])\nscores = cross_val_score(pipe, X_train, y_train, cv=5, scoring='average_precision')",
        "common_interview_trap": "Fitting `TfidfVectorizer` once outside `cross_val_score` leaks test vocabulary and IDF weights across validation splits."
    },
    {
        "id": "tr_cosine_sim",
        "domain": "data_ml",
        "title": "Vector Cosine Similarity Engine (JS Runnable)",
        "level": "Easy",
        "language": "javascript",
        "runnable_js": True,
        "key_concepts": ["Dot product normalization [0..1]", "Zero-norm guard prevents NaN", "Length-invariant text similarity"],
        "code_snippet": "function cosineSimilarity(a, b) {\n  let dot = 0, na = 0, nb = 0;\n  for (let i = 0; i < a.length; i++) {\n    dot += a[i] * b[i]; na += a[i] ** 2; nb += b[i] ** 2;\n  }\n  const denom = Math.sqrt(na) * Math.sqrt(nb);\n  return denom === 0 ? 0 : +(dot / denom).toFixed(4);\n}\nconsole.log('Similarity score:', cosineSimilarity([1, 1, 0, 1], [1, 0, 1, 1]));",
        "common_interview_trap": "Dividing directly without checking zero vector norms returns `NaN` when an empty document vector arrives."
    },
    {
        "id": "tr_ux_tokens",
        "domain": "ui_ux_product",
        "title": "WCAG Relative Luminance & Semantic Token Guard",
        "level": "Intermediate",
        "language": "javascript",
        "runnable_js": True,
        "key_concepts": ["WCAG 2.1 linearized sRGB channel curve", "4.5:1 threshold verification", "Systemic theme consistency"],
        "code_snippet": "function srgbChannel(c) {\n  const s = c / 255;\n  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);\n}\nfunction luminance(r, g, b) {\n  return 0.2126 * srgbChannel(r) + 0.7152 * srgbChannel(g) + 0.0722 * srgbChannel(b);\n}\nconst l1 = luminance(255, 255, 255), l2 = luminance(190, 24, 93);\nconsole.log('Rose #BE185D on White contrast:', ((l1 + 0.05) / (l2 + 0.05)).toFixed(2));",
        "common_interview_trap": "Picking bright pastel pinks (#FB7185) directly for small body text on white yields contrast below 3:1; reserve darker shades (#BE185D) for text/buttons on light surfaces."
    },
    {
        "id": "tr_pool_limit",
        "domain": "backend",
        "title": "Bounded Async Concurrency Pool (Worker Queue)",
        "level": "Advanced",
        "language": "javascript",
        "runnable_js": True,
        "key_concepts": ["Fixed N worker coroutines pull from shared index", "Prevents OOM / connection saturation vs raw Promise.all", "Preserves result index ordering"],
        "code_snippet": "async function runWithConcurrency(tasks, limit = 2) {\n  const results = new Array(tasks.length);\n  let cursor = 0;\n  async function worker() {\n    while (cursor < tasks.length) {\n      const i = cursor++;\n      results[i] = await tasks[i]();\n    }\n  }\n  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));\n  return results;\n}\nconst jobs = [1, 2, 3, 4].map(n => async () => n * 10);\nrunWithConcurrency(jobs, 2).then(r => console.log('Bounded results:', r));",
        "common_interview_trap": "Firing `Promise.all(urls.map(fetch))` over 10,000 items simultaneously opens 10,000 sockets and triggers OS EMFILE / rate-limit errors."
    },
    {
        "id": "tr_react_abort",
        "domain": "frontend",
        "title": "Race-Condition Safe Search Effect With AbortController",
        "level": "Intermediate",
        "language": "javascript",
        "runnable_js": False,
        "key_concepts": ["Cancel superseded HTTP fetches on unmount/re-query", "Ignore AbortError cleanly", "Guarantees UI matches latest input"],
        "code_snippet": "useEffect(() => {\n  const ctrl = new AbortController();\n  fetch(`/api/jobs?q=${encodeURIComponent(query)}`, { signal: ctrl.signal })\n    .then((r) => r.json())\n    .then(setResults)\n    .catch((err) => { if (err.name !== 'AbortError') setError(err.message); });\n  return () => ctrl.abort();\n}, [query]);",
        "common_interview_trap": "Skipping effect cleanup lets older slow responses overwrite newer keystroke results."
    },
    {
        "id": "tr_sql_window_top",
        "domain": "data_ml",
        "title": "Per-Category Top-K Ranking With CTE & DENSE_RANK",
        "level": "Intermediate",
        "language": "sql",
        "runnable_js": False,
        "key_concepts": ["PARTITION BY resets rank per role", "DENSE_RANK keeps ties cleanly", "Single scan avoids correlated N^2 subqueries"],
        "code_snippet": "WITH ranked AS (\n  SELECT target_role, resume_id, ats_score,\n         DENSE_RANK() OVER (PARTITION BY target_role ORDER BY ats_score DESC) AS rk\n  FROM resume_analyses\n)\nSELECT target_role, resume_id, ats_score\nFROM ranked WHERE rk <= 3;",
        "common_interview_trap": "Attempting `WHERE DENSE_RANK() OVER (...) <= 3` directly fails in SQL because window evaluation happens AFTER `WHERE` filtering; wrap in a CTE first."
    },
    {
        "id": "tr_docker_multistage",
        "domain": "devops",
        "title": "Multi-Stage Slim Production Container Image",
        "level": "Easy",
        "language": "dockerfile",
        "runnable_js": False,
        "key_concepts": ["Separate heavy builder stage from slim runtime stage", "Pin package manifests before source COPY for cache hits", "Run app as non-root user"],
        "code_snippet": "FROM node:20-alpine AS build\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci --ignore-scripts\nCOPY . .\nRUN npm run build\n\nFROM nginx:1.27-alpine\nCOPY --from=build /app/dist /usr/share/nginx/html",
        "common_interview_trap": "Copying the full project root before installing packages busts the `npm ci` layer cache on every single code edit."
    },
    {
        "id": "tr_django_atomic",
        "domain": "backend",
        "title": "Pessimistic Lock (`select_for_update`) Inside Atomic Tx",
        "level": "Advanced",
        "language": "python",
        "runnable_js": False,
        "key_concepts": ["Serialize conflicting balance/quota writes safely", "Row-level lock releases cleanly on exit", "Fail cleanly on insufficient quota"],
        "code_snippet": "with transaction.atomic():\n    acct = Account.objects.select_for_update().get(pk=account_id)\n    if acct.credits < cost:\n        raise InsufficientCredits()\n    acct.credits = F('credits') - cost\n    acct.save(update_fields=['credits'])",
        "common_interview_trap": "Calling `select_for_update()` outside `transaction.atomic()` raises `TransactionManagementError` in Django because autocommit mode cannot hold locks."
    },
    {
        "id": "tr_top_k_minheap",
        "domain": "algorithms",
        "title": "Streaming Frequency Ranker (JS Executable Pattern)",
        "level": "Intermediate",
        "language": "javascript",
        "runnable_js": True,
        "key_concepts": ["Aggregate frequencies in O(N) hash map", "Deterministic tie breaking sort", "Avoid mutating caller arrays"],
        "code_snippet": "function topK(items, k) {\n  const m = new Map();\n  for (const x of items) m.set(x, (m.get(x) || 0) + 1);\n  return [...m.entries()]\n    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))\n    .slice(0, k);\n}\nconsole.log(topK(['SQL', 'Python', 'React', 'Python', 'SQL', 'Python'], 2));",
        "common_interview_trap": "Sorting raw arrays without deduplicating first slows down duplicate-heavy datasets."
    },
]


# =============================================================================
# INTERACTIVE "SPOT & FIX THE BUG" DEBUGGING CHALLENGES (14 MODULES)
# =============================================================================

DEBUG_CHALLENGES_POOL: List[Dict[str, Any]] = [
    {
        "id": "bug_react_stale",
        "domain": "frontend",
        "title": "Stale Counter in Async Interval Closure",
        "difficulty": "Intermediate",
        "language": "javascript",
        "runnable_js": False,
        "symptom": "Timer counter stays stuck at 1 every second instead of incrementing 1, 2, 3...",
        "buggy_code": "function AutoTimer() {\n  const [sec, setSec] = useState(0);\n  useEffect(() => {\n    const id = setInterval(() => {\n      setSec(sec + 1);\n    }, 1000);\n    return () => clearInterval(id);\n  }, []);\n  return <span>{sec}s</span>;\n}",
        "options": [
            "Empty dependency array captures initial sec=0 inside closure forever; use functional update setSec(s => s + 1)",
            "setInterval only fires once unless wrapped in Promise.resolve",
            "React useState hooks cannot store integers inside effects",
            "clearInterval cancels the interval immediately on first mount"
        ],
        "correct_index": 0,
        "fixed_code": "useEffect(() => {\n  const id = setInterval(() => setSec((prev) => prev + 1), 1000);\n  return () => clearInterval(id);\n}, []);",
        "explanation": "Because `useEffect` runs once with `[]`, `sec` inside the arrow callback references the initial render's `0` on every tick (`0 + 1`). Passing an updater function `prev => prev + 1` reads fresh state without re-creating the interval."
    },
    {
        "id": "bug_async_foreach",
        "domain": "frontend",
        "title": "Broken Async Sequencing Inside Array.forEach",
        "difficulty": "Easy",
        "language": "javascript",
        "runnable_js": True,
        "symptom": "'All uploads done' logs BEFORE any simulated upload finishes, returning an empty array!",
        "buggy_code": "async function processItems(items) {\n  const done = [];\n  items.forEach(async (item) => {\n    await new Promise((r) => setTimeout(r, 20));\n    done.push(item.toUpperCase());\n  });\n  return done;\n}\nprocessItems(['pdf', 'docx']).then(res => console.log('Returned:', res));",
        "options": [
            "Array.prototype.forEach ignores returned Promises and does not await iterations; use for..of or Promise.all(items.map(...))",
            "setTimeout cannot run inside async functions",
            "Array.push is asynchronous in JavaScript",
            "toUpperCase mutates const variables"
        ],
        "correct_index": 0,
        "fixed_code": "async function processItems(items) {\n  return Promise.all(items.map(async (item) => {\n    await new Promise((r) => setTimeout(r, 20));\n    return item.toUpperCase();\n  }));\n}\nprocessItems(['pdf', 'docx']).then(res => console.log('Fixed:', res));",
        "explanation": "`forEach` triggers callbacks without awaiting their returned Promises, so `return done` executes immediately while timers are still queued."
    },
    {
        "id": "bug_python_mutable",
        "domain": "backend",
        "title": "Shared State Bleed Across Requests (Python Default List)",
        "difficulty": "Easy",
        "language": "python",
        "runnable_js": False,
        "symptom": "User B's resume analysis report unexpectedly includes skills parsed earlier for User A!",
        "buggy_code": "def add_matched_skill(skill, bucket=[]):\n    if skill not in bucket:\n        bucket.append(skill)\n    return bucket\n\nuser_a = add_matched_skill('Python')\nuser_b = add_matched_skill('Docker')",
        "options": [
            "Python evaluates default arguments once at function definition time, sharing the same mutable list across calls; default to None",
            "Python sets lists to global variables whenever 'not in' is evaluated",
            "append() returns None instead of mutating local lists",
            "Strings in Python lists mutate across threads automatically"
        ],
        "correct_index": 0,
        "fixed_code": "def add_matched_skill(skill, bucket=None):\n    if bucket is None:\n        bucket = []\n    if skill not in bucket:\n        bucket.append(skill)\n    return bucket",
        "explanation": "Default parameter objects are bound once when `def` executes, not per invocation. Always initialize mutable defaults with `None` and allocate inside the body."
    },
    {
        "id": "bug_sql_null",
        "domain": "database",
        "title": "NOT IN Subquery Returning Zero Rows Unexpectedly",
        "difficulty": "Intermediate",
        "language": "sql",
        "runnable_js": False,
        "symptom": "Query meant to list candidates without rejected logs returns 0 rows whenever one rejected row has user_id = NULL.",
        "buggy_code": "SELECT id, name\nFROM candidates\nWHERE id NOT IN (\n  SELECT candidate_id FROM rejected_audits\n);",
        "options": [
            "Three-valued SQL logic makes `id != NULL` evaluate to UNKNOWN, causing NOT IN to fail for every row; use NOT EXISTS or filter IS NOT NULL",
            "PostgreSQL forbids nested SELECT queries inside WHERE",
            "NOT IN requires ORDER BY inside subqueries",
            "SELECT id conflicts with candidate_id column naming"
        ],
        "correct_index": 0,
        "fixed_code": "SELECT c.id, c.name\nFROM candidates c\nWHERE NOT EXISTS (\n  SELECT 1 FROM rejected_audits r WHERE r.candidate_id = c.id\n);",
        "explanation": "In SQL, `x NOT IN (1, NULL)` translates to `x != 1 AND x != NULL`, which always yields `UNKNOWN` (falsy in WHERE). `NOT EXISTS` handles NULLs safely and optimizes well."
    },
    {
        "id": "bug_binsearch_mid",
        "domain": "algorithms",
        "title": "Off-by-One Infinite Loop in Binary Search",
        "difficulty": "Intermediate",
        "language": "javascript",
        "runnable_js": True,
        "symptom": "Searching for an element larger than the midpoint hangs forever when right = left + 1!",
        "buggy_code": "function findInsertPos(nums, target) {\n  let left = 0, right = nums.length - 1;\n  while (left < right) {\n    const mid = Math.floor((left + right) / 2);\n    if (nums[mid] >= target) right = mid;\n    else left = mid;\n  }\n  return left;\n}\nconsole.log('Safe test case [1,3]:', findInsertPos([1, 3], 1));",
        "options": [
            "When right === left + 1, Math.floor((left+right)/2) equals left; setting left = mid fails to shrink bounds (use left = mid + 1)",
            "Math.floor rounds up on negative indices",
            "Binary search requires nums.length to be a power of 2",
            "Setting right = mid skips even-indexed elements"
        ],
        "correct_index": 0,
        "fixed_code": "function findInsertPos(nums, target) {\n  let left = 0, right = nums.length;\n  while (left < right) {\n    const mid = left + ((right - left) >> 1);\n    if (nums[mid] >= target) right = mid;\n    else left = mid + 1;\n  }\n  return left;\n}\nconsole.log('Fixed pos for 4 in [1,3,5]:', findInsertPos([1, 3, 5], 4));",
        "explanation": "With floor midpoint bias toward `left`, any branch updating `left = mid` stops shrinking once window size hits 2. Advancing `left = mid + 1` guarantees loop termination."
    },
    {
        "id": "bug_sort_comparator",
        "domain": "algorithms",
        "title": "Lexicographical Numeric Sort Trap in JavaScript",
        "difficulty": "Easy",
        "language": "javascript",
        "runnable_js": True,
        "symptom": "Sorting latency numbers `[100, 20, 5, 1000]` yields `[100, 1000, 20, 5]`, breaking P95 calculations!",
        "buggy_code": "function getP95Latency(samples) {\n  const sorted = [...samples].sort();\n  return sorted[Math.floor(sorted.length * 0.95)];\n}\nconsole.log('Broken P95 result:', getP95Latency([12, 5, 100, 45, 9]));",
        "options": [
            "Array.prototype.sort() with no comparator converts numbers to UTF-16 strings ('100' < '20'); pass numeric `(a, b) => a - b`",
            "Spread syntax `[...samples]` reverses arrays in V8",
            "Math.floor returns NaN on lengths under 100",
            "Arrow functions are mandatory inside filter() too"
        ],
        "correct_index": 0,
        "fixed_code": "function getP95Latency(samples) {\n  const sorted = [...samples].sort((a, b) => a - b);\n  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];\n}\nconsole.log('Fixed P95:', getP95Latency([12, 5, 100, 45, 9]));",
        "explanation": "JavaScript's default `.sort()` coerces elements to strings and compares code points, placing `'100'` before `'20'`. Always pass an explicit `(a, b) => a - b` numeric comparator."
    },
    {
        "id": "bug_redos_regex",
        "domain": "security",
        "title": "Catastrophic ReDoS Regex Freezing Event Loop",
        "difficulty": "Advanced",
        "language": "javascript",
        "runnable_js": True,
        "symptom": "A crafted resume line containing 35 repeated words spikes API CPU to 100% and times out every request.",
        "buggy_code": "// Vulnerable nested quantifier:\nconst vuln = /^([a-zA-Z0-9]+\\s?)+$/;\nconst start = performance.now();\n// Try a short safe failing input first:\nvuln.test('aaaaaaaaaaaaaaa!');\nconsole.log('Backtracking time ms (15 chars):', (performance.now() - start).toFixed(2));",
        "options": [
            "Nested quantifiers `(... +)+` trigger O(2^n) exponential backtracking on non-matching suffixes; simplify to flat character class `^[a-zA-Z0-9\\s]+$`",
            "Regex anchor `^` disables PCRE JIT caching permanently",
            "`\\s?` matches binary null bytes automatically",
            "performance.now() slows down regex execution"
        ],
        "correct_index": 0,
        "fixed_code": "const safe = /^[a-zA-Z0-9]+(\\s+[a-zA-Z0-9]+)*$/;\nconst start = performance.now();\nsafe.test('aaaaaaaaaaaaaaa!');\nconsole.log('Linear safe check ms:', (performance.now() - start).toFixed(4));",
        "explanation": "Ambiguous inner `+` combined with outer `+` lets the regex engine explore exponentially many ways to partition the string before realizing `!` fails at the end."
    },
    {
        "id": "bug_ml_leak",
        "domain": "data_ml",
        "title": "Train/Test Target Mean Leakage During Preprocessing",
        "difficulty": "Intermediate",
        "language": "python",
        "runnable_js": False,
        "symptom": "Cross-validation F1 is 0.97 locally, yet deployed production precision collapses to 0.54.",
        "buggy_code": "scaler = StandardScaler()\nX_scaled = scaler.fit_transform(X_all)\nX_train, X_test, y_train, y_test = train_test_split(\n    X_scaled, y_all, test_size=0.2, random_state=42\n)\nmodel.fit(X_train, y_train)",
        "options": [
            "Calling `fit_transform(X_all)` before splitting leaks test distribution statistics into training features; fit solely on X_train",
            "random_state=42 overfits tree leaves",
            "train_test_split removes sparse matrix columns",
            "StandardScaler converts binary y_all labels to floats"
        ],
        "correct_index": 0,
        "fixed_code": "X_train, X_test, y_train, y_test = train_test_split(X_all, y_all, test_size=0.2, stratify=y_all)\nscaler = StandardScaler()\nX_train_s = scaler.fit_transform(X_train)\nX_test_s = scaler.transform(X_test)",
        "explanation": "Fitting normalization or imputation before splitting gives the training features knowledge about future validation samples, inflating offline scores unrealistically."
    },
    {
        "id": "bug_cors_wildcard",
        "domain": "security",
        "title": "Invalid CORS Wildcard Paired With Allow-Credentials",
        "difficulty": "Intermediate",
        "language": "http",
        "runnable_js": False,
        "symptom": "Authenticated fetch requests with cookies succeed in curl yet browsers reject every response with a CORS policy error.",
        "buggy_code": "Access-Control-Allow-Origin: *\nAccess-Control-Allow-Credentials: true\nAccess-Control-Allow-Methods: GET, POST",
        "options": [
            "Browsers forbid wildcard `*` origin when `Allow-Credentials: true`; must echo the explicit allowlisted origin header dynamically",
            "Cookies only work with HTTP GET, never POST",
            "Allow-Credentials must be set to false on HTTPS connections",
            "CORS headers must sit in request body JSON instead of response headers"
        ],
        "correct_index": 0,
        "fixed_code": "Access-Control-Allow-Origin: https://app.smartresume.ai\nAccess-Control-Allow-Credentials: true\nVary: Origin",
        "explanation": "Returning `*` alongside credentials would let any arbitrary website steal authenticated cookies. Echo a strictly validated origin plus `Vary: Origin`."
    },
    {
        "id": "bug_docker_cache",
        "domain": "devops",
        "title": "Dockerfile Layer Busting Reinstalls Dependencies Every Commit",
        "difficulty": "Easy",
        "language": "dockerfile",
        "runnable_js": False,
        "symptom": "Editing a single React component triggers a 4-minute full `npm install` rebuild inside CI Docker builds.",
        "buggy_code": "FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci\nRUN npm run build",
        "options": [
            "Copying all source files (`COPY . .`) before `npm ci` invalidates the dependency layer cache on every code edit; copy package*.json first",
            "node:20-alpine deletes node_modules between RUN lines",
            "npm ci disables caching in Linux containers",
            "WORKDIR resets container timestamps"
        ],
        "correct_index": 0,
        "fixed_code": "FROM node:20-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build",
        "explanation": "Docker invalidates all subsequent layers whenever an earlier `COPY` changes. Placing manifest files first preserves the `npm ci` layer until dependencies change."
    },
    {
        "id": "bug_float_currency",
        "domain": "backend",
        "title": "IEEE 754 Floating-Point Precision Drift on Invoices",
        "difficulty": "Easy",
        "language": "javascript",
        "runnable_js": True,
        "symptom": "Two small plan fees `0.1 + 0.2` fail exact equality check against `0.3` during billing verification.",
        "buggy_code": "function verifyInvoice(a, b, expected) {\n  return a + b === expected;\n}\nconsole.log('0.1 + 0.2 === 0.3 ?', verifyInvoice(0.1, 0.2, 0.3));\nconsole.log('Actual JS sum:', 0.1 + 0.2);",
        "options": [
            "Binary floating-point cannot represent decimal tenths cleanly (0.30000000000000004); store integer cents/paise or Decimal arithmetic",
            "Strict `===` compares object prototypes on numbers",
            "JavaScript rounds sums past 2 decimal digits inconsistently",
            "Function arguments in JS pass as strings by default"
        ],
        "correct_index": 0,
        "fixed_code": "function verifyInvoiceCents(a, b, expected) {\n  return Math.round(a * 100) + Math.round(b * 100) === Math.round(expected * 100);\n}\nconsole.log('Integer cents match?', verifyInvoiceCents(0.1, 0.2, 0.3));",
        "explanation": "Binary 64-bit floats introduce representation drift for base-10 fractions. Financial code should use integer smallest units (cents/paise) or Python `Decimal` / SQL `NUMERIC`."
    },
    {
        "id": "bug_mobile_layout_thrash",
        "domain": "ui_ux_product",
        "title": "Forced Synchronous Reflow Loop (Layout Thrashing)",
        "difficulty": "Advanced",
        "language": "javascript",
        "runnable_js": False,
        "symptom": "Updating 100 card heights in a scroll handler drops animations to 12fps due to repeated full-page layout recalculations.",
        "buggy_code": "cards.forEach((el) => {\n  const h = el.offsetHeight; // READ forces layout flush\n  el.style.height = (h + 12) + 'px'; // WRITE invalidates layout\n});",
        "options": [
            "Interleaving DOM geometry reads (`offsetHeight`) with style writes inside a loop forces N synchronous layout passes; batch all reads first, then batch writes",
            "offsetHeight mutates GPU memory textures",
            "forEach executes across multiple CPU threads simultaneously",
            "Adding `'px'` triggers CSS recompilation"
        ],
        "correct_index": 0,
        "fixed_code": "const heights = cards.map((el) => el.offsetHeight);\nrequestAnimationFrame(() => {\n  cards.forEach((el, i) => { el.style.height = (heights[i] + 12) + 'px'; });\n});",
        "explanation": "Writing a layout property invalidates computed geometry; reading `offsetHeight` immediately forces the browser to pause and recalculate layout synchronously inside every iteration."
    },
    {
        "id": "bug_n_plus_one",
        "domain": "backend",
        "title": "Django View Firing N+1 Database Queries Inside Serializer",
        "difficulty": "Intermediate",
        "language": "python",
        "runnable_js": False,
        "symptom": "Endpoint returning 50 resumes takes 1.8s because SQL profiler logs 51 queries instead of 2.",
        "buggy_code": "resumes = Resume.objects.order_by('-created_at')[:50]\npayload = [\n    {'name': r.name, 'owner': r.owner.email, 'count': r.analyses.count()}\n    for r in resumes\n]",
        "options": [
            "Accessing foreign key `r.owner` lazily fires 50 extra queries; use `.select_related('owner').annotate(analysis_count=Count('analyses'))`",
            "List comprehensions bypass SQLite indexes",
            "Slice `[:50]` forces table locks on User table",
            "`.count()` loads full binary PDF blobs into memory"
        ],
        "correct_index": 0,
        "fixed_code": "resumes = (\n    Resume.objects.select_related('owner')\n    .annotate(analysis_count=Count('analyses'))\n    .order_by('-created_at')[:50]\n)",
        "explanation": "`select_related('owner')` pulls owner columns in a single SQL JOIN while `annotate(Count(...))` aggregates related counts server-side in one pass."
    },
    {
        "id": "bug_ssrf_allowlist",
        "domain": "security",
        "title": "Bypassable Substring Host Check in URL Validator",
        "difficulty": "Intermediate",
        "language": "javascript",
        "runnable_js": True,
        "symptom": "Validator meant to allow only `github.com` accepts malicious host `https://github.com.attacker.tld/steal`.",
        "buggy_code": "function isTrustedUrl(rawUrl) {\n  return rawUrl.startsWith('https://') && rawUrl.includes('github.com');\n}\nconsole.log('Bypass check:', isTrustedUrl('https://github.com.attacker.tld/leak'));",
        "options": [
            "Substring `.includes('github.com')` matches attacker subdomains/domains; parse with `new URL(rawUrl)` and check exact `hostname === 'github.com'`",
            "startsWith('https://') is case-sensitive in Node",
            "URL paths always come before hostnames in TLS",
            "Strings cannot store periods in query validation"
        ],
        "correct_index": 0,
        "fixed_code": "function isTrustedUrl(rawUrl) {\n  try {\n    const u = new URL(rawUrl);\n    return u.protocol === 'https:' && (u.hostname === 'github.com' || u.hostname.endsWith('.github.com'));\n  } catch { return false; }\n}\nconsole.log('Evil domain rejected?:', !isTrustedUrl('https://github.com.attacker.tld/leak'));",
        "explanation": "Substring checks match anywhere inside the hostname, path, or query string (`?next=github.com`). Always parse with the native URL parser and enforce strict boundary equality on `u.hostname`."
    },
    {
        "id": "bug_var_closure",
        "domain": "frontend",
        "title": "Loop `var` Binding Prints Identical End Index",
        "difficulty": "Easy",
        "language": "javascript",
        "runnable_js": True,
        "symptom": "Three scheduled timer callbacks print `3, 3, 3` instead of `0, 1, 2`.",
        "buggy_code": "const logs = [];\nfor (var i = 0; i < 3; i++) {\n  setTimeout(() => logs.push(i), 10);\n}\nsetTimeout(() => console.log('Buggy var loop output:', logs), 30);",
        "options": [
            "`var` is function-scoped so all 3 closures read the same mutated `i = 3`; replace `var` with block-scoped `let`",
            "setTimeout reverses array iteration indices in V8",
            "logs.push executes synchronously before the loop starts",
            "For loops cannot contain arrow functions inside timeouts"
        ],
        "correct_index": 0,
        "fixed_code": "const logs = [];\nfor (let i = 0; i < 3; i++) {\n  setTimeout(() => logs.push(i), 10);\n}\nsetTimeout(() => console.log('Fixed let loop output:', logs), 30);",
        "explanation": "Declaring the loop counter with `let` creates a fresh lexical binding on every iteration instead of mutating one shared function-scoped slot."
    },
    {
        "id": "bug_sql_leftjoin",
        "domain": "database",
        "title": "LEFT JOIN Quietly Degrades Into INNER JOIN",
        "difficulty": "Intermediate",
        "language": "sql",
        "runnable_js": False,
        "symptom": "Report omits all users with zero analyses even though query uses `LEFT JOIN`.",
        "buggy_code": "SELECT u.id, u.email, a.ats_score\nFROM users u\nLEFT JOIN analyses a ON a.user_id = u.id\nWHERE a.status = 'COMPLETED';",
        "options": [
            "Filtering nullable right-table `a.status = 'COMPLETED'` in WHERE eliminates NULL unmatched rows; move `AND a.status = 'COMPLETED'` into ON",
            "LEFT JOIN must precede FROM",
            "SQL COUNT/SELECT ignores columns with underscore names",
            "INNER JOIN is needed to retain unmatched left rows"
        ],
        "correct_index": 0,
        "fixed_code": "SELECT u.id, u.email, a.ats_score\nFROM users u\nLEFT JOIN analyses a\n  ON a.user_id = u.id AND a.status = 'COMPLETED';",
        "explanation": "Unmatched `u` rows carry `NULL` for `a.status`, and `NULL = 'COMPLETED'` evaluates falsy in `WHERE`. Applying right-table filters in `ON` preserves unmatched users."
    },
    {
        "id": "bug_shallow_clone",
        "domain": "frontend",
        "title": "Shallow Spread Clones Leak Shared Nested Arrays",
        "difficulty": "Easy",
        "language": "javascript",
        "runnable_js": True,
        "symptom": "Adding a skill to a cloned candidate draft unexpectedly mutates the saved original resume too!",
        "buggy_code": "const orig = { name: 'Dev', skills: ['SQL'] };\nconst draft = { ...orig };\ndraft.skills.push('Docker');\nconsole.log('Original mutated?:', orig.skills);",
        "options": [
            "`{ ...orig }` performs a shallow copy so `draft.skills` references the same array as `orig.skills`; clone nested arrays or use `structuredClone(orig)`",
            "Array.push freezes objects in strict mode",
            "const prevents cloning objects properly",
            "Spread syntax ignores keys longer than 4 characters"
        ],
        "correct_index": 0,
        "fixed_code": "const orig = { name: 'Dev', skills: ['SQL'] };\nconst draft = { ...orig, skills: [...orig.skills] };\ndraft.skills.push('Docker');\nconsole.log('Original safe:', orig.skills, 'Draft:', draft.skills);",
        "explanation": "Object spread only duplicates top-level property pointers. Mutating nested arrays or objects modifies the shared reference unless explicitly cloned or `structuredClone`'d."
    },
    {
        "id": "bug_py_dict_iter",
        "domain": "backend",
        "title": "Mutating Python Dictionary Size Mid-Iteration",
        "difficulty": "Easy",
        "language": "python",
        "runnable_js": False,
        "symptom": "Pruning expired session keys crashes in production with `RuntimeError: dictionary changed size during iteration`.",
        "buggy_code": "for token, exp in active_sessions.items():\n    if exp < now:\n        del active_sessions[token]",
        "options": [
            "Deleting keys while iterating live `.items()` view throws RuntimeError; iterate `list(active_sessions.keys())` or rebuild via comprehension",
            "`del` only removes values and leaves dangling keys",
            "Python dicts cannot compare float timestamps inside loops",
            "`items()` returns an immutable frozenset"
        ],
        "correct_index": 0,
        "fixed_code": "active_sessions = {k: v for k, v in active_sessions.items() if v >= now}",
        "explanation": "Rebuilding via dict comprehension or iterating over a copied `list(d.keys())` prevents hash table resize corruption during iteration."
    },
    {
        "id": "bug_return_await",
        "domain": "backend",
        "title": "Missing `await` Inside Async `try/catch` Swallows Errors",
        "difficulty": "Intermediate",
        "language": "javascript",
        "runnable_js": True,
        "symptom": "Async `fetchUser()` rejection escapes the surrounding `try/catch` block completely as an unhandled rejection!",
        "buggy_code": "async function safeLoad(fetcher) {\n  try {\n    return fetcher(); // missing await!\n  } catch (err) {\n    return 'RECOVERED';\n  }\n}\nsafeLoad(() => Promise.reject(new Error('DB down')))\n  .then(r => console.log('Got:', r))\n  .catch(e => console.log('ESCAPED CATCH:', e.message));",
        "options": [
            "`return fetcher()` exits `try` synchronously with a pending Promise so `catch` never catches later rejection; use `return await fetcher()`",
            "JavaScript try/catch blocks never catch Error objects",
            "Promise.reject only throws inside setTimeout",
            "async functions forbid return statements inside try"
        ],
        "correct_index": 0,
        "fixed_code": "async function safeLoad(fetcher) {\n  try {\n    return await fetcher();\n  } catch (err) {\n    return 'RECOVERED';\n  }\n}\nsafeLoad(() => Promise.reject(new Error('DB down')))\n  .then(r => console.log('Properly handled:', r));",
        "explanation": "Returning a Promise without `await` unwinds the `try` frame immediately before the promise settles. `return await` keeps the function suspended inside `try/catch`."
    },
    {
        "id": "bug_react_unkeyed",
        "domain": "ui_ux_product",
        "title": "Index Keys Corrupt Uncontrolled List Item State",
        "difficulty": "Intermediate",
        "language": "javascript",
        "runnable_js": False,
        "symptom": "Deleting row 0 shifts row 1's text input values onto the wrong task title!",
        "buggy_code": "{tasks.map((task, idx) => (\n  <TaskRow key={idx} title={task.title} defaultNote={task.note} />\n))}",
        "options": [
            "Using array index as key causes React to reuse DOM/state from index 0 when item 0 leaves; use stable `key={task.id}`",
            "TaskRow must render inside an HTML `<table>`",
            "Array `.map` reverses order on re-render",
            "defaultNote props require Redux state"
        ],
        "correct_index": 0,
        "fixed_code": "{tasks.map((task) => (\n  <TaskRow key={task.id} title={task.title} defaultNote={task.note} />\n))}",
        "explanation": "Reconciliation pairs old and new children by `key`. Stable record IDs preserve local component state even when items insert, sort, or delete."
    },
]

# =============================================================================
# RANDOMIZED "PREDICT THE EXECUTION OUTPUT" DRILLS (16 ITEMS)
# =============================================================================

OUTPUT_PREDICTION_POOL: List[Dict[str, Any]] = [
    {
        "id": "out_map_parseint",
        "domain": "frontend",
        "title": "Array.map Passed Direct `parseInt` Callback",
        "difficulty": "Intermediate",
        "language": "javascript",
        "code": "console.log(['10', '10', '10'].map(parseInt));",
        "options": ["[10, NaN, 2]", "[10, 10, 10]", "[10, 0, 2]", "TypeError"],
        "correct_index": 0,
        "explanation": "`.map` passes `(value, index, array)` to `parseInt(str, radix)`: radix 0 defaults to decimal (`10`), radix 1 is invalid (`NaN`), radix 2 parses `'10'` binary (`2`)."
    },
    {
        "id": "out_event_loop_chain",
        "domain": "frontend",
        "title": "Chained Microtask Ordering vs Timers",
        "difficulty": "Advanced",
        "language": "javascript",
        "code": "console.log('A');\nsetTimeout(() => console.log('B'), 0);\nPromise.resolve().then(() => {\n  console.log('C');\n  setTimeout(() => console.log('D'), 0);\n});\nconsole.log('E');",
        "options": ["A, E, C, B, D", "A, E, B, C, D", "A, C, E, B, D", "A, E, C, D, B"],
        "correct_index": 0,
        "explanation": "Sync `A`, `E` run first; microtask `C` runs before timers and queues `D` AFTER already-queued macrotask `B`, yielding `A, E, C, B, D`."
    },
    {
        "id": "out_py_default_mut",
        "domain": "backend",
        "title": "Python Shared Mutable Default Across Calls",
        "difficulty": "Easy",
        "language": "python",
        "code": "def f(x, acc=[]):\n    acc.append(x)\n    return acc\nprint(f(1))\nprint(f(2))",
        "options": ["[1] then [1, 2]", "[1] then [2]", "[1] then TypeError", "[] then [2]"],
        "correct_index": 0,
        "explanation": "Default list `acc=[]` is created once when `f` is compiled, so `f(2)` appends onto the exact same list returned by `f(1)`."
    },
    {
        "id": "out_py_class_attr",
        "domain": "backend",
        "title": "Python Class Attribute vs Instance Override",
        "difficulty": "Intermediate",
        "language": "python",
        "code": "class C:\n    x = 1\na, b = C(), C()\na.x = 2\nC.x = 3\nprint(a.x, b.x)",
        "options": ["2 3", "3 3", "2 1", "1 3"],
        "correct_index": 0,
        "explanation": "`a.x = 2` binds an instance attribute shadowing `C.x`, whereas `b` never overrode `x` and falls back to `C.x = 3`."
    },
    {
        "id": "out_sql_null_count",
        "domain": "database",
        "title": "SQL `COUNT(*)` vs `COUNT(col)` With NULLs",
        "difficulty": "Easy",
        "language": "sql",
        "code": "-- Table t(score) rows: [10], [NULL], [20]\nSELECT COUNT(*), COUNT(score) FROM t;",
        "options": ["3, 2", "3, 3", "2, 2", "3, NULL"],
        "correct_index": 0,
        "explanation": "`COUNT(*)` counts every row (`3`), while `COUNT(score)` ignores NULL entries (`2`)."
    },
    {
        "id": "out_js_spread_override",
        "domain": "frontend",
        "title": "Object Spread Property Precedence",
        "difficulty": "Easy",
        "language": "javascript",
        "code": "const base = { role: 'Guest', active: true };\nconst next = { ...base, active: false, role: 'Admin' };\nconsole.log(next.role, next.active);",
        "options": ["'Admin', false", "'Guest', true", "'Admin', true", "'Guest', false"],
        "correct_index": 0,
        "explanation": "Later keys in object literals overwrite earlier spread properties left-to-right."
    },
    {
        "id": "out_js_promise_catch",
        "domain": "frontend",
        "title": "Promise Recovery Continues `.then()` Chain",
        "difficulty": "Intermediate",
        "language": "javascript",
        "code": "Promise.reject('fail')\n  .catch(() => 'recovered')\n  .then(v => console.log('Then:', v));",
        "options": ["Then: recovered", "Uncaught Error: fail", "No output at all", "Then: undefined"],
        "correct_index": 0,
        "explanation": "Returning a non-rejected value inside `.catch()` fulfills the promise chain so subsequent `.then()` handlers execute cleanly."
    },
    {
        "id": "out_py_slice_step",
        "domain": "algorithms",
        "title": "Python List Slice Reversal `[1::-1]` vs `[::-2]`",
        "difficulty": "Intermediate",
        "language": "python",
        "code": "nums = [10, 20, 30, 40, 50]\nprint(nums[::-2])",
        "options": ["[50, 30, 10]", "[40, 20]", "[10, 30, 50]", "[50, 40]"],
        "correct_index": 0,
        "explanation": "Negative step `-2` starts from the rightmost element (`50`) and steps left by 2 indices (`50`, `30`, `10`)."
    },
    {
        "id": "out_js_sort_trap",
        "domain": "algorithms",
        "title": "Default `.sort()` Without Comparator",
        "difficulty": "Easy",
        "language": "javascript",
        "code": "const arr = [10, 2, 1, 20];\narr.sort();\nconsole.log(arr);",
        "options": ["[1, 10, 2, 20]", "[1, 2, 10, 20]", "[20, 10, 2, 1]", "[10, 2, 1, 20]"],
        "correct_index": 0,
        "explanation": "Without a compare callback, `.sort()` converts numbers to strings and sorts UTF-16 lexicographically (`'10' < '2'`)."
    },
    {
        "id": "out_react_state_snap",
        "domain": "frontend",
        "title": "React Event Handler Reads Same-Render Snapshot",
        "difficulty": "Intermediate",
        "language": "javascript",
        "code": "// Initial count === 0 on click:\nfunction onClick() {\n  setCount(count + 1);\n  setCount(count + 1);\n  console.log('In handler:', count);\n}",
        "options": ["Logs 0, next render count becomes 1", "Logs 2, next render count becomes 2", "Logs 1, next render count becomes 2", "Logs 0, next render count becomes 2"],
        "correct_index": 0,
        "explanation": "Variables in the active render closure stay fixed (`0`) during the entire click handler, and both calls schedule `0 + 1`. Use `c => c + 1` to increment twice."
    },
    {
        "id": "out_py_gen_exhaust",
        "domain": "data_ml",
        "title": "Single-Use Python Generator Consumption",
        "difficulty": "Intermediate",
        "language": "python",
        "code": "g = (x * 2 for x in [1, 2, 3])\nprint(sum(g), sum(g))",
        "options": ["12 0", "12 12", "6 0", "StopIteration Error"],
        "correct_index": 0,
        "explanation": "The first `sum(g)` consumes every yielded item (`2+4+6=12`); the second `sum(g)` iterates an exhausted generator and returns `0`."
    },
    {
        "id": "out_js_typeof_gotchas",
        "domain": "frontend",
        "title": "JavaScript `typeof null` & `typeof NaN`",
        "difficulty": "Easy",
        "language": "javascript",
        "code": "console.log(typeof null, typeof NaN);",
        "options": ["'object' 'number'", "'null' 'undefined'", "'object' 'nan'", "'undefined' 'number'"],
        "correct_index": 0,
        "explanation": "For legacy JS compatibility, `typeof null` returns `'object'`, and `NaN` (`Not-a-Number`) is classified under IEEE 754 `'number'`."
    },
    {
        "id": "out_sec_bool_truthy",
        "domain": "security",
        "title": "Strict Equality Trap in JS Header Validation",
        "difficulty": "Easy",
        "language": "javascript",
        "code": "console.log(0 == '', 0 === '', Boolean('false'));",
        "options": ["true false true", "false false false", "true true false", "false true true"],
        "correct_index": 0,
        "explanation": "Loose equality `==` coerces empty string `''` to `0` (`true`), strict `===` returns `false`, and any non-empty string (`'false'`) is truthy!"
    },
    {
        "id": "out_py_closure_late",
        "domain": "backend",
        "title": "Python Loop Closure Late Binding",
        "difficulty": "Advanced",
        "language": "python",
        "code": "fns = [lambda: i for i in range(3)]\nprint([fn() for fn in fns])",
        "options": ["[2, 2, 2]", "[0, 1, 2]", "[3, 3, 3]", "[0, 0, 0]"],
        "correct_index": 0,
        "explanation": "Python closures capture the loop variable cell `i`, whose final value after loop completion is `2`. Capture early via `lambda i=i: i`."
    },
    {
        "id": "out_ml_broadcast",
        "domain": "data_ml",
        "title": "Python List Multiplication Shared Row Reference",
        "difficulty": "Intermediate",
        "language": "python",
        "code": "grid = [[0] * 2] * 3\ngrid[0][0] = 9\nprint(grid)",
        "options": ["[[9, 0], [9, 0], [9, 0]]", "[[9, 0], [0, 0], [0, 0]]", "[[9, 9], [0, 0], [0, 0]]", "IndexError"],
        "correct_index": 0,
        "explanation": "`[[0] * 2] * 3` repeats references to the SAME inner list 3 times. Use `[[0] * 2 for _ in range(3)]` for independent matrix rows."
    },
    {
        "id": "out_sql_group_having",
        "domain": "database",
        "title": "SQL Execution Precedence: WHERE vs HAVING",
        "difficulty": "Intermediate",
        "language": "sql",
        "runnable_js": False,
        "code": "-- Roles table rows: ('FE', 80), ('FE', 90), ('BE', 60)\nSELECT role, COUNT(*) FROM scores\nWHERE score >= 75\nGROUP BY role HAVING COUNT(*) > 1;",
        "options": ["Returns ('FE', 2)", "Returns ('FE', 2) and ('BE', 1)", "Syntax Error on HAVING", "Returns ('FE', 1)"],
        "correct_index": 0,
        "explanation": "`WHERE score >= 75` filters rows BEFORE grouping, leaving `'FE'` (`80`, `90`) which passes `HAVING COUNT(*) > 1`."
    },
]


# =============================================================================
# RANDOMIZED BIG-O COMPLEXITY BLITZ DRILLS (18 ITEMS)
# =============================================================================

COMPLEXITY_DRILLS_POOL: List[Dict[str, Any]] = [
    {
        "id": "cx_two_sum",
        "domain": "algorithms",
        "title": "Single-Pass HashMap Lookup (Two Sum)",
        "difficulty": "Easy",
        "code": "const seen = new Map();\nfor (let i = 0; i < nums.length; i++) {\n  if (seen.has(target - nums[i])) return [seen.get(target - nums[i]), i];\n  seen.set(nums[i], i);\n}",
        "options": ["Time: O(N), Space: O(N)", "Time: O(N log N), Space: O(1)", "Time: O(N^2), Space: O(1)", "Time: O(1), Space: O(N)"],
        "correct_index": 0,
        "explanation": "The loop visits N items once with O(1) expected HashMap operations, storing up to N entries in `seen`."
    },
    {
        "id": "cx_bin_search",
        "domain": "algorithms",
        "title": "Iterative Binary Search on Sorted Array",
        "difficulty": "Easy",
        "code": "while (lo <= hi) {\n  const mid = lo + Math.floor((hi - lo) / 2);\n  if (arr[mid] === target) return mid;\n  arr[mid] < target ? (lo = mid + 1) : (hi = mid - 1);\n}",
        "options": ["Time: O(log N), Space: O(1)", "Time: O(N), Space: O(1)", "Time: O(log N), Space: O(log N)", "Time: O(1), Space: O(1)"],
        "correct_index": 0,
        "explanation": "Each step halves the search range without allocating recursive stack frames, giving O(log N) time and O(1) space."
    },
    {
        "id": "cx_dfs_grid",
        "domain": "algorithms",
        "title": "Matrix Flood-Fill (R x C Grid)",
        "difficulty": "Intermediate",
        "code": "function dfs(r, c) {\n  if (outOfBounds(r, c) || visited[r][c]) return;\n  visited[r][c] = true;\n  dfs(r+1,c); dfs(r-1,c); dfs(r,c+1); dfs(r,c-1);\n}",
        "options": ["Time: O(R * C), Space: O(R * C)", "Time: O(R + C), Space: O(1)", "Time: O((R * C)^2), Space: O(R)", "Time: O(log(R * C)), Space: O(R * C)"],
        "correct_index": 0,
        "explanation": "Each cell is marked visited at most once (4 edges each -> O(R*C) time), and worst-case recursion depth / visited table takes O(R*C) space."
    },
    {
        "id": "cx_merge_intervals",
        "domain": "algorithms",
        "title": "Sort & Merge Overlapping Intervals",
        "difficulty": "Intermediate",
        "code": "intervals.sort((a, b) => a[0] - b[0]);\nconst res = [intervals[0]];\nfor (const cur of intervals.slice(1)) {\n  const last = res[res.length - 1];\n  if (cur[0] <= last[1]) last[1] = Math.max(last[1], cur[1]);\n  else res.push(cur);\n}",
        "options": ["Time: O(N log N), Space: O(N)", "Time: O(N), Space: O(1)", "Time: O(N^2), Space: O(N)", "Time: O(log N), Space: O(N)"],
        "correct_index": 0,
        "explanation": "Sorting dominates the linear merge sweep (O(N log N)), while output `res` and sort buffers take up to O(N) space."
    },
    {
        "id": "cx_nested_triangle",
        "domain": "backend",
        "title": "All-Pairs Duplicate Scan Loop",
        "difficulty": "Easy",
        "code": "for (let i = 0; i < n; i++) {\n  for (let j = i + 1; j < n; j++) {\n    if (skills[i] === skills[j]) dupes.push(skills[i]);\n  }\n}",
        "options": ["Time: O(N^2), Space: O(1) aux (excluding output)", "Time: O(N log N), Space: O(1)", "Time: O(2^N), Space: O(N)", "Time: O(N), Space: O(N)"],
        "correct_index": 0,
        "explanation": "The triangular inner loop executes N(N-1)/2 comparisons, which scales quadratically as O(N^2)."
    },
    {
        "id": "cx_sliding_window",
        "domain": "frontend",
        "title": "Amortized Sliding Window Substring Scan",
        "difficulty": "Intermediate",
        "code": "let left = 0, best = 0;\nconst freq = new Set();\nfor (let right = 0; right < s.length; right++) {\n  while (freq.has(s[right])) { freq.delete(s[left++]); }\n  freq.add(s[right]);\n  best = Math.max(best, right - left + 1);\n}",
        "options": ["Time: O(N), Space: O(min(N, Alphabet))", "Time: O(N^2), Space: O(1)", "Time: O(N log N), Space: O(N)", "Time: O(1), Space: O(1)"],
        "correct_index": 0,
        "explanation": "Even though a `while` loop sits inside `for`, `left` increments at most N times total across the whole run, bounding total operations to 2N = O(N)."
    },
    {
        "id": "cx_btree_seek",
        "domain": "database",
        "title": "PostgreSQL Indexed Key Lookup vs OFFSET Scan",
        "difficulty": "Intermediate",
        "code": "-- Balanced B-Tree with fanout ~500 on N = 50,000,000 rows\nSELECT * FROM logs WHERE id = 48129304;",
        "options": ["Time: O(log N) (~3-4 page reads), Space: O(1) per lookup", "Time: O(N) full scan, Space: O(N)", "Time: O(N log N), Space: O(log N)", "Time: O(N^2), Space: O(N)"],
        "correct_index": 0,
        "explanation": "High-fanout B-Trees locate one unique key among tens of millions of rows in just 3-4 tree-level page hops (O(log N))."
    },
    {
        "id": "cx_naive_fib",
        "domain": "algorithms",
        "title": "Unmemoized Recursive Fibonacci",
        "difficulty": "Easy",
        "code": "function fib(n) {\n  if (n <= 1) return n;\n  return fib(n - 1) + fib(n - 2);\n}",
        "options": ["Time: O(2^N), Space: O(N) stack depth", "Time: O(N^2), Space: O(N)", "Time: O(N), Space: O(N)", "Time: O(log N), Space: O(1)"],
        "correct_index": 0,
        "explanation": "Each call branches into two overlapping subproblems without caching, inflating runtime exponentially (~O(1.618^N) / O(2^N)) while max call depth stays linear O(N)."
    },
    {
        "id": "cx_str_concat_loop",
        "domain": "backend",
        "title": "Naive String += Accumulation Inside Loop",
        "difficulty": "Intermediate",
        "code": "# Python immutable string accumulation in a loop:\nout = ''\nfor chunk in rows_of_size_N:\n    out += chunk",
        "options": ["Up to O(N^2) cumulative copies (prefer ''.join(rows) for O(N))", "Guaranteed O(1) in-place write", "O(log N) via pointer trees", "Raises SyntaxError in Python 3"],
        "correct_index": 0,
        "explanation": "Because strings are immutable (or copy-on-grow in older allocations), repeatedly reallocating growing prefixes can degrade toward quadratic copying compared to linear `''.join(list)`."
    },
    {
        "id": "cx_trie_prefix",
        "domain": "algorithms",
        "title": "Autocomplete Prefix Search Using a Trie (Key length L)",
        "difficulty": "Intermediate",
        "code": "node = root\nfor ch in prefix:\n    if ch not in node.children: return False\n    node = node.children[ch]\nreturn True",
        "options": ["Time: O(L) independent of N dictionary words", "Time: O(N * L)", "Time: O(N log N)", "Time: O(L^2)"],
        "correct_index": 0,
        "explanation": "Walking a Trie depends only on the query prefix length L, completely independent of how many millions of words sit in other branches."
    },
    {
        "id": "cx_knn_brute",
        "domain": "data_ml",
        "title": "Brute-Force K-Nearest Neighbors Inference (N rows, D dims)",
        "difficulty": "Intermediate",
        "code": "# Compare single query vector q against every training row\ndists = [euclidean(q, row) for row in X_train]\ntop_k = heapq.nsmallest(k, dists)",
        "options": ["Time: O(N * D + N log K), Space: O(N)", "Time: O(log N), Space: O(1)", "Time: O(D^2), Space: O(K)", "Time: O(1) constant inference"],
        "correct_index": 0,
        "explanation": "Exact KNN scans all N stored D-dimensional vectors at query time (`N*D` distance work) plus `N log K` to keep top-K neighbors, unless approximate HNSW/IVF indexes are built."
    },
    {
        "id": "cx_perm_backtrack",
        "domain": "algorithms",
        "title": "Generate All Permutations of N Distinct Items",
        "difficulty": "Advanced",
        "code": "function permute(nums, used, path, out) {\n  if (path.length === nums.length) { out.push([...path]); return; }\n  for (let i = 0; i < nums.length; i++) {\n    if (used[i]) continue;\n    used[i] = true; path.push(nums[i]);\n    permute(nums, used, path, out);\n    path.pop(); used[i] = false;\n  }\n}",
        "options": ["Time: O(N * N!), Space: O(N * N!) output", "Time: O(2^N), Space: O(N)", "Time: O(N^2), Space: O(N^2)", "Time: O(N log N), Space: O(N)"],
        "correct_index": 0,
        "explanation": "There are N! distinct permutations and copying each leaf array of length N into `out` costs O(N), yielding O(N * N!) total time."
    },
    {
        "id": "cx_bfs_graph",
        "domain": "algorithms",
        "title": "BFS Shortest Path on Adjacency List Graph (V nodes, E edges)",
        "difficulty": "Intermediate",
        "code": "const q = [start]; visited.add(start);\nwhile (q.length) {\n  const u = q.shift();\n  for (const v of adj[u]) if (!visited.has(v)) { visited.add(v); q.push(v); }\n}",
        "options": ["Time: O(V + E), Space: O(V)", "Time: O(V * E), Space: O(E)", "Time: O(V^2), Space: O(1)", "Time: O(E log V), Space: O(V)"],
        "correct_index": 0,
        "explanation": "Assuming O(1) queue pop, each vertex enters the queue at most once and each directed edge inspects once, yielding O(V + E) time."
    },
    {
        "id": "cx_mergesort",
        "domain": "algorithms",
        "title": "Top-Down Merge Sort",
        "difficulty": "Easy",
        "code": "function mergeSort(arr) {\n  if (arr.length <= 1) return arr;\n  const mid = arr.length >> 1;\n  return merge(mergeSort(arr.slice(0, mid)), mergeSort(arr.slice(mid)));\n}",
        "options": ["Time: O(N log N) worst/avg, Space: O(N)", "Time: O(N^2) worst case, Space: O(log N)", "Time: O(N log N), Space: O(1)", "Time: O(N), Space: O(N)"],
        "correct_index": 0,
        "explanation": "Halving produces log N merge levels, each performing O(N) linear work with O(N) auxiliary merge buffers."
    },
    {
        "id": "cx_dsu",
        "domain": "algorithms",
        "title": "Disjoint Set (Union-Find) With Path Compression + Rank",
        "difficulty": "Advanced",
        "code": "function find(x) {\n  if (parent[x] !== x) parent[x] = find(parent[x]);\n  return parent[x];\n}",
        "options": ["Amortized Time: O(alpha(N)) (~O(1)), Space: O(N)", "Time: O(N) per union", "Time: O(log^2 N), Space: O(N)", "Time: O(N log N), Space: O(1)"],
        "correct_index": 0,
        "explanation": "Path compression plus union-by-rank keeps amortized time per operation bounded by the inverse Ackermann function alpha(N) <= 4."
    },
    {
        "id": "cx_heapify_bottomup",
        "domain": "algorithms",
        "title": "Floyd's Bottom-Up Build Heap",
        "difficulty": "Advanced",
        "code": "for (let i = Math.floor(n / 2) - 1; i >= 0; i--) {\n  siftDown(arr, i, n);\n}",
        "options": ["Time: O(N), Space: O(1) in-place", "Time: O(N log N), Space: O(N)", "Time: O(log N), Space: O(1)", "Time: O(N^2), Space: O(1)"],
        "correct_index": 0,
        "explanation": "Half of elements are leaf nodes needing zero swaps; geometric height summation bounds total work strictly to O(N)."
    },
    {
        "id": "cx_edit_distance",
        "domain": "algorithms",
        "title": "2D Dynamic Programming Levenshtein Edit Distance",
        "difficulty": "Advanced",
        "code": "for (let i = 1; i <= m; i++) {\n  for (let j = 1; j <= n; j++) {\n    dp[i][j] = a[i-1] === b[j-1] ? dp[i-1][j-1] : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]);\n  }\n}",
        "options": ["Time: O(M * N), Space: O(M * N) (or O(min(M, N)) rolling row)", "Time: O(2^(M+N)), Space: O(M+N)", "Time: O((M+N) log N), Space: O(1)", "Time: O(M + N), Space: O(M * N)"],
        "correct_index": 0,
        "explanation": "Filling the M x N DP table visits each cell once in constant time; space can be optimized to two rolling rows."
    },
    {
        "id": "cx_hash_lookup",
        "domain": "backend",
        "title": "Redis Key Lookup & Hash Set Membership",
        "difficulty": "Easy",
        "code": "const blocked = new Set(blocklistArray); // build O(M)\nfor (const reqIp of incomingIPs) { // O(N)\n  if (blocked.has(reqIp)) reject(reqIp);\n}",
        "options": ["Total Time: O(M + N), Space: O(M)", "Total Time: O(M * N), Space: O(1)", "Total Time: O(N log M), Space: O(M)", "Total Time: O(N^2), Space: O(N)"],
        "correct_index": 0,
        "explanation": "Building a Set takes O(M) and replaces repeated O(M) `.includes()` linear scans with O(1) membership checks across N requests."
    },
]


# Backward-compatible concise challenges summary pool
CHALLENGES_POOL: List[Dict[str, Any]] = [
    {
        "id": "ch_lru",
        "title": "Build a Resilient LRU Cache in JavaScript / Python",
        "difficulty": "Medium",
        "problem_statement": "Implement an LRU cache with get(key) and put(key, value) running in O(1) time complexity.",
        "optimal_approach": "Use an insertion-ordered Map or Doubly Linked List paired with a Hash Map for O(1) eviction."
    },
    {
        "id": "ch_rate_limiter",
        "title": "Design a Distributed Token Bucket Rate Limiter",
        "difficulty": "Medium",
        "problem_statement": "Enforce burst-tolerant request limits per client key using lazy token refills.",
        "optimal_approach": "Track fractional tokens and elapsed timestamps atomically (or via Redis Lua script)."
    },
    {
        "id": "ch_debounce",
        "title": "Implement an Asynchronous Debounce Utility",
        "difficulty": "Easy",
        "problem_statement": "Delay invoking the callback until wait milliseconds pass without new calls while forwarding `this` and args.",
        "optimal_approach": "Clear pending timer via clearTimeout on every invocation inside a closure."
    },
    {
        "id": "ch_ssrf_guard",
        "title": "Build a Safe URL & Private CIDR SSRF Guard",
        "difficulty": "Hard",
        "problem_statement": "Block internal loopback, RFC1918 private subnets, and cloud metadata endpoints before server-side fetch.",
        "optimal_approach": "Parse strictly with URL parser, enforce https scheme, and reject private/link-local CIDRs."
    }
]


# =============================================================================
# ROLE -> DOMAIN ROUTING ACROSS ALL 17 TARGET ROLES
# =============================================================================

def _resolve_role_domains(target_role: str, missing_skills: Optional[List[str]] = None) -> List[str]:
    role_lower = (target_role or "Full Stack Developer").lower()
    missing_lower = [str(s).lower() for s in (missing_skills or [])]
    domains: List[str] = []

    def add_domain(d: str):
        if d not in domains:
            domains.append(d)

    if any(k in role_lower for k in ['front', 'react', 'angular', 'vue', 'web']):
        add_domain('frontend')
        add_domain('algorithms')
        add_domain('ui_ux_product')
    if any(k in role_lower for k in ['back', 'python', 'django', 'node', 'api', 'server']):
        add_domain('backend')
        add_domain('database')
        add_domain('system_design')
        add_domain('algorithms')
    if any(k in role_lower for k in ['full', 'stack', 'software']):
        add_domain('frontend')
        add_domain('backend')
        add_domain('database')
        add_domain('system_design')
        add_domain('algorithms')
    if any(k in role_lower for k in ['mobile', 'ios', 'android', 'flutter', 'react native', 'game', 'unity', 'unreal']):
        add_domain('mobile')
        add_domain('algorithms')
        add_domain('frontend')
    if any(k in role_lower for k in ['data', 'machine learning', 'ml', 'ai', 'scientist', 'analyst']):
        add_domain('data_ml')
        add_domain('database')
        add_domain('algorithms')
        if 'machine' in role_lower or 'ml' in role_lower:
            add_domain('backend')
            add_domain('system_design')
    if any(k in role_lower for k in ['devops', 'cloud', 'sre', 'reliability', 'infrastructure', 'kubernetes', 'aws']):
        add_domain('devops')
        add_domain('system_design')
        add_domain('backend')
        if 'architect' in role_lower:
            add_domain('security')
    if any(k in role_lower for k in ['security', 'cyber', 'penetration', 'infosec', 'threat', 'soc']):
        add_domain('security')
        add_domain('backend')
        add_domain('devops')
        if 'penetration' in role_lower:
            add_domain('frontend')
    if any(k in role_lower for k in ['ui', 'ux', 'design', 'product', 'project', 'manager', 'scrum', 'agile']):
        add_domain('ui_ux_product')
        if 'product' in role_lower or 'project' in role_lower:
            add_domain('system_design')
            add_domain('data_ml')
        else:
            add_domain('frontend')

    # Inject domains implied by detected resume skill gaps
    for m in missing_lower:
        if any(w in m for w in ['react', 'css', 'js', 'javascript', 'html', 'vue', 'angular', 'responsive']):
            add_domain('frontend')
        if any(w in m for w in ['django', 'python', 'flask', 'node', 'api', 'java']):
            add_domain('backend')
        if any(w in m for w in ['sql', 'database', 'postgres', 'index']):
            add_domain('database')
        if any(w in m for w in ['docker', 'k8s', 'kubernetes', 'ci/cd', 'cloud', 'aws', 'azure', 'gcp', 'terraform', 'linux', 'monitoring']):
            add_domain('devops')
        if any(w in m for w in ['system design', 'architecture', 'scalability', 'microservices']):
            add_domain('system_design')
        if any(w in m for w in ['security', 'threat', 'hacking', 'incident', 'network']):
            add_domain('security')
        if any(w in m for w in ['machine learning', 'tensorflow', 'pytorch', 'statistics', 'excel', 'r', 'data', 'mlops']):
            add_domain('data_ml')
        if any(w in m for w in ['swift', 'kotlin', 'flutter', 'mobile', 'unity', 'unreal', 'c++']):
            add_domain('mobile')
        if any(w in m for w in ['figma', 'wireframing', 'agile', 'scrum', 'roadmap', 'usability', 'typography']):
            add_domain('ui_ux_product')

    if not domains:
        domains = list(QUESTION_POOLS.keys())
    return domains


def _sample_prioritized(
    items: Sequence[Dict[str, Any]],
    count: int,
    exclude_ids: Optional[Sequence[str]] = None,
    preferred_domains: Optional[Sequence[str]] = None,
    difficulty: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """
    Randomly sample up to `count` unique items, strongly preferring:
    1) unseen items matching preferred_domains + difficulty
    2) unseen items from any domain matching difficulty
    3) remaining unseen items, then seen items only if pool exhausted
    """
    excluded = set(exclude_ids or [])
    diff_clean = (difficulty or "all").strip().lower()
    use_diff = diff_clean in {"easy", "intermediate", "advanced"}
    pref_set = set(preferred_domains or [])

    def matches_diff(item: Dict[str, Any]) -> bool:
        if not use_diff:
            return True
        return str(item.get("difficulty") or item.get("level") or "").lower() == diff_clean

    t1, t2, t3, t4, t5 = [], [], [], [], []
    for item in items:
        item_id = item.get("id")
        is_unseen = item_id not in excluded
        in_pref = (item.get("_domain") in pref_set) or (item.get("domain") in pref_set)
        ok_diff = matches_diff(item)

        if is_unseen and in_pref and ok_diff:
            t1.append(item)
        elif is_unseen and ok_diff:
            t2.append(item)
        elif is_unseen and in_pref:
            t3.append(item)
        elif is_unseen:
            t4.append(item)
        else:
            t5.append(item)

    chosen: List[Dict[str, Any]] = []
    seen_picked_ids = set()
    for bucket in (t1, t2, t3, t4, t5):
        shuffled = list(bucket)
        random.shuffle(shuffled)
        for cand in shuffled:
            cid = cand.get("id") or cand.get("title")
            if cid not in seen_picked_ids:
                seen_picked_ids.add(cid)
                chosen.append(cand)
                if len(chosen) >= count:
                    return chosen
    return chosen


def _shuffle_mcq_options(item: Dict[str, Any], instance_prefix: str, idx: int) -> Dict[str, Any]:
    options = list(item["options"])
    correct_text = options[item["correct_index"]]
    random.shuffle(options)
    new_correct_index = options.index(correct_text)
    cloned = dict(item)
    cloned["source_id"] = item["id"]
    cloned["id"] = f"{instance_prefix}_{item['id']}_{idx+1}_{random.randint(100, 999)}"
    cloned["options"] = options
    cloned["correct_index"] = new_correct_index
    cloned.pop("_domain", None)
    return cloned


def get_randomized_fundamentals(
    target_role: str = "Frontend Developer",
    missing_skills: Optional[List[str]] = None,
    claimed_skills: Optional[List[str]] = None,
    sample_size: int = 8,
    difficulty: str = "all",
    exclude_ids: Optional[Dict[str, List[str]]] = None,
    focus_section: str = "all",
) -> Dict[str, Any]:
    """
    Dynamically generates freshly randomized quizzes, architecture blueprints,
    debugging bug-hunts, output prediction puzzles, and complexity drills
    tailored to all 17 roles & resume gaps. Supports shuffling individual sections.
    """
    exclude_map = exclude_ids or {}
    preferred_domains = _resolve_role_domains(target_role, missing_skills)
    safe_sample = max(4, min(15, int(sample_size or 8)))
    section_filter = (focus_section or "all").strip().lower()

    all_questions: List[Dict[str, Any]] = []
    for dom, q_list in QUESTION_POOLS.items():
        for q in q_list:
            q_copy = dict(q)
            q_copy["_domain"] = dom
            all_questions.append(q_copy)

    formatted_quiz: List[Dict[str, Any]] = []
    if section_filter in ("all", "quiz"):
        chosen_questions = _sample_prioritized(
            all_questions,
            count=safe_sample,
            exclude_ids=exclude_map.get("quiz", []),
            preferred_domains=preferred_domains,
            difficulty=difficulty,
        )
        formatted_quiz = [
            _shuffle_mcq_options(q, "quiz", idx) for idx, q in enumerate(chosen_questions)
        ]

    chosen_tracks: List[Dict[str, Any]] = []
    if section_filter in ("all", "tracks"):
        chosen_tracks = _sample_prioritized(
            CANONICAL_TRACKS_POOL,
            count=6,
            exclude_ids=exclude_map.get("tracks", []),
            preferred_domains=preferred_domains,
            difficulty=difficulty,
        )

    formatted_bugs: List[Dict[str, Any]] = []
    if section_filter in ("all", "bugs"):
        chosen_bugs = _sample_prioritized(
            DEBUG_CHALLENGES_POOL,
            count=4,
            exclude_ids=exclude_map.get("bugs", []),
            preferred_domains=preferred_domains,
            difficulty=difficulty,
        )
        formatted_bugs = [
            _shuffle_mcq_options(b, "bug", idx) for idx, b in enumerate(chosen_bugs)
        ]

    formatted_outputs: List[Dict[str, Any]] = []
    if section_filter in ("all", "output"):
        chosen_outputs = _sample_prioritized(
            OUTPUT_PREDICTION_POOL,
            count=4,
            exclude_ids=exclude_map.get("output", []),
            preferred_domains=preferred_domains,
            difficulty=difficulty,
        )
        formatted_outputs = [
            _shuffle_mcq_options(o, "out", idx) for idx, o in enumerate(chosen_outputs)
        ]

    formatted_drills: List[Dict[str, Any]] = []
    if section_filter in ("all", "drills"):
        chosen_drills = _sample_prioritized(
            COMPLEXITY_DRILLS_POOL,
            count=6,
            exclude_ids=exclude_map.get("drills", []),
            preferred_domains=preferred_domains,
            difficulty=difficulty,
        )
        formatted_drills = [
            _shuffle_mcq_options(d, "drill", idx) for idx, d in enumerate(chosen_drills)
        ]

    chosen_challenges = random.sample(CHALLENGES_POOL, min(3, len(CHALLENGES_POOL)))

    return {
        "role": target_role,
        "focus_section": section_filter,
        "matched_domains": preferred_domains,
        "difficulty_filter": difficulty or "all",
        "is_live_ai": True,
        "is_randomized": True,
        "random_seed_id": random.randint(100000, 999999),
        "tracks": chosen_tracks,
        "quiz": formatted_quiz,
        "debug_challenges": formatted_bugs,
        "output_drills": formatted_outputs,
        "complexity_drills": formatted_drills,
        "challenges": chosen_challenges,
        "pool_stats": {
            "total_questions": len(all_questions),
            "total_blueprints": len(CANONICAL_TRACKS_POOL),
            "total_bugs": len(DEBUG_CHALLENGES_POOL),
            "total_output_drills": len(OUTPUT_PREDICTION_POOL),
            "total_complexity_drills": len(COMPLEXITY_DRILLS_POOL),
        },
    }
