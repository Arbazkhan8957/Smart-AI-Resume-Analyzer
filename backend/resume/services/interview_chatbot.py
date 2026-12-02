import random
import re
from typing import Any, Dict, List, Optional, Sequence

from .question_bank import _resolve_role_domains

# =============================================================================
# AI MOCK INTERVIEW CHATBOT ENGINE
# Generates randomized mock interview questions, grades user answers, and
# produces authoritative Right Answer + Step-by-Step Explanation + Diagram + Code.
# =============================================================================


def _make_diagram(
    title: str,
    layout: str,
    caption: str,
    nodes: List[Dict[str, str]],
    edges: List[Dict[str, str]],
    plantuml: Optional[str] = None,
) -> Dict[str, Any]:
    clean_nodes: List[Dict[str, str]] = []
    valid_ids = set()
    for idx, nd in enumerate(nodes or []):
        if not isinstance(nd, dict):
            continue
        nid = str(nd.get("id") or f"N{idx + 1}").strip()
        if not nid or nid in valid_ids:
            nid = f"N{idx + 1}"
        valid_ids.add(nid)
        clean_nodes.append({
            "id": nid,
            "label": str(nd.get("label") or nid).strip(),
            "sub": str(nd.get("sub") or "").strip(),
            "kind": str(nd.get("kind") or "process").strip(),
        })

    clean_edges: List[Dict[str, str]] = []
    for ed in (edges or []):
        if not isinstance(ed, dict):
            continue
        src = str(ed.get("from") or "").strip()
        dst = str(ed.get("to") or "").strip()
        if src in valid_ids and dst in valid_ids:
            clean_edges.append({
                "from": src,
                "to": dst,
                "label": str(ed.get("label") or "").strip(),
            })

    if not clean_edges and len(clean_nodes) >= 2:
        for idx in range(len(clean_nodes) - 1):
            clean_edges.append({
                "from": clean_nodes[idx]["id"],
                "to": clean_nodes[idx + 1]["id"],
                "label": f"Step {idx + 1}",
            })

    mermaid_header = "sequenceDiagram" if layout == "sequence" else "flowchart LR"
    if layout == "sequence":
        lines = [mermaid_header]
        for ed in clean_edges:
            src = ed["from"].replace(" ", "_")
            dst = ed["to"].replace(" ", "_")
            lbl = ed.get("label", "step")
            lines.append(f"    {src}->>{dst}: {lbl}")
        mermaid = "\n".join(lines)
    else:
        lines = [mermaid_header]
        for nd in clean_nodes:
            safe_lbl = nd["label"].replace('"', "'")
            lines.append(f'    {nd["id"]}["{safe_lbl}"]')
        for ed in clean_edges:
            lbl = ed.get("label", "")
            arrow = f"-->|{lbl}|" if lbl else "-->"
            lines.append(f'    {ed["from"]} {arrow} {ed["to"]}')
        mermaid = "\n".join(lines)

    out = {
        "title": title,
        "layout": layout,
        "caption": caption,
        "nodes": clean_nodes,
        "edges": clean_edges,
        "mermaid": mermaid,
    }
    if plantuml and isinstance(plantuml, str) and "@startuml" in plantuml:
        out["plantuml"] = plantuml.strip()
    return out


CHATBOT_MODULES: List[Dict[str, Any]] = [
    {
        "id": "chat_js_event_loop",
        "domains": ["frontend", "mobile"],
        "category": "Technical",
        "difficulty": "Intermediate",
        "topic": "JavaScript Event Loop & Queues",
        "keywords": ["call stack", "microtask", "macrotask", "promise", "settimeout", "event loop", "sync"],
        "question_variants": [
            "Walk me through what happens in the JavaScript Event Loop when synchronous code, Promise.then(), and setTimeout(fn, 0) run together.",
            "In JavaScript, why does a Promise.then() callback always run before setTimeout(fn, 0) even if setTimeout was scheduled earlier?",
            "Explain how the Call Stack, Microtask Queue, and Macrotask Queue coordinate non-blocking execution in the browser.",
        ],
        "plain_hint": "Mention execution order: synchronous Call Stack -> drain ALL Microtasks -> then run 1 Macrotask.",
        "starter_tags": ["Call Stack", "Microtask Queue", "Macrotask Queue", "UI Render Frame"],
        "right_answer": (
            "Core Answer: JavaScript executes all synchronous statements on the Call Stack first. Once the Call Stack becomes empty, the Event Loop drains the entire Microtask Queue (Promise callbacks, queueMicrotask) before pulling the next single task from the Macrotask Queue (setTimeout, DOM events).\n"
            "Key Rule: Microtasks can starve timers and UI painting if queued recursively, because every newly scheduled microtask runs in the same checkpoint before returning control to macrotasks."
        ),
        "explanation": [
            {"title": "1. Synchronous Call Stack", "detail": "Top-level code runs line-by-line on the single main Call Stack until zero frames remain."},
            {"title": "2. Microtask Queue Priority", "detail": "Resolved Promise.then/catch/finally handlers sit in the Microtask Queue, which has higher priority than timers."},
            {"title": "3. Macrotask Checkpoint", "detail": "Only after the Microtask Queue is 100% empty does the Event Loop pop one callback from setTimeout/setInterval."},
            {"title": "4. Production Trap", "detail": "An infinite chain of Promise.resolve().then(...) freezes browser clicks and CSS frames permanently."},
        ],
        "diagram": _make_diagram(
            title="Event Loop Priority Pipeline",
            layout="sequence",
            caption="Microtask queue empties completely between each macrotask tick.",
            nodes=[
                {"id": "Stack", "label": "Call Stack", "sub": "Sync JS", "kind": "start"},
                {"id": "Micro", "label": "Microtask Queue", "sub": "Promise.then", "kind": "cache"},
                {"id": "Loop", "label": "Event Loop", "sub": "Coordinator", "kind": "decision"},
                {"id": "Macro", "label": "Macrotask Queue", "sub": "setTimeout", "kind": "process"},
            ],
            edges=[
                {"from": "Stack", "to": "Loop", "label": "1. Stack empties"},
                {"from": "Loop", "to": "Micro", "label": "2. Drain ALL microtasks"},
                {"from": "Micro", "to": "Stack", "label": "3. Execute Promise.then"},
                {"from": "Loop", "to": "Macro", "label": "4. Pick 1 setTimeout"},
            ],
        ),
        "code": {
            "title": "Predictable Execution Order Example",
            "language": "javascript",
            "complexity": "Single main thread, non-blocking I/O delegation",
            "snippet": (
                "console.log('1: sync start');\n\n"
                "setTimeout(() => {\n"
                "  console.log('4: macrotask (setTimeout)');\n"
                "}, 0);\n\n"
                "Promise.resolve()\n"
                "  .then(() => console.log('3a: microtask 1'))\n"
                "  .then(() => console.log('3b: microtask 2'));\n\n"
                "console.log('2: sync end');\n"
                "// Output: 1 -> 2 -> 3a -> 3b -> 4"
            ),
            "walkthrough": "Sync logs '1' and '2' execute immediately on the Call Stack, then both chained Promise microtasks ('3a', '3b') drain before setTimeout ('4').",
        },
        "follow_up": "What happens to rendering/animation frames if a loop schedules microtasks endlessly?",
    },
    {
        "id": "chat_react_reconcile",
        "domains": ["frontend", "mobile", "ui_ux_product"],
        "category": "Technical",
        "difficulty": "Intermediate",
        "topic": "React Keys & Re-Render Optimization",
        "keywords": ["reconciliation", "key", "virtual dom", "state", "memo", "index", "re-render"],
        "question_variants": [
            "Why should you avoid array index as a React list key when items can be added, sorted, or deleted?",
            "How does React Reconciliation decide whether to reuse an existing DOM node or unmount and recreate it?",
            "When a parent React component re-renders too often and lags a big list, how do you diagnose and fix it cleanly?",
        ],
        "plain_hint": "Connect stable identity keys, state mismatch bugs, and targeted React.memo / state isolation.",
        "starter_tags": ["Fiber Tree", "Stable ID Key", "DOM State", "State Isolation"],
        "right_answer": (
            "Core Answer: React matches old and new Fiber nodes during reconciliation by element type + key. Using array indices shifts keys when items are inserted or sorted, causing React to attach the wrong component state (like text inputs or checkboxes) to the wrong row and perform extra DOM mutations.\n"
            "Best Practice: Always pass a stable, unique domain identifier (such as item.id) and push frequently changing state down into smaller leaf components before reaching for useMemo."
        ),
        "explanation": [
            {"title": "1. Index Shift Bug", "detail": "Prepending an item turns old index 0 into index 1, so React mismatches component instances across positions."},
            {"title": "2. Controlled vs Uncontrolled Corruptions", "detail": "Input values, focus state, or active CSS transitions stick to index 0 instead of staying with the original item."},
            {"title": "3. Performance Isolation", "detail": "Moving fast-changing state (like search input text) into a sibling/child stops heavy tables from re-rendering."},
            {"title": "4. Referential Equality", "detail": "Pair React.memo(Row) with useCallback only when profiler recordings prove child re-renders are expensive."},
        ],
        "diagram": _make_diagram(
            title="React Fiber Key Reconciliation Flow",
            layout="flow",
            caption="Stable keys keep component identity intact during reorder or delete.",
            nodes=[
                {"id": "N1", "label": "State Update", "sub": "Prepend item ID=99", "kind": "start"},
                {"id": "N2", "label": "Diff By Key", "sub": "Compare old vs new", "kind": "decision"},
                {"id": "N3", "label": "Stable item.id", "sub": "Reuses DOM & state", "kind": "success"},
                {"id": "N4", "label": "Array index key", "sub": "Wrong state attached", "kind": "alert"},
            ],
            edges=[
                {"from": "N1", "to": "N2", "label": "re-render"},
                {"from": "N2", "to": "N3", "label": "key={item.id}"},
                {"from": "N2", "to": "N4", "label": "key={idx}"},
            ],
        ),
        "code": {
            "title": "Safe Keyed List + Isolated Row Component",
            "language": "jsx",
            "complexity": "O(n) key map reconciliation without state leakage",
            "snippet": (
                "const TaskRow = React.memo(function TaskRow({ task, onToggle }) {\n"
                "  return (\n"
                "    <label className=\"flex items-center gap-2\">\n"
                "      <input type=\"checkbox\" checked={task.done} onChange={() => onToggle(task.id)} />\n"
                "      <span>{task.title}</span>\n"
                "    </label>\n"
                "  );\n"
                "});\n\n"
                "function TaskList({ tasks, onToggle }) {\n"
                "  return tasks.map((task) => (\n"
                "    <TaskRow key={task.id} task={task} onToggle={onToggle} />\n"
                "  ));\n"
                "}"
            ),
            "walkthrough": "Using task.id binds checkbox state safely to the exact item, while React.memo skips unaffected rows when paired with a stable callback.",
        },
        "follow_up": "When can React DevTools Profiler show that useCallback was actually unnecessary overhead?",
    },
    {
        "id": "chat_debounce_throttle",
        "domains": ["frontend", "mobile"],
        "category": "Coding",
        "difficulty": "Easy",
        "topic": "Debounce & Throttle Implementation",
        "keywords": ["debounce", "throttle", "timer", "closure", "search", "scroll", "rate"],
        "question_variants": [
            "What is the exact difference between Debouncing and Throttling, and how do you code a clean debounce helper from scratch?",
            "If a user types rapidly in a search bar that triggers an API request, would you debounce or throttle it? Write the helper.",
            "Compare Debounce vs Throttle for scroll events vs autocomplete inputs, including closure timer cleanup.",
        ],
        "plain_hint": "Wait-for-pause (Debounce) vs fixed maximum cadence (Throttle), implemented with closures and clearTimeout.",
        "starter_tags": ["Closure", "clearTimeout", "Search Autocomplete", "Scroll Cadence"],
        "right_answer": (
            "Core Answer: Debouncing waits until N milliseconds of silence after the LAST event before firing once (ideal for search inputs and form auto-save). Throttling limits execution to at most once every N milliseconds while events keep firing continuously (ideal for scroll tracking, drag handlers, or window resize).\n"
            "Cleanup Detail: In React, always return a cleanup clearing the active timeout on unmount or query change to stop memory leaks."
        ),
        "explanation": [
            {"title": "1. Debounce Behavior", "detail": "Every new keystroke cancels the previous pending setTimeout and restarts the delay clock."},
            {"title": "2. Throttle Behavior", "detail": "Records lastRun timestamp or uses a lock flag so bursts never exceed 1 run per interval."},
            {"title": "3. API Cost Reduction", "detail": "Typing a 10-letter query with 300ms debounce collapses 10 API calls down to 1 final call."},
            {"title": "4. Memory Leak Prevention", "detail": "Expose a .cancel() method or useEffect cleanup so unmounted components never call setState late."},
        ],
        "diagram": _make_diagram(
            title="Debounce Timeline vs Rapid Keystrokes",
            layout="flow",
            caption="Only the final quiet pause fires the network search request.",
            nodes=[
                {"id": "K1", "label": "Type 're'", "sub": "Set timer 300ms", "kind": "start"},
                {"id": "K2", "label": "Type 'act' @100ms", "sub": "clearTimeout + reset", "kind": "process"},
                {"id": "K3", "label": "Pause 300ms", "sub": "Timer expires", "kind": "decision"},
                {"id": "K4", "label": "Single API Call", "sub": "GET /search?q=react", "kind": "success"},
            ],
            edges=[
                {"from": "K1", "to": "K2", "label": "cancels old timer"},
                {"from": "K2", "to": "K3", "label": "quiet window"},
                {"from": "K3", "to": "K4", "label": "executes once"},
            ],
        ),
        "code": {
            "title": "Production Debounce Helper With Cancel",
            "language": "javascript",
            "complexity": "Time: O(1) per call | Space: O(1) closure timer",
            "snippet": (
                "export function debounce(fn, delayMs = 300) {\n"
                "  let timerId = null;\n\n"
                "  function debounced(...args) {\n"
                "    if (timerId) clearTimeout(timerId);\n"
                "    timerId = setTimeout(() => {\n"
                "      timerId = null;\n"
                "      fn.apply(this, args);\n"
                "    }, delayMs);\n"
                "  }\n\n"
                "  debounced.cancel = () => {\n"
                "    if (timerId) clearTimeout(timerId);\n"
                "    timerId = null;\n"
                "  };\n\n"
                "  return debounced;\n"
                "}"
            ),
            "walkthrough": "Each invocation clears any pending timeout via closure reference `timerId` and preserves `this`/arguments until inactivity passes.",
        },
        "follow_up": "How would you pair AbortController with debounce to avoid out-of-order search responses?",
    },
    {
        "id": "chat_orm_n_plus_1",
        "domains": ["backend", "database"],
        "category": "Technical",
        "difficulty": "Intermediate",
        "topic": "Database N+1 Query Optimization",
        "keywords": ["n+1", "select_related", "prefetch_related", "join", "orm", "query", "loop"],
        "question_variants": [
            "What is the N+1 query problem in Django or any ORM, why does it crash databases at scale, and how do you fix it in code?",
            "Why would loading 50 orders and displaying each customer's name run 51 SQL queries instead of 1? Show the fix.",
            "Compare select_related (SQL JOIN) vs prefetch_related (batched IN query) for eliminating ORM latency.",
        ],
        "plain_hint": "Explain 1 parent query + N lazy child queries inside a template/serializer loop, then show JOIN vs IN prefetch.",
        "starter_tags": ["Lazy Loading", "select_related JOIN", "prefetch_related IN", "Query Count 51 -> 1"],
        "right_answer": (
            "Core Answer: An N+1 problem happens when 1 query fetches N parent records (e.g., 50 Orders), and iterating over them executes 1 extra lazy SQL query per row to load a related record (50 Customer queries = 51 total round-trips).\n"
            "Fix: Use select_related() (SQL INNER/LEFT JOIN) for single-valued ForeignKey/OneToOne relationships, and prefetch_related() (2 queries joined with WHERE id IN (...)) for reverse ForeignKeys and ManyToMany collections."
        ),
        "explanation": [
            {"title": "1. Hidden Loop Amplification", "detail": "It looks harmless with 5 local seed rows, then fires 501 round-trips in production pagination."},
            {"title": "2. select_related (JOIN)", "detail": "Fetches parent + single ForeignKey child in 1 flat SQL JOIN query."},
            {"title": "3. prefetch_related (2 Queries)", "detail": "Fetches parents first, collects IDs, runs WHERE parent_id IN (...) once, and stitches objects in Python."},
            {"title": "4. Automated Prevention", "detail": "Guard critical endpoints in tests with assertNumQueries(2) so PRs fail if someone adds a lazy lookup."},
        ],
        "diagram": _make_diagram(
            title="Fixing N+1 Queries: 51 Round-Trips Down to 1-2",
            layout="sequence",
            caption="Eager loading turns per-row loop queries into a single batched lookup.",
            nodes=[
                {"id": "API", "label": "Django Serializer", "sub": "50 Orders", "kind": "start"},
                {"id": "BadDB", "label": "Naive Loop", "sub": "51 SQL Queries", "kind": "alert"},
                {"id": "ORM", "label": "select_related", "sub": "Eager Planner", "kind": "process"},
                {"id": "GoodDB", "label": "PostgreSQL", "sub": "1 JOIN Query", "kind": "success"},
            ],
            edges=[
                {"from": "API", "to": "BadDB", "label": "BEFORE: 1 + 50 queries (slow)"},
                {"from": "API", "to": "ORM", "label": "Order.objects.select_related('user')"},
                {"from": "ORM", "to": "GoodDB", "label": "AFTER: 1 SQL JOIN (~3ms)"},
            ],
        ),
        "code": {
            "title": "Django ORM Eager Loading + Query Assertion Test",
            "language": "python",
            "complexity": "Round-trips drop from O(N) queries to O(1) constant queries",
            "snippet": (
                "# BAD: Fires 1 query for orders + N queries for customer/items inside loop\n"
                "# orders = Order.objects.all()[:50]\n\n"
                "# GOOD: 2 queries total regardless of whether there are 10 or 500 orders\n"
                "orders = (\n"
                "    Order.objects\n"
                "    .select_related('customer')         # Single FK -> SQL JOIN\n"
                "    .prefetch_related('line_items')     # Reverse FK/M2M -> 1 batched IN query\n"
                "    .only('id', 'status', 'customer__name')\n"
                "    [:50]\n"
                ")\n"
                "summary = [\n"
                "    {'id': o.id, 'buyer': o.customer.name, 'items': len(o.line_items.all())}\n"
                "    for o in orders\n"
                "]"
            ),
            "walkthrough": "Calling `.select_related('customer')` performs one SQL JOIN, and `.prefetch_related('line_items')` batches child rows so iterating in Python hits zero extra SQL queries.",
        },
        "follow_up": "Why should you prefer .all() on a prefetched relation instead of calling .filter() inside the loop?",
    },
    {
        "id": "chat_sql_btree",
        "domains": ["database", "backend", "data_ml"],
        "category": "Technical",
        "difficulty": "Intermediate",
        "topic": "SQL Composite Indexing & Leftmost Prefix",
        "keywords": ["index", "btree", "b-tree", "composite index", "explain analyze", "seq scan", "where clause", "order by"],
        "question_variants": [
            "How does a composite B-Tree index work, and in what column order should you index (tenant_id, status, created_at)?",
            "Why would adding separate single-column indexes often underperform one well-ordered composite index?",
            "A table query filtering by status and sorting by created_at DESC became slow at 10M rows. Walk through EXPLAIN ANALYZE and the fix.",
        ],
        "plain_hint": "Equality columns first, sort/range columns last (Leftmost Prefix rule) so Index Scan replaces Seq Scan + Sort.",
        "starter_tags": ["Equality First", "Range Last", "Leftmost Prefix", "Covering Index"],
        "right_answer": (
            "Core Answer: A B-Tree composite index stores tuples sorted sequentially by Column 1, then Column 2, then Column 3. Under the Leftmost Prefix rule, place high-selectivity equality predicates (=) FIRST (tenant_id, status) and range/ORDER BY columns LAST (created_at DESC).\n"
            "Bonus Gain: Adding INCLUDE(total_amount) creates a Covering Index (Index-Only Scan) avoiding expensive random heap page lookups."
        ),
        "explanation": [
            {"title": "1. Equality Before Range", "detail": "Once a range filter (created_at > X) runs on column 1, later columns inside that range are no longer globally sorted."},
            {"title": "2. Eliminate In-Memory Sort", "detail": "Indexing (tenant_id, created_at DESC) lets Postgres stream top-20 rows directly from leaf nodes and stop early."},
            {"title": "3. Write Cost Trade-Off", "detail": "Every extra index slows INSERT/UPDATE writes, so prune redundant single-column indexes."},
            {"title": "4. Production Migration Safety", "detail": "Always run CREATE INDEX CONCURRENTLY on live tables to avoid blocking customer writes."},
        ],
        "diagram": _make_diagram(
            title="B-Tree Composite Index Lookup vs Sequential Scan",
            layout="flow",
            caption="Ordered index walks straight to matching leaf pages and skips sorting.",
            nodes=[
                {"id": "Q", "label": "SQL Filter + Sort", "sub": "tenant_id = 42 + DESC", "kind": "start"},
                {"id": "P", "label": "Query Planner", "sub": "EXPLAIN ANALYZE", "kind": "decision"},
                {"id": "IDX", "label": "Composite Index", "sub": "(tenant_id, created_at DESC)", "kind": "success"},
                {"id": "OUT", "label": "Fast Top-20 Result", "sub": "Zero full-table scan", "kind": "cache"},
            ],
            edges=[
                {"from": "Q", "to": "P", "label": "cost estimate"},
                {"from": "P", "to": "IDX", "label": "Index Scan"},
                {"from": "IDX", "to": "OUT", "label": "streams 20 rows (~1.4ms)"},
            ],
        ),
        "code": {
            "title": "PostgreSQL Non-Blocking Composite Index + Analysis",
            "language": "sql",
            "complexity": "Lookup drops from O(N log N) SeqScan+Sort to O(log N + K)",
            "snippet": (
                "-- Verify bottleneck first\n"
                "EXPLAIN (ANALYZE, BUFFERS)\n"
                "SELECT id, title, created_at\n"
                "FROM job_applications\n"
                "WHERE tenant_id = 42 AND status = 'shortlisted'\n"
                "ORDER BY created_at DESC\n"
                "LIMIT 20;\n\n"
                "-- Equality columns first, ORDER BY column last (no table write lock)\n"
                "CREATE INDEX CONCURRENTLY idx_apps_tenant_status_created\n"
                "ON job_applications (tenant_id, status, created_at DESC);"
            ),
            "walkthrough": "Filtering by `tenant_id` and `status` narrows into one contiguous B-Tree slice already pre-sorted by `created_at DESC`, so Postgres stops after 20 rows.",
        },
        "follow_up": "When can adding too many indexes actually make PostgreSQL queries slower overall?",
    },
    {
        "id": "chat_redis_cache",
        "domains": ["backend", "system_design", "devops"],
        "category": "System Design",
        "difficulty": "Intermediate",
        "topic": "Redis Cache-Aside & Stampede Prevention",
        "keywords": ["redis", "cache", "ttl", "jitter", "stampede", "invalidation", "stale"],
        "question_variants": [
            "Design a Cache-Aside layer with Redis. How do you stop 5,000 requests hitting PostgreSQL simultaneously when a hot cache key expires?",
            "How do Cache-Aside, TTL Jitter, and Singleflight locks protect a database from Cache Stampedes?",
            "Explain how you handle cache invalidation safely when updating user profile or product pricing data.",
        ],
        "plain_hint": "Explain Cache-Aside read/miss flow + randomized TTL jitter + mutex/singleflight recompute lock.",
        "starter_tags": ["Cache-Aside", "TTL Jitter", "Mutex Lock", "DB Update Ordering"],
        "right_answer": (
            "Core Answer: In Cache-Aside, the app checks Redis first -> on Miss reads PostgreSQL -> populates Redis with a base TTL + random Jitter -> returns data. To stop a Cache Stampede when a hot key expires under burst traffic, add a short distributed mutex lock (`SET lock_key 1 NX PX 3000`) or request coalescing so only ONE worker queries PostgreSQL while peers wait or read a brief stale copy.\n"
            "Invalidation Rule: Always update the primary database FIRST inside the transaction, then delete (`DEL`) the Redis key rather than overwriting blindly during concurrent writes."
        ),
        "explanation": [
            {"title": "1. TTL Jitter Stops Synchronized Expiry", "detail": "Adding random(0, 60s) to a 300s TTL spreads refreshes smoothly over time."},
            {"title": "2. Distributed Mutex (NX)", "detail": "Only one concurrent worker acquires cache rebuild lock; others retry briefly after 50ms."},
            {"title": "3. Delete Instead of Put on Writes", "detail": "Two concurrent updates overwriting Redis can leave older values cached; deleting forces a clean DB reload."},
            {"title": "4. Graceful Degradation", "detail": "Catch Redis connection timeouts cleanly so Redis downtime falls back to DB instead of 500 errors."},
        ],
        "diagram": _make_diagram(
            title="Cache-Aside With Stampede Lock",
            layout="sequence",
            caption="Only one request hits PostgreSQL during a hot-key cache miss.",
            nodes=[
                {"id": "Client", "label": "App Worker", "sub": "Read Request", "kind": "start"},
                {"id": "Redis", "label": "Redis Cache", "sub": "TTL + Jitter", "kind": "cache"},
                {"id": "Lock", "label": "Mutex Key", "sub": "SET NX PX", "kind": "decision"},
                {"id": "DB", "label": "PostgreSQL", "sub": "Source of Truth", "kind": "db"},
            ],
            edges=[
                {"from": "Client", "to": "Redis", "label": "1. GET item:42 -> MISS"},
                {"from": "Client", "to": "Lock", "label": "2. Acquire build lock (NX)"},
                {"from": "Client", "to": "DB", "label": "3. Single SELECT query"},
                {"from": "Client", "to": "Redis", "label": "4. SETEX TTL + random(15s)"},
            ],
        ),
        "code": {
            "title": "Python Redis Cache-Aside With Jitter & Fail-Open Guard",
            "language": "python",
            "complexity": "DB read load reduced by >90% on read-heavy endpoints",
            "snippet": (
                "import json, random\n\n"
                "def get_profile_cached(redis_client, key: str, loader_fn, ttl: int = 300):\n"
                "    try:\n"
                "        cached = redis_client.get(key)\n"
                "        if cached is not None:\n"
                "            return json.loads(cached)\n"
                "    except Exception:\n"
                "        pass  # Fail-open if Redis blips\n\n"
                "    fresh = loader_fn()\n"
                "    jittered_ttl = ttl + random.randint(5, 45)\n"
                "    try:\n"
                "        redis_client.setex(key, jittered_ttl, json.dumps(fresh))\n"
                "    except Exception:\n"
                "        pass\n"
                "    return fresh"
            ),
            "walkthrough": "Read errors fail open to `loader_fn()`, and adding `random.randint(5, 45)` prevents thousands of keys seeded at boot from expiring at the exact same second.",
        },
        "follow_up": "What should happen if an empty/404 result is queried repeatedly (Cache Penetration)?",
    },
    {
        "id": "chat_idempotency",
        "domains": ["backend", "system_design", "mobile"],
        "category": "System Design",
        "difficulty": "Advanced",
        "topic": "Idempotency Keys & Safe API Retries",
        "keywords": ["idempotency", "retry", "duplicate", "payment", "atomic", "transaction", "409"],
        "question_variants": [
            "How do you prevent double-charging a customer when a flaky mobile network retries the same checkout POST request twice?",
            "Design an Idempotency Key middleware for payment or webhook endpoints handling concurrent duplicate requests.",
            "What database constraints and HTTP status codes make retry-safe API endpoints reliable?",
        ],
        "plain_hint": "Client sends UUID Idempotency-Key header; server locks/deduplicates via UNIQUE DB key and replays stored result.",
        "starter_tags": ["UUID Key", "UNIQUE Constraint", "Payload Hash Check", "Replay Stored JSON"],
        "right_answer": (
            "Core Answer: Require the client to send a unique `Idempotency-Key` header per logical operation. On the server, record `(key, request_hash, status, response_json)` in a table with a database UNIQUE constraint inside an atomic transaction.\n"
            "Concurrency & Mismatch Handling: If the key already exists with the same payload hash -> replay the saved response (or return 409 Conflict if still in-flight). If the key matches but the payload differs -> return 422 Unprocessable Entity."
        ),
        "explanation": [
            {"title": "1. Network Failure Ambiguity", "detail": "When a client times out waiting for HTTP 200, it cannot tell if the server charged the card or never received the request."},
            {"title": "2. Database UNIQUE Lock", "detail": "App-level 'check then insert' races under parallel clicks; a DB UNIQUE constraint guarantees one winner."},
            {"title": "3. Deterministic Replay", "detail": "Save the exact response JSON + HTTP code so retried callers see an identical success response."},
            {"title": "4. Expiry Window", "detail": "Clean up idempotency records after 24-72 hours with an automated TTL cleanup job."},
        ],
        "diagram": _make_diagram(
            title="Idempotent API Retry & Replay Flow",
            layout="flow",
            caption="Duplicate requests hit the stored ledger key instead of charging twice.",
            nodes=[
                {"id": "Req", "label": "POST + Key Header", "sub": "UUID = k-914", "kind": "start"},
                {"id": "DBCheck", "label": "Atomic Key Check", "sub": "UNIQUE constraint", "kind": "decision"},
                {"id": "Charge", "label": "Execute Charge", "sub": "Save JSON result", "kind": "process"},
                {"id": "Replay", "label": "Replay Cached 200", "sub": "Zero duplicate charge", "kind": "success"},
            ],
            edges=[
                {"from": "Req", "to": "DBCheck", "label": "check key + hash"},
                {"from": "DBCheck", "to": "Charge", "label": "First request"},
                {"from": "Charge", "to": "Replay", "label": "commit receipt"},
                {"from": "DBCheck", "to": "Replay", "label": "Retry / duplicate"},
            ],
        ),
        "code": {
            "title": "Django Atomic Idempotency Guard",
            "language": "python",
            "complexity": "Zero duplicate writes even under parallel millisecond retries",
            "snippet": (
                "import hashlib, json\n"
                "from django.db import IntegrityError, transaction\n\n"
                "def run_idempotent(key: str, payload: dict, execute_fn):\n"
                "    req_hash = hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()\n"
                "    try:\n"
                "        with transaction.atomic():\n"
                "            record = IdempotencyKey.objects.create(key=key, req_hash=req_hash, state='IN_PROGRESS')\n"
                "    except IntegrityError:\n"
                "        existing = IdempotencyKey.objects.get(key=key)\n"
                "        if existing.req_hash != req_hash:\n"
                "            return 422, {'error': 'Idempotency key reused with different payload'}\n"
                "        return existing.status_code, existing.response_json\n\n"
                "    status_code, data = execute_fn(payload)\n"
                "    IdempotencyKey.objects.filter(key=key).update(state='DONE', status_code=status_code, response_json=data)\n"
                "    return status_code, data"
            ),
            "walkthrough": "The DB UNIQUE constraint catches concurrent retries atomically via `IntegrityError`, checks payload hash integrity, and replays stored output cleanly.",
        },
        "follow_up": "What happens if the worker crashes mid-payment before marking the key DONE?",
    },
    {
        "id": "chat_rate_limiter",
        "domains": ["system_design", "backend", "security"],
        "category": "System Design",
        "difficulty": "Advanced",
        "topic": "Distributed API Rate Limiter",
        "keywords": ["rate limit", "token bucket", "sliding window", "429", "redis", "lua", "burst"],
        "question_variants": [
            "Design a distributed Rate Limiter for a public API serving 50,000 req/sec across multiple servers.",
            "Compare Fixed Window vs Sliding Window vs Token Bucket rate limiting algorithms with code.",
            "Why does a naive Redis GET + INCR rate limiter fail under concurrency, and how do you fix it atomically?",
        ],
        "plain_hint": "Discuss Token Bucket/Sliding Window accuracy, Redis atomic Lua/Pipeline execution, and HTTP 429 + Retry-After headers.",
        "starter_tags": ["Token Bucket", "Atomic Redis Lua", "HTTP 429", "Retry-After Header"],
        "right_answer": (
            "Core Answer: Use a centralized Redis store with either Token Bucket (allows smooth controlled bursts up to bucket capacity) or Sliding Window Counter (avoids double-burst spikes at minute boundaries). Execute check-and-decrement atomically via a Redis Lua script or Sorted Set pipeline so concurrent API instances never overshoot limits.\n"
            "Client Contract: Reject excess traffic with HTTP `429 Too Many Requests`, `X-RateLimit-Remaining`, and `Retry-After` headers."
        ),
        "explanation": [
            {"title": "1. Fixed Window Boundary Flaw", "detail": "A user sending 100 requests at 11:59:58 and 100 more at 12:00:01 doubles the real 60s limit."},
            {"title": "2. Why Token Bucket Wins", "detail": "Refills tokens continuously at steady rate R while capping burst size B smoothly."},
            {"title": "3. Atomicity Matters", "detail": "Separate Redis GET and DECR allow race conditions; single-threaded Lua scripts execute atomically in microseconds."},
            {"title": "4. Sharding & Fail-Open", "detail": "Shard Redis by `user_id` or IP, and fail open on Redis errors so outages never block valid logins."},
        ],
        "diagram": _make_diagram(
            title="Distributed Rate Limiter Gateway Architecture",
            layout="flow",
            caption="Gateway runs atomic check in Redis before forwarding requests upstream.",
            nodes=[
                {"id": "C", "label": "API Client", "sub": "Key / IP header", "kind": "start"},
                {"id": "GW", "label": "Rate Middleware", "sub": "Extracts bucket ID", "kind": "process"},
                {"id": "RD", "label": "Redis Lua Script", "sub": "Atomic ZREMRANGE/INCR", "kind": "cache"},
                {"id": "OK", "label": "Upstream Service", "sub": "200 Allowed", "kind": "success"},
                {"id": "NO", "label": "HTTP 429 Reject", "sub": "Retry-After header", "kind": "alert"},
            ],
            edges=[
                {"from": "C", "to": "GW", "label": "request"},
                {"from": "GW", "to": "RD", "label": "atomic quota check"},
                {"from": "RD", "to": "OK", "label": "tokens > 0"},
                {"from": "RD", "to": "NO", "label": "limit exceeded"},
            ],
        ),
        "code": {
            "title": "Atomic Sliding Window Rate Limiter (Redis Pipeline)",
            "language": "python",
            "complexity": "O(log M) ZSET ops in Redis per request",
            "snippet": (
                "import time, uuid\n\n"
                "def is_rate_allowed(redis_client, client_id: str, limit: int = 60, window_sec: int = 60):\n"
                "    now_ms = int(time.time() * 1000)\n"
                "    cutoff = now_ms - (window_sec * 1000)\n"
                "    key = f'rl:{client_id}'\n\n"
                "    pipe = redis_client.pipeline(transaction=True)\n"
                "    pipe.zremrangebyscore(key, 0, cutoff)          # Prune old hits\n"
                "    pipe.zcard(key)                               # Count active window\n"
                "    _, current_count = pipe.execute()\n\n"
                "    if current_count >= limit:\n"
                "        return False, 0\n\n"
                "    redis_client.zadd(key, {str(uuid.uuid4()): now_ms})\n"
                "    redis_client.expire(key, window_sec + 5)\n"
                "    return True, limit - current_count - 1"
            ),
            "walkthrough": "Prunes timestamps older than the rolling window using a Redis ZSET, enforcing smooth per-second caps without fixed-minute boundary spikes.",
        },
        "follow_up": "How do you avoid consuming memory in Redis if millions of unique anonymous IPs hit once?",
    },
    {
        "id": "chat_async_queue",
        "domains": ["backend", "system_design", "devops"],
        "category": "System Design",
        "difficulty": "Intermediate",
        "topic": "Async Job Queue & Backpressure",
        "keywords": ["queue", "celery", "kafka", "worker", "async", "202", "poll", "websocket"],
        "question_variants": [
            "Users upload large PDFs or videos that take 20 seconds to process. How do you redesign the synchronous endpoint to scale cleanly?",
            "When should an HTTP endpoint return 202 Accepted + task_id instead of blocking on a slow operation?",
            "Design an asynchronous worker pipeline with retries, dead-letter queues, and real-time UI status updates.",
        ],
        "plain_hint": "Decouple HTTP intake from heavy CPU work using object storage + queue + idempotent workers + status polling/SSE.",
        "starter_tags": ["202 Accepted", "Message Broker", "Worker Pool", "Dead-Letter Queue"],
        "right_answer": (
            "Core Answer: Never block web server threads on slow 10-30s work like PDF parsing, emails, or ML inference. Persist upload metadata, enqueue a lightweight job `{job_id, file_url}` onto Redis/SQS/Kafka, and return HTTP `202 Accepted` with `job_id` in <100ms.\n"
            "Resilience: Workers read jobs asynchronously, push progress via polling/SSE/WebSockets, retry transient failures with exponential backoff, and route poison jobs to a Dead-Letter Queue (DLQ)."
        ),
        "explanation": [
            {"title": "1. Protect Web Workers", "detail": "Slow requests exhaust gunicorn/nginx workers and cause cascading 504 timeouts across fast endpoints."},
            {"title": "2. Pass Pointers Not Blobs", "detail": "Store files directly in S3/GCS or disk, passing only a compact file ID over the queue."},
            {"title": "3. Backoff + DLQ", "detail": "Exponential backoff prevents hammering a down service; failed retries move safely to a DLQ for inspection."},
            {"title": "4. Idempotent Workers", "detail": "At-least-once delivery means a worker can see a message twice, so updates must stay idempotent."},
        ],
        "diagram": _make_diagram(
            title="Non-Blocking Async Worker Pipeline",
            layout="flow",
            caption="API responds immediately with 202 Accepted while worker pool scales separately.",
            nodes=[
                {"id": "UI", "label": "Client Browser", "sub": "Upload / Poll", "kind": "start"},
                {"id": "API", "label": "API Server", "sub": "202 + job_id", "kind": "process"},
                {"id": "MQ", "label": "Redis / SQS Queue", "sub": "Task buffer", "kind": "cache"},
                {"id": "WK", "label": "Worker Pool", "sub": "CPU / ML Parsing", "kind": "decision"},
                {"id": "DLQ", "label": "Dead-Letter Queue", "sub": "After 3 retries", "kind": "alert"},
            ],
            edges=[
                {"from": "UI", "to": "API", "label": "POST file"},
                {"from": "API", "to": "MQ", "label": "enqueue job"},
                {"from": "MQ", "to": "WK", "label": "consume"},
                {"from": "WK", "to": "DLQ", "label": "max retries failed"},
            ],
        ),
        "code": {
            "title": "Non-Blocking Enqueue + Exponential Backoff Worker",
            "language": "python",
            "complexity": "HTTP intake latency constant (~40ms) regardless of job size",
            "snippet": (
                "from rest_framework.response import Response\n"
                "from rest_framework import status\n\n"
                "# 1. HTTP Endpoint: accepts fast, returns job handle\n"
                "def start_resume_job(request):\n"
                "    job = AnalysisJob.objects.create(status='PENDING', file_ref=request.data['file_id'])\n"
                "    process_job_task.delay(str(job.id))\n"
                "    return Response({'job_id': str(job.id), 'status': 'PENDING'}, status=status.HTTP_202_ACCEPTED)\n\n"
                "# 2. Worker Task with bounded retries\n"
                "def execute_with_backoff(job_id: str, attempt: int = 1, max_attempts: int = 3):\n"
                "    try:\n"
                "        run_heavy_pipeline(job_id)\n"
                "    except TransientError:\n"
                "        if attempt >= max_attempts:\n"
                "            move_to_dlq(job_id)\n"
                "            return\n"
                "        delay = 2 ** attempt  # 2s -> 4s -> 8s\n"
                "        schedule_retry(job_id, attempt + 1, delay_seconds=delay)"
            ),
            "walkthrough": "Separates HTTP intake from heavy execution so worker saturation never takes down user navigation or API health checks.",
        },
        "follow_up": "Should client progress updates use short polling, SSE, or WebSockets here, and why?",
    },
    {
        "id": "chat_circuit_breaker",
        "domains": ["system_design", "devops", "backend"],
        "category": "System Design",
        "difficulty": "Advanced",
        "topic": "Circuit Breaker & Fail-Fast Resilience",
        "keywords": ["circuit breaker", "half open", "cascading", "timeout", "fallback", "outage"],
        "question_variants": [
            "How does the Circuit Breaker pattern stop one failing microservice from taking down the entire application?",
            "Explain Closed, Open, and Half-Open states of a Circuit Breaker with transition logic in code.",
            "Why are timeouts alone often insufficient without a Circuit Breaker during downstream outages?",
        ],
        "plain_hint": "Closed (normal) -> Open (fail-fast fallback after error threshold) -> Half-Open (test probe recovery).",
        "starter_tags": ["Closed State", "Open Fail-Fast", "Half-Open Probe", "Fallback"],
        "right_answer": (
            "Core Answer: A Circuit Breaker tracks recent call failures to a downstream dependency across three states: CLOSED (traffic flows normally), OPEN (failure threshold crossed -> immediately short-circuit requests to fallback without waiting for slow timeouts), and HALF-OPEN (after a cooldown timer, let 1-3 probe requests test recovery).\n"
            "Why Needed: Without opening the circuit, every request waits the full timeout window (e.g. 5 seconds), tying up connection pools and crashing upstream services too."
        ),
        "explanation": [
            {"title": "1. CLOSED (Healthy)", "detail": "Calls pass through while rolling error rate remains below threshold (e.g., <5 failures in 10s)."},
            {"title": "2. OPEN (Fail-Fast Protection)", "detail": "Skips remote network call completely, returning cached fallback or clean degraded message in <1ms."},
            {"title": "3. HALF-OPEN (Controlled Recovery)", "detail": "After cooldown (e.g., 30s), lets a small sample through; if healthy closes circuit, else re-opens."},
            {"title": "4. Pair With Jittered Retries", "detail": "Never blindly retry against an OPEN circuit, or you trigger a self-inflicted DDoS."},
        ],
        "diagram": _make_diagram(
            title="Circuit Breaker State Machine",
            layout="flow",
            caption="Prevents thread-pool exhaustion by short-circuiting failing dependencies.",
            nodes=[
                {"id": "CL", "label": "CLOSED", "sub": "Normal remote calls", "kind": "success"},
                {"id": "OP", "label": "OPEN", "sub": "Fail-fast fallback", "kind": "alert"},
                {"id": "HO", "label": "HALF-OPEN", "sub": "Allow test probe", "kind": "decision"},
            ],
            edges=[
                {"from": "CL", "to": "OP", "label": "errors >= threshold"},
                {"from": "OP", "to": "HO", "label": "cooldown expires"},
                {"from": "HO", "to": "CL", "label": "probe succeeds"},
                {"from": "HO", "to": "OP", "label": "probe fails"},
            ],
        ),
        "code": {
            "title": "Clean Python Circuit Breaker Implementation",
            "language": "python",
            "complexity": "O(1) state check prevents cascading multi-second socket waits",
            "snippet": (
                "import time\n\n"
                "class CircuitBreaker:\n"
                "    def __init__(self, failure_threshold: int = 3, cooldown_sec: float = 15.0):\n"
                "        self.failure_threshold = failure_threshold\n"
                "        self.cooldown_sec = cooldown_sec\n"
                "        self.failures = 0\n"
                "        self.state = 'CLOSED'\n"
                "        self.opened_at = 0.0\n\n"
                "    def call(self, fn, fallback_fn):\n"
                "        if self.state == 'OPEN':\n"
                "            if time.time() - self.opened_at < self.cooldown_sec:\n"
                "                return fallback_fn()\n"
                "            self.state = 'HALF_OPEN'\n"
                "        try:\n"
                "            res = fn()\n"
                "            self.failures = 0\n"
                "            self.state = 'CLOSED'\n"
                "            return res\n"
                "        except Exception:\n"
                "            self.failures += 1\n"
                "            if self.failures >= self.failure_threshold or self.state == 'HALF_OPEN':\n"
                "                self.state = 'OPEN'\n"
                "                self.opened_at = time.time()\n"
                "            return fallback_fn()"
            ),
            "walkthrough": "Tracks consecutive failures, trips immediately to `OPEN` fallback until `cooldown_sec` elapses, then safely tests recovery in `HALF_OPEN`.",
        },
        "follow_up": "How does rate of failures (percentage) differ from raw failure count on low-traffic endpoints?",
    },
    {
        "id": "chat_lru_cache_dsa",
        "domains": ["algorithms", "backend", "frontend", "mobile"],
        "category": "Coding",
        "difficulty": "Advanced",
        "topic": "LRU Cache Design in O(1)",
        "keywords": ["lru", "hash map", "doubly linked list", "ordereddict", "o(1)", "evict", "capacity"],
        "question_variants": [
            "Design and implement an LRU (Least Recently Used) Cache where both get(key) and put(key, val) run in strict O(1) time.",
            "Why do you combine a Hash Map with a Doubly Linked List for an LRU Cache instead of using an array or singly linked list?",
            "Walk through evicting the least recently used key cleanly inside an O(1) LRU Cache.",
        ],
        "plain_hint": "Hash Map gives O(1) lookup by key; Doubly Linked List gives O(1) node promotion/eviction.",
        "starter_tags": ["Hash Map O(1)", "Doubly Linked List", "Move To Head", "Evict Tail"],
        "right_answer": (
            "Core Answer: Pair a Hash Map `{key -> ListNode}` for $O(1)$ key lookup with a Doubly Linked List ordered from Most Recently Used (Head) to Least Recently Used (Tail).\n"
            "Operations: On `get(k)` -> move node to Head in $O(1)$. On `put(k, v)` -> update + move to Head, or insert at Head and evict `tail.prev` if capacity exceeds limit (updating both pointers and Hash Map)."
        ),
        "explanation": [
            {"title": "1. Why Hash Map Alone Isn't Enough", "detail": "A plain dict knows presence in O(1) but cannot find the oldest accessed entry without scanning O(N)."},
            {"title": "2. Why Doubly Over Singly Linked List", "detail": "Detaching a middle node requires updating `node.prev.next`, which needs a back-pointer in O(1)."},
            {"title": "3. Sentinel Dummy Head & Tail", "detail": "Using dummy Head/Tail nodes removes messy `if node is None` boundary branches."},
            {"title": "4. Thread Safety in Prod", "detail": "Concurrent requests mutating linked pointers require a mutex lock around get/put."},
        ],
        "diagram": _make_diagram(
            title="O(1) LRU Cache Dual Data Structure",
            layout="flow",
            caption="Map points directly into list nodes so promotion and eviction need zero traversal.",
            nodes=[
                {"id": "HM", "label": "Hash Map", "sub": "key -> Node ptr", "kind": "cache"},
                {"id": "HD", "label": "Most Recent (Head)", "sub": "Newest / accessed", "kind": "success"},
                {"id": "MD", "label": "Middle Nodes", "sub": "prev <-> next", "kind": "process"},
                {"id": "TL", "label": "Evict Tail", "sub": "Oldest evicted O(1)", "kind": "alert"},
            ],
            edges=[
                {"from": "HM", "to": "MD", "label": "O(1) direct lookup"},
                {"from": "MD", "to": "HD", "label": "get/put moves to head"},
                {"from": "MD", "to": "TL", "label": "capacity full -> pop tail"},
            ],
        ),
        "code": {
            "title": "Clean O(1) LRU Cache (Doubly Linked List + Dict)",
            "language": "python",
            "complexity": "Time: O(1) get & put | Space: O(capacity)",
            "snippet": (
                "class Node:\n"
                "    def __init__(self, key=0, val=0):\n"
                "        self.key, self.val = key, val\n"
                "        self.prev = self.next = None\n\n"
                "class LRUCache:\n"
                "    def __init__(self, capacity: int):\n"
                "        self.cap = capacity\n"
                "        self.map = {}\n"
                "        self.head, self.tail = Node(), Node()\n"
                "        self.head.next, self.tail.prev = self.tail, self.head\n\n"
                "    def _remove(self, node):\n"
                "        node.prev.next, node.next.prev = node.next, node.prev\n\n"
                "    def _add_front(self, node):\n"
                "        node.next, node.prev = self.head.next, self.head\n"
                "        self.head.next.prev = self.head.next = node\n\n"
                "    def get(self, key: int) -> int:\n"
                "        if key not in self.map:\n"
                "            return -1\n"
                "        node = self.map[key]\n"
                "        self._remove(node)\n"
                "        self._add_front(node)\n"
                "        return node.val\n\n"
                "    def put(self, key: int, value: int) -> None:\n"
                "        if key in self.map:\n"
                "            self._remove(self.map[key])\n"
                "        node = Node(key, value)\n"
                "        self.map[key] = node\n"
                "        self._add_front(node)\n"
                "        if len(self.map) > self.cap:\n"
                "            lru = self.tail.prev\n"
                "            self._remove(lru)\n"
                "            del self.map[lru.key]"
            ),
            "walkthrough": "Dummy `head` and `tail` sentinel nodes make `_remove` and `_add_front` branch-free, giving guaranteed $O(1)$ operations.",
        },
        "follow_up": "How does LFU (Least Frequently Used) differ structurally from LRU?",
    },
    {
        "id": "chat_sliding_window",
        "domains": ["algorithms", "frontend", "backend", "mobile"],
        "category": "Coding",
        "difficulty": "Intermediate",
        "topic": "Sliding Window Substring Algorithm",
        "keywords": ["sliding window", "two pointer", "substring", "duplicate", "o(n)", "window", "set"],
        "question_variants": [
            "Given a string s, find the length of the longest substring without repeating characters in O(n) time.",
            "Explain when to use the Dynamic Sliding Window pattern instead of nested loops, with code and complexity.",
            "Walk through shrinking the left pointer safely when a duplicate character enters a Sliding Window.",
        ],
        "plain_hint": "Keep a map of last-seen indices and advance `left = max(left, seen[ch] + 1)` cleanly in one linear pass.",
        "starter_tags": ["Left/Right Pointers", "Last-Seen Index Map", "Linear O(n)", "Monotonic Left"],
        "right_answer": (
            "Core Answer: Maintain a window `[left, right]` tracking unique characters via `last_seen[char] = index`. As `right` advances each step, if `char` already exists inside the active window (`last_seen[char] >= left`), jump `left` directly to `last_seen[char] + 1`.\n"
            "Complexity: Time $O(n)$ because neither pointer ever moves backward; Space $O(\\min(n, |\\Sigma|))$ for the seen map."
        ),
        "explanation": [
            {"title": "1. Why Brute Force Fails", "detail": "Checking all substrings takes O(n^2) to O(n^3) time on long log lines or text strings."},
            {"title": "2. Why max(left, ...) Is Crucial", "detail": "If an old character outside the current window matches, `left` must NEVER jump backward past an active window."},
            {"title": "3. Jump vs Shrink One-by-One", "detail": "Storing `last_seen` index jumps `left` in 1 step instead of a nested while loop."},
            {"title": "4. Real-World Analogy", "detail": "Exact same pattern powers fixed-time anomaly counting and stream bandwidth windows."},
        ],
        "diagram": _make_diagram(
            title="Monotonic Sliding Window Pointer Movement",
            layout="flow",
            caption="Right pointer expands forward; Left jumps right past duplicates.",
            nodes=[
                {"id": "W1", "label": "Expand right", "sub": "Read s[right]", "kind": "start"},
                {"id": "W2", "label": "In window?", "sub": "seen[ch] >= left", "kind": "decision"},
                {"id": "W3", "label": "Jump Left", "sub": "left = seen[ch] + 1", "kind": "alert"},
                {"id": "W4", "label": "Update Best", "sub": "max(best, r - l + 1)", "kind": "success"},
            ],
            edges=[
                {"from": "W1", "to": "W2", "label": "check char"},
                {"from": "W2", "to": "W3", "label": "duplicate inside window"},
                {"from": "W3", "to": "W4", "label": "window valid again"},
                {"from": "W2", "to": "W4", "label": "unique char"},
            ],
        ),
        "code": {
            "title": "O(n) Longest Unique Substring Solver",
            "language": "python",
            "complexity": "Time: O(n) | Space: O(min(n, alphabet))",
            "snippet": (
                "def length_of_longest_unique_substring(s: str) -> int:\n"
                "    last_seen = {}\n"
                "    left = 0\n"
                "    best = 0\n\n"
                "    for right, ch in enumerate(s):\n"
                "        if ch in last_seen and last_seen[ch] >= left:\n"
                "            left = last_seen[ch] + 1\n"
                "        last_seen[ch] = right\n"
                "        best = max(best, right - left + 1)\n\n"
                "    return best\n\n"
                "# Example: 'abcabcbb' -> 3 ('abc')"
            ),
            "walkthrough": "`last_seen[ch] >= left` ensures we only invalidate characters belonging inside `[left, right]`, keeping `left` strictly monotonic.",
        },
        "follow_up": "How do you modify this pattern to allow AT MOST k distinct characters?",
    },
    {
        "id": "chat_binary_search",
        "domains": ["algorithms", "backend", "frontend"],
        "category": "Coding",
        "difficulty": "Easy",
        "topic": "Binary Search & Boundary Finding",
        "keywords": ["binary search", "sorted", "log n", "mid", "lower bound", "overflow"],
        "question_variants": [
            "Write bug-free Binary Search to find the FIRST occurrence (leftmost boundary) of a target in a sorted array with duplicates.",
            "How can Binary Search solve non-obvious optimization problems like 'minimum shipping capacity' using predicates?",
            "Why do binary search implementations suffer off-by-one infinite loops, and how do you avoid them?",
        ],
        "plain_hint": "Halve search space cleanly with `mid = lo + (hi - lo) // 2` and track `ans = mid` when shrinking right.",
        "starter_tags": ["Monotonic Predicate", "O(log n)", "Leftmost Match", "Zero Off-by-One"],
        "right_answer": (
            "Core Answer: Standard Binary Search finds any match in $O(\\log n)$, whereas Leftmost Binary Search stores a valid match `ans = mid` and continues narrowing the left half (`hi = mid - 1`) to locate the earliest index.\n"
            "Invariant Guard: Loop `while lo <= hi` with strict shrinking (`lo = mid + 1` or `hi = mid - 1`) guarantees termination on zero-length or 2-element slices."
        ),
        "explanation": [
            {"title": "1. Monotonicity Prerequisite", "detail": "Binary search works whenever a condition flips cleanly from False...False to True...True (e.g., >= target)."},
            {"title": "2. Avoid Infinite Loops", "detail": "If you write `hi = mid` without carefully handling `lo == mid`, a 2-item range stalls forever; `hi = mid - 1` + `ans` is foolproof."},
            {"title": "3. Integer Overflow Safety", "detail": "In C++/Java/Rust, compute `lo + (hi - lo) // 2` instead of `(lo + hi) // 2`."},
            {"title": "4. Answer-Space Search", "detail": "Same loop finds min server count or threshold cutoff when brute forcing every candidate is too slow."},
        ],
        "diagram": _make_diagram(
            title="Leftmost Boundary Binary Search Loop",
            layout="flow",
            caption="Records candidate match and keeps squeezing left until lo crosses hi.",
            nodes=[
                {"id": "S", "label": "lo <= hi ?", "sub": "mid = lo + (hi-lo)//2", "kind": "start"},
                {"id": "EQ", "label": "nums[mid] >= target", "sub": "Candidate found", "kind": "decision"},
                {"id": "LT", "label": "Save ans & go Left", "sub": "hi = mid - 1", "kind": "success"},
                {"id": "GT", "label": "Discard Left Half", "sub": "lo = mid + 1", "kind": "process"},
            ],
            edges=[
                {"from": "S", "to": "EQ", "label": "compare"},
                {"from": "EQ", "to": "LT", "label": "true (keep left)"},
                {"from": "EQ", "to": "GT", "label": "false (go right)"},
            ],
        ),
        "code": {
            "title": "Foolproof Leftmost Binary Search (Duplicates Safe)",
            "language": "python",
            "complexity": "Time: O(log n) | Space: O(1)",
            "snippet": (
                "def find_first_index(nums: list[int], target: int) -> int:\n"
                "    lo, hi = 0, len(nums) - 1\n"
                "    first_idx = -1\n\n"
                "    while lo <= hi:\n"
                "        mid = lo + (hi - lo) // 2\n"
                "        if nums[mid] == target:\n"
                "            first_idx = mid   # Record candidate, keep looking left\n"
                "            hi = mid - 1\n"
                "        elif nums[mid] < target:\n"
                "            lo = mid + 1\n"
                "        else:\n"
                "            hi = mid - 1\n"
                "    return first_idx"
            ),
            "walkthrough": "Recording `first_idx = mid` and still setting `hi = mid - 1` cleanly guarantees the earliest matching index with zero infinite-loop edge cases.",
        },
        "follow_up": "How would you binary search a sorted array that was rotated at an unknown pivot?",
    },
    {
        "id": "chat_jwt_auth",
        "domains": ["security", "backend", "frontend"],
        "category": "Technical",
        "difficulty": "Intermediate",
        "topic": "JWT Access + Refresh Token Security",
        "keywords": ["jwt", "refresh", "httponly", "xss", "csrf", "revocation", "cookie"],
        "question_variants": [
            "Why shouldn't you put long-lived JWTs in localStorage, and how do Access + HttpOnly Refresh Token rotation protect users?",
            "If JWTs are stateless, how do you revoke a compromised session immediately when a user logs out or resets their password?",
            "Design a secure authentication flow balancing stateless performance with instant session revocation.",
        ],
        "plain_hint": "Keep access token short (5-15m), refresh token in HttpOnly/Secure/SameSite cookie with server-side family rotation.",
        "starter_tags": ["Short Access JWT", "HttpOnly Cookie", "Refresh Rotation", "Reuse Detection"],
        "right_answer": (
            "Core Answer: Never keep long-lived tokens in `localStorage` where any third-party script or XSS bug can read them. Issue a short-lived Access JWT (5-15 mins, in memory) paired with a rotating Refresh Token stored in an `HttpOnly; Secure; SameSite=Lax` cookie backed by a server/Redis allowlist.\n"
            "Revocation: Rotating refresh tokens invalidates old tokens on each refresh; if a stolen old refresh token gets replayed, the server detects reuse and revokes the entire session family immediately."
        ),
        "explanation": [
            {"title": "1. XSS Isolation", "detail": "`HttpOnly` cookies cannot be accessed via `document.cookie`, shielding refresh tokens from JS attacks."},
            {"title": "2. Stateless Speed + Stateful Control", "detail": "99% of API calls verify the short Access JWT locally; only refreshes (~once/15m) touch Redis/DB."},
            {"title": "3. Refresh Reuse Detection", "detail": "Every refresh mints token B and invalidates A; replaying A signals theft and wipes all active sessions."},
            {"title": "4. Signature Verification Rule", "detail": "Always pin allowed algorithms (`algorithms=['HS256']` or `RS256`) so attackers cannot exploit `'alg': 'none'`."},
        ],
        "diagram": _make_diagram(
            title="Short Access JWT + HttpOnly Refresh Rotation",
            layout="sequence",
            caption="Balances fast stateless API reads with stateful theft revocation.",
            nodes=[
                {"id": "Browser", "label": "SPA Client", "sub": "Access in memory", "kind": "start"},
                {"id": "AuthAPI", "label": "Auth Server", "sub": "Verify & Rotate", "kind": "process"},
                {"id": "Store", "label": "Token Ledger", "sub": "Redis Hash Family", "kind": "db"},
            ],
            edges=[
                {"from": "Browser", "to": "AuthAPI", "label": "1. Login -> Access (10m) + HttpOnly Cookie"},
                {"from": "Browser", "to": "AuthAPI", "label": "2. API Request with Bearer JWT"},
                {"from": "Browser", "to": "AuthAPI", "label": "3. Access expired -> POST /refresh"},
                {"from": "AuthAPI", "to": "Store", "label": "4. Rotate & invalidate old refresh ID"},
            ],
        ),
        "code": {
            "title": "Pinned JWT Verification & HttpOnly Cookie Rotation",
            "language": "python",
            "complexity": "O(1) signature check; DB touch once per refresh window",
            "snippet": (
                "import jwt\n"
                "from datetime import datetime, timedelta, timezone\n\n"
                "def verify_access_token(token: str, secret: str) -> dict:\n"
                "    return jwt.decode(\n"
                "        token,\n"
                "        secret,\n"
                "        algorithms=['HS256'],      # Never accept dynamic unpinned algorithms\n"
                "        options={'require': ['exp', 'sub', 'iat']},\n"
                "    )\n\n"
                "def attach_refresh_cookie(response, refresh_token: str):\n"
                "    response.set_cookie(\n"
                "        key='refresh_token',\n"
                "        value=refresh_token,\n"
                "        httponly=True,             # Blocks JS XSS theft\n"
                "        secure=True,               # HTTPS only\n"
                "        samesite='Lax',            # Blocks cross-site CSRF posts\n"
                "        max_age=7 * 24 * 3600,\n"
                "    )"
            ),
            "walkthrough": "Pinning `algorithms=['HS256']` prevents algorithm confusion, while `httponly=True, samesite='Lax'` isolates the long-lived credential from browser JS.",
        },
        "follow_up": "When SameSite cookies protect refresh requests, do you still need CSRF tokens on state-changing routes?",
    },
    {
        "id": "chat_ssrf_security",
        "domains": ["security", "backend"],
        "category": "System Design",
        "difficulty": "Advanced",
        "topic": "SSRF, SQL Injection & Webhook Security",
        "keywords": ["ssrf", "metadata", "169.254", "hmac", "sqli", "parameterized", "allowlist"],
        "question_variants": [
            "Your app lets users paste any URL to import an avatar or webhook. How do you stop SSRF attacks against internal cloud metadata?",
            "Explain how Parameterized SQL stops SQL Injection completely vs fragile string escaping.",
            "How do you verify incoming third-party webhooks cleanly against tampering and replay attacks?",
        ],
        "plain_hint": "Resolve DNS -> reject private/loopback/metadata IPs BEFORE connecting; bind SQL parameters outside query text.",
        "starter_tags": ["DNS IP Check", "Block 169.254.169.254", "HMAC Signature", "Timestamp Window"],
        "right_answer": (
            "Core Answer: Never allow server-side fetches to arbitrary URLs directly. Enforce HTTPS-only, resolve the hostname to an IP, verify `ip.is_global` (blocking loopback `127.0.0.1`, RFC1918 private subnets `10.x/192.168.x`, and cloud metadata `169.254.169.254`), and disable auto-redirects so attackers cannot bounce via 302 redirect.\n"
            "Webhooks & SQL: Validate incoming webhooks using constant-time `hmac.compare_digest` + replay timestamp checks, and pass SQL parameters separately from query strings so user text never parses as SQL commands."
        ),
        "explanation": [
            {"title": "1. Why Hostname Checks Fail", "detail": "Checking `'localhost' not in url` fails against `http://127.0.0.1`, IPv6 `::1`, or attacker domains resolving to `169.254.169.254`."},
            {"title": "2. Redirect & DNS Rebinding Trap", "detail": "Set `allow_redirects=False` and validate the exact resolved IP passed into the HTTP socket."},
            {"title": "3. Constant-Time HMAC", "detail": "Normal `==` leaks signature bytes via timing; `hmac.compare_digest` checks in uniform time."},
            {"title": "4. Least Privilege Egress", "detail": "Also block metadata/private egress from worker containers at VPC firewall / IMDSv2 level."},
        ],
        "diagram": _make_diagram(
            title="SSRF-Safe Outbound URL Fetch Pipeline",
            layout="flow",
            caption="Inspects scheme + resolved IP range and disables redirects before opening socket.",
            nodes=[
                {"id": "U", "label": "User URL Input", "sub": "Must be HTTPS", "kind": "start"},
                {"id": "DNS", "label": "Resolve IP Addr", "sub": "Inspect all A/AAAA", "kind": "process"},
                {"id": "CHK", "label": "Global Routable?", "sub": "Not private / 169.254", "kind": "decision"},
                {"id": "BLK", "label": "Reject 400", "sub": "Log SSRF attempt", "kind": "alert"},
                {"id": "GET", "label": "Safe Fetch", "sub": "redirects=False, 5s timeout", "kind": "success"},
            ],
            edges=[
                {"from": "U", "to": "DNS", "label": "parse scheme/host"},
                {"from": "DNS", "to": "CHK", "label": "ipaddress validation"},
                {"from": "CHK", "to": "BLK", "label": "private / loopback"},
                {"from": "CHK", "to": "GET", "label": "verified global IP"},
            ],
        ),
        "code": {
            "title": "SSRF IP-Range Guard + Webhook HMAC Check",
            "language": "python",
            "complexity": "Zero overhead; blocks private cloud metadata & forged webhooks",
            "snippet": (
                "import ipaddress, socket, hmac, hashlib\n"
                "from urllib.parse import urlparse\n\n"
                "def validate_safe_external_url(url: str) -> str:\n"
                "    parsed = urlparse(url)\n"
                "    if parsed.scheme != 'https' or not parsed.hostname:\n"
                "        raise ValueError('Only HTTPS URLs with a valid host are allowed.')\n\n"
                "    addr_info = socket.getaddrinfo(parsed.hostname, None)\n"
                "    for entry in addr_info:\n"
                "        ip_obj = ipaddress.ip_address(entry[4][0])\n"
                "        if not ip_obj.is_global:\n"
                "            raise ValueError(f'Blocked non-public IP target: {ip_obj}')\n"
                "    return url\n\n"
                "def verify_webhook_sig(raw_body: bytes, header_sig: str, secret: bytes) -> bool:\n"
                "    expected = hmac.new(secret, raw_body, hashlib.sha256).hexdigest()\n"
                "    return hmac.compare_digest(expected, (header_sig or '').lower())"
            ),
            "walkthrough": "`ipaddress.ip_address(...).is_global` rejects `127.0.0.1`, `10.0.0.0/8`, `169.254.169.254`, and IPv6 local addresses systematically.",
        },
        "follow_up": "What is DNS Rebinding, and why do high-security proxies connect directly to the validated IP?",
    },
    {
        "id": "chat_docker_multistage",
        "domains": ["devops", "backend", "system_design"],
        "category": "Technical",
        "difficulty": "Easy",
        "topic": "Docker Multi-Stage Builds & Security",
        "keywords": ["docker", "multi-stage", "layer", "root", "alpine", "slim", "cache"],
        "question_variants": [
            "How do Multi-Stage Dockerfiles shrink container size and harden production security at the same time?",
            "Why does copying source code BEFORE running pip/npm install break Docker layer caching?",
            "What security practices should every production container Dockerfile follow before Kubernetes deploys?",
        ],
        "plain_hint": "Build tools stay in Stage 1; slim Stage 2 copies only runtime artifacts + runs as non-root user.",
        "starter_tags": ["Layer Order Cache", "Builder Stage", "Minimal Runtime Image", "Non-Root USER"],
        "right_answer": (
            "Core Answer: Multi-Stage Dockerfiles separate build dependencies (gcc, Node devDependencies, compilers) inside a `builder` stage from the slim final `runtime` image (`FROM ... AS runtime`), copying only built wheels or static bundles across (`COPY --from=builder`).\n"
            "Speed & Security: Copy lockfiles (`package-lock.json` / `requirements.txt`) BEFORE `COPY . .` so Docker caches dependency layers across code edits, and finish with `USER appuser` so containers never run as root."
        ),
        "explanation": [
            {"title": "1. Dependency Layer Caching", "detail": "Changing one line in app.py leaves installed packages cached when requirements.txt comes first."},
            {"title": "2. Tiny Attack Surface", "detail": "Omitting compilers, curl, and build caches cuts image size by 60-85% and removes exploit tools."},
            {"title": "3. Non-Root Isolation", "detail": "Even if an app bug allows code execution, non-root `USER` prevents host/container privilege escalation."},
            {"title": "4. .dockerignore Discipline", "detail": "Exclude `.git`, `node_modules`, and `.env` secrets cleanly before `COPY` ever executes."},
        ],
        "diagram": _make_diagram(
            title="Multi-Stage Docker Image Pipeline",
            layout="flow",
            caption="Discards heavy compilers and drops root privileges in final artifact.",
            nodes=[
                {"id": "B1", "label": "Stage 1: Builder", "sub": "gcc + pip/npm build", "kind": "process"},
                {"id": "ART", "label": "Compiled Artifact", "sub": "wheels / dist bundle", "kind": "cache"},
                {"id": "B2", "label": "Stage 2: Slim Runtime", "sub": "No compilers (~120MB)", "kind": "success"},
                {"id": "USR", "label": "Non-Root User", "sub": "USER appuser", "kind": "decision"},
            ],
            edges=[
                {"from": "B1", "to": "ART", "label": "compile deps once"},
                {"from": "ART", "to": "B2", "label": "COPY --from=builder"},
                {"from": "B2", "to": "USR", "label": "least privilege"},
            ],
        ),
        "code": {
            "title": "Hardened Production Multi-Stage Dockerfile",
            "language": "dockerfile",
            "complexity": "Up to 80% smaller image & cached fast CI rebuilds",
            "snippet": (
                "# Stage 1: Install & compile wheels\n"
                "FROM python:3.12-slim AS builder\n"
                "WORKDIR /build\n"
                "RUN apt-get update && apt-get install -y --no-install-recommends gcc\n"
                "COPY requirements.txt .\n"
                "RUN pip wheel --no-cache-dir --wheel-dir /wheels -r requirements.txt\n\n"
                "# Stage 2: Clean runtime-only image\n"
                "FROM python:3.12-slim AS runtime\n"
                "RUN useradd --create-home appuser\n"
                "WORKDIR /app\n"
                "COPY --from=builder /wheels /wheels\n"
                "RUN pip install --no-cache-dir /wheels/* && rm -rf /wheels\n"
                "COPY --chown=appuser:appuser . .\n"
                "USER appuser\n"
                "CMD [\"gunicorn\", \"smart_resume_ai.wsgi:application\", \"--bind\", \"0.0.0.0:8000\"]"
            ),
            "walkthrough": "GCC compilers never ship in the final image; only compiled Python wheels and source code run under unprivileged `appuser`.",
        },
        "follow_up": "Difference between Kubernetes Liveness vs Readiness probes during cold container boot?",
    },
    {
        "id": "chat_zero_downtime",
        "domains": ["devops", "database", "backend"],
        "category": "System Design",
        "difficulty": "Advanced",
        "topic": "Zero-Downtime Deploys & DB Migrations",
        "keywords": ["blue green", "rolling", "expand contract", "migration", "readiness", "lock", "downtime"],
        "question_variants": [
            "How do you rename or drop a busy database column in production across rolling servers without 500 errors or downtime?",
            "Explain the Expand-and-Contract database migration pattern during zero-downtime Kubernetes rolling deployments.",
            "How do Readiness Probes and graceful SIGTERM shutdown stop dropped HTTP requests during a deploy?",
        ],
        "plain_hint": "Deploy backwards-compatible schema first (Expand), switch traffic cleanly (Migrate code), drop old column last (Contract).",
        "starter_tags": ["Expand & Contract", "Backward Compatible", "Readiness Probe", "SIGTERM Drain"],
        "right_answer": (
            "Core Answer: During rolling updates, old v1 containers and new v2 containers run side-by-side briefly. Dropping or renaming a column directly crashes active v1 workers. Instead use Expand-and-Contract in 3 small deploys: (1) Expand by adding the nullable new column/dual-write trigger; (2) Backfill & deploy v2 reading the new column; (3) Contract by dropping the unused old column once zero v1 pods remain.\n"
            "Traffic Drain: Wire a Kubernetes Readiness Probe so pods stop receiving new load-balancer traffic immediately on `SIGTERM` while finishing open requests."
        ),
        "explanation": [
            {"title": "1. Old + New Code Coexist", "detail": "Rolling updates overlap v1 and v2 containers for 30-120 seconds, so schema changes must support both."},
            {"title": "2. Avoid Full Table Locks", "detail": "Adding nullable columns in PostgreSQL is O(1) metadata-only; backfills run in small batched chunks."},
            {"title": "3. Graceful Shutdown Hook", "detail": "Readiness probe turns unhealthy immediately on SIGTERM while gunicorn waits `--graceful-timeout` before exit."},
            {"title": "4. Instant Rollback Confidence", "detail": "Because Expand keeps v1 functional, rolling back the app deploy needs zero destructive DB rollbacks."},
        ],
        "diagram": _make_diagram(
            title="Expand-and-Contract Zero-Downtime Migration",
            layout="flow",
            caption="Three safe phases ensure v1 and v2 app servers never query missing columns.",
            nodes=[
                {"id": "P1", "label": "1. Expand Schema", "sub": "Add nullable col + dual-write", "kind": "process"},
                {"id": "P2", "label": "2. Backfill + Deploy v2", "sub": "Switch reads to new col", "kind": "cache"},
                {"id": "P3", "label": "3. Verify Zero v1 Reads", "sub": "Stop dual-write safely", "kind": "decision"},
                {"id": "P4", "label": "4. Contract Old Col", "sub": "Drop legacy col cleanly", "kind": "success"},
            ],
            edges=[
                {"from": "P1", "to": "P2", "label": "safe rollback"},
                {"from": "P2", "to": "P3", "label": "v1 drained"},
                {"from": "P3", "to": "P4", "label": "zero downtime"},
            ],
        ),
        "code": {
            "title": "Dual-Write Adapter + Safe Chunked Backfill",
            "language": "python",
            "complexity": "Zero exclusive table locks; safe rollback across releases",
            "snippet": (
                "# Phase 1 & 2 helper: keeps old and new columns synchronized safely\n"
                "def save_candidate_contact(profile, contact_email: str):\n"
                "    profile.email = contact_email            # Legacy v1 field\n"
                "    profile.primary_email = contact_email    # New v2 field\n"
                "    profile.save(update_fields=['email', 'primary_email'])\n\n"
                "def backfill_in_batches(qs, batch_size: int = 500):\n"
                "    while True:\n"
                "        batch = list(qs.filter(primary_email__isnull=True)[:batch_size])\n"
                "        if not batch:\n"
                "            break\n"
                "        for row in batch:\n"
                "            row.primary_email = row.email\n"
                "        Profile.objects.bulk_update(batch, ['primary_email'])"
            ),
            "walkthrough": "Small 500-row batches prevent WAL bloat and row lock contention while keeping v1 workers happy until v2 rollout completes.",
        },
        "follow_up": "What happens in PostgreSQL if you set a DEFAULT non-constant value on a huge table migration?",
    },
    {
        "id": "chat_rag_ai",
        "domains": ["data_ml", "backend", "system_design"],
        "category": "System Design",
        "difficulty": "Intermediate",
        "topic": "Production RAG Architecture & Hybrid Search",
        "keywords": ["rag", "embedding", "vector", "chunk", "bm25", "hallucination", "rerank"],
        "question_variants": [
            "Design an accurate RAG (Retrieval-Augmented Generation) pipeline for technical docs. Why does pure vector search miss exact error codes?",
            "How do chunking overlap, Hybrid Search (BM25 + Vectors), and reranking drastically cut LLM hallucinations?",
            "Walk through ingesting, retrieving, and citing sources in an enterprise AI chatbot.",
        ],
        "plain_hint": "Cover semantic chunking with overlap, Hybrid Search (exact keyword BM25 + dense vector), Reranking, and grounded citations.",
        "starter_tags": ["Overlapping Chunks", "Hybrid BM25+Vector", "Cross-Encoder Rerank", "Source Citations"],
        "right_answer": (
            "Core Answer: A production RAG system splits documents into semantic chunks with ~10-15% overlap, indexes both dense embeddings AND lexical BM25 keywords (Hybrid Search), fetches top-30 candidates, applies a lightweight Cross-Encoder reranker down to top-5 passages, and forces the LLM to answer strictly with inline source citations.\n"
            "Why Hybrid Matters: Dense vectors struggle on exact identifiers like `ERR_TIMEOUT_402` or product SKUs where BM25 excels."
        ),
        "explanation": [
            {"title": "1. Semantic Chunk Boundaries", "detail": "Chunk by headings/paragraphs with overlap so sentences never get sliced away from their subject."},
            {"title": "2. Hybrid Reciprocal Rank Fusion", "detail": "Combines semantic similarity (cosine) with exact term hits (BM25) before reranking."},
            {"title": "3. Context Precision & Abstention", "detail": "Prompt the LLM: 'If retrieved context lacks the answer, say I do not know' to eliminate silent hallucinations."},
            {"title": "4. Evaluation Loop (RAGAS)", "detail": "Measure Context Recall and Faithfulness on a golden Q&A set after every chunk-size tweak."},
        ],
        "diagram": _make_diagram(
            title="Production Hybrid RAG Retrieval Pipeline",
            layout="flow",
            caption="Hybrid retrieval + cross-encoder reranking feeds grounded chunks into the LLM.",
            nodes=[
                {"id": "Q", "label": "User Query", "sub": "Embed + Tokenize", "kind": "start"},
                {"id": "HYB", "label": "Hybrid Search", "sub": "Vector + BM25 RRF", "kind": "cache"},
                {"id": "RR", "label": "Cross-Encoder", "sub": "Top-30 -> Top-5", "kind": "decision"},
                {"id": "LLM", "label": "Grounded Prompt", "sub": "Strict [source_id] cite", "kind": "success"},
            ],
            edges=[
                {"from": "Q", "to": "HYB", "label": "dual lookup"},
                {"from": "HYB", "to": "RR", "label": "fuse rankings"},
                {"from": "RR", "to": "LLM", "label": "high-precision context"},
            ],
        ),
        "code": {
            "title": "Reciprocal Rank Fusion (BM25 + Vector) Combiner",
            "language": "python",
            "complexity": "Combines semantic + exact search scores in O(K) per query",
            "snippet": (
                "def reciprocal_rank_fusion(vector_ids: list[str], bm25_ids: list[str], k: int = 60, top_n: int = 5):\n"
                "    scores = {}\n"
                "    for rank_list in (vector_ids, bm25_ids):\n"
                "        for rank, doc_id in enumerate(rank_list, start=1):\n"
                "            scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank)\n"
                "    ranked = sorted(scores.items(), key=lambda x: x[1], reverse=True)\n"
                "    return [doc_id for doc_id, _ in ranked[:top_n]]"
            ),
            "walkthrough": "Reciprocal Rank Fusion merges vector and lexical rankings smoothly without needing fragile min-max score normalization.",
        },
        "follow_up": "How would you handle multi-tenant access permissions inside a shared vector index?",
    },
    {
        "id": "chat_ml_leakage",
        "domains": ["data_ml"],
        "category": "Technical",
        "difficulty": "Intermediate",
        "topic": "ML Data Leakage & Imbalanced Evaluation",
        "keywords": ["leakage", "scaler", "pipeline", "cross validation", "precision", "recall", "pr-auc", "imbalanced"],
        "question_variants": [
            "Why does fitting StandardScaler or target encoding BEFORE train_test_split cause fake 99% accuracy, and how do you fix it cleanly?",
            "Why is Accuracy misleading on 1% fraud detection, and which metrics + split hygiene should replace it?",
            "Walk through building a leak-free Scikit-learn Pipeline for imbalanced tabular classification.",
        ],
        "plain_hint": "Always split FIRST, wrap preprocessing inside CV Pipeline, and score rare classes using PR-AUC / F1 / Recall@K.",
        "starter_tags": ["Split First", "sklearn Pipeline", "StratifiedKFold", "PR-AUC over Accuracy"],
        "right_answer": (
            "Core Answer: Preprocessing (scaling, mean imputation, SMOTE, feature selection) BEFORE `train_test_split` leaks validation distribution statistics into training folds, producing artificially optimistic scores that collapse in production.\n"
            "Fix: Always split FIRST (chronological split for time data, StratifiedKFold for class balance), wrap all transforms inside `sklearn.pipeline.Pipeline`, and evaluate rare events (1% positives) with Precision-Recall AUC and cost-aware threshold tuning rather than Accuracy."
        ),
        "explanation": [
            {"title": "1. Why Fit-On-All Fails", "detail": "Future test outliers pull global mean/variance into training scalers before the model even trains."},
            {"title": "2. Time-Series Subtle Trap", "detail": "Random shuffling leaks tomorrow's stock/user trends into predicting yesterday; always split chronologically."},
            {"title": "3. Accuracy Paradox", "detail": "Predicting ALL 'not fraud' hits 99.0% accuracy while catching 0% actual fraud cases."},
            {"title": "4. Calibration + Thresholding", "detail": "Choose decision cutoff via Precision-Recall curve aligned with false-positive vs false-negative cost."},
        ],
        "diagram": _make_diagram(
            title="Leak-Free ML Training & Cross-Validation Flow",
            layout="flow",
            caption="Every transformer fits strictly inside training folds and only calls .transform() on validation.",
            nodes=[
                {"id": "RAW", "label": "Raw Dataset", "sub": "Split FIRST (Chrono/Strat)", "kind": "start"},
                {"id": "TR", "label": "Train Fold (80%)", "sub": "pipe.fit_transform()", "kind": "process"},
                {"id": "VAL", "label": "Holdout Val (20%)", "sub": "pipe.predict() only", "kind": "cache"},
                {"id": "EV", "label": "PR-AUC + Calibration", "sub": "Honest offline score", "kind": "success"},
            ],
            edges=[
                {"from": "RAW", "to": "TR", "label": "isolated train"},
                {"from": "RAW", "to": "VAL", "label": "untouched val"},
                {"from": "TR", "to": "EV", "label": "fitted pipeline"},
                {"from": "VAL", "to": "EV", "label": "eval score"},
            ],
        ),
        "code": {
            "title": "Leak-Free Scikit-Learn Pipeline + PR-AUC Scoring",
            "language": "python",
            "complexity": "Zero validation leakage across K-Fold CV loops",
            "snippet": (
                "from sklearn.model_selection import StratifiedKFold, cross_val_score\n"
                "from sklearn.pipeline import make_pipeline\n"
                "from sklearn.preprocessing import StandardScaler\n"
                "from sklearn.linear_model import LogisticRegression\n\n"
                "pipe = make_pipeline(\n"
                "    StandardScaler(),\n"
                "    LogisticRegression(class_weight='balanced', max_iter=1000),\n"
                ")\n"
                "cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)\n"
                "pr_auc_scores = cross_val_score(pipe, X_train, y_train, cv=cv, scoring='average_precision')\n"
                "print(f'Honest Mean PR-AUC: {pr_auc_scores.mean():.3f}')"
            ),
            "walkthrough": "`make_pipeline` guarantees `StandardScaler` fits strictly inside each training fold of `StratifiedKFold`, eliminating subtle scaling leakage.",
        },
        "follow_up": "How would you monitor whether a deployed model suffers Data Drift vs Concept Drift?",
    },
    {
        "id": "chat_star_ownership",
        "domains": ["all"],
        "category": "Behavioral",
        "difficulty": "Intermediate",
        "topic": "STAR Framework & Quantified Impact",
        "keywords": ["situation", "task", "action", "result", "metric", "ownership", "conflict", "outage"],
        "question_variants": [
            "Tell me about a challenging bug or production incident you owned end-to-end. What happened and what did you change?",
            "Describe a time you simplified a slow or over-complicated workflow for your team or users.",
            "Give an example of resolving a technical disagreement with data instead of opinions.",
        ],
        "plain_hint": "Keep Situation+Task to 25% of your time; spend 60% on YOUR concrete Actions ('I benchmarked/designed') and close with numbers.",
        "starter_tags": ["20% Context (S+T)", "60% Personal Action", "20% Metric Result", "System Guardrail"],
        "right_answer": (
            "Situation: During peak traffic, our resume export API started timing out for 11% of users, spiking support alerts.\n"
            "Task: I owned restoring response SLA quickly and stopping similar regressions before future releases.\n"
            "Action: I isolated slow DB queries from telemetry, switched repeated synchronous lookups to batched SQL prefetching + Redis TTL caching, and added an automated CI query-budget regression test.\n"
            "Result: P95 endpoint latency dropped by 68% (from 1.4s to 440ms), timeouts hit 0%, and CI prevented the pattern from recurring."
        ),
        "explanation": [
            {"title": "1. S + T Tight Framing (~20s)", "detail": "Don't wander for 3 minutes explaining business lore; name scale, symptom, and your exact responsibility."},
            {"title": "2. Replace 'We' With 'I'", "detail": "Interviewers hire YOU, so emphasize decisions, profiling tools, and trade-offs YOU drove."},
            {"title": "3. Concrete Verification Metric", "detail": "Share before -> after metrics (e.g., 1.4s -> 440ms, 52% lower CPU, 12 hrs/week saved)."},
            {"title": "4. Cultural Follow-Up Lesson", "detail": "Close briefly with the permanent CI check, alert, or doc you left behind."},
        ],
        "diagram": _make_diagram(
            title="90-Second Winning STAR Pacing Structure",
            layout="flow",
            caption="Spend most of your time on specific Actions and finish strongly on metrics.",
            nodes=[
                {"id": "S", "label": "Situation (15%)", "sub": "Scale + Symptom", "kind": "start"},
                {"id": "T", "label": "Task (10%)", "sub": "Your Goal / SLA", "kind": "process"},
                {"id": "A", "label": "Action (55%)", "sub": "'I measured & built...'", "kind": "cache"},
                {"id": "R", "label": "Result (20%)", "sub": "% Latency / Zero Errors", "kind": "success"},
            ],
            edges=[
                {"from": "S", "to": "T", "label": "concise setup"},
                {"from": "T", "to": "A", "label": "ownership"},
                {"from": "A", "to": "R", "label": "measured proof"},
            ],
        ),
        "code": {
            "title": "STAR Prep Template & CI Query-Budget Guardrail (Proof Example)",
            "language": "python",
            "complexity": "Turns vague debugging stories into verifiable engineering impact",
            "snippet": (
                "# Concrete guardrail you can cite in Action/Result:\n"
                "def test_export_endpoint_query_budget(client, django_assert_max_num_queries):\n"
                "    # Hard CI gate ensuring N+1 queries never regress into production\n"
                "    with django_assert_max_num_queries(4):\n"
                "        res = client.get('/api/dashboard/resumes/')\n"
                "    assert res.status_code == 200"
            ),
            "walkthrough": "Pairing STAR metrics with an actual automated CI assertion (like `django_assert_max_num_queries(4)`) proves systematic prevention.",
        },
        "follow_up": "What trade-off did your solution make, and how would you adapt it at 10x scale?",
    },
    {
        "id": "chat_mobile_offline",
        "domains": ["mobile", "frontend"],
        "category": "System Design",
        "difficulty": "Intermediate",
        "topic": "Offline-First Sync & Optimistic UI",
        "keywords": ["offline", "sync", "optimistic", "outbox", "sqlite", "queue", "retry", "conflict"],
        "question_variants": [
            "How do you design an offline-capable mobile app so users can create or edit items seamlessly in an elevator and sync safely later?",
            "Explain Optimistic UI rollback + Idempotent Local Outbox Queues on flaky cellular networks.",
            "How do you handle edit conflicts when two devices modify the same offline record?",
        ],
        "plain_hint": "Local SQLite/IndexedDB write -> optimistic UI render -> idempotent outbox sync on reconnect -> clean conflict handling.",
        "starter_tags": ["Local Store", "Optimistic UI", "Idempotent Outbox", "Conflict Resolution"],
        "right_answer": (
            "Core Answer: Write mutations locally first with a client-generated UUID + `synced: false` flag inside an Outbox table and render Optimistic UI instantly. When connectivity restores, flush queued outbox items FIFO with idempotency keys.\n"
            "Conflicts: Send an `expected_version` / ETag so stale overwrites receive HTTP 409 and trigger either last-write-wins (with audit trail) or a side-by-side merge prompt."
        ),
        "explanation": [
            {"title": "1. Zero UI Freeze", "detail": "Users see instant confirmation locally instead of staring at network spinners."},
            {"title": "2. Durable Outbox", "detail": "Persisting pending mutations to SQLite/AsyncStorage ensures app kills never wipe unsent edits."},
            {"title": "3. Versioned Conflict Guard", "detail": "Optimistic concurrency versions prevent silent data overwrites across devices."},
            {"title": "4. Backoff Sync Trigger", "detail": "Flush on NetInfo connectivity gain with exponential backoff when offline servers are unreachable."},
        ],
        "diagram": _make_diagram(
            title="Offline-First Outbox & Reconnect Sync Flow",
            layout="sequence",
            caption="Local store answers instantly; outbox reconciles with server when online.",
            nodes=[
                {"id": "UI", "label": "App UI", "sub": "Optimistic State", "kind": "start"},
                {"id": "Local", "label": "SQLite Outbox", "sub": "uuid + version", "kind": "cache"},
                {"id": "API", "label": "Sync Endpoint", "sub": "Version check", "kind": "process"},
            ],
            edges=[
                {"from": "UI", "to": "Local", "label": "1. Save locally + update UI (<5ms)"},
                {"from": "Local", "to": "API", "label": "2. Flush queued items when online"},
                {"from": "API", "to": "Local", "label": "3. Ack synced=true (or 409 conflict)"},
            ],
        ),
        "code": {
            "title": "Idempotent Offline Mutation Outbox Processor",
            "language": "javascript",
            "complexity": "Instant <5ms local UX; crash-safe eventual consistency",
            "snippet": (
                "async function enqueueAndSync(localStore, apiPost, item) {\n"
                "  const op = { opId: crypto.randomUUID(), payload: item, status: 'pending' };\n"
                "  await localStore.saveOutbox(op);\n"
                "  if (!navigator.onLine) return { synced: false, opId: op.opId };\n\n"
                "  try {\n"
                "    await apiPost('/api/sync/', op.payload, { 'Idempotency-Key': op.opId });\n"
                "    await localStore.markSynced(op.opId);\n"
                "    return { synced: true, opId: op.opId };\n"
                "  } catch {\n"
                "    return { synced: false, opId: op.opId };\n"
                "  }\n"
                "}"
            ),
            "walkthrough": "Saving locally before attempting HTTP guarantees zero data loss across sudden tunnel drops or app closures.",
        },
        "follow_up": "Why use client-generated UUIDs instead of waiting for auto-increment database IDs?",
    },
    {
        "id": "chat_two_sum_hash",
        "domains": ["algorithms", "frontend", "backend", "data_ml"],
        "category": "Coding",
        "difficulty": "Easy",
        "topic": "Hash Map Trade-Off & Two-Sum Pattern",
        "keywords": ["hash", "dictionary", "complement", "two sum", "o(n)", "time space"],
        "question_variants": [
            "Explain how converting a nested O(n^2) search into a single-pass Hash Map lookup drops latency to O(n), with working code.",
            "In Two-Sum / pair matching problems, compare Hash Map vs Sort + Two Pointers when memory is tight vs speed is critical.",
            "Show how to prevent using the same array element twice when implementing Two-Sum.",
        ],
        "plain_hint": "Check `target - x` BEFORE inserting `x -> i` into the map in a single pass.",
        "starter_tags": ["Complement Check", "Single Pass O(n)", "Memory Trade-Off", "Index Safety"],
        "right_answer": (
            "Core Answer: Iterate once while storing visited `{value: index}` pairs in a Hash Map. At each element `x`, check whether `complement = target - x` already exists in the map; because `x` itself isn't inserted yet, you automatically avoid reusing the same index.\n"
            "Trade-Off: Time drops from $O(n^2)$ to $O(n)$ using $O(n)$ extra space; if inputs are pre-sorted or RAM-constrained, Two Pointers uses $O(1)$ space in $O(n \\log n)$ time."
        ),
        "explanation": [
            {"title": "1. Insert After Check", "detail": "Checking the map BEFORE inserting `seen[val] = idx` cleanly handles `target = 6` with `[3, 3]`."},
            {"title": "2. Average vs Worst Case", "detail": "Python dicts / JS Maps average O(1) lookup per step cleanly across unsorted inputs."},
            {"title": "3. Preserving Original Indices", "detail": "Sorting modifies element positions unless index pairs are copied first, making Hash Map cleaner."},
            {"title": "4. Streaming Extension", "detail": "Single-pass insertion scales naturally to live streams without waiting for full array sorting."},
        ],
        "diagram": _make_diagram(
            title="Single-Pass Hash Complement Flow",
            layout="flow",
            caption="Lookup precedes insert so duplicates work without reusing the same element.",
            nodes=[
                {"id": "A", "label": "Read num @ i", "sub": "comp = target - num", "kind": "start"},
                {"id": "B", "label": "comp in seen?", "sub": "O(1) hash lookup", "kind": "decision"},
                {"id": "C", "label": "Return [seen[comp], i]", "sub": "Match found!", "kind": "success"},
                {"id": "D", "label": "seen[num] = i", "sub": "Save & advance", "kind": "process"},
            ],
            edges=[
                {"from": "A", "to": "B", "label": "compute diff"},
                {"from": "B", "to": "C", "label": "yes"},
                {"from": "B", "to": "D", "label": "no"},
            ],
        ),
        "code": {
            "title": "Single-Pass Hash Complement Solution",
            "language": "python",
            "complexity": "Time: O(n) single pass | Space: O(n) hash map",
            "snippet": (
                "def two_sum(nums: list[int], target: int) -> list[int]:\n"
                "    seen = {}\n"
                "    for idx, val in enumerate(nums):\n"
                "        complement = target - val\n"
                "        if complement in seen:\n"
                "            return [seen[complement], idx]\n"
                "        seen[val] = idx\n"
                "    return []\n\n"
                "# Test: two_sum([3, 3], 6) -> [0, 1] safely"
            ),
            "walkthrough": "Looking up `target - val` before setting `seen[val] = idx` avoids self-matching while preserving valid duplicate pairs.",
        },
        "follow_up": "How do you extend Two-Sum cleanly to 3Sum without duplicate triplets?",
    },
    {
        "id": "chat_consistent_hashing",
        "domains": ["system_design", "backend", "database", "devops"],
        "category": "System Design",
        "difficulty": "Advanced",
        "topic": "Consistent Hashing & Sharding Ring",
        "keywords": ["consistent hashing", "sharding", "hash ring", "virtual nodes", "partition", "rebalance", "modulo"],
        "question_variants": [
            "Why does naive `hash(key) % N` fail painfully when adding or removing a cache/database shard, and how does Consistent Hashing with Virtual Nodes solve it cleanly?",
            "Explain Consistent Hashing like you're whiteboarding for a distributed Redis cluster: how do Virtual Nodes prevent hot shards?",
        ],
        "plain_hint": "Imagine placing servers AND keys onto a 0..360 circle clock; moving clockwise avoids rehashing 90% of keys on scale-out.",
        "starter_tags": ["Hash Ring Clock", "Minimal Key Movement (K/N)", "Virtual Nodes", "Zero Cascading Misses"],
        "right_answer": (
            "Plain Intuition: Think of nodes and cache keys placed around a circular clock face (0 to 2^32 - 1). A key is stored on the first server found moving clockwise.\n"
            "Core Answer: With naive `hash(key) % N`, changing N from 3 to 4 moves ~75% of all keys simultaneously, crashing databases with cache misses. Consistent Hashing moves ONLY ~K/N keys (neighbors of the added/removed server). Virtual Nodes give each physical server 100-200 positions around the ring so uneven hotspots smooth out evenly."
        ),
        "explanation": [
            {"title": "1. Modulo Trap (hash % N)", "detail": "Adding 1 Redis node remaps almost every key modulo offset at once, causing an immediate database stampede."},
            {"title": "2. Clockwise Ring Lookup", "detail": "Both server IDs and data keys hash onto the same ring; binary search (bisect) locates the next server >= key_hash in O(log V)."},
            {"title": "3. Virtual Nodes (VNodes)", "detail": "With only 3 physical nodes, random hashes cluster unevenly. Assigning 150 virtual slots per machine evens load balance cleanly."},
            {"title": "4. Graceful Node Failure", "detail": "When node B crashes, only B's clockwise slice transfers cleanly to node C while A and D stay 100% cached."},
        ],
        "diagram": _make_diagram(
            title="Consistent Hash Ring + Virtual Nodes Flow",
            layout="flow",
            caption="Keys map clockwise onto virtual nodes; adding Node D shifts only its own neighboring slice.",
            nodes=[
                {"id": "KEY", "label": "Hash Key -> Point", "sub": "h = sha256('user:9')", "kind": "start"},
                {"id": "RING", "label": "Binary Search Ring", "sub": "Sorted VNode angles", "kind": "decision"},
                {"id": "VN", "label": "Next Clockwise VNode", "sub": "Shard-B#14", "kind": "cache"},
                {"id": "PHY", "label": "Physical Shard B", "sub": "Only 1/N keys move", "kind": "success"},
            ],
            edges=[
                {"from": "KEY", "to": "RING", "label": "map to 32-bit int"},
                {"from": "RING", "to": "VN", "label": "bisect_right O(log V)"},
                {"from": "VN", "to": "PHY", "label": "route read/write"},
            ],
        ),
        "code": {
            "title": "Clean Consistent Hash Ring With Virtual Nodes",
            "language": "python",
            "complexity": "Lookup: O(log(Nodes * VNodes)) | Rebalance move: ~O(Keys / Nodes)",
            "snippet": (
                "import bisect, hashlib\n\n"
                "class HashRing:\n"
                "    def __init__(self, vnodes: int = 100):\n"
                "        self.vnodes = vnodes\n"
                "        self.ring = []       # Sorted ring positions\n"
                "        self.slot_to_node = {}\n\n"
                "    def _hash(self, key: str) -> int:\n"
                "        return int(hashlib.md5(key.encode()).hexdigest()[:8], 16)\n\n"
                "    def add_node(self, node: str) -> None:\n"
                "        for i in range(self.vnodes):\n"
                "            h = self._hash(f'{node}#{i}')\n"
                "            bisect.insort(self.ring, h)\n"
                "            self.slot_to_node[h] = node\n\n"
                "    def get_node(self, key: str) -> str:\n"
                "        if not self.ring:\n"
                "            raise RuntimeError('No active nodes')\n"
                "        idx = bisect.bisect_right(self.ring, self._hash(key)) % len(self.ring)\n"
                "        return self.slot_to_node[self.ring[idx]]"
            ),
            "walkthrough": "`bisect_right(...) % len(self.ring)` wraps cleanly from the end of the ring back to index 0, giving O(log V) routing with balanced virtual nodes.",
        },
        "follow_up": "When scaling hardware unevenly (e.g., 1 server has 2x RAM), how do you weight Virtual Nodes cleanly?",
    },
    {
        "id": "chat_saga_outbox",
        "domains": ["system_design", "backend", "database"],
        "category": "System Design",
        "difficulty": "Advanced",
        "topic": "Saga Pattern & Transactional Outbox",
        "keywords": ["saga", "two phase commit", "2pc", "outbox", "compensating", "distributed transaction", "microservices"],
        "question_variants": [
            "Why do microservices avoid Two-Phase Commit (2PC) across Payment, Inventory, and Shipping, and how does the Saga Pattern solve partial failures clearly?",
            "Explain the Transactional Outbox + Saga Compensating Transaction pattern without losing events if Kafka/Redis goes down mid-commit.",
        ],
        "plain_hint": "Instead of locking 3 databases together, run local DB commits chained by events, and undo finished steps if step 3 fails.",
        "starter_tags": ["No Global Lock", "Local ACID + Outbox", "Compensating Undo", "Eventual Consistency"],
        "right_answer": (
            "Plain Intuition: If a flight + hotel + car booking fails on car rental, you don't freeze all 3 companies' databases globally (2PC); instead, each books locally and sends a clean 'Cancel/Refund' compensating step if a downstream booking fails.\n"
            "Core Answer: Pair the **Saga Pattern** (local transactions linked by forward events + backward compensating transactions on failure) with the **Transactional Outbox** pattern: save business state + event row inside ONE single local SQL commit, then a relay worker publishes to Kafka/SQS reliably (`at-least-once`)."
        ),
        "explanation": [
            {"title": "1. Why 2PC Hurts Availability", "detail": "Two-Phase Commit locks database rows across network boundaries; if coordinator or one service hangs, all services stall."},
            {"title": "2. Forward Steps + Compensations", "detail": "Reserve Credit -> Reserve Stock -> Fail Shipping -> automatically emits `ReleaseStock` and `RefundCredit` events."},
            {"title": "3. Dual-Write Problem Solved", "detail": "Never write DB then call Kafka directly (app can crash between them). Writing both State + Outbox row in one SQL commit prevents orphaned states."},
            {"title": "4. Idempotent Consumers Required", "detail": "Outbox relays deliver at-least-once, so downstream refund/reserve handlers must ignore duplicate `event_id`s cleanly."},
        ],
        "diagram": _make_diagram(
            title="Saga Workflow + Compensating Rollback Flow",
            layout="sequence",
            caption="Forward local commits trigger compensating undo events whenever downstream fails.",
            nodes=[
                {"id": "Orch", "label": "Order Saga", "sub": "Orchestrator", "kind": "start"},
                {"id": "Pay", "label": "Payment Svc", "sub": "Debit + Outbox", "kind": "cache"},
                {"id": "Inv", "label": "Inventory Svc", "sub": "Out of Stock!", "kind": "alert"},
                {"id": "Undo", "label": "Compensate", "sub": "Refund Debit", "kind": "success"},
            ],
            edges=[
                {"from": "Orch", "to": "Pay", "label": "1. Authorize $50 (Committed)"},
                {"from": "Orch", "to": "Inv", "label": "2. Reserve SKU -> FAILED"},
                {"from": "Inv", "to": "Orch", "label": "3. Emit OutOfStock event"},
                {"from": "Orch", "to": "Undo", "label": "4. Trigger Refund ($50 back)"},
            ],
        ),
        "code": {
            "title": "Saga Orchestrator Step + Compensating Rollback Loop",
            "language": "python",
            "complexity": "Zero distributed locks; safe automatic partial-failure recovery",
            "snippet": (
                "def execute_order_saga(steps: list[tuple]):\n"
                "    # steps = [(do_fn, undo_fn), ...]\n"
                "    completed_undos = []\n"
                "    try:\n"
                "        for action_fn, compensate_fn in steps:\n"
                "            action_fn()\n"
                "            completed_undos.append(compensate_fn)\n"
                "        return {'status': 'COMPLETED'}\n"
                "    except Exception as exc:\n"
                "        # Roll back previously succeeded steps in reverse order cleanly\n"
                "        for undo_fn in reversed(completed_undos):\n"
                "            undo_fn()\n"
                "        return {'status': 'COMPENSATED', 'reason': str(exc)}"
            ),
            "walkthrough": "Pushes each completed step's compensating handler onto `completed_undos` and executes reversals cleanly in LIFO order on failure.",
        },
        "follow_up": "When do you pick Orchestration (central coordinator) over Choreography (pure pub/sub events)?",
    },
    {
        "id": "chat_mvcc_locks",
        "domains": ["database", "backend", "system_design"],
        "category": "Technical",
        "difficulty": "Advanced",
        "topic": "MVCC, Deadlocks & SKIP LOCKED Queues",
        "keywords": ["mvcc", "deadlock", "for update", "skip locked", "isolation", "optimistic lock", "race condition"],
        "question_variants": [
            "Two users try to claim the last concert seat or job slot in the exact same millisecond. Explain MVCC, Optimistic vs Pessimistic locking, and `SKIP LOCKED` cleanly.",
            "How does PostgreSQL MVCC avoid read queries blocking writers, and how do you eliminate transaction deadlocks in code?",
        ],
        "plain_hint": "Readers read consistent row snapshots without blocking writers; concurrent claims use version counters OR `SELECT FOR UPDATE SKIP LOCKED`.",
        "starter_tags": ["Row Snapshots (MVCC)", "Version Counter", "FOR UPDATE SKIP LOCKED", "Canonical Lock Order"],
        "right_answer": (
            "Plain Intuition: Under MVCC, when you read a row while someone else edits it, Postgres hands readers a consistent 'photocopy snapshot' from commit time so reads never freeze behind writes.\n"
            "Core Answer: For competing writes on scarce inventory/tasks, choose between: (1) **Optimistic Locking** (`UPDATE ... SET stock = stock - 1, version = version + 1 WHERE id = X AND version = old_ver`, fast under low contention, retry on 0 rows updated) or (2) **Pessimistic Row Locks** (`SELECT ... FOR UPDATE SKIP LOCKED`, ideal for job workers claiming next available item without blocking peers). Eliminate deadlocks permanently by always acquiring multiple row locks in consistent ascending ID order."
        ),
        "explanation": [
            {"title": "1. Readers Never Block Writers", "detail": "MVCC stores row versions (`xmin`/`xmax`) so SELECT queries see committed snapshots without waiting for uncommitted transactions."},
            {"title": "2. Optimistic Locking Pattern", "detail": "Great for forms/inventories: include `version` in `WHERE`, catching stale edits with zero long row holds."},
            {"title": "3. SKIP LOCKED For Queues", "detail": "Workers grab the next unlocked job immediately instead of queueing behind another worker's transaction."},
            {"title": "4. Deadlock Rule: Sort IDs", "detail": "Tx1 locking Row(1)->Row(2) while Tx2 locks Row(2)->Row(1) deadlocks; sorting lock IDs ascending stops cycles 100%."},
        ],
        "diagram": _make_diagram(
            title="Eliminating Race Conditions & Worker Contention",
            layout="flow",
            caption="Concurrent claims pick atomic version updates or SKIP LOCKED without overselling.",
            nodes=[
                {"id": "W1", "label": "2 Concurrent Claims", "sub": "Last 1 seat / task", "kind": "start"},
                {"id": "LK", "label": "SELECT ... SKIP LOCKED", "sub": "Row 101 locked by A", "kind": "decision"},
                {"id": "OK", "label": "Worker A Succeeds", "sub": "Commits & increments ver", "kind": "success"},
                {"id": "SK", "label": "Worker B Clean Fallback", "sub": "Skips locked / catches 0 rows", "kind": "cache"},
            ],
            edges=[
                {"from": "W1", "to": "LK", "label": "atomic transaction"},
                {"from": "LK", "to": "OK", "label": "acquires lock first"},
                {"from": "LK", "to": "SK", "label": "zero stall or deadlock"},
            ],
        ),
        "code": {
            "title": "PostgreSQL Optimistic Version Guard + SKIP LOCKED",
            "language": "sql",
            "complexity": "Zero oversells or deadlocks under parallel checkout",
            "snippet": (
                "-- 1. Optimistic Lock (checks exact stock & version atomically)\n"
                "UPDATE inventory\n"
                "SET quantity = quantity - 1, version = version + 1\n"
                "WHERE sku = 'PRO-PLAN' AND quantity >= 1 AND version = 7\n"
                "RETURNING quantity, version;\n\n"
                "-- 2. Non-blocking job worker claim (peers skip already claimed rows)\n"
                "SELECT id, payload FROM pending_jobs\n"
                "WHERE status = 'QUEUED'\n"
                "ORDER BY created_at ASC\n"
                "FOR UPDATE SKIP LOCKED\n"
                "LIMIT 1;"
            ),
            "walkthrough": "Optimistic updates guarantee atomicity in 1 query (`0` rows returned = retry conflict), while `SKIP LOCKED` keeps parallel queue workers flowing freely.",
        },
        "follow_up": "What breaks under PostgreSQL default READ COMMITTED vs SERIALIZABLE isolation?",
    },
    {
        "id": "chat_realtime_ws_sse",
        "domains": ["system_design", "backend", "frontend"],
        "category": "System Design",
        "difficulty": "Advanced",
        "topic": "Real-Time WebSockets, SSE & Redis Pub/Sub",
        "keywords": ["websocket", "sse", "server-sent", "pub/sub", "long polling", "fanout", "horizontal scaling"],
        "question_variants": [
            "Compare Long Polling, Server-Sent Events (SSE), and WebSockets, and explain how you scale live updates across 10 backend servers cleanly.",
            "User A connects to Server 1 and User B connects to Server 2. How do WebSockets or SSE broadcast messages across servers cleanly?",
        ],
        "plain_hint": "SSE is HTTP 1-way push (great for AI streaming/feeds); WebSockets are 2-way; Redis Pub/Sub bridges multi-server sockets cleanly.",
        "starter_tags": ["SSE 1-Way HTTP", "WebSocket 2-Way", "Redis Pub/Sub Bridge", "Heartbeat Reconnect"],
        "right_answer": (
            "Plain Intuition: Use **SSE** (like a radio broadcast over normal HTTP) when only the server pushes updates (live AI token streaming, stock tickers, notifications), and **WebSockets** when both sides talk rapidly (chat, multiplayer).\n"
            "Core Answer: Because each WebSocket/SSE socket terminates in ONE server's RAM, scaling horizontally to N instances requires a shared **Redis Pub/Sub** (or Kafka) backplane: Server 1 publishes `{room_id, event}`, and all servers subscribed to `room_id` push down to their local connected clients."
        ),
        "explanation": [
            {"title": "1. Why SSE Over WebSockets For AI/Feeds", "detail": "SSE rides standard HTTP/2, auto-reconnects natively with `Last-Event-ID`, and passes corporate firewalls cleanly."},
            {"title": "2. Sticky Sessions Aren't Enough", "detail": "Two users in one room can hit Server A and Server B; in-memory server dicts won't cross servers without Redis Pub/Sub."},
            {"title": "3. Backpressure & Slow Consumers", "detail": "Drop or batch stale frames if a mobile client stops reading so one slow socket never eats server RAM."},
            {"title": "4. Heartbeat Pings + Jittered Reconnect", "detail": "Send 25s ping frames to keep proxies open and use randomized backoff on reconnect after server deploys."},
        ],
        "diagram": _make_diagram(
            title="Multi-Server Real-Time Socket Fan-Out",
            layout="sequence",
            caption="Redis Pub/Sub syncs live messages seamlessly across isolated server pods.",
            nodes=[
                {"id": "UA", "label": "Client A", "sub": "Socket on Pod 1", "kind": "start"},
                {"id": "P1", "label": "API Pod 1", "sub": "Local WS map", "kind": "process"},
                {"id": "RP", "label": "Redis Pub/Sub", "sub": "Channel room:42", "kind": "cache"},
                {"id": "P2", "label": "API Pod 2 -> B", "sub": "Pushes down socket", "kind": "success"},
            ],
            edges=[
                {"from": "UA", "to": "P1", "label": "1. Send chat / event"},
                {"from": "P1", "to": "RP", "label": "2. PUBLISH room:42 msg"},
                {"from": "RP", "to": "P2", "label": "3. Deliver to Pod 2 subscribers"},
            ],
        ),
        "code": {
            "title": "Clean Fast-Streaming SSE Response (Python Generator)",
            "language": "python",
            "complexity": "Zero socket upgrade needed; native browser auto-reconnect",
            "snippet": (
                "import json\n"
                "from django.http import StreamingHttpResponse\n\n"
                "def stream_ai_tokens(token_generator):\n"
                "    def event_stream():\n"
                "        for idx, chunk in enumerate(token_generator):\n"
                "            payload = json.dumps({'token': chunk})\n"
                "            yield f'id: {idx}\\ndata: {payload}\\n\\n'\n"
                "        yield 'event: done\\ndata: {}\\n\\n'\n\n"
                "    res = StreamingHttpResponse(event_stream(), content_type='text/event-stream')\n"
                "    res['Cache-Control'] = 'no-cache'\n"
                "    res['X-Accel-Buffering'] = 'no'  # Stop Nginx buffering live chunks\n"
                "    return res"
            ),
            "walkthrough": "`X-Accel-Buffering: no` ensures reverse proxies stream each `data: ...` token instantly rather than buffering until completion.",
        },
        "follow_up": "How do you prevent 100,000 WebSockets reconnecting simultaneously after a pod restart (Thundering Herd)?",
    },
    {
        "id": "chat_frontend_virtual_concurrent",
        "domains": ["frontend", "ui_ux_product"],
        "category": "Technical",
        "difficulty": "Advanced",
        "topic": "Virtual List Windowing & React useTransition",
        "keywords": ["virtualization", "windowing", "10000", "usetransition", "concurrent", "scroll", "lag"],
        "question_variants": [
            "Your React page freezes when rendering a searchable 15,000-row table. How do Windowed Virtualization and React useTransition restore smooth 60fps typing?",
            "Explain how React `useTransition` prioritizes urgent keystrokes ahead of expensive filter re-renders.",
        ],
        "plain_hint": "DOM only mounts the ~15 rows visible inside scroll viewport; `useTransition` splits instant input state from slower list filtering.",
        "starter_tags": ["DOM Windowing", "Fixed/Measured Offsets", "Urgent vs Transition State", "Zero Typing Lag"],
        "right_answer": (
            "Plain Intuition: Think of reading a 1,000-page book through a magnifying glass: you only print the 15 visible lines on screen and swap them while scrolling instead of taping 10,000 paper DOM nodes onto the browser wall.\n"
            "Core Answer: Combine **List Virtualization** (render only `visibleStart..visibleEnd` + small overscan padded inside a spacer container of `totalCount * rowHeight`) with **React 18 `useTransition`**: update the text box state synchronously (urgent), and wrap heavy filtering inside `startTransition(...)` so React interrupts background work whenever the user presses the next key."
        ),
        "explanation": [
            {"title": "1. DOM Weight Bottleneck", "detail": "15,000 rows create ~90,000+ DOM nodes, starving Layout/Recalculate Style frames well past the 16.6ms 60fps budget."},
            {"title": "2. Viewport Window Math", "detail": "`startIndex = Math.floor(scrollTop / rowHeight) - overscan`; absolute translateY places active rows cleanly."},
            {"title": "3. Urgent vs Non-Urgent Updates", "detail": "Keystrokes must feel <16ms instant; wrapping filtered list updates in `startTransition` keeps input buttery smooth."},
            {"title": "4. GPU Scroll Position", "detail": "Position rows with `transform: translateY(offset)` instead of `top` so scrolling runs purely on the GPU compositor."},
        ],
        "diagram": _make_diagram(
            title="Virtualized Viewport + Concurrent Input Priority",
            layout="flow",
            caption="Renders ~20 visible rows regardless of dataset length while prioritizing keystrokes.",
            nodes=[
                {"id": "IN", "label": "Keystroke Input", "sub": "Urgent sync update", "kind": "start"},
                {"id": "TR", "label": "startTransition()", "sub": "Interruptible filter", "kind": "decision"},
                {"id": "VW", "label": "Window Calculator", "sub": "start..end + overscan", "kind": "cache"},
                {"id": "DOM", "label": "20 Mounted Rows", "sub": "60fps Compositor", "kind": "success"},
            ],
            edges=[
                {"from": "IN", "to": "TR", "label": "never blocks typing"},
                {"from": "TR", "to": "VW", "label": "slice visible window"},
                {"from": "VW", "to": "DOM", "label": "translateY GPU layout"},
            ],
        ),
        "code": {
            "title": "React Concurrent Filter + Pure O(1) Window Slice Hook",
            "language": "jsx",
            "complexity": "DOM stays constant O(viewport) across 100k+ items",
            "snippet": (
                "import { useState, useTransition } from 'react';\n\n"
                "function useVirtualSlice(items, scrollTop, viewportH, rowH = 48, overscan = 4) {\n"
                "  const start = Math.max(0, Math.floor(scrollTop / rowH) - overscan);\n"
                "  const visibleCount = Math.ceil(viewportH / rowH) + overscan * 2;\n"
                "  const end = Math.min(items.length, start + visibleCount);\n"
                "  return { slice: items.slice(start, end), offsetY: start * rowH, totalH: items.length * rowH };\n"
                "}\n\n"
                "// Inside component: keep input instant while deferring heavy list update\n"
                "const [query, setQuery] = useState('');\n"
                "const [isPending, startTransition] = useTransition();\n"
                "const handleSearch = (val) => {\n"
                "  setQuery(val);                                // Urgent 60fps UI update\n"
                "  startTransition(() => setFilterTerm(val));    // Interruptible render\n"
                "};"
            ),
            "walkthrough": "Computes exact `slice`, `offsetY`, and `totalH` spacer in O(1), keeping typing instant via `useTransition`.",
        },
        "follow_up": "How do you adapt virtualization when every row can expand to unknown dynamic heights?",
    },
    {
        "id": "chat_topo_sort_dag",
        "domains": ["algorithms", "backend", "devops"],
        "category": "Coding",
        "difficulty": "Advanced",
        "topic": "DAG Build Scheduler (Topological Sort)",
        "keywords": ["topological", "dag", "kahn", "cycle", "dependency", "graph", "indegree", "scheduler"],
        "question_variants": [
            "Design a task or build-pipeline scheduler (like Airflow/Webpack) where tasks depend on prerequisite tasks, including cycle detection, in O(V + E).",
            "Explain Kahn's BFS Topological Sort cleanly and show how it detects circular dependency deadlocks automatically.",
        ],
        "plain_hint": "Count prerequisites (`in_degree`) per node; queue everything with `0` prerequisites, peel layers via BFS, and detect cycles if processed < total.",
        "starter_tags": ["In-Degree Count", "Zero-Prereq Queue", "BFS Layer Peel", "Cycle Detection"],
        "right_answer": (
            "Plain Intuition: Think of university courses: you take courses that have 0 uncompleted prerequisites first. Finishing them unlocks dependent courses one layer at a time; if leftover courses still require each other, there's an impossible cycle!\n"
            "Core Answer: Use **Kahn's Algorithm** in $O(V + E)$: build an adjacency list `prereq -> [dependents]` and an `in_degree` count per node. Seed a BFS queue with every node at `in_degree == 0`. Pop each node into `order`, decrement neighbors' `in_degree`, and enqueue neighbors reaching `0`. If `len(order) != total_nodes`, a cyclic dependency exists."
        ),
        "explanation": [
            {"title": "1. Adjacency + In-Degree Table", "detail": "`in_degree[x]` cleanly counts how many unmet prerequisites still block task `x`."},
            {"title": "2. Parallel Wave Execution", "detail": "Every task sitting in the BFS queue right now has 0 blockers and can execute concurrently!"},
            {"title": "3. Exact O(V + E) Speed", "detail": "Every vertex enters the queue once and every directed edge gets decremented once."},
            {"title": "4. Automatic Cycle Guard", "detail": "Circular locks never reach `in_degree == 0`, so comparing `len(order) < V` catches config loops cleanly."},
        ],
        "diagram": _make_diagram(
            title="Kahn's Topological Sort Dependency Execution",
            layout="flow",
            caption="Tasks unlock sequentially when prerequisites reach in_degree == 0.",
            nodes=[
                {"id": "IN", "label": "Seed in_degree == 0", "sub": "Enqueue ready tasks", "kind": "start"},
                {"id": "POP", "label": "Run Task + Decrement", "sub": "Edge u -> v: deg[v] -= 1", "kind": "process"},
                {"id": "CHK", "label": "All Tasks Run?", "sub": "len(order) == total", "kind": "decision"},
                {"id": "CYC", "label": "Cycle Error!", "sub": "Circular dependency", "kind": "alert"},
            ],
            edges=[
                {"from": "IN", "to": "POP", "label": "BFS queue"},
                {"from": "POP", "to": "CHK", "label": "queue empty"},
                {"from": "CHK", "to": "CYC", "label": "processed < V"},
            ],
        ),
        "code": {
            "title": "O(V + E) Task Execution Order + Cycle Detector",
            "language": "python",
            "complexity": "Time: O(V + E) | Space: O(V + E)",
            "snippet": (
                "from collections import defaultdict, deque\n\n"
                "def schedule_tasks(tasks: list[str], deps: list[tuple[str, str]]) -> list[str]:\n"
                "    # deps = [(prereq, task), ...]\n"
                "    graph = defaultdict(list)\n"
                "    in_degree = {t: 0 for t in tasks}\n"
                "    for prereq, target in deps:\n"
                "        graph[prereq].append(target)\n"
                "        in_degree[target] += 1\n\n"
                "    queue = deque([t for t, deg in in_degree.items() if deg == 0])\n"
                "    order = []\n"
                "    while queue:\n"
                "        curr = queue.popleft()\n"
                "        order.append(curr)\n"
                "        for nxt in graph[curr]:\n"
                "            in_degree[nxt] -= 1\n"
                "            if in_degree[nxt] == 0:\n"
                "                queue.append(nxt)\n\n"
                "    if len(order) != len(tasks):\n"
                "        raise ValueError('Circular dependency cycle detected!')\n"
                "    return order"
            ),
            "walkthrough": "Pops independent nodes from `queue`, unlocks dependents when `in_degree == 0`, and raises immediately if any node stays unreachable due to a cycle.",
        },
        "follow_up": "How would you find the MINIMUM total build time if tasks have durations and run in parallel?",
    },
    {
        "id": "chat_autocomplete_trie",
        "domains": ["algorithms", "frontend", "backend", "search"],
        "category": "Coding",
        "difficulty": "Advanced",
        "topic": "Trie Prefix Tree & Fast Autocomplete",
        "keywords": ["trie", "prefix", "autocomplete", "search suggestion", "o(l)", "top k"],
        "question_variants": [
            "Design Google-style Search Autocomplete returning top 5 suggestions as the user types `'reac'` in <10ms. How does a Trie work with code?",
            "Why does a Trie (Prefix Tree) beat scanning SQL `LIKE 'reac%'` or sorting strings for live prefix search?",
        ],
        "plain_hint": "Store words letter-by-letter down shared tree branches and cache pre-sorted `top_k` words right inside each prefix node!",
        "starter_tags": ["Shared Prefix Tree", "O(L) Prefix Lookup", "Cached Top-K Node", "Score Updates"],
        "right_answer": (
            "Plain Intuition: A Trie shares common word prefixes like branches on a tree (`r -> e -> a -> c -> t` shares `r -> e -> a` with `read` and `real`), so typing 4 characters only jumps 4 pointer steps instead of scanning millions of words.\n"
            "Core Answer: Implement a **Prefix Trie** where each node holds `children: dict[char, Node]` and an `is_end` marker. At massive scale, cache the top-5 highest-frequency queries directly inside each prefix node during writes so live keystrokes answer in strict $O(L)$ (`L = query length`) without even traversing subtrees!"
        ),
        "explanation": [
            {"title": "1. Speed Independent of Dictionary Size", "detail": "Looking up prefix `'doc'` traverses strictly 3 nodes whether your database stores 500 or 50,000,000 terms."},
            {"title": "2. Why SQL LIKE Scales Poorly Under Typos/Rank", "detail": "Ranking millions of prefix matches dynamically by popularity per keystroke overwhelms B-Tree range scans."},
            {"title": "3. Pre-Computed Top-K Cache Trick", "detail": "Storing `top5` inside each node reduces query time from $O(L + subtree)$ down to pure $O(L)$!"},
            {"title": "4. Memory Optimization (Compressed Radix)", "detail": "Compressing single-child chains (`'ation'`) saves up to 60% RAM in production tries."},
        ],
        "diagram": _make_diagram(
            title="O(L) Cached Top-K Prefix Trie Lookup",
            layout="flow",
            caption="Walking L characters lands directly on pre-ranked autocomplete suggestions.",
            nodes=[
                {"id": "RT", "label": "Root Node", "sub": "User types 're'", "kind": "start"},
                {"id": "BR", "label": "Walk 'r' -> 'e'", "sub": "2 pointer steps O(L)", "kind": "process"},
                {"id": "ND", "label": "Prefix Node ['re']", "sub": "Cached top-5 list", "kind": "cache"},
                {"id": "UI", "label": "Instant Dropdown", "sub": "['react', 'redis', 'rest']", "kind": "success"},
            ],
            edges=[
                {"from": "RT", "to": "BR", "label": "char-by-char walk"},
                {"from": "BR", "to": "ND", "label": "O(L) steps"},
                {"from": "ND", "to": "UI", "label": "<1ms render"},
            ],
        ),
        "code": {
            "title": "Prefix Trie With Instant Prefix Completion",
            "language": "python",
            "complexity": "Insert & Prefix Find: O(L) | Collect: O(results)",
            "snippet": (
                "class TrieNode:\n"
                "    def __init__(self):\n"
                "        self.children = {}\n"
                "        self.top_words = []  # Cache top ranked matches cleanly per prefix\n\n"
                "class AutocompleteTrie:\n"
                "    def __init__(self):\n"
                "        self.root = TrieNode()\n\n"
                "    def insert(self, word: str, score: int) -> None:\n"
                "        node = self.root\n"
                "        for ch in word:\n"
                "            node = node.children.setdefault(ch, TrieNode())\n"
                "            # Keep top 5 suggestions pre-sorted inside every prefix node\n"
                "            existing = {w: s for w, s in node.top_words}\n"
                "            existing[word] = max(existing.get(word, 0), score)\n"
                "            node.top_words = sorted(existing.items(), key=lambda x: -x[1])[:5]\n\n"
                "    def suggest(self, prefix: str) -> list[str]:\n"
                "        node = self.root\n"
                "        for ch in prefix:\n"
                "            if ch not in node.children:\n"
                "                return []\n"
                "            node = node.children[ch]\n"
                "        return [w for w, _ in node.top_words]"
            ),
            "walkthrough": "Pre-sorting top 5 terms inside each `TrieNode` on insert lets `suggest(prefix)` return ranked results in strict $O(L)$ keystrokes.",
        },
        "follow_up": "How do you debounce keystrokes + update trending scores without blocking live reads?",
    },
    {
        "id": "chat_cap_quorum",
        "domains": ["system_design", "backend", "database"],
        "category": "System Design",
        "difficulty": "Advanced",
        "topic": "CAP Theorem & Quorum Consistency (W + R > N)",
        "keywords": ["cap", "quorum", "eventual consistency", "partition", "ap", "cp", "read repair", "w + r"],
        "question_variants": [
            "During a datacenter network partition, why must distributed databases choose Consistency (CP) or Availability (AP), and how does Quorum math `W + R > N` give tunable consistency?",
            "Explain Dynamo-style Quorum writes (`W`), reads (`R`), and Read Repair so an engineer can tune Latency vs Strong Consistency cleanly.",
        ],
        "plain_hint": "With N=3 replicas, choosing W=2 and R=2 ensures at least 1 overlapping node always holds the newest write version.",
        "starter_tags": ["Partition Inevitability", "Quorum W + R > N", "Read Repair", "Sloppy Quorum"],
        "right_answer": (
            "Plain Intuition: If 3 friends (N=3) keep copies of a score, updating at least 2 of them (W=2) and asking at least 2 when checking (R=2) guarantees at least 1 overlapping friend knows the latest score.\n"
            "Core Answer: Network partitions (P) are unavoidable, so during a split a system picks **CP** (reject stale writes/reads like banking ledgers) or **AP** (accept writes everywhere and reconcile later like shopping carts). Tunable NoSQL clusters achieve strong overlap using `W + R > N` paired with vector clocks or timestamps and background **Read Repair**."
        ),
        "explanation": [
            {"title": "1. CA Is Impossible Over Networks", "detail": "Packet drops happen; single-datacenter assumptions break when inter-AZ links flap, leaving CP vs AP as the real choice."},
            {"title": "2. Why W + R > N Guarantees Freshness", "detail": "With N=3 replicas, W=2 and R=2 forces write set and read set to intersect cleanly on >=1 up-to-date node."},
            {"title": "3. Low-Latency AP Mode (W=1, R=1)", "detail": "Ultra-fast writes with eventual background sync + read repair when stale readers hit differing versions."},
            {"title": "4. Production Split-Brain Guard", "detail": "CP consensus engines (Raft/Paxos) require majority quorum `(N // 2) + 1` to elect a single writer leader."},
        ],
        "diagram": _make_diagram(
            title="Quorum Overlap (N=3, W=2, R=2) Read Repair Flow",
            layout="flow",
            caption="Write and Read sets overlap cleanly on Replica 2 so callers always see the newest version.",
            nodes=[
                {"id": "WR", "label": "Write v2 (W=2)", "sub": "Ack Replica 1 + 2", "kind": "start"},
                {"id": "R3", "label": "Replica 3 (Lagged)", "sub": "Still holds stale v1", "kind": "alert"},
                {"id": "RD", "label": "Coordinator Read (R=2)", "sub": "Polls Replica 2 + 3", "kind": "decision"},
                {"id": "FIX", "label": "Return v2 + Repair R3", "sub": "Syncs stale replica async", "kind": "success"},
            ],
            edges=[
                {"from": "WR", "to": "RD", "label": "overlap at R2"},
                {"from": "R3", "to": "RD", "label": "returns stale v1"},
                {"from": "RD", "to": "FIX", "label": "highest version wins"},
            ],
        ),
        "code": {
            "title": "Quorum Version Resolver With Async Read Repair",
            "language": "python",
            "complexity": "Overlap guaranteed whenever W + R > len(replicas)",
            "snippet": (
                "def quorum_read(replicas: list[dict], key: str, read_quorum: int) -> tuple:\n"
                "    responses = []\n"
                "    for node in replicas[:read_quorum]:\n"
                "        responses.append((node, node.get(key, {'val': None, 'ver': 0})))\n\n"
                "    best_val = max(responses, key=lambda item: item[1]['ver'])[1]\n"
                "    # Trigger Read Repair on lagging replicas asynchronously\n"
                "    for node, entry in responses:\n"
                "        if entry['ver'] < best_val['ver']:\n"
                "            node[key] = best_val\n"
                "    return best_val['val'], best_val['ver']"
            ),
            "walkthrough": "Reads from R replicas, picks the newest monotonic version, and quietly brings any stale respondent up to date.",
        },
        "follow_up": "What happens to strict consistency if concurrent clients issue two writes at the exact same millisecond (Last-Write-Wins vs Vector Clocks)?",
    },
    {
        "id": "chat_bloom_filter",
        "domains": ["algorithms", "system_design", "database", "backend"],
        "category": "System Design",
        "difficulty": "Advanced",
        "topic": "Bloom Filters & Cache Penetration Defense",
        "keywords": ["bloom filter", "cache penetration", "false positive", "bit array", "hash functions", "probabilistic"],
        "question_variants": [
            "Attackers spam your API with 100,000 fake random user IDs that exist in neither Redis nor PostgreSQL. How does a Bloom Filter stop DB collapse in tiny RAM?",
            "Explain how a Bloom Filter guarantees ZERO false negatives using multiple hashes into a bit array, plus why it cannot easily delete entries.",
        ],
        "plain_hint": "Bits at K hash indices all set to 1 means 'Maybe exists'; ANY 0 bit means 'Definitely NOT in database' (0 DB queries needed!).",
        "starter_tags": ["Bit Array RAM", "Zero False Negatives", "K Independent Hashes", "Blocks Non-Existent Keys"],
        "right_answer": (
            "Plain Intuition: Imagine a guestbook stamps 3 ink spots onto a card for every real VIP. Before walking all the way to the vault, the guard checks those 3 spots: if even ONE spot is blank, the person is 100% NOT a VIP without ever opening the vault.\n"
            "Core Answer: A **Bloom Filter** uses an `m`-bit array and `k` fast hash functions. Inserting a key sets all `k` bit positions to `1`. On lookup, if ANY bit is `0`, the key is guaranteed absent (`False` = 100% certain -> reject immediately before DB). If all bits are `1`, it might exist (small tunable false-positive rate), passing through safely to cache/DB."
        ),
        "explanation": [
            {"title": "1. Cache Penetration Threat", "detail": "Caching valid rows doesn't help when requests keep inventing brand-new bogus IDs every second."},
            {"title": "2. Tiny Memory Footprint", "detail": "Storing 10 million keys with ~1% false-positive rate takes ~11.4 MB in a bit array vs hundreds of MB in a HashSet."},
            {"title": "3. No Standard Deletion", "detail": "Clearing a shared bit to `0` could accidentally erase overlapping keys unless you use a Counting Bloom Filter."},
            {"title": "4. Database Internals Usage", "detail": "RocksDB, Cassandra, and Chrome safe-browsing all check Bloom Filters before hitting disk SSTables."},
        ],
        "diagram": _make_diagram(
            title="Bloom Filter Shield Against Cache Penetration",
            layout="flow",
            caption="Missing keys fail cleanly in microseconds at RAM bit-check without touching PostgreSQL.",
            nodes=[
                {"id": "REQ", "label": "GET /user/fake_999", "sub": "Unknown ID burst", "kind": "start"},
                {"id": "BF", "label": "Bloom Bit Check", "sub": "Check k bit hashes", "kind": "decision"},
                {"id": "REJ", "label": "Bit == 0 -> Return 404", "sub": "0ms, zero DB hit!", "kind": "success"},
                {"id": "DB", "label": "All Bits 1 -> Redis/DB", "sub": "Only valid candidates", "kind": "cache"},
            ],
            edges=[
                {"from": "REQ", "to": "BF", "label": "O(k) hashes"},
                {"from": "BF", "to": "REJ", "label": "100% definitely absent"},
                {"from": "BF", "to": "DB", "label": "maybe present (~99%)"},
            ],
        ),
        "code": {
            "title": "Compact Pure-Python Bloom Filter Implementation",
            "language": "python",
            "complexity": "Insert & Lookup: O(k) constant | Space: ~10 bits per element for 1% FP",
            "snippet": (
                "import hashlib\n\n"
                "class BloomFilter:\n"
                "    def __init__(self, size_bits: int = 1024, k_hashes: int = 3):\n"
                "        self.size = size_bits\n"
                "        self.k = k_hashes\n"
                "        self.bits = bytearray(size_bits)\n\n"
                "    def _positions(self, item: str) -> list[int]:\n"
                "        return [\n"
                "            int(hashlib.sha256(f'{i}:{item}'.encode()).hexdigest(), 16) % self.size\n"
                "            for i in range(self.k)\n"
                "        ]\n\n"
                "    def add(self, item: str) -> None:\n"
                "        for idx in self._positions(item):\n"
                "            self.bits[idx] = 1\n\n"
                "    def might_contain(self, item: str) -> bool:\n"
                "        return all(self.bits[idx] == 1 for idx in self._positions(item))"
            ),
            "walkthrough": "Computes `k` seeded bit indices in constant time; `might_contain()` returns `False` immediately whenever any hashed slot remains 0.",
        },
        "follow_up": "How would you handle deleted users if the Bloom Filter cannot directly flip bits back to 0?",
    },
    {
        "id": "chat_db_sharding_partition",
        "domains": ["database", "system_design", "backend"],
        "category": "System Design",
        "difficulty": "Advanced",
        "topic": "Database Partitioning vs Sharding & Hotspots",
        "keywords": ["sharding", "partitioning", "shard key", "hotspot", "cross-shard", "celebrity", "vertical"],
        "question_variants": [
            "When a 5TB table slows down writes despite indexes, compare Table Partitioning vs Horizontal Sharding, and explain how to pick a Shard Key without hotspots.",
            "If you shard by `created_at` (date) vs `tenant_id` vs salted hash, which one creates write hotspots and cross-shard joins?",
        ],
        "plain_hint": "Partitioning splits tables inside ONE DB instance for archive/index maintenance; Sharding splits rows across SEPARATE DB servers cleanly.",
        "starter_tags": ["Single DB Partition", "Multi-DB Shard Key", "Avoid Time Hotspots", "Co-Locate Queries"],
        "right_answer": (
            "Plain Intuition: **Partitioning** puts separate folders inside ONE filing cabinet (easier cleanup/smaller B-Trees on one machine); **Sharding** buys 8 separate filing cabinets across different rooms so writes scale beyond 1 machine's CPU/disk.\n"
            "Core Answer: Choose a **Shard Key** with high cardinality and alignment with your top queries (e.g., `tenant_id` or `user_id`), keeping single-user queries inside ONE shard. Never shard solely on `created_at` (all new writes hammer the newest shard simultaneously!) and avoid cross-shard JOINs by co-locating child rows on the same parent shard key."
        ),
        "explanation": [
            {"title": "1. Vertical Partitioning Before Sharding", "detail": "Scale vertically, read-replicas, and cache FIRST because sharding explodes query & migration complexity."},
            {"title": "2. Time-Key Hotspot Trap", "detail": "Sharding logs by timestamp directs 100% of current write traffic onto shard #N while older shards sit idle."},
            {"title": "3. Celebrity Skew Mitigation", "detail": "If 1 giant tenant owns 40% of rows, append a small hash suffix (`tenant_id#0..3`) for balanced spread."},
            {"title": "4. Global vs Local Index", "detail": "Secondary lookups outside the shard key scatter-gather across all shards unless indexed separately."},
        ],
        "diagram": _make_diagram(
            title="Consistent Hash Shard Router & Tenant Isolation",
            layout="flow",
            caption="Routes writes evenly via hashed tenant_id so single-tenant queries touch only 1 physical DB.",
            nodes=[
                {"id": "APP", "label": "App Query Router", "sub": "Extracts shard key", "kind": "start"},
                {"id": "FN", "label": "Hash(tenant_id) + Salt", "sub": "Balances mega-tenants", "kind": "decision"},
                {"id": "S1", "label": "Shard Cluster 1", "sub": "Primary + Read Replica", "kind": "success"},
                {"id": "S2", "label": "Shard Cluster 2", "sub": "Independent CPU & WAL", "kind": "db"},
            ],
            edges=[
                {"from": "APP", "to": "FN", "label": "compute slot"},
                {"from": "FN", "to": "S1", "label": "tenants hash -> S1"},
                {"from": "FN", "to": "S2", "label": "tenants hash -> S2"},
            ],
        ),
        "code": {
            "title": "Hotspot-Safe Shard Routing With Mega-Tenant Salting",
            "language": "python",
            "complexity": "O(1) deterministic shard resolution; zero time-key hotspot",
            "snippet": (
                "import hashlib\n\n"
                "def route_shard(tenant_id: str, total_shards: int, entity_id: str = '', salted: bool = False) -> int:\n"
                "    # Normal tenants co-locate cleanly by tenant_id; huge mega-tenants split across salts\n"
                "    routing_key = f'{tenant_id}:{hash(entity_id) % 4}' if salted else tenant_id\n"
                "    digest = int(hashlib.sha256(routing_key.encode()).hexdigest()[:8], 16)\n"
                "    return digest % total_shards"
            ),
            "walkthrough": "Co-locates standard tenant queries onto a single shard while optionally splitting mega-tenants across 4 virtual salts cleanly.",
        },
        "follow_up": "How do you execute an application-wide search or pagination across 8 database shards without locking?",
    },
    {
        "id": "chat_merge_intervals",
        "domains": ["algorithms", "backend", "frontend", "data_ml"],
        "category": "Coding",
        "difficulty": "Intermediate",
        "topic": "Merge Intervals & Calendar Overlap Detection",
        "keywords": ["merge intervals", "overlapping", "meeting", "schedule", "calendar", "sort start"],
        "question_variants": [
            "Given meeting or job intervals `[[1,3],[2,6],[8,10]]`, merge all overlapping slots cleanly in O(n log n) time and handle touching boundaries.",
            "How does sorting by start time turn messy interval overlap detection into a single linear sweep?",
        ],
        "plain_hint": "Sort intervals by `start`, then compare each next interval's `start <= merged[-1][1]` to extend end with `max(end)`.",
        "starter_tags": ["Sort By Start", "Linear Merge Pass", "Overlap <= vs <", "O(n log n)"],
        "right_answer": (
            "Plain Intuition: Sort meetings chronologically on a whiteboard by start time. As you scan left to right, if the next meeting starts before the current merged block ends, simply stretch the current block's end time!\n"
            "Core Answer: Sort `intervals.sort(key=lambda x: x[0])` in $O(n \\log n)$, initialize `merged = [intervals[0]]`, and for each `(start, end)` check `if start <= merged[-1][1]`: extend `merged[-1][1] = max(merged[-1][1], end)`, otherwise append a separate interval cleanly."
        ),
        "explanation": [
            {"title": "1. Why Sorting Unlocks Linear Scan", "detail": "Sorting by start guarantees any overlap can ONLY happen with the very last interval in `merged`."},
            {"title": "2. Don't Forget max() For Contained Intervals", "detail": "For `[1, 10]` followed by `[2, 5]`, taking `max(10, 5)` prevents accidentally shrinking `[1, 10]` down to `[1, 5]`!"},
            {"title": "3. Touching Edges Decision", "detail": "`<=` merges `[1, 3]` and `[3, 5]` into `[1, 5]`; switch to `<` if back-to-back zero-gap meetings stay separate."},
            {"title": "4. Real Usage", "detail": "Powers database time-range coalescing, calendar availability slots, and memory allocator coalescing."},
        ],
        "diagram": _make_diagram(
            title="Sorted Interval Merge Sweep Pipeline",
            layout="flow",
            caption="Sorting once ensures only adjacent intervals need boundary comparison.",
            nodes=[
                {"id": "S", "label": "Sort by start", "sub": "O(n log n) setup", "kind": "start"},
                {"id": "CHK", "label": "curr.start <= prev.end?", "sub": "Check overlap", "kind": "decision"},
                {"id": "EXT", "label": "Extend prev.end", "sub": "max(prev.end, curr.end)", "kind": "cache"},
                {"id": "NEW", "label": "Append Separate", "sub": "Disjoint time slot", "kind": "success"},
            ],
            edges=[
                {"from": "S", "to": "CHK", "label": "scan left to right"},
                {"from": "CHK", "to": "EXT", "label": "overlaps"},
                {"from": "CHK", "to": "NEW", "label": "gap exists"},
            ],
        ),
        "code": {
            "title": "Clean Interval Coalescing (Handles Contained & Empty Inputs)",
            "language": "python",
            "complexity": "Time: O(n log n) | Space: O(n) output",
            "snippet": (
                "def merge_intervals(intervals: list[list[int]]) -> list[list[int]]:\n"
                "    if not intervals:\n"
                "        return []\n\n"
                "    ordered = sorted(intervals, key=lambda pair: (pair[0], pair[1]))\n"
                "    merged = [ordered[0][:]]\n\n"
                "    for start, end in ordered[1:]:\n"
                "        if start <= merged[-1][1]:\n"
                "            merged[-1][1] = max(merged[-1][1], end)\n"
                "        else:\n"
                "            merged.append([start, end])\n"
                "    return merged"
            ),
            "walkthrough": "Copies intervals cleanly without mutating caller slices, uses `max()` for nested bounds like `[1, 10]` + `[2, 4]`, and finishes in a single scan after sorting.",
        },
        "follow_up": "How do you count the MINIMUM number of meeting rooms required concurrently (`Min-Heap`)?",
    },
    {
        "id": "chat_bfs_shortest_path",
        "domains": ["algorithms", "backend", "mobile"],
        "category": "Coding",
        "difficulty": "Intermediate",
        "topic": "BFS Shortest Path & Multi-Source Grid",
        "keywords": ["bfs", "breadth first", "shortest path", "grid", "queue", "visited", "level order"],
        "question_variants": [
            "Why does BFS find the shortest path in an unweighted graph or 2D grid while DFS fails, and where must you mark nodes `visited` to avoid memory explosion?",
            "Implement BFS shortest distance on a 2D obstacle grid cleanly, explaining Multi-Source BFS optimization.",
        ],
        "plain_hint": "BFS explores step-by-step concentric rings (distance 1, then 2, then 3). Mark `visited` BEFORE pushing into `deque`, never after popping!",
        "starter_tags": ["Level-by-Level Rings", "Mark Visited on Push", "O(R * C) Grid", "Multi-Source Queue"],
        "right_answer": (
            "Plain Intuition: BFS spreads outward like ripples in a pond: every step checks all cells at distance `d` before touching `d + 1`, so the first time you touch the target is GUARANTEED shortest.\n"
            "Core Answer: Use a FIFO `collections.deque`. Always mark cells `(nr, nc)` visited AT THE MOMENT you append them to the queue; marking only after `popleft()` pushes the same neighbor multiple times and blows up memory exponentially on open grids."
        ),
        "explanation": [
            {"title": "1. DFS Shortest-Path Trap", "detail": "DFS dives deeply down one arbitrary path and might take 40 steps to find a destination sitting just 2 steps away."},
            {"title": "2. Mark Visited Before Push", "detail": "Prevents diamond grid squares `(1, 1)` from being enqueued twice by both `(0, 1)` and `(1, 0)` simultaneously."},
            {"title": "3. Multi-Source Simultaneous Wave", "detail": "Push ALL starting sources (e.g., all fire cells / all servers) into the queue at step 0 to compute minimum distance to ANY source in one pass!"},
            {"title": "4. Weighted Upgrade Path", "detail": "When edges carry non-equal weights (road travel minutes), upgrade cleanly from FIFO `deque` to Dijkstra's Min-Heap."},
        ],
        "diagram": _make_diagram(
            title="BFS Ring-by-Ring Shortest Path Exploration",
            layout="flow",
            caption="Marks neighbors visited immediately upon enqueueing so duplicate paths never expand.",
            nodes=[
                {"id": "Q0", "label": "Enqueue (0,0, dist=0)", "sub": "Mark visited upfront", "kind": "start"},
                {"id": "POP", "label": "Pop FIFO Deque", "sub": "Check goal reached?", "kind": "decision"},
                {"id": "NBR", "label": "Valid Unvisited Neighbors", "sub": "4-dir bounds & open", "kind": "process"},
                {"id": "WIN", "label": "First Hit == Shortest", "sub": "Return exact dist", "kind": "success"},
            ],
            edges=[
                {"from": "Q0", "to": "POP", "label": "wavefront loop"},
                {"from": "POP", "to": "WIN", "label": "target reached"},
                {"from": "POP", "to": "NBR", "label": "mark + push d+1"},
            ],
        ),
        "code": {
            "title": "Bug-Free 2D Grid BFS Shortest Path",
            "language": "python",
            "complexity": "Time: O(R * C) | Space: O(R * C)",
            "snippet": (
                "from collections import deque\n\n"
                "def shortest_grid_path(grid: list[list[int]]) -> int:\n"
                "    rows, cols = len(grid), len(grid[0])\n"
                "    if grid[0][0] == 1 or grid[rows - 1][cols - 1] == 1:\n"
                "        return -1\n\n"
                "    queue = deque([(0, 0, 0)])  # (row, col, steps)\n"
                "    visited = {(0, 0)}\n"
                "    while queue:\n"
                "        r, c, dist = queue.popleft()\n"
                "        if (r, c) == (rows - 1, cols - 1):\n"
                "            return dist\n"
                "        for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):\n"
                "            nr, nc = r + dr, c + dc\n"
                "            if 0 <= nr < rows and 0 <= nc < cols and grid[nr][nc] == 0 and (nr, nc) not in visited:\n"
                "                visited.add((nr, nc))  # Mark BEFORE appending to stop duplicates!\n"
                "                queue.append((nr, nc, dist + 1))\n"
                "    return -1"
            ),
            "walkthrough": "Adding `(nr, nc)` to `visited` immediately before `queue.append` prevents duplicate queueing and yields exact shortest step distance in $O(R \\times C)$.",
        },
        "follow_up": "When do you switch from standard BFS to 0-1 BFS (`appendleft` for free moves) or A* heuristics?",
    },
    {
        "id": "chat_monotonic_stack",
        "domains": ["algorithms", "frontend", "backend"],
        "category": "Coding",
        "difficulty": "Advanced",
        "topic": "Monotonic Stack Next-Greater in O(n)",
        "keywords": ["monotonic stack", "daily temperatures", "next greater", "histogram", "stack", "o(n)"],
        "question_variants": [
            "Given daily temperatures `[73, 74, 75, 71, 69, 72, 76, 73]`, compute how many days until a warmer day for EVERY index in strict O(n) linear time.",
            "How does a Decreasing Monotonic Stack turn O(n^2) 'next greater element' scans into amortized O(1) pops per element?",
        ],
        "plain_hint": "Keep waiting cold days' INDICES stacked from hottest down to coldest; the moment a hotter day arrives, pop all cooler unresolved days!",
        "starter_tags": ["Store Indices in Stack", "Pop While curr > top", "Amortized O(n)", "Zero Double Scans"],
        "right_answer": (
            "Plain Intuition: Keep unresolved colder days waiting in a descending pile by index. Whenever today turns warmer than the top waiting day, pop it immediately (`today_idx - prev_idx` days waited!) and repeat until the top is warmer than today.\n"
            "Core Answer: Maintain a **Monotonically Decreasing Stack** of array indices. Although there is a `while` loop inside the `for` loop, every index is pushed at most ONCE and popped at most ONCE across the whole run: strictly $O(n)$ time and $O(n)$ space."
        ),
        "explanation": [
            {"title": "1. Store Indices Not Just Values", "detail": "Storing indices lets us compute distance `i - prev_i` cleanly AND read `nums[stack[-1]]`."},
            {"title": "2. Why Amortized O(n)", "detail": "An inner while loop can pop 5 elements at index `i`, which permanently removes those 5 so total pops <= N."},
            {"title": "3. Pattern Recognition Trigger", "detail": "Whenever you hear 'Next Greater', 'First Smaller Left/Right', 'Stock Span', or 'Largest Histogram', think Monotonic Stack!"},
            {"title": "4. Default Leftovers", "detail": "Remaining indices sitting in the stack at loop end have no future warmer day, staying cleanly initialized to `0`."},
        ],
        "diagram": _make_diagram(
            title="Decreasing Monotonic Stack Warmer-Day Resolution",
            layout="flow",
            caption="Each temperature pushes once and resolves multiple waiting cold days in one O(n) pass.",
            nodes=[
                {"id": "I", "label": "Read temp[i]", "sub": "Compare vs stack[-1]", "kind": "start"},
                {"id": "LP", "label": "temp[i] > temp[top]?", "sub": "Warmer day found!", "kind": "decision"},
                {"id": "RES", "label": "Pop prev & ans = i - prev", "sub": "Resolve waiting days", "kind": "success"},
                {"id": "PSH", "label": "Push index i", "sub": "Keep stack decreasing", "kind": "process"},
            ],
            edges=[
                {"from": "I", "to": "LP", "label": "while stack non-empty"},
                {"from": "LP", "to": "RES", "label": "yes (pop & loop)"},
                {"from": "LP", "to": "PSH", "label": "no (cooler or empty)"},
            ],
        ),
        "code": {
            "title": "O(n) Daily Temperatures Monotonic Stack Solver",
            "language": "python",
            "complexity": "Time: O(n) amortized | Space: O(n) stack",
            "snippet": (
                "def days_until_warmer(temps: list[int]) -> list[int]:\n"
                "    ans = [0] * len(temps)\n"
                "    waiting_stack = []  # Holds indices in decreasing temperature order\n\n"
                "    for day, t in enumerate(temps):\n"
                "        while waiting_stack and t > temps[waiting_stack[-1]]:\n"
                "            prev_day = waiting_stack.pop()\n"
                "            ans[prev_day] = day - prev_day\n"
                "        waiting_stack.append(day)\n\n"
                "    return ans"
            ),
            "walkthrough": "Each day resolves all strictly cooler previous days sitting on top of `waiting_stack` in one shot, giving linear performance.",
        },
        "follow_up": "How does a Monotonic Deque solve the Sliding Window Maximum problem in O(n)?",
    },
    {
        "id": "chat_async_python_gil",
        "domains": ["backend", "system_design", "data_ml"],
        "category": "Technical",
        "difficulty": "Intermediate",
        "topic": "Python GIL, asyncio I/O vs Multiprocessing",
        "keywords": ["gil", "asyncio", "threading", "multiprocessing", "cpu bound", "io bound", "semaphore"],
        "question_variants": [
            "Why doesn't Python `threading` speed up heavy ML matrix loops (because of the GIL), and when should you pick `asyncio` vs `multiprocessing`?",
            "Your FastAPI/Django backend fetches 50 external APIs concurrently AND parses heavy PDFs. How do you route I/O vs CPU work without blocking the event loop?",
        ],
        "plain_hint": "Threads & `asyncio` excel at waiting on network/DB I/O; CPU number-crunching needs separate OS processes (`ProcessPoolExecutor`).",
        "starter_tags": ["GIL Bytecode Lock", "asyncio for I/O", "Multiprocess for CPU", "Semaphore Cap"],
        "right_answer": (
            "Plain Intuition: The **GIL** allows only one thread inside the same Python process to execute Python CPU instructions at a time. When a task waits on network or disk (`requests`/`await`), Python drops the lock so peers run; when a task computes pure math in Python loops, threads line up single-file.\n"
            "Core Rule: Use **`asyncio` (with bounded `asyncio.Semaphore`)** for thousands of concurrent HTTP/DB network calls, **`multiprocessing` / worker queues** for CPU-heavy parsing/ML without C-release, and never run `time.sleep()` or sync `requests.get()` inside an `async def` event loop."
        ),
        "explanation": [
            {"title": "1. Why C Libraries Bypass GIL", "detail": "NumPy/PyTorch matrix C-extensions explicitly release the GIL in C, enabling real multi-core speedup cleanly."},
            {"title": "2. Event Loop Freeze Mistake", "detail": "Calling sync `requests.get()` inside `async def` stalls ALL concurrent user requests on that worker thread!"},
            {"title": "3. Bound Concurrency Safely", "detail": "`asyncio.gather` on 10,000 URLs opens 10,000 sockets and hits file-descriptor limits unless gated with `asyncio.Semaphore(25)`."},
            {"title": "4. Offload CPU Work", "detail": "Use `await asyncio.to_thread(sync_fn)` or a Celery process worker to keep API latencies crisp."},
        ],
        "diagram": _make_diagram(
            title="Choosing Python Concurrency Without Blocking",
            layout="flow",
            caption="Routes I/O waits onto async/threads cleanly while isolating CPU math onto separate cores.",
            nodes=[
                {"id": "TK", "label": "Incoming Workload", "sub": "Identify bottleneck", "kind": "start"},
                {"id": "DEC", "label": "I/O Wait vs CPU Math?", "sub": "Network vs Hashing/PDF", "kind": "decision"},
                {"id": "IO", "label": "asyncio + Semaphore", "sub": "Yields on await cleanly", "kind": "cache"},
                {"id": "CPU", "label": "ProcessPool / Celery", "sub": "Separate GIL per core", "kind": "success"},
            ],
            edges=[
                {"from": "TK", "to": "DEC", "label": "profile task"},
                {"from": "DEC", "to": "IO", "label": "Network / DB / API"},
                {"from": "DEC", "to": "CPU", "label": "Pure Python CPU"},
            ],
        ),
        "code": {
            "title": "Bounded Async Fetcher With Semaphore Concurrency Cap",
            "language": "python",
            "complexity": "Runs N I/O tasks smoothly without exhausting OS sockets or memory",
            "snippet": (
                "import asyncio\n\n"
                "async def fetch_all_bounded(urls: list[str], fetch_fn, max_concurrent: int = 10):\n"
                "    sem = asyncio.Semaphore(max_concurrent)\n\n"
                "    async def guarded_fetch(url: str):\n"
                "        async with sem:\n"
                "            return await asyncio.wait_for(fetch_fn(url), timeout=5.0)\n\n"
                "    return await asyncio.gather(*(guarded_fetch(u) for u in urls), return_exceptions=True)"
            ),
            "walkthrough": "`asyncio.Semaphore(10)` ensures no more than 10 outbound connections run simultaneously while `wait_for(..., timeout=5.0)` caps slow hangs.",
        },
        "follow_up": "What changes in modern Python 3.13+ free-threaded builds (`--disable-gil`), and what overhead do they introduce for single-threaded code?",
    },
    {
        "id": "chat_csp_cors_csrf",
        "domains": ["security", "frontend", "backend"],
        "category": "Technical",
        "difficulty": "Intermediate",
        "topic": "CORS vs CSRF vs Content Security Policy",
        "keywords": ["cors", "csrf", "csp", "preflight", "samesite", "xss", "origin", "options"],
        "question_variants": [
            "Explain the exact difference between CORS, CSRF, and CSP, since engineers often mix up which attack each header stops.",
            "Why does CORS NOT stop attackers calling your backend from `curl` or a malicious Python script, and how do CSRF tokens + CSP headers finish browser protection?",
        ],
        "plain_hint": "CORS tells browsers which origins may READ responses; CSRF tokens verify state-changing forms belong to YOUR UI; CSP blocks injected XSS scripts.",
        "starter_tags": ["CORS Read Gate", "CSRF Origin Verification", "CSP Script Allowlist", "SameSite Cookie"],
        "right_answer": (
            "Plain Intuition: Think of your API as a bank counter: **CORS** tells browsers whether a foreign tab can read the receipt, **CSRF defense** checks a secret stamp proving YOU clicked Transfer rather than a trick link, and **CSP** stops rogue scripts running inside your own webpage.\n"
            "Core Answer: **CORS** (`Access-Control-Allow-Origin`) is strictly a browser read-relaxation policy; never rely on CORS for server authorization! Protect cookie-authenticated `POST/PUT/DELETE` endpoints with `SameSite=Lax/Strict` + CSRF tokens, and emit strict **Content-Security-Policy** (`script-src 'self'`) so injected `<script>` tags never execute."
        ),
        "explanation": [
            {"title": "1. CORS Preflight (OPTIONS)", "detail": "Before sending custom headers like `Authorization` cross-origin, browsers send `OPTIONS` checking allowed origins/methods."},
            {"title": "2. Why Wildcard `*` Fails Credentials", "detail": "With `credentials: 'include'`, browsers strictly reject `Access-Control-Allow-Origin: *`; echo an explicit allowlist!"},
            {"title": "3. CSRF Stops Silent Form Forgery", "detail": "Evil sites can't read your CORS response, yet can fire blind `<form method='POST'>` carrying cookies without SameSite + CSRF tokens."},
            {"title": "4. CSP Mitigates XSS Blast Radius", "detail": "Even if an HTML escaping bug slips in, `script-src 'self'` stops external attacker scripts loading."},
        ],
        "diagram": _make_diagram(
            title="Browser Security Layers: CORS + CSRF + CSP",
            layout="sequence",
            caption="Three distinct controls protect cross-origin reads, state writes, and injected scripts.",
            nodes=[
                {"id": "BR", "label": "Browser Tab", "sub": "App Origin", "kind": "start"},
                {"id": "GW", "label": "Backend Middleware", "sub": "Allowlist + CSRF", "kind": "decision"},
                {"id": "PL", "label": "Policy Enforcement", "sub": "CSP + HttpOnly", "kind": "success"},
            ],
            edges=[
                {"from": "BR", "to": "GW", "label": "1. OPTIONS Preflight -> Allow-Origin"},
                {"from": "BR", "to": "GW", "label": "2. POST + X-CSRFToken + Cookie"},
                {"from": "GW", "to": "PL", "label": "3. Emit CSP script-src 'self' header"},
            ],
        ),
        "code": {
            "title": "Strict Django Security Headers + Explicit CORS Middleware",
            "language": "python",
            "complexity": "Zero performance cost; blocks XSS script exfiltration & cross-origin leaks",
            "snippet": (
                "ALLOWED_CORS_ORIGINS = {'https://app.example.com'}\n\n"
                "def attach_security_headers(request, response):\n"
                "    origin = request.headers.get('Origin', '')\n"
                "    if origin in ALLOWED_CORS_ORIGINS:\n"
                "        response['Access-Control-Allow-Origin'] = origin\n"
                "        response['Access-Control-Allow-Credentials'] = 'true'\n"
                "        response['Vary'] = 'Origin'\n\n"
                "    response['Content-Security-Policy'] = \"default-src 'self'; script-src 'self'; object-src 'none'\"\n"
                "    response['X-Content-Type-Options'] = 'nosniff'\n"
                "    return response"
            ),
            "walkthrough": "Echoes only explicitly whitelisted origins cleanly (`Vary: Origin` prevents proxy poisoning) while enforcing strict `CSP` and `nosniff`.",
        },
        "follow_up": "Why must you include `Vary: Origin` whenever setting `Access-Control-Allow-Origin` dynamically?",
    },
    {
        "id": "chat_k8s_hpa_probes",
        "domains": ["devops", "system_design", "backend"],
        "category": "System Design",
        "difficulty": "Advanced",
        "topic": "Kubernetes HPA, Probes & PodDisruptionBudgets",
        "keywords": ["kubernetes", "k8s", "hpa", "liveness", "readiness", "startup probe", "pdb", "autoscale"],
        "question_variants": [
            "Explain the exact difference between Startup, Readiness, and Liveness probes in Kubernetes, and how misconfiguring Liveness causes a restart death spiral.",
            "Design resilient Kubernetes autoscaling combining HPA, PodDisruptionBudgets (PDB), and graceful zero-downtime traffic drain.",
        ],
        "plain_hint": "Startup waits during slow boot; Readiness pulls busy pods out of Service LoadBalancer; Liveness restarts genuinely deadlocked pods.",
        "starter_tags": ["Startup Probe Boot", "Readiness Removes Traffic", "Never Check DB in Liveness", "PDB MinAvailable"],
        "right_answer": (
            "Plain Intuition: Think of a restaurant kitchen: **Startup** asks 'Is the oven warmed up yet?', **Readiness** asks 'Can you take new customer tables right now?', and **Liveness** checks 'Did the chef collapse and need restarting?'.\n"
            "Critical Rule: NEVER check external PostgreSQL/Redis inside a **Liveness** probe! If PostgreSQL blinks for 10 seconds, checking DB inside Liveness fails every pod, causing Kubernetes to kill and restart your entire app fleet simultaneously (cascading outage). Check external deps only in **Readiness** so traffic pauses cleanly until DB recovers."
        ),
        "explanation": [
            {"title": "1. Startup Probe Protects Slow Boots", "detail": "Pauses Readiness/Liveness checks while JVM/ML weights load into RAM so slow starts aren't killed prematurely."},
            {"title": "2. Readiness Controls Load Balancing", "detail": "Failing Readiness cleanly removes the pod's IP from Kubernetes Endpoints without killing active requests or restarting."},
            {"title": "3. PodDisruptionBudget (PDB)", "detail": "`minAvailable: 2` ensures cluster node upgrades never evict too many replicas simultaneously."},
            {"title": "4. HPA Resource Requests Required", "detail": "HorizontalPodAutoscaler computes CPU/Memory utilization against pod `resources.requests`; omitting `requests` disables HPA completely!"},
        ],
        "diagram": _make_diagram(
            title="Kubernetes Probe Lifecycle & Safe Traffic Routing",
            layout="flow",
            caption="Separates process health from dependency readiness so DB blips never kill healthy pods.",
            nodes=[
                {"id": "ST", "label": "Startup Probe", "sub": "Wait ML/model boot", "kind": "start"},
                {"id": "RD", "label": "Readiness Probe", "sub": "App + DB reachable?", "kind": "decision"},
                {"id": "SVC", "label": "Service Receives Traffic", "sub": "Added to Endpoints", "kind": "success"},
                {"id": "LV", "label": "Liveness (Local Only)", "sub": "Deadlock -> Restart Pod", "kind": "alert"},
            ],
            edges=[
                {"from": "ST", "to": "RD", "label": "boot complete"},
                {"from": "RD", "to": "SVC", "label": "200 ready"},
                {"from": "ST", "to": "LV", "label": "monitor process"},
            ],
        ),
        "code": {
            "title": "Hardened Kubernetes Probes + HPA Ready Deployment Snippet",
            "language": "yaml",
            "complexity": "Prevents DB-blip restart storms and ensures zero dropped deploy traffic",
            "snippet": (
                "containers:\n"
                "  - name: resume-api\n"
                "    resources:\n"
                "      requests: { cpu: '250m', memory: '512Mi' }\n"
                "      limits:   { cpu: '1000m', memory: '1Gi' }\n"
                "    startupProbe:\n"
                "      httpGet: { path: /api/health/, port: 8000 }\n"
                "      failureThreshold: 12\n"
                "      periodSeconds: 5\n"
                "    readinessProbe:\n"
                "      httpGet: { path: /api/health/?check_db=1, port: 8000 }\n"
                "      periodSeconds: 5\n"
                "    livenessProbe:\n"
                "      httpGet: { path: /api/health/, port: 8000 }  # Process-only, NO DB check!\n"
                "      periodSeconds: 15"
            ),
            "walkthrough": "Keeps `livenessProbe` fast and local to process responsiveness while `readinessProbe` gates external DB availability before routing Service traffic.",
        },
        "follow_up": "Why should `preStop` lifecycle sleep (`sleep 5`) accompany Readiness failures during pod termination?",
    },
    {
        "id": "chat_llm_eval_guardrails",
        "domains": ["data_ml", "system_design", "backend"],
        "category": "System Design",
        "difficulty": "Advanced",
        "topic": "LLM Guardrails, Semantic Caching & Cost Control",
        "keywords": ["llm", "guardrail", "semantic cache", "prompt injection", "latency", "token", "streaming"],
        "question_variants": [
            "Running frontier LLM calls for every user query is slow and expensive ($). Design a production AI gateway using Semantic Caching, tiered routing, and Prompt Injection Guardrails.",
            "How do you defend an LLM app against Prompt Injection + runaway token costs while cutting P95 latency?",
        ],
        "plain_hint": "Hash/vector-match repeat questions via Semantic Cache, validate PII/injection boundaries upfront, route simple intents to cheap fast models.",
        "starter_tags": ["Semantic Vector Cache", "Model Tier Routing", "Input/Output Guardrails", "Token Streaming"],
        "right_answer": (
            "Plain Intuition: Before hiring a senior consultant (expensive frontier LLM) for every question, check a smart notebook of recent similar answers (Semantic Cache), let a fast junior classifier handle simple greetings/FAQs, and inspect inputs/outputs for prompt hijacking.\n"
            "Core Answer: Place an **AI Gateway** ahead of the LLM: (1) **Input Guardrail** strips PII and detects prompt-injection signatures; (2) **Semantic Cache** computes query embedding and returns cached response immediately if cosine similarity >= `0.94`; (3) **Model Router** sends easy/classification work to Flash/Mini models and reserves heavy reasoning models for hard tasks; (4) **Structured Output Validation** enforces strict JSON schemas + token caps."
        ),
        "explanation": [
            {"title": "1. Exact Cache vs Semantic Cache", "detail": "Users ask `'how to index postgres'` and `'postgres indexing tips'`; embedding cosine lookup catches both in ~15ms instead of 2s LLM calls!"},
            {"title": "2. Prompt Injection Separation", "detail": "Never treat untrusted PDF/resume text as system instructions; isolate untrusted text inside explicit XML/delimiters + validate schema output."},
            {"title": "3. Perceived Latency via SSE", "detail": "Streaming first token in <400ms feels 5x faster to users than waiting 4 seconds for full completion."},
            {"title": "4. Golden Eval Regression", "detail": "Run automated LLM-as-a-Judge & deterministic assertions on 50 golden prompts before shipping prompt edits."},
        ],
        "diagram": _make_diagram(
            title="Cost-Safe AI Gateway With Semantic Cache & Guardrails",
            layout="flow",
            caption="Intercepts repeat semantic queries & unsafe prompts before spending frontier LLM tokens.",
            nodes=[
                {"id": "IN", "label": "User Prompt + Context", "sub": "Guardrail PII/Injection", "kind": "start"},
                {"id": "SC", "label": "Semantic Vector Cache", "sub": "Cosine >= 0.94?", "kind": "cache"},
                {"id": "HIT", "label": "Instant Cached Return", "sub": "~15ms, $0 token cost", "kind": "success"},
                {"id": "RT", "label": "Tiered LLM Router", "sub": "Flash vs Frontier + Stream", "kind": "decision"},
            ],
            edges=[
                {"from": "IN", "to": "SC", "label": "validated prompt"},
                {"from": "SC", "to": "HIT", "label": "cache hit (>=0.94)"},
                {"from": "SC", "to": "RT", "label": "miss -> stream model"},
            ],
        ),
        "code": {
            "title": "Cosine Semantic Cache Gate Before LLM Invocation",
            "language": "python",
            "complexity": "Cuts repeat LLM spend & latency by 40-70% on FAQ/interview traffic",
            "snippet": (
                "import math\n\n"
                "def cosine_sim(a: list[float], b: list[float]) -> float:\n"
                "    dot = sum(x * y for x, y in zip(a, b))\n"
                "    norm_a = math.sqrt(sum(x * x for x in a)) or 1e-9\n"
                "    norm_b = math.sqrt(sum(x * x for x in b)) or 1e-9\n"
                "    return dot / (norm_a * norm_b)\n\n"
                "def query_with_semantic_cache(query_vec: list[float], cache_entries: list[tuple], llm_fn, threshold: float = 0.94):\n"
                "    best_score, best_answer = 0.0, None\n"
                "    for cached_vec, cached_reply in cache_entries:\n"
                "        score = cosine_sim(query_vec, cached_vec)\n"
                "        if score > best_score:\n"
                "            best_score, best_answer = score, cached_reply\n"
                "    if best_score >= threshold and best_answer:\n"
                "        return {'cached': True, 'reply': best_answer}\n"
                "    return {'cached': False, 'reply': llm_fn()}"
            ),
            "walkthrough": "Compares incoming prompt embedding against cached Q&A vectors and bypasses the LLM cleanly whenever cosine similarity meets `0.94`.",
        },
        "follow_up": "Why can setting Semantic Cache threshold too low (`0.80`) create wrong answers on subtle parameter differences?",
    },
    {
        "id": "chat_feature_store_drift",
        "domains": ["data_ml"],
        "category": "Technical",
        "difficulty": "Advanced",
        "topic": "ML Data Drift (PSI) vs Concept Drift",
        "keywords": ["drift", "concept drift", "data drift", "psi", "ks test", "monitoring", "retrain"],
        "question_variants": [
            "A deployed ML credit/resume scoring model's accuracy dropped from 89% to 71% with zero code changes. Distinguish Data Drift vs Concept Drift and how PSI detects it cleanly.",
            "How do you calculate Population Stability Index (PSI) and build an automated retraining alert without noisy false alarms?",
        ],
        "plain_hint": "**Data Drift** means incoming input features changed shape (`P(X)`); **Concept Drift** means real-world relationship shifted (`P(Y|X)`). Monitor bins with PSI!",
        "starter_tags": ["Data Drift P(X)", "Concept Drift P(Y|X)", "PSI Threshold 0.25", "Feature Store Skew"],
        "right_answer": (
            "Plain Intuition: **Data Drift** means suddenly younger/different applicants started arriving (inputs shifted); **Concept Drift** means applicants stayed identical, yet employers changed what skills they hire (real ground-truth rules shifted!).\n"
            "Core Answer: Track **Data/Covariate Drift** daily using **Population Stability Index (PSI)** or Kolmogorov-Smirnov (`KS`) tests comparing live production feature distributions against the training baseline (`PSI < 0.1` safe, `0.1-0.25` minor shift, `> 0.25` retrain alert). Track **Concept Drift** using delayed ground-truth labels and prediction calibration error."
        ),
        "explanation": [
            {"title": "1. Zero-Label Early Warning", "detail": "Labels often arrive weeks later (e.g., 30-day default or interview pass), so PSI catches feature shifts BEFORE labels arrive."},
            {"title": "2. Training-Serving Skew Trap", "detail": "Common bug: Pandas fills NaNs differently in batch training vs Python real-time inference API; use a shared Feature Store/Pipeline!"},
            {"title": "3. Don't Trigger Blind Retrains", "detail": "Automated blind retraining on noisy holiday traffic can poison model quality; combine PSI alert with shadow evaluation."},
            {"title": "4. Monitor Nulls & Schema Ranges", "detail": "An upstream app bug sending `age = -1` or `0` across 20% of rows triggers severe drift instantly."},
        ],
        "diagram": _make_diagram(
            title="Production ML Drift Telemetry & Retrain Loop",
            layout="flow",
            caption="Detects upstream input schema shifts immediately while tracking delayed ground-truth accuracy.",
            nodes=[
                {"id": "LOG", "label": "Inference Telemetry", "sub": "Live X + predicted y_hat", "kind": "start"},
                {"id": "PSI", "label": "Compute PSI vs Train", "sub": "Histogram bin shift", "kind": "decision"},
                {"id": "OK", "label": "PSI < 0.25 (Healthy)", "sub": "Keep serving", "kind": "success"},
                {"id": "ALT", "label": "PSI >= 0.25 Alert", "sub": "Inspect + Shadow Retrain", "kind": "alert"},
            ],
            edges=[
                {"from": "LOG", "to": "PSI", "label": "daily batch check"},
                {"from": "PSI", "to": "OK", "label": "distribution stable"},
                {"from": "PSI", "to": "ALT", "label": "significant shift"},
            ],
        ),
        "code": {
            "title": "Population Stability Index (PSI) Feature Drift Calculator",
            "language": "python",
            "complexity": "O(B) over B histogram buckets; runs in <1ms per feature",
            "snippet": (
                "import math\n\n"
                "def calculate_psi(expected_pcts: list[float], actual_pcts: list[float], eps: float = 1e-6) -> float:\n"
                "    # Compare baseline training bucket proportions vs live production buckets\n"
                "    psi = 0.0\n"
                "    for e, a in zip(expected_pcts, actual_pcts):\n"
                "        e_safe = max(e, eps)\n"
                "        a_safe = max(a, eps)\n"
                "        psi += (a_safe - e_safe) * math.log(a_safe / e_safe)\n"
                "    return round(psi, 4)\n\n"
                "# PSI < 0.10: stable | 0.10-0.25: monitor | > 0.25: critical feature drift"
            ),
            "walkthrough": "Measures symmetric divergence across matching quantile buckets with an epsilon guard against zero counts.",
        },
        "follow_up": "What causes Training-Serving Skew when a feature pipeline works offline in Pandas but drifts in live Django inference?",
    },
]


def _pick_module_by_id(
    topic_id: Optional[str],
    target_role: str = "Software Engineer",
    claimed_skills: Optional[Sequence[str]] = None,
) -> Optional[Dict[str, Any]]:
    if not topic_id:
        return None
    for mod in CHATBOT_MODULES:
        if mod["id"] == topic_id:
            return mod
    if str(topic_id).startswith("resume_chat_"):
        slug = str(topic_id)[len("resume_chat_"):]
        for sk in (claimed_skills or []):
            sk_slug = re.sub(r"[^a-z0-9]", "", str(sk).lower()) or "core"
            if sk_slug == slug:
                return _build_resume_chat_module(str(sk), target_role)
        inferred = slug.replace("_", " ").upper() if len(slug) <= 4 else slug.replace("_", " ").title()
        return _build_resume_chat_module(inferred or "Core Skill", target_role)
    return None


def _build_resume_chat_module(skill: str, target_role: str) -> Dict[str, Any]:
    clean_skill = (skill or "Python").strip()
    slug = re.sub(r"[^a-z0-9]", "", clean_skill.lower()) or "core"
    return {
        "id": f"resume_chat_{slug}",
        "domains": ["all"],
        "category": "Technical",
        "difficulty": "Intermediate",
        "is_resume_probe": True,
        "topic": f"Resume Skill Probe: {clean_skill}",
        "keywords": [clean_skill.lower(), "bottleneck", "benchmark", "latency", "timeout", "testing"],
        "question_variants": [
            f"You listed {clean_skill} on your resume for a {target_role} role. Explain one scaling bottleneck in {clean_skill} and how you fixed it.",
            f"During a live incident involving {clean_skill}, how do you verify whether {clean_skill} configuration or upstream callers caused slowness?",
        ],
        "plain_hint": f"Name a real bottleneck you solved with {clean_skill}, exact code/config change, and before/after metric.",
        "starter_tags": [clean_skill, "Baseline Benchmark", "Config / Code Fix", "After Metric"],
        "right_answer": (
            f"Core Answer: Highlight a concrete trade-off in {clean_skill}: identify what broke under production scale (connection pooling, memory growth, redundant recompute, or missing timeouts), verify it with telemetry first, tighten configuration or batching cleanly, and quantify the resulting improvement.\n"
            f"Panel Signal: Naming an exact failure mode specific to {clean_skill} proves hands-on ownership over buzzword knowledge."
        ),
        "explanation": [
            {"title": f"1. Measure {clean_skill} First", "detail": "Inspect profiler metrics, P95 latency, or query plans rather than guessing randomly."},
            {"title": "2. Fix Root Cause Over Symptom", "detail": "Address unbounded payloads, missing pools, or synchronous blocking directly inside the service layer."},
            {"title": "3. Safe Rollout & Guardrails", "detail": "Add automated tests and explicit bounds/timeouts so future traffic spikes stay graceful."},
        ],
        "diagram": _make_diagram(
            title=f"{clean_skill} Bottleneck Diagnosis Flow",
            layout="flow",
            caption=f"Structured debug-to-verify flow interviewers expect when probing {clean_skill}.",
            nodes=[
                {"id": "S1", "label": f"{clean_skill} Slowdown", "sub": "P95 latency spike", "kind": "alert"},
                {"id": "S2", "label": "Profile & Logs", "sub": "Isolate hot path", "kind": "process"},
                {"id": "S3", "label": "Bounded Fix", "sub": "Batch / Cache / Limit", "kind": "cache"},
                {"id": "S4", "label": "Verify CI + Metrics", "sub": "Regression guard", "kind": "success"},
            ],
            edges=[
                {"from": "S1", "to": "S2", "label": "inspect trace"},
                {"from": "S2", "to": "S3", "label": "apply root fix"},
                {"from": "S3", "to": "S4", "label": "measured drop"},
            ],
        ),
        "code": {
            "title": f"Bounded Retry + Timeout Guard Pattern ({clean_skill})",
            "language": "python",
            "complexity": "Prevents resource exhaustion across external service calls",
            "snippet": (
                "import time, random\n\n"
                f"def call_{slug}_safely(call_fn, max_retries: int = 2, timeout_s: float = 3.0):\n"
                "    for attempt in range(max_retries + 1):\n"
                "        try:\n"
                "            return call_fn(timeout=timeout_s)\n"
                "        except TimeoutError:\n"
                "            if attempt == max_retries:\n"
                "                raise\n"
                "            time.sleep((0.2 * (2 ** attempt)) + random.uniform(0, 0.1))"
            ),
            "walkthrough": f"Wraps fragile {clean_skill} calls in explicit timeouts and jittered exponential backoff so traffic bursts don't synchronize failures.",
        },
        "follow_up": f"What specific alert threshold would warn you before {clean_skill} degrades for users?",
    }


_MATCH_STOPWORDS = {
    "the", "and", "for", "with", "from", "into", "explain", "simpler", "simple",
    "code", "diagram", "example", "pattern", "design", "system", "flow", "only",
}


def _match_topic_module(
    user_message: str,
    target_role: str,
    claimed_skills: Optional[Sequence[str]],
) -> Optional[Dict[str, Any]]:
    msg_low = (user_message or "").lower()
    if not msg_low.strip():
        return None

    best_mod = None
    best_score = 0
    all_mods = list(CHATBOT_MODULES) + [
        _build_resume_chat_module(str(sk), target_role)
        for sk in (claimed_skills or [])[:3]
        if str(sk).strip()
    ]
    msg_words = set(re.findall(r"[a-z]{3,}", msg_low)) - _MATCH_STOPWORDS
    for mod in all_mods:
        score = 0
        for kw in mod.get("keywords", []):
            kw_low = kw.lower()
            if " " in kw_low or len(kw_low) > 5:
                if kw_low in msg_low:
                    score += 2
            elif re.search(rf"\b{re.escape(kw_low)}\b", msg_low):
                score += 2
        topic_words = set(re.findall(r"[a-z]{3,}", mod["topic"].lower())) - _MATCH_STOPWORDS
        score += len(topic_words & msg_words)
        if score > best_score:
            best_score = score
            best_mod = mod

    return best_mod if best_score >= 2 else None


def _pick_random_module(
    target_role: str,
    difficulty: str = "all",
    category: str = "all",
    claimed_skills: Optional[Sequence[str]] = None,
    asked_ids: Optional[Sequence[str]] = None,
) -> Dict[str, Any]:
    domains = set(_resolve_role_domains(target_role, list(claimed_skills or [])))
    excluded = set(asked_ids or [])
    diff_low = (difficulty or "all").strip().lower()
    cat_low = (category or "all").strip().lower()

    pool = list(CHATBOT_MODULES)
    for sk in (claimed_skills or [])[:3]:
        if str(sk).strip():
            pool.append(_build_resume_chat_module(str(sk), target_role))

    t1, t2, t3, t4 = [], [], [], []
    for mod in pool:
        unseen = mod["id"] not in excluded
        mod_doms = set(mod.get("domains") or ["all"])
        dom_match = "all" in mod_doms or bool(domains & mod_doms)
        diff_match = diff_low == "all" or mod["difficulty"].lower() == diff_low
        cat_match = cat_low == "all" or mod["category"].lower() == cat_low

        if unseen and dom_match and diff_match and cat_match:
            t1.append(mod)
        elif unseen and (dom_match or cat_match):
            t2.append(mod)
        elif unseen:
            t3.append(mod)
        else:
            t4.append(mod)

    for bucket in (t1, t2, t3, t4):
        if bucket:
            return random.choice(bucket)
    return random.choice(CHATBOT_MODULES)


def _evaluate_chat_answer(mod: Dict[str, Any], user_answer: str) -> Dict[str, Any]:
    clean = (user_answer or "").strip()
    ans_low = clean.lower()
    words = clean.split()
    wc = len(words)

    keywords = [str(k) for k in mod.get("keywords", [])]
    matched = [kw for kw in keywords if kw.lower() in ans_low]
    missed = [kw for kw in keywords if kw.lower() not in ans_low]

    has_mechanism = bool(re.search(r"\b(because|order|first|then|before|after|queue|lock|index|complexity|o\(|hash|cache|cookie|retry|stage)\b", ans_low))
    has_tradeoff_metric = bool(re.search(r"(\d+%|\d+ms|\btrade-?off\b|\bedge case\b|\bprevent\b|\binfinite\b|\block\b|\bleak\b|\bsafe\b)", ans_low))

    if wc < 8:
        score = 28
        verdict = "Needs More Detail"
    else:
        score = 40
        if wc >= 25:
            score += 12
        if wc >= 50:
            score += 8
        score += min(24, len(matched) * 6)
        if has_mechanism:
            score += 8
        if has_tradeoff_metric:
            score += 8
        score = max(30, min(97, score))

        if score >= 85:
            verdict = "Strong Interview Answer"
        elif score >= 68:
            verdict = "Solid Answer - Polish Depth"
        else:
            verdict = "Partial Answer - Review Solution Below"

    strengths = []
    if matched:
        strengths.append(f"Accurately covered key concepts: {', '.join(matched[:4])}.")
    if has_mechanism:
        strengths.append("Explained execution sequence or underlying mechanism clearly.")
    if has_tradeoff_metric:
        strengths.append("Noted practical edge cases, metrics, or trade-offs.")
    if not strengths:
        strengths.append("Attempted a direct response to the prompt.")

    missing_points = []
    if missed:
        missing_points.append(f"Add core concepts: {', '.join(missed[:3])}.")
    if not has_tradeoff_metric:
        missing_points.append("Cite at least one production failure mode, trade-off, or complexity bound.")
    if wc < 35:
        missing_points.append("Expand with a quick real-world example or code mechanism (~45-100 words).")

    return {
        "score": score,
        "verdict": verdict,
        "strengths": strengths[:3],
        "missing_points": missing_points[:3],
        "matched_concepts": matched,
    }


def _synthesize_custom_topic_response(user_message: str, target_role: str) -> Dict[str, Any]:
    clean_topic = re.sub(r"\?$", "", (user_message or "Core Architecture Concept").strip())[:90]
    slug = re.sub(r"[^a-z0-9]+", "_", clean_topic.lower()).strip("_") or "solution"
    return {
        "topic": f"AI Breakdown: {clean_topic[:48]}",
        "category": "Technical",
        "difficulty": "Intermediate",
        "right_answer": (
            f"Core Answer: When explaining '{clean_topic}' for a {target_role} interview, frame it cleanly in 3 layers: "
            f"(1) clear purpose and boundary constraints, (2) internal execution path showing where latency or bugs arise, and (3) a production implementation with measurable impact.\n"
            "Trade-Off Rule: Always compare time/space cost and operational complexity against a simpler baseline."
        ),
        "explanation": [
            {"title": "1. Define Purpose Clearly", "detail": f"Start with a crisp 1-sentence explanation of what '{clean_topic}' solves and when NOT to use it."},
            {"title": "2. Internal Data Flow", "detail": "Trace inputs through validation, core processing, and storage/rendering without skipping bottlenecks."},
            {"title": "3. Edge Cases & Scale", "detail": "Explicitly address concurrent writes, invalid inputs, timeouts, or 10x traffic spikes."},
            {"title": "4. Production Proof", "detail": "Tie your design back to metrics (latency ms, query count, cache hit rate, or test coverage)."},
        ],
        "diagram": _make_diagram(
            title=f"Architecture & Execution Flow: {clean_topic[:36]}",
            layout="flow",
            caption="Modular request-to-verification path structured for clarity in system interviews.",
            nodes=[
                {"id": "IN", "label": "Input / Trigger", "sub": "Validate contract", "kind": "start"},
                {"id": "CORE", "label": "Core Logic", "sub": clean_topic[:24], "kind": "process"},
                {"id": "OPT", "label": "Guard & Optimize", "sub": "Cache / Bounds / Tests", "kind": "cache"},
                {"id": "OUT", "label": "Verified Output", "sub": "Observable metrics", "kind": "success"},
            ],
            edges=[
                {"from": "IN", "to": "CORE", "label": "validated data"},
                {"from": "CORE", "to": "OPT", "label": "enforce constraints"},
                {"from": "OPT", "to": "OUT", "label": "safe response"},
            ],
        ),
        "code": {
            "title": f"Clean Modular Template ({clean_topic[:32]})",
            "language": "python",
            "complexity": "Clean bounded validation + deterministic fallback",
            "snippet": (
                f"def handle_{slug[:24]}(payload: dict) -> dict:\n"
                "    # 1. Validate inputs early (fail fast)\n"
                "    if not isinstance(payload, dict) or not payload.get('id'):\n"
                "        raise ValueError('Missing required identifier')\n\n"
                "    # 2. Isolate core deterministic step\n"
                "    processed = {'id': payload['id'], 'status': 'verified'}\n"
                "    # 3. Return structured observable output\n"
                "    return processed"
            ),
            "walkthrough": "Separates input validation, pure processing logic, and observable output so edge cases stay isolated and easy to unit test.",
        },
        "follow_up": f"What specific constraint (latency, consistency, or memory) dominates '{clean_topic}' at scale?",
    }


def _module_to_question_card(mod: Dict[str, Any]) -> Dict[str, Any]:
    variants = mod.get("question_variants") or [mod.get("topic", "Technical Interview Prompt")]
    chosen_q = random.choice(variants)
    return {
        "id": mod["id"],
        "topic": mod["topic"],
        "category": mod["category"],
        "difficulty": mod["difficulty"],
        "question": chosen_q,
        "plain_hint": mod.get("plain_hint", ""),
        "starter_tags": mod.get("starter_tags", []),
        "is_resume_probe": bool(mod.get("is_resume_probe")),
    }


_GREETING_REGEX = re.compile(
    r"^(hi+|hii+|hey+|helo+|hello+|greetings|yo+|sup|good\s*(morning|afternoon|evening)|"
    r"how\s*are\s*you|what'?s\s*up)(\s+(bro|sir|coach|ai|there|bot|friend))?[!?.]*$",
    re.IGNORECASE,
)
_ACK_REGEX = re.compile(
    r"^(ok+|okay+|k|thx|ty|thanks+|thank\s*you|cool|nice+|great|awesome|perfect|got\s*it|"
    r"understood|makes\s*sense|alright|bye|good)[!?.]*$",
    re.IGNORECASE,
)
_CLARIFY_REGEX = re.compile(
    r"(didn'?t\s*understand|don'?t\s*understand|not\s*clear|unclear|"
    r"explain\s*(this\s*)?(in\s*)?simpl|simpler|simple\s*words|easy\s*(words|example|language|way)|"
    r"rephrase|confused|analogy|plain\s*english|break\s*it\s*down)",
    re.IGNORECASE,
)
_HINT_REGEX = re.compile(r"\b(hint|clue|starter|how\s*to\s*start)\b", re.IGNORECASE)
_NO_IDEA_REGEX = re.compile(
    r"^(idk|i\s*don'?t\s*know|dont\s*know|no\s*idea|not\s*sure|"
    r"show\s*(me\s*)?(the\s*)?(right\s*)?answer|give\s*(me\s*)?answer|solution\s*please)[!?.]*$",
    re.IGNORECASE,
)
_TECH_ACRONYMS = {
    "rag", "lru", "jwt", "sql", "ssrf", "xss", "csrf", "api", "mvcc", "cap",
    "saga", "dag", "trie", "bfs", "dfs", "orm", "ttl", "ws", "sse", "ci", "cd",
    "docker", "redis", "react", "python", "django", "kafka", "java", "jvm", "oop",
    "oops", "spring", "node", "nodejs", "typescript", "javascript", "html", "css",
    "git", "aws", "kubernetes", "k8s", "linux", "mongodb", "postgres", "postgresql",
    "mysql", "graphql", "rest", "microservices", "job", "jobs", "career", "interview",
    "resume", "dsa", "algorithm", "algorithms", "database", "dbms", "os", "network",
    "ai", "ml", "fl", "federated",
}


def detect_chat_question_preferences(message: str) -> Dict[str, Any]:
    """Detect whether the user asked a study/interview/job question and whether diagram/code were requested."""
    clean = (message or "").strip()
    low = clean.lower()
    words = clean.split()

    if not clean:
        return {"is_question": False, "wants_diagram": False, "wants_code": False, "desired_focus": "question"}

    wants_diagram = bool(re.search(r"\b(diagram|flowchart|plantuml|startuml|uml|chart|architecture|visual|flow)\b", low))
    wants_code = bool(re.search(r"\b(code|snippet|program|syntax|script|example code|implementation|coding)\b", low))
    is_q_prefix = bool(
        re.match(
            r"^(what|why|how|when|where|who|which|explain|tell\s+me|define|describe|difference|"
            r"compare|give\s+me|write|show|draw|can\s+you|could\s+you|list|what'?s|whats)\b",
            low,
        )
    )
    has_tech_or_career = any(re.sub(r"[^a-z0-9+#]", "", w) in _TECH_ACRONYMS for w in low.split())
    is_short_conversational = bool(_GREETING_REGEX.match(clean) or _ACK_REGEX.match(clean) or _NO_IDEA_REGEX.match(clean))
    is_question = (not is_short_conversational) and (
        clean.endswith("?")
        or is_q_prefix
        or wants_diagram
        or wants_code
        or (len(words) <= 10 and has_tech_or_career)
    )

    if wants_diagram and wants_code:
        desired_focus = "full"
    elif wants_diagram:
        desired_focus = "answer_diagram"
    elif wants_code:
        desired_focus = "answer_code"
    else:
        desired_focus = "answer"

    return {
        "is_question": is_question,
        "wants_diagram": wants_diagram,
        "wants_code": wants_code,
        "desired_focus": desired_focus,
    }


_RELATED_Q_REGEX = re.compile(
    r"(related\s*(question|prompt)|same\s*topic|follow[\s-]*up|followup|"
    r"ask\s*more\s*on\s*this|more\s*question\s*on\s*this|next\s*angle)",
    re.IGNORECASE,
)
_DEEP_DIVE_REGEX = re.compile(
    r"(edge\s*case|failure\s*mode|deep\s*dive|go\s*deeper|more\s*detail|"
    r"production\s*(trap|bug|issue)|stress\s*test|pitfall)",
    re.IGNORECASE,
)
_ALTERNATIVES_REGEX = re.compile(
    r"(alternative|compare|versus|\bvs\b|other\s*option|trade[\s-]*off|"
    r"when\s*not\s*to\s*use|replace\s*with|better\s*than)",
    re.IGNORECASE,
)


def _build_related_followup_question(mod: Dict[str, Any], current_q: Optional[str]) -> Dict[str, Any]:
    """Generate a deeper related question staying strictly on the SAME topic."""
    curr_low = (current_q or "").strip().lower()
    topic = mod["topic"]
    candidates = [
        mod.get("follow_up"),
        *mod.get("question_variants", []),
        f"In {topic}, what happens under 10x concurrent traffic spikes, and which bottleneck fails first?",
        f"How would you test and instrument {topic} in CI/CD before deploying a risky refactor?",
    ]
    fresh = [str(c).strip() for c in candidates if c and str(c).strip().lower() != curr_low]
    chosen = random.choice(fresh) if fresh else f"Walk through an edge case failure scenario in {topic}."
    return {
        "id": mod["id"],
        "topic": topic,
        "category": mod["category"],
        "difficulty": "Advanced" if mod.get("difficulty") == "Intermediate" else mod.get("difficulty", "Advanced"),
        "question": chosen,
        "plain_hint": f"Stay focused on {topic}: {mod.get('plain_hint', '')}",
        "starter_tags": mod.get("starter_tags", []),
        "is_resume_probe": bool(mod.get("is_resume_probe")),
    }


def _build_topic_deep_dive(mod: Dict[str, Any]) -> Dict[str, Any]:
    """Synthesize edge cases, failure traps & hardening code for the active topic."""
    topic = mod["topic"]
    follow_up = mod.get("follow_up") or f"What happens when {topic} faces high concurrency or partial failure?"
    tags = mod.get("starter_tags", ["Timeout Bound", "Metric Alert", "Safe Fallback", "Load Test"])
    exp_points = mod.get("explanation", [])
    last_exp = exp_points[-1]["detail"] if exp_points else "Verify under burst load and failure injection."
    safe_fn = re.sub(r"[^a-z0-9]+", "_", topic.lower()).strip("_")[:24] or "topic"

    return {
        "topic": f"Edge Cases & Failure Modes: {topic}",
        "right_answer": (
            f"Deep-Dive Focus ({follow_up}): Even solid implementations break at scale if bounds, contention, or silent skew go unchecked.\n"
            f"Hardening Rule: Enforce explicit limits around {tags[0]} and {tags[-1]}, instrument P95/error telemetry, and ship automated regression checks. {last_exp}"
        ),
        "explanation": [
            {"title": "1. Burst & Contention Trap", "detail": f"Under 10x traffic bursts, unguarded {tags[0]} queues saturate connections unless bounded early."},
            {"title": "2. Silent Corruptions / Edge Inputs", "detail": f"Check empty/duplicate/stale states explicitly around {tags[1] if len(tags) > 1 else tags[0]}."},
            {"title": "3. Graceful Degradation", "detail": f"Fail safely with telemetry and backoff instead of retrying blindly into a saturated bottleneck."},
            {"title": "4. Automated CI Verification", "detail": f"Pin behavioral invariants from {topic} into unit + load tests before merge."},
        ],
        "diagram": _make_diagram(
            title=f"Failure Containment Path: {topic[:34]}",
            layout="flow",
            caption="Isolates edge-case overload before it cascades through downstream services.",
            nodes=[
                {"id": "SP", "label": "10x Spike / Edge Input", "sub": tags[0], "kind": "alert"},
                {"id": "GD", "label": "Boundary Guard", "sub": tags[1] if len(tags) > 1 else "Validate & Cap", "kind": "decision"},
                {"id": "FB", "label": "Controlled Fallback", "sub": "Bounded retry + telemetry", "kind": "cache"},
                {"id": "SL", "label": "SLA Protected", "sub": "Zero cascading outage", "kind": "success"},
            ],
            edges=[
                {"from": "SP", "to": "GD", "label": "detect anomaly early"},
                {"from": "GD", "to": "FB", "label": "limit exceeded"},
                {"from": "FB", "to": "SL", "label": "preserve uptime"},
            ],
        ),
        "code": {
            "title": f"Production Edge-Case Guard ({topic[:30]})",
            "language": "python",
            "complexity": "Caps overload & logs early degradation signals cleanly",
            "snippet": (
                f"def verify_{safe_fn}_bounds(items: list, max_batch: int = 500, timeout_ms: int = 250) -> dict:\n"
                "    if not items:\n"
                "        return {'status': 'noop', 'processed': 0}\n"
                "    if len(items) > max_batch:\n"
                "        items = items[:max_batch]  # Prevent unbounded memory/CPU stall\n"
                "    # Enforce strict SLA budget and telemetry check cleanly\n"
                "    return {'status': 'guarded', 'processed': len(items), 'budget_ms': timeout_ms}"
            ),
            "walkthrough": f"Protects {topic} from empty-input panics and unbounded burst sizing before execution hits critical resources.",
        },
        "follow_up": f"Which single alert metric would catch this {topic} edge case 5 minutes before users complain?",
    }


def _build_topic_alternatives(mod: Dict[str, Any]) -> Dict[str, Any]:
    """Build concrete architecture/algorithm alternatives & trade-off comparison for the active topic."""
    topic = mod["topic"]
    cat = mod.get("category", "Technical")
    if cat == "Coding":
        alt_left, alt_right = "Brute Force / Sorting Baseline", f"{topic} Optimal"
        tradeoff_line = "Sorting/Scanning uses simpler code or O(1) extra memory for tiny inputs (<100 items), while Optimal Structures guarantee fast O(1)/O(n) latency as N scales."
    elif cat == "System Design":
        alt_left, alt_right = "Simpler Single-Node Monolith / Poll", topic
        tradeoff_line = f"Avoid jumping into {topic} prematurely at low QPS; adopt it once read/write amplification, network splits, or SLA bottlenecks exceed single-node headroom."
    else:
        alt_left, alt_right = "Baseline Approach", topic
        tradeoff_line = f"Choose {topic} when consistency, maintainability, and latency targets outweigh extra instrumentation setup."

    return {
        "topic": f"Alternatives & Trade-Offs: {topic}",
        "right_answer": (
            f"Decision Rule: Senior engineers never pick tools blindly; justify **WHEN NOT to use {topic}** just as clearly as when to adopt it.\n"
            f"Trade-Off Summary: {tradeoff_line}"
        ),
        "explanation": [
            {"title": f"1. Pick {alt_left}", "detail": "Wins when dataset/QPS is small, ops team is lean, and zero extra infra dependencies keeps velocity high."},
            {"title": f"2. Upgrade to {alt_right}", "detail": "Essential once concurrency, latency SLA, or O(n^2) growth breaks baseline headroom."},
            {"title": "3. Migration Seam Strategy", "detail": "Hide selection behind an interface/adapter so swapping implementations doesn't rewrite callers."},
            {"title": "4. Panel Signal", "detail": "Explicitly comparing Cost, Operational Overhead, and Latency shows true staff-level judgment."},
        ],
        "diagram": _make_diagram(
            title=f"Architecture Decision Matrix: {topic[:32]}",
            layout="flow",
            caption="Pick baseline simplicity first; graduate cleanly when bottleneck thresholds trigger.",
            nodes=[
                {"id": "PR", "label": "Measure Scale & SLA", "sub": "QPS, data size, team", "kind": "start"},
                {"id": "SP", "label": "Simple Scale / <1k RPS?", "sub": "Check real telemetry", "kind": "decision"},
                {"id": "BS", "label": alt_left[:24], "sub": "Low ops overhead", "kind": "cache"},
                {"id": "ADV", "label": alt_right[:24], "sub": "Strict P95 & high scale", "kind": "success"},
            ],
            edges=[
                {"from": "PR", "to": "SP", "label": "benchmark first"},
                {"from": "SP", "to": "BS", "label": "yes (keep simple)"},
                {"from": "SP", "to": "ADV", "label": "bottleneck proven"},
            ],
        ),
        "code": {
            "title": "Clean Strategy Adapter to Swap Implementations Without Rewrites",
            "language": "python",
            "complexity": "Decouples callers cleanly across baseline vs high-scale strategies",
            "snippet": (
                "from typing import Protocol\n\n"
                "class ExecutionStrategy(Protocol):\n"
                "    def run(self, payload: dict) -> dict: ...\n\n"
                "def resolve_strategy(use_advanced: bool, baseline_fn, advanced_fn):\n"
                "    # Feature-flagged adapter allows gradual canary rollout cleanly\n"
                "    return advanced_fn if use_advanced else baseline_fn"
            ),
            "walkthrough": "Wrapping strategies behind a thin selector lets teams benchmark A vs B safely behind feature flags.",
        },
        "follow_up": f"What measurable metric would convince you to migrate FROM baseline TO {topic}?",
    }


def _classify_chat_intent(message: str, claimed_skills: Optional[Sequence[str]] = None) -> str:
    clean = (message or "").strip()
    if not clean:
        return "empty"
    low = clean.lower()
    words = clean.split()

    if _GREETING_REGEX.match(clean):
        return "greeting"
    if _ACK_REGEX.match(clean):
        return "ack"
    if _NO_IDEA_REGEX.match(clean) or (
        len(words) <= 6 and any(p in low for p in ("show answer", "right answer", "give me answer", "no idea", "dont know", "don't know"))
    ):
        return "reveal_answer"
    if _RELATED_Q_REGEX.search(low) and len(words) <= 14:
        return "related_question"
    if _DEEP_DIVE_REGEX.search(low) and len(words) <= 14:
        return "deep_dive"
    if _ALTERNATIVES_REGEX.search(low) and len(words) <= 14:
        return "compare_alternatives"
    if _CLARIFY_REGEX.search(low) and len(words) <= 14:
        return "clarify_simpler"
    if _HINT_REGEX.search(low) and len(words) <= 10:
        return "hint"
    if len(words) <= 8 and any(
        p in low for p in ("next", "random question", "another question", "skip", "new question", "ask me", "ask a ", "give me a ")
    ) and not any(w in low for w in ("diagram", "code", "explain")):
        return "switch_question"
    if len(words) <= 6 and (
        ("diagram" in low and "code" not in low) or ("architecture" in low and "explain" not in low and len(words) <= 4)
    ):
        return "diagram_only"
    if len(words) <= 6 and (
        ("code" in low and "diagram" not in low and "answer" not in low) or ("implementation" in low and len(words) <= 4)
    ):
        return "code_only"

    skill_lows = {str(s).lower() for s in (claimed_skills or [])}
    prefs = detect_chat_question_preferences(clean)
    if prefs["is_question"] or any(k in low for k in skill_lows if k):
        if len(words) <= 20 or clean.endswith("?") or prefs["is_question"]:
            return "topic_question"

    if len(words) <= 3:
        return "short_unclear"
    return "answer_attempt"


def generate_dynamic_interview_chat(
    action: str = "next_question",
    message: str = "",
    active_topic_id: Optional[str] = None,
    active_question: Optional[str] = None,
    target_role: str = "Software Engineer",
    difficulty: str = "all",
    category: str = "all",
    claimed_skills: Optional[Sequence[str]] = None,
    asked_ids: Optional[Sequence[str]] = None,
) -> Dict[str, Any]:
    """
    Dynamic conversational AI mock interviewer producing:
    - Natural intent-matched replies (greetings, thanks, simpler analogies, hints)
    - Advanced, understandable randomized questions without repeats
    - Concept-aware evaluation + Right Answer + Step-by-Step Explanation + Diagram + Code
    """
    role = target_role or "Software Engineer"
    skills = list(claimed_skills or [])
    asked = list(asked_ids or [])

    active_mod = _pick_module_by_id(active_topic_id, role, skills)
    if not active_mod and active_question:
        active_mod = _match_topic_module(active_question, role, skills)

    # 1. Start or Next Random Question
    if action in ("start", "next_question"):
        next_mod = _pick_random_module(role, difficulty, category, skills, asked)
        q_card = _module_to_question_card(next_mod)
        greeting = (
            f"Welcome to your AI Mock Interview for **{role}**. Try answering the {q_card['difficulty']} {q_card['category']} question below, ask for a simpler analogy, or ask me any engineering concept directly!"
            if action == "start"
            else f"Here is your next random {q_card['difficulty']} {q_card['category']} question for **{role}**:"
        )
        return {
            "mode": "dynamic-ai",
            "response_focus": "question",
            "coach_reply": greeting,
            "evaluation": None,
            "solution": None,
            "active_question": q_card,
            "quick_prompts": [
                "Show Right Answer + Diagram + Code",
                "Explain in simpler words",
                "Ask an Advanced random question",
            ],
            "pool_size": len(CHATBOT_MODULES),
        }

    # Check natural intent BEFORE forcing answer scoring or diagram dumps!
    intent = _classify_chat_intent(message, skills)
    msg_low = (message or "").lower().strip()

    if action in ("chat_message", "ask_custom", "submit_answer") and intent == "greeting":
        is_how = any(p in msg_low for p in ("how are", "what's up", "sup"))
        reply = (
            f"Doing great and ready to prep for **{role}**! Tell me any concept you want explained with a diagram and code, answer the active prompt above, or ask for an Advanced question."
            if is_how
            else f"Hey! Ready whenever you are for **{role}** mock prep. Say anything like 'Ask an Advanced question', answer the prompt above, or ask any topic directly."
        )
        return {
            "mode": "dynamic-ai",
            "response_focus": "chat",
            "coach_reply": reply,
            "evaluation": None,
            "solution": None,
            "active_question": None,
            "quick_prompts": [
                "Ask an Advanced random question",
                "Explain Consistent Hashing with diagram",
                "Explain Saga Pattern with code",
            ],
            "pool_size": len(CHATBOT_MODULES),
        }

    if action in ("chat_message", "ask_custom", "submit_answer") and intent == "ack":
        return {
            "mode": "dynamic-ai",
            "response_focus": "chat",
            "coach_reply": (
                "Glad that clicked! Ready for the next Advanced question, or want me to simplify a concept / write more edge-case code?"
            ),
            "evaluation": None,
            "solution": None,
            "active_question": None,
            "quick_prompts": [
                "Ask an Advanced random question",
                "Switch to Coding & DSA",
                "Switch to System Design",
            ],
            "pool_size": len(CHATBOT_MODULES),
        }

    if action in ("chat_message", "ask_custom", "submit_answer") and intent == "short_unclear":
        return {
            "mode": "dynamic-ai",
            "response_focus": "chat",
            "coach_reply": (
                f"Got it! Would you like me to explain the current question (**{active_mod['topic'] if active_mod else role}**) more simply, "
                "show its Right Answer + Diagram + Code, or ask a new random question?"
            ),
            "evaluation": None,
            "solution": None,
            "active_question": None,
            "quick_prompts": [
                "Explain in simpler words",
                "Show Right Answer + Diagram + Code",
                "Ask a new random question",
            ],
            "pool_size": len(CHATBOT_MODULES),
        }

    if intent == "clarify_simpler":
        mod = _match_topic_module(message, role, skills) or active_mod
        if mod:
            first_step = mod["explanation"][0]["detail"] if mod.get("explanation") else ""
            sec_step = mod["explanation"][1]["detail"] if len(mod.get("explanation", [])) > 1 else ""
            simple_intuition = mod["right_answer"].split("\n")[0]
            return {
                "mode": "dynamic-ai",
                "response_focus": "chat",
                "coach_reply": (
                    f"**Simple Breakdown of {mod['topic']}:**\n"
                    f"{simple_intuition}\n\n"
                    f"**Key Idea:** {first_step} {sec_step}\n\n"
                    f"**Quick Clue:** {mod.get('plain_hint', '')}"
                ),
                "evaluation": None,
                "solution": None,
                "active_question": None,
                "quick_prompts": [
                    "Show Right Answer + Diagram + Code",
                    "Show code only",
                    "Next random interview question",
                ],
                "pool_size": len(CHATBOT_MODULES),
            }

    if intent == "hint" and active_mod:
        return {
            "mode": "dynamic-ai",
            "response_focus": "chat",
            "coach_reply": (
                f"**Coach Hint ({active_mod['topic']}):** {active_mod.get('plain_hint', '')}\n"
                f"Try mentioning: {', '.join(active_mod.get('starter_tags', []))}"
            ),
            "evaluation": None,
            "solution": None,
            "active_question": None,
            "quick_prompts": [
                "Show Right Answer + Diagram + Code",
                "Explain in simpler words",
                "Next random interview question",
            ],
            "pool_size": len(CHATBOT_MODULES),
        }

    if intent == "switch_question":
        req_diff = difficulty
        if any(w in msg_low for w in ("advance", "advanced", "hard", "senior", "tough")):
            req_diff = "Advanced"
        elif "easy" in msg_low:
            req_diff = "Easy"
        elif "intermediate" in msg_low:
            req_diff = "Intermediate"

        req_cat = category
        if any(w in msg_low for w in ("coding", "dsa", "algorithm")):
            req_cat = "Coding"
        elif any(w in msg_low for w in ("system design", "architecture")):
            req_cat = "System Design"
        elif "behavioral" in msg_low or "star" in msg_low:
            req_cat = "Behavioral"

        next_mod = _pick_random_module(role, req_diff, req_cat, skills, asked)
        next_q = _module_to_question_card(next_mod)
        return {
            "mode": "dynamic-ai",
            "response_focus": "question",
            "coach_reply": f"Here is a fresh **{next_q['difficulty']} {next_q['category']}** prompt for **{role}**:",
            "evaluation": None,
            "solution": None,
            "active_question": next_q,
            "quick_prompts": [
                "Show Right Answer + Diagram + Code",
                "Explain in simpler words",
                "Ask a different random question",
            ],
            "pool_size": len(CHATBOT_MODULES),
        }

    if action == "related_question" or (intent == "related_question" and active_mod):
        mod = _match_topic_module(message, role, skills) or active_mod or _pick_random_module(role, difficulty, category, skills, asked)
        rel_q = _build_related_followup_question(mod, active_question)
        return {
            "mode": "dynamic-ai",
            "response_focus": "question",
            "coach_reply": f"Staying on **{mod['topic']}**: here is a deeper related question on this exact topic:",
            "evaluation": None,
            "solution": None,
            "active_question": rel_q,
            "quick_prompts": [
                "Show Right Answer + Diagram + Code",
                "Show edge cases & failure modes",
                "Compare alternatives & trade-offs",
                "Next random topic",
            ],
            "pool_size": len(CHATBOT_MODULES),
        }

    if action == "deep_dive" or (intent == "deep_dive" and (active_mod or _match_topic_module(message, role, skills))):
        mod = _match_topic_module(message, role, skills) or active_mod or _synthesize_custom_topic_response(active_question or message or role, role)
        sol = _build_topic_deep_dive(mod)
        return {
            "mode": "dynamic-ai",
            "response_focus": "full",
            "coach_reply": f"Production Edge Cases, Failure Modes & Hardening Code for **{mod['topic']}** (keeping your topic active):",
            "evaluation": None,
            "solution": sol,
            "active_question": None,
            "quick_prompts": [
                "Ask a related question on this topic",
                "Compare alternatives & trade-offs",
                "Next random topic",
            ],
            "pool_size": len(CHATBOT_MODULES),
        }

    if action == "compare_alternatives" or (intent == "compare_alternatives" and (active_mod or _match_topic_module(message, role, skills))):
        mod = _match_topic_module(message, role, skills) or active_mod or _synthesize_custom_topic_response(active_question or message or role, role)
        sol = _build_topic_alternatives(mod)
        return {
            "mode": "dynamic-ai",
            "response_focus": "full",
            "coach_reply": f"Design Trade-Offs & Alternative Approaches compared against **{mod['topic']}**:",
            "evaluation": None,
            "solution": sol,
            "active_question": None,
            "quick_prompts": [
                "Ask a related question on this topic",
                "Show edge cases & failure modes",
                "Next random topic",
            ],
            "pool_size": len(CHATBOT_MODULES),
        }

    if intent in ("diagram_only", "code_only") and (active_mod or _match_topic_module(message, role, skills)):
        mod = _match_topic_module(message, role, skills) or active_mod
        focus = "diagram" if intent == "diagram_only" else "code"
        label = "visual architecture diagram" if focus == "diagram" else "working code implementation"
        return {
            "mode": "dynamic-ai",
            "response_focus": focus,
            "coach_reply": f"Here is the **{label}** for **{mod['topic']}**:",
            "evaluation": None,
            "solution": {
                "topic": mod["topic"],
                "right_answer": mod["right_answer"],
                "explanation": mod["explanation"],
                "diagram": mod["diagram"],
                "code": mod["code"],
                "follow_up": mod.get("follow_up", ""),
            },
            "active_question": None,
            "quick_prompts": [
                "Ask a related question on this topic",
                "Show edge cases & failure modes",
                "Next random topic",
            ],
            "pool_size": len(CHATBOT_MODULES),
        }

    # 2. Explicit Reveal Answer or User said IDK / requested solution (keeps current topic anchored!)
    if action == "reveal_answer" or intent == "reveal_answer":
        target_mod = (
            active_mod
            or _match_topic_module(active_question or message, role, skills)
            or (
                _synthesize_custom_topic_response(active_question, role)
                if active_question
                else _pick_random_module(role, difficulty, category, skills, asked)
            )
        )
        pinned_q = None if active_mod else _module_to_question_card(target_mod)
        return {
            "mode": "dynamic-ai",
            "response_focus": "full",
            "coach_reply": (
                f"Here is the complete breakdown for **{target_mod['topic']}**, keeping this topic active so you can drill deeper:"
            ),
            "evaluation": None,
            "solution": {
                "topic": target_mod["topic"],
                "right_answer": target_mod["right_answer"],
                "explanation": target_mod["explanation"],
                "diagram": target_mod["diagram"],
                "code": target_mod["code"],
                "follow_up": target_mod.get("follow_up", ""),
            },
            "active_question": pinned_q,
            "quick_prompts": [
                "Ask a related question on this topic",
                "Show edge cases & failure modes",
                "Compare alternatives & trade-offs",
                "Next random topic",
            ],
            "pool_size": len(CHATBOT_MODULES),
        }

    # 3. Genuine Candidate Answer Evaluation -> score + Right Answer + Explanation + Diagram + Code (keeps current topic active!)
    if action == "submit_answer" or (intent == "answer_attempt" and active_mod):
        target_mod = active_mod or _match_topic_module(message, role, skills)
        if not target_mod:
            target_mod = _synthesize_custom_topic_response(active_question or message, role)
        eval_res = _evaluate_chat_answer(target_mod, message)
        pinned_q = None if active_mod else _module_to_question_card(target_mod)

        return {
            "mode": "dynamic-ai",
            "response_focus": "full",
            "coach_reply": (
                f"**{eval_res['verdict']} ({eval_res['score']}/100):** Feedback + complete solution for **{target_mod['topic']}** "
                "(stay on this topic with related follow-ups or switch whenever ready):"
            ),
            "evaluation": eval_res,
            "solution": {
                "topic": target_mod["topic"],
                "right_answer": target_mod["right_answer"],
                "explanation": target_mod["explanation"],
                "diagram": target_mod["diagram"],
                "code": target_mod["code"],
                "follow_up": target_mod.get("follow_up", ""),
            },
            "active_question": pinned_q,
            "quick_prompts": [
                "Ask a related question on this topic",
                "Show edge cases & failure modes",
                "Compare alternatives & trade-offs",
                "Next random topic",
            ],
            "pool_size": len(CHATBOT_MODULES),
        }

    prefs = detect_chat_question_preferences(message)
    req_focus = prefs["desired_focus"] if prefs["is_question"] else "full"

    # 4. Specific Technical Question / Topic Explanation Request -> Answer proportionally!
    matched_mod = _match_topic_module(message, role, skills)
    if matched_mod:
        target_mod = matched_mod
        coach_note = f"Clear breakdown for **{target_mod['topic']}**:"
        anchored_q = _module_to_question_card(target_mod)
    else:
        target_mod = _synthesize_custom_topic_response(message, role)
        coach_note = f"Here is the answer for **{message.strip()[:80]}**:"
        anchored_q = {
            "id": f"custom_{abs(hash(message.strip()[:40])) % 100000}",
            "topic": target_mod["topic"],
            "category": target_mod.get("category", "Technical"),
            "difficulty": target_mod.get("difficulty", "Intermediate"),
            "question": target_mod.get("follow_up") or message.strip(),
            "plain_hint": "Ask 'with diagram', 'with code', or 'with diagram and code' anytime.",
            "starter_tags": ["Core Concept", "Usage", "Trade-offs"],
            "is_resume_probe": False,
        }

    return {
        "mode": "dynamic-ai",
        "response_focus": req_focus,
        "coach_reply": coach_note,
        "evaluation": None,
        "solution": {
            "topic": target_mod["topic"],
            "right_answer": target_mod["right_answer"],
            "explanation": target_mod["explanation"],
            "diagram": target_mod["diagram"] if req_focus in ("full", "diagram", "answer_diagram") else None,
            "code": target_mod["code"] if req_focus in ("full", "code", "answer_code") else None,
            "follow_up": target_mod.get("follow_up", ""),
        },
        "active_question": anchored_q,
        "quick_prompts": [
            f"Explain {target_mod['topic']} with diagram",
            f"Explain {target_mod['topic']} with diagram and code",
            "Ask a new random question",
        ],
        "pool_size": len(CHATBOT_MODULES),
    }


def normalize_gemini_chat_payload(
    raw_json: Dict[str, Any],
    fallback_bundle: Dict[str, Any],
) -> Dict[str, Any]:
    """
    Ensure live Gemini JSON outputs conform to our strict UI schema without overwriting
    natural small-talk replies with forced answer dumps.
    """
    out = dict(fallback_bundle)
    out["mode"] = "gemini-ai"
    valid_focuses = ("chat", "question", "answer", "answer_diagram", "answer_code", "diagram", "code", "full")
    if raw_json.get("response_focus") in valid_focuses:
        out["response_focus"] = raw_json["response_focus"]

    if isinstance(raw_json.get("coach_reply"), str) and raw_json["coach_reply"].strip():
        out["coach_reply"] = raw_json["coach_reply"].strip()

    if out.get("response_focus") in ("chat", "question"):
        if out.get("response_focus") == "chat":
            out["active_question"] = None
        out["evaluation"] = None
        out["solution"] = None
        if isinstance(raw_json.get("active_question"), dict) and raw_json["active_question"].get("question"):
            nq = raw_json["active_question"]
            out["active_question"] = {
                "id": str(nq.get("id") or f"ai_{random.randint(1000, 9999)}"),
                "topic": str(nq.get("topic") or "AI Mock Question"),
                "category": str(nq.get("category") or "Technical"),
                "difficulty": str(nq.get("difficulty") or "Intermediate"),
                "question": str(nq["question"]),
                "plain_hint": str(nq.get("plain_hint") or ""),
                "starter_tags": list(nq.get("starter_tags") or [])[:5],
                "is_resume_probe": bool(nq.get("is_resume_probe")),
            }
        if isinstance(raw_json.get("quick_prompts"), list) and raw_json["quick_prompts"]:
            out["quick_prompts"] = [str(p) for p in raw_json["quick_prompts"][:4]]
        return out

    if isinstance(raw_json.get("evaluation"), dict):
        ev = raw_json["evaluation"]
        out["evaluation"] = {
            "score": int(max(0, min(100, ev.get("score", 70)))),
            "verdict": str(ev.get("verdict", "AI Evaluated")),
            "strengths": list(ev.get("strengths") or [])[:4],
            "missing_points": list(ev.get("missing_points") or [])[:4],
            "matched_concepts": list(ev.get("matched_concepts") or [])[:6],
        }

    if isinstance(raw_json.get("solution"), dict):
        sol = raw_json["solution"]
        fb_sol = fallback_bundle.get("solution") or {}
        diag = sol.get("diagram") if isinstance(sol.get("diagram"), dict) else {}
        fb_diag = fb_sol.get("diagram") or {}
        has_custom_diag = isinstance(diag.get("nodes"), list) and len(diag["nodes"]) >= 2
        if has_custom_diag:
            diag_title = str(diag.get("title") or sol.get("topic") or "Architecture Diagram")
            diag_layout = diag.get("layout") if diag.get("layout") in ("flow", "sequence") else "flow"
            diag_caption = str(diag.get("caption") or "")
            diag_nodes = diag["nodes"]
            diag_edges = diag.get("edges") if isinstance(diag.get("edges"), list) else []
            diag_puml = diag.get("plantuml")
        else:
            diag_title = str(fb_diag.get("title") or "Architecture Diagram")
            diag_layout = fb_diag.get("layout", "flow")
            diag_caption = str(fb_diag.get("caption") or "")
            diag_nodes = fb_diag.get("nodes", [])
            diag_edges = fb_diag.get("edges", [])
            diag_puml = fb_diag.get("plantuml")

        focus_now = out.get("response_focus", "full")
        include_diagram = focus_now in ("full", "diagram", "answer_diagram")
        include_code = focus_now in ("full", "code", "answer_code")
        code = (
            (sol.get("code") if isinstance(sol.get("code"), dict) and sol["code"].get("snippet") else fb_sol.get("code"))
            if include_code
            else None
        )
        out["solution"] = {
            "topic": str(sol.get("topic") or fb_sol.get("topic") or "Interview Solution"),
            "right_answer": str(sol.get("right_answer") or fb_sol.get("right_answer") or ""),
            "explanation": sol.get("explanation") if isinstance(sol.get("explanation"), list) and sol["explanation"] else fb_sol.get("explanation", []),
            "diagram": _make_diagram(
                title=diag_title,
                layout=diag_layout,
                caption=diag_caption,
                nodes=diag_nodes,
                edges=diag_edges,
                plantuml=diag_puml,
            ) if (include_diagram and diag_nodes) else None,
            "code": code,
            "follow_up": str(sol.get("follow_up") or fb_sol.get("follow_up") or ""),
        }

    if isinstance(raw_json.get("active_question"), dict) and raw_json["active_question"].get("question"):
        nq = raw_json["active_question"]
        out["active_question"] = {
            "id": str(nq.get("id") or f"ai_{random.randint(1000, 9999)}"),
            "topic": str(nq.get("topic") or "AI Follow-Up"),
            "category": str(nq.get("category") or "Technical"),
            "difficulty": str(nq.get("difficulty") or "Intermediate"),
            "question": str(nq["question"]),
            "plain_hint": str(nq.get("plain_hint") or ""),
            "starter_tags": list(nq.get("starter_tags") or [])[:5],
            "is_resume_probe": bool(nq.get("is_resume_probe")),
        }

    if isinstance(raw_json.get("quick_prompts"), list) and raw_json["quick_prompts"]:
        out["quick_prompts"] = [str(p) for p in raw_json["quick_prompts"][:4]]
    return out
