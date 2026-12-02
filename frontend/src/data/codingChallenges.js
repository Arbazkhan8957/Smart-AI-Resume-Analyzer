// Executable Coding Challenges & Role Routing for Coding Lab
// Runs safely in browser sandbox with real unit-test assertions and performance.now() timing.

export const ALL_TARGET_ROLES = [
  'Frontend Developer',
  'Backend Developer',
  'Full Stack Developer',
  'Mobile App Developer',
  'Game Developer',
  'Data Scientist',
  'Data Analyst',
  'Machine Learning Engineer',
  'Cloud Architect',
  'DevOps Engineer',
  'Site Reliability Engineer',
  'Security Analyst',
  'Penetration Tester',
  'UI Designer',
  'UX Designer',
  'Project Manager',
  'Product Manager',
];

export const ROLE_TO_DOMAINS = {
  'Frontend Developer': ['frontend', 'algorithms', 'ui_ux_product'],
  'Backend Developer': ['backend', 'algorithms', 'security'],
  'Full Stack Developer': ['frontend', 'backend', 'algorithms', 'security'],
  'Mobile App Developer': ['mobile', 'frontend', 'algorithms'],
  'Game Developer': ['mobile', 'algorithms', 'frontend'],
  'Data Scientist': ['data_ml', 'algorithms', 'backend'],
  'Data Analyst': ['data_ml', 'backend'],
  'Machine Learning Engineer': ['data_ml', 'backend', 'algorithms'],
  'Cloud Architect': ['devops', 'security', 'backend'],
  'DevOps Engineer': ['devops', 'security', 'algorithms'],
  'Site Reliability Engineer': ['devops', 'backend', 'algorithms'],
  'Security Analyst': ['security', 'backend', 'devops'],
  'Penetration Tester': ['security', 'frontend', 'backend'],
  'UI Designer': ['ui_ux_product', 'frontend'],
  'UX Designer': ['ui_ux_product', 'frontend', 'mobile'],
  'Project Manager': ['ui_ux_product', 'devops'],
  'Product Manager': ['ui_ux_product', 'data_ml'],
};

export const DOMAIN_LABELS = {
  frontend: 'Frontend',
  backend: 'Backend & Systems',
  algorithms: 'Algorithms & DSA',
  data_ml: 'Data Science & ML',
  devops: 'Cloud & DevOps',
  security: 'Cybersecurity',
  ui_ux_product: 'UI/UX & Product',
  mobile: 'Mobile & Games',
};

export const ALGORITHM_PATTERN_MATRIX = [
  {
    pattern: 'Sliding Window',
    domain: 'Strings / Streams',
    time: 'O(N)',
    space: 'O(K)',
    cue: 'Longest/shortest contiguous subarray or substring meeting a constraint',
    sampleProblem: 'Longest Substring Without Repeating Characters / Brute-Force Log Window',
  },
  {
    pattern: 'Hash Map + Doubly Linked List',
    domain: 'Caching & State',
    time: 'O(1)',
    space: 'O(Cap)',
    cue: 'O(1) key lookup combined with ordering, eviction, or O(1) arbitrary removal',
    sampleProblem: 'LRU Cache / LFU Cache / Recent Session Tracker',
  },
  {
    pattern: 'Sort + Sweep Line',
    domain: 'Intervals / Schedules',
    time: 'O(N log N)',
    space: 'O(N)',
    cue: 'Overlapping calendar meetings, time ranges, or concurrent active spans',
    sampleProblem: 'Merge Intervals / Minimum Meeting Rooms',
  },
  {
    pattern: 'Binary Search on Answer',
    domain: 'Monotonic Search',
    time: 'O(N log R)',
    space: 'O(1)',
    cue: 'Find minimum capacity/speed where predicate f(x) transitions from false to true',
    sampleProblem: 'Capacity to Ship Packages / First Bad Commit Version',
  },
  {
    pattern: 'Monotonic Stack',
    domain: 'Next Greater / Spans',
    time: 'O(N)',
    space: 'O(N)',
    cue: 'Nearest greater/smaller item to left/right or histogram rectangle widths',
    sampleProblem: 'Daily Temperatures / Valid Bracket Nesting',
  },
  {
    pattern: 'Kahn BFS (Topological Sort)',
    domain: 'DAG Dependencies',
    time: 'O(V + E)',
    space: 'O(V)',
    cue: 'Task prerequisites, package builds, or cycle detection in directed graphs',
    sampleProblem: 'Service Boot Ordering / Course Prerequisites',
  },
  {
    pattern: 'Min-Heap (Priority Queue)',
    domain: 'Top-K Streaming',
    time: 'O(N log K)',
    space: 'O(K)',
    cue: 'Top K frequent tags, kth largest metric, or merging K sorted streams',
    sampleProblem: 'Top-K Resume Skills / P99 Tail Sampler',
  },
  {
    pattern: 'Two Pointers',
    domain: 'Sorted Arrays / Lists',
    time: 'O(N)',
    space: 'O(1)',
    cue: 'Pairs summing to target in sorted arrays, palindromes, or fast/slow cycle detection',
    sampleProblem: 'Linked List Cycle / Container With Most Water',
  },
  {
    pattern: 'Dynamic Programming (Bottom-Up)',
    domain: 'Optimal Substructure',
    time: 'O(N * S)',
    space: 'O(S)',
    cue: 'Count ways or minimize/maximize cost over discrete states with overlapping subproblems',
    sampleProblem: 'Coin Change / Climbing Stairs / Edit Distance',
  },
  {
    pattern: 'Trie (Prefix Tree)',
    domain: 'Prefix Search / Dictionaries',
    time: 'O(L) lookup',
    space: 'O(Total Chars)',
    cue: 'Fast prefix autocomplete, spell suggestions, or longest common dictionary prefix',
    sampleProblem: 'Skill Autocomplete Trie / Word Search II',
  },
];

function eq(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export const CODING_CHALLENGES = [
  // ================= FRONTEND =================
  {
    id: 'fe_debounce',
    domain: 'frontend',
    title: 'Implement Async Debounce Utility',
    difficulty: 'Medium',
    exportSymbol: 'debounce',
    timeComplexity: 'O(1) per invoke',
    spaceComplexity: 'O(1)',
    description:
      'Build `debounce(fn, wait)` so repeated calls reset an internal timer and invoke `fn` once after `wait` ms of quiet time, preserving `this` and arguments.',
    hint: 'Store `timeoutId` inside a closure, clear it via `clearTimeout(timeoutId)` on every trigger, then schedule a new timer with `fn.apply(this, args)`.',
    starterStub: `function debounce(fn, wait) {
  // TODO: coalesce rapid invocations into one call after wait ms
  let timeoutId;
  return function (...args) {
    // implement here
  };
}

console.log('Starter ready: complete debounce() and run tests.');`,
    referenceSolution: `function debounce(fn, wait) {
  let timeoutId;
  return function (...args) {
    const context = this;
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => {
      fn.apply(context, args);
    }, wait);
  };
}

let calls = 0;
const ping = debounce((val) => { calls += val; }, 20);
ping(1); ping(1); ping(5);
console.log('Immediate count before wait:', calls);`,
    tests: [
      {
        name: 'Does not execute synchronously on initial call',
        expectedLabel: 'count === 0 right away',
        run: (debounce) => {
          if (typeof debounce !== 'function') return { passed: false, actual: 'debounce not defined' };
          let count = 0;
          const fn = debounce(() => { count++; }, 25);
          if (typeof fn !== 'function') return { passed: false, actual: 'must return a wrapper function' };
          fn();
          fn();
          return { passed: count === 0, actual: `immediate count = ${count}` };
        },
      },
      {
        name: 'Coalesces rapid burst into 1 call with latest args',
        expectedLabel: "calls = 1, lastArg = 'c'",
        run: async (debounce) => {
          if (typeof debounce !== 'function') return { passed: false, actual: 'debounce not defined' };
          let count = 0;
          let last = null;
          const fn = debounce((val) => { count++; last = val; }, 20);
          fn('a');
          fn('b');
          fn('c');
          await new Promise((r) => setTimeout(r, 45));
          return { passed: count === 1 && last === 'c', actual: `calls=${count}, lastArg=${last}` };
        },
      },
      {
        name: 'Preserves method `this` context',
        expectedLabel: "obj.tag === 'updated'",
        run: async (debounce) => {
          if (typeof debounce !== 'function') return { passed: false, actual: 'debounce not defined' };
          const obj = { tag: 'init', update: debounce(function (next) { this.tag = next; }, 15) };
          obj.update('updated');
          await new Promise((r) => setTimeout(r, 40));
          return { passed: obj.tag === 'updated', actual: `obj.tag = ${obj.tag}` };
        },
      },
    ],
    solutionExplanation:
      'Closing over `timeoutId` cancels pending timers on every call and captures `this` + `args` for delayed `fn.apply`.',
  },
  {
    id: 'fe_flatten',
    domain: 'frontend',
    title: 'Flatten Arbitrarily Nested Array',
    difficulty: 'Easy',
    exportSymbol: 'flattenArray',
    timeComplexity: 'O(N) total elements',
    spaceComplexity: 'O(D) recursion depth',
    description:
      'Write `flattenArray(arr)` without calling `.flat()` to flatten any depth of nested arrays while preserving element order.',
    hint: 'Loop or `reduce`: if `Array.isArray(item)`, recurse and append; otherwise push the scalar value.',
    starterStub: `function flattenArray(arr) {
  // TODO: flatten arbitrarily nested arrays without Array.prototype.flat
  const out = [];
  return out;
}

console.log(flattenArray([1, [2, [3, 4]], 5]));`,
    referenceSolution: `function flattenArray(arr) {
  const out = [];
  for (const item of arr) {
    if (Array.isArray(item)) {
      out.push(...flattenArray(item));
    } else {
      out.push(item);
    }
  }
  return out;
}

console.log('Flattened:', flattenArray([1, [2, [3, 4]], 5]));`,
    tests: [
      {
        name: 'Flattens deeply nested numbers',
        expectedLabel: '[1, 2, 3, 4, 5, 6]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'flattenArray not defined' };
          const out = fn([1, [2, [3, [4]], 5], 6]);
          return { passed: eq(out, [1, 2, 3, 4, 5, 6]), actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Handles empty nested brackets cleanly',
        expectedLabel: "['a', 'b']",
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn([[], ['a', [[]]], 'b']);
          return { passed: eq(out, ['a', 'b']), actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Leaves flat arrays unchanged',
        expectedLabel: '[7, 8, 9]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn([7, 8, 9]);
          return { passed: eq(out, [7, 8, 9]), actual: JSON.stringify(out) };
        },
      },
    ],
    solutionExplanation:
      'Recursive traversal processes nested arrays in order in O(N) total time. For extreme depth > 10k, switch to an explicit stack loop.',
  },
  {
    id: 'fe_emitter',
    domain: 'frontend',
    title: 'EventEmitter Pub/Sub With Unsubscribe Handle',
    difficulty: 'Hard',
    exportSymbol: 'EventEmitter',
    timeComplexity: 'O(1) subscribe, O(K) emit',
    spaceComplexity: 'O(Listeners)',
    description:
      'Design `EventEmitter` with `subscribe(eventName, callback)` returning `{ release() }` and `emit(eventName, ...args)` returning an array of handler outputs.',
    hint: 'Store listeners in a `Map<string, Set<Function>>` so duplicate registrations are avoided and `release()` executes in O(1).',
    starterStub: `class EventEmitter {
  constructor() {
    this.events = new Map();
  }
  subscribe(eventName, callback) {
    // TODO: register listener and return { release: () => ... }
    return { release: () => {} };
  }
  emit(eventName, ...args) {
    // TODO: invoke registered handlers and return results array
    return [];
  }
}`,
    referenceSolution: `class EventEmitter {
  constructor() {
    this.events = new Map();
  }
  subscribe(eventName, callback) {
    if (!this.events.has(eventName)) this.events.set(eventName, new Set());
    const set = this.events.get(eventName);
    set.add(callback);
    return { release: () => set.delete(callback) };
  }
  emit(eventName, ...args) {
    if (!this.events.has(eventName)) return [];
    const results = [];
    for (const cb of this.events.get(eventName)) {
      results.push(cb(...args));
    }
    return results;
  }
}

const bus = new EventEmitter();
const sub = bus.subscribe('scan', (role) => 'Ready:' + role);
console.log(bus.emit('scan', 'Frontend'));
sub.release();`,
    tests: [
      {
        name: 'Invokes subscribed handlers with forwarded arguments',
        expectedLabel: "['Hi Alice']",
        run: (Cls) => {
          if (typeof Cls !== 'function') return { passed: false, actual: 'EventEmitter missing' };
          const em = new Cls();
          em.subscribe('login', (name) => `Hi ${name}`);
          const res = em.emit('login', 'Alice');
          return { passed: eq(res, ['Hi Alice']), actual: JSON.stringify(res) };
        },
      },
      {
        name: 'Unsubscribe handle stops further invocations',
        expectedLabel: 'emit returns [] after release()',
        run: (Cls) => {
          if (typeof Cls !== 'function') return { passed: false, actual: 'missing' };
          const em = new Cls();
          const sub = em.subscribe('ping', () => 42);
          sub?.release?.();
          const res = em.emit('ping');
          return { passed: eq(res, []), actual: JSON.stringify(res) };
        },
      },
      {
        name: 'Supports multiple concurrent listeners safely',
        expectedLabel: '[3, 6]',
        run: (Cls) => {
          if (typeof Cls !== 'function') return { passed: false, actual: 'missing' };
          const em = new Cls();
          em.subscribe('calc', (x) => x + 1);
          em.subscribe('calc', (x) => x * 3);
          const res = em.emit('calc', 2);
          return { passed: eq(res, [3, 6]), actual: JSON.stringify(res) };
        },
      },
    ],
    solutionExplanation:
      'Using `Map<string, Set<Function>>` keeps subscriptions isolated per channel and guarantees O(1) unsubscribe cleanup.',
  },
  {
    id: 'ui_wcag',
    domain: 'ui_ux_product',
    title: 'WCAG 2.1 Color Contrast Ratio Audit',
    difficulty: 'Easy',
    exportSymbol: 'checkWcagContrast',
    timeComplexity: 'O(1)',
    spaceComplexity: 'O(1)',
    description:
      'Implement `checkWcagContrast(fgHex, bgHex)` returning `{ ratio, aaNormal, aaLarge }` using WCAG sRGB relative luminance (`>= 4.5` normal, `>= 3.0` large text).',
    hint: 'Linearize each 0..255 RGB channel via `s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)` then `L = 0.2126R + 0.7152G + 0.0722B`.',
    starterStub: `function checkWcagContrast(fgHex, bgHex) {
  // TODO: parse #RRGGBB, compute relative luminance & return { ratio, aaNormal, aaLarge }
  return { ratio: 0, aaNormal: false, aaLarge: false };
}`,
    referenceSolution: `function checkWcagContrast(fgHex, bgHex) {
  const lum = (hex) => {
    const clean = hex.replace('#', '');
    const rgb = [0, 2, 4].map((i) => {
      const s = parseInt(clean.slice(i, i + 2), 16) / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  };
  const l1 = lum(fgHex);
  const l2 = lum(bgHex);
  const ratio = Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
  return { ratio, aaNormal: ratio >= 4.5, aaLarge: ratio >= 3.0 };
}

console.log('Rose #BE185D on White:', checkWcagContrast('#BE185D', '#FFFFFF'));`,
    tests: [
      {
        name: 'Black on White evaluates to 21:1 AA pass',
        expectedLabel: 'ratio === 21, aaNormal === true',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const res = fn('#000000', '#FFFFFF');
          return { passed: res?.ratio === 21 && res.aaNormal === true, actual: JSON.stringify(res) };
        },
      },
      {
        name: 'Brand CTA #BE185D on #FFFFFF passes AA normal text',
        expectedLabel: 'ratio >= 4.5, aaNormal === true',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const res = fn('#BE185D', '#FFFFFF');
          return { passed: res?.ratio >= 4.5 && res.aaNormal === true, actual: JSON.stringify(res) };
        },
      },
      {
        name: 'Flags low-contrast #FB7185 on #FFFFFF as failing AA normal',
        expectedLabel: 'aaNormal === false',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const res = fn('#FB7185', '#FFFFFF');
          return { passed: res && res.aaNormal === false && res.ratio < 4.5, actual: JSON.stringify(res) };
        },
      },
    ],
    solutionExplanation:
      'Linearized sRGB channel weights account for human eye sensitivity to green (0.7152) before computing the luminance ratio `(bright + 0.05)/(dark + 0.05)`.',
  },

  // ================= BACKEND & SYSTEMS =================
  {
    id: 'be_lru',
    domain: 'backend',
    title: 'Design O(1) LRU Cache',
    difficulty: 'Hard',
    exportSymbol: 'LRUCache',
    timeComplexity: 'O(1) get & put',
    spaceComplexity: 'O(Capacity)',
    description:
      'Implement `LRUCache(capacity)` supporting `get(key)` (returns -1 on miss and refreshes recency) and `put(key, value)` (evicts least recently used entry on overflow).',
    hint: 'JavaScript `Map` preserves insertion order: deleting and re-inserting moves a key to the end; `map.keys().next().value` yields the oldest key.',
    starterStub: `class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.cache = new Map();
  }
  get(key) {
    // TODO
    return -1;
  }
  put(key, value) {
    // TODO
  }
}`,
    referenceSolution: `class LRUCache {
  constructor(capacity) {
    this.capacity = capacity;
    this.cache = new Map();
  }
  get(key) {
    if (!this.cache.has(key)) return -1;
    const val = this.cache.get(key);
    this.cache.delete(key);
    this.cache.set(key, val);
    return val;
  }
  put(key, value) {
    if (this.cache.has(key)) {
      this.cache.delete(key);
    } else if (this.cache.size >= this.capacity) {
      const oldest = this.cache.keys().next().value;
      this.cache.delete(oldest);
    }
    this.cache.set(key, value);
  }
}

const c = new LRUCache(2);
c.put('a', 1); c.put('b', 2); c.get('a'); c.put('c', 3);
console.log('a:', c.get('a'), 'b(evicted):', c.get('b'));`,
    tests: [
      {
        name: 'Evicts least recently accessed item on overflow',
        expectedLabel: "get('b') === -1 after accessing 'a'",
        run: (Cls) => {
          if (typeof Cls !== 'function') return { passed: false, actual: 'LRUCache missing' };
          const c = new Cls(2);
          c.put('a', 1);
          c.put('b', 2);
          const a1 = c.get('a');
          c.put('c', 3);
          const b = c.get('b');
          return { passed: a1 === 1 && b === -1, actual: `get(a)=${a1}, get(b)=${b}` };
        },
      },
      {
        name: 'Updating existing key does not evict peers',
        expectedLabel: "get('b') === 20, get('a') === 1",
        run: (Cls) => {
          if (typeof Cls !== 'function') return { passed: false, actual: 'missing' };
          const c = new Cls(2);
          c.put('a', 1);
          c.put('b', 2);
          c.put('b', 20);
          return { passed: c.get('b') === 20 && c.get('a') === 1, actual: `a=${c.get('a')}, b=${c.get('b')}` };
        },
      },
      {
        name: 'Returns -1 on missing cache keys',
        expectedLabel: "get('missing') === -1",
        run: (Cls) => {
          if (typeof Cls !== 'function') return { passed: false, actual: 'missing' };
          const c = new Cls(1);
          const v = c.get('missing');
          return { passed: v === -1, actual: `got ${v}` };
        },
      },
    ],
    solutionExplanation:
      'In JavaScript, `Map` maintains insertion order with O(1) delete/set. In Python/Java/C++, pair a Hash Map with a Doubly Linked List.',
  },
  {
    id: 'be_ratelimit',
    domain: 'backend',
    title: 'Token Bucket API Rate Limiter',
    difficulty: 'Medium',
    exportSymbol: 'TokenBucketLimiter',
    timeComplexity: 'O(1) check',
    spaceComplexity: 'O(1) per bucket',
    description:
      'Build `TokenBucketLimiter(capacity, refillPerSec)` with `allowRequest(cost = 1, nowMs = Date.now())` enforcing burst limits and lazy fractional refills.',
    hint: 'Compute elapsed seconds `(nowMs - lastRefill) / 1000`, add `elapsed * refillPerSec` capped at `capacity`, then deduct `cost` if available.',
    starterStub: `class TokenBucketLimiter {
  constructor(capacity, refillPerSec, initialMs = Date.now()) {
    this.capacity = capacity;
    this.refillPerSec = refillPerSec;
    this.tokens = capacity;
    this.lastRefill = initialMs;
  }
  allowRequest(cost = 1, nowMs = Date.now()) {
    // TODO: refill tokens based on elapsed time and check >= cost
    return false;
  }
}`,
    referenceSolution: `class TokenBucketLimiter {
  constructor(capacity, refillPerSec, initialMs = Date.now()) {
    this.capacity = capacity;
    this.refillPerSec = refillPerSec;
    this.tokens = capacity;
    this.lastRefill = initialMs;
  }
  allowRequest(cost = 1, nowMs = Date.now()) {
    const elapsedSec = Math.max(0, (nowMs - this.lastRefill) / 1000);
    this.tokens = Math.min(this.capacity, this.tokens + elapsedSec * this.refillPerSec);
    this.lastRefill = nowMs;
    if (this.tokens >= cost) {
      this.tokens -= cost;
      return true;
    }
    return false;
  }
}

const rl = new TokenBucketLimiter(5, 2, 1000);
console.log('Burst 5:', rl.allowRequest(5, 1000), 'Blocked:', rl.allowRequest(1, 1000));`,
    tests: [
      {
        name: 'Permits burst up to capacity and rejects excess',
        expectedLabel: '5 allowed, 6th rejected',
        run: (Cls) => {
          if (typeof Cls !== 'function') return { passed: false, actual: 'missing' };
          const rl = new Cls(5, 1, 0);
          const first = rl.allowRequest(5, 0);
          const second = rl.allowRequest(1, 0);
          return { passed: first === true && second === false, actual: `burst=${first}, excess=${second}` };
        },
      },
      {
        name: 'Refills tokens linearly as time elapses',
        expectedLabel: '2 tokens available after 1000ms at 2/sec',
        run: (Cls) => {
          if (typeof Cls !== 'function') return { passed: false, actual: 'missing' };
          const rl = new Cls(5, 2, 0);
          rl.allowRequest(5, 0);
          const ok = rl.allowRequest(2, 1000);
          const fail = rl.allowRequest(1, 1000);
          return { passed: ok === true && fail === false, actual: `refilled2=${ok}, extra1=${fail}` };
        },
      },
      {
        name: 'Never refills past bucket capacity',
        expectedLabel: 'blocks request larger than capacity even after 60s',
        run: (Cls) => {
          if (typeof Cls !== 'function') return { passed: false, actual: 'missing' };
          const rl = new Cls(4, 10, 0);
          const res = rl.allowRequest(5, 60000);
          return { passed: res === false, actual: `got ${res}` };
        },
      },
    ],
    solutionExplanation:
      'Lazy token computation calculates elapsed refills on demand without background interval timers, matching how Redis + Lua gateways scale.',
  },
  {
    id: 'be_backoff',
    domain: 'backend',
    title: 'Capped Exponential Backoff Generator',
    difficulty: 'Easy',
    exportSymbol: 'computeBackoffSchedule',
    timeComplexity: 'O(A) where A is attempts',
    spaceComplexity: 'O(A)',
    description:
      'Write `computeBackoffSchedule(attempts, baseMs, capMs)` returning an array of retry delays `[Math.min(capMs, baseMs * 2^0), ...]`.',
    hint: 'Loop `i = 0..attempts-1` and push `Math.min(capMs, baseMs * Math.pow(2, i))`. Guard `attempts <= 0`.',
    starterStub: `function computeBackoffSchedule(attempts, baseMs = 100, capMs = 1000) {
  // TODO
  return [];
}`,
    referenceSolution: `function computeBackoffSchedule(attempts, baseMs = 100, capMs = 1000) {
  const schedule = [];
  for (let i = 0; i < attempts; i++) {
    schedule.push(Math.min(capMs, baseMs * Math.pow(2, i)));
  }
  return schedule;
}

console.log(computeBackoffSchedule(5, 100, 1000));`,
    tests: [
      {
        name: 'Computes geometric growth capped at max delay',
        expectedLabel: '[100, 200, 400, 800, 1000]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn(5, 100, 1000);
          return { passed: eq(out, [100, 200, 400, 800, 1000]), actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Returns empty array when attempts === 0',
        expectedLabel: '[]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn(0, 100, 1000);
          return { passed: eq(out, []), actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Caps immediately when baseMs exceeds capMs',
        expectedLabel: '[50, 50]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn(2, 200, 50);
          return { passed: eq(out, [50, 50]), actual: JSON.stringify(out) };
        },
      },
    ],
    solutionExplanation:
      'Capped backoff prevents absurd wait durations on later retries; pair with random jitter in distributed clients.',
  },
  {
    id: 'be_constant_eq',
    domain: 'security',
    title: 'Constant-Time Token / HMAC Comparison',
    difficulty: 'Medium',
    exportSymbol: 'constantTimeEqual',
    timeComplexity: 'O(N) non-short-circuiting',
    spaceComplexity: 'O(1)',
    description:
      'Implement `constantTimeEqual(a, b)` comparing two strings via bitwise XOR accumulation without breaking early on byte mismatches.',
    hint: 'Return `false` if types or lengths differ; otherwise OR `(a.charCodeAt(i) ^ b.charCodeAt(i))` across all indices and check `diff === 0`.',
    starterStub: `function constantTimeEqual(a, b) {
  // TODO: compare all characters via XOR accumulator without early return on mismatch
  return false;
}`,
    referenceSolution: `function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

console.log('Match?:', constantTimeEqual('abc99', 'abc99'));`,
    tests: [
      {
        name: 'Returns true for identical secret digests',
        expectedLabel: 'true',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: fn('a94a8fe5ccb19', 'a94a8fe5ccb19') === true, actual: String(fn('a94a8fe5ccb19', 'a94a8fe5ccb19')) };
        },
      },
      {
        name: 'Returns false on single character difference',
        expectedLabel: 'false',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: fn('a94a8fe5', 'x94a8fe5') === false, actual: String(fn('a94a8fe5', 'x94a8fe5')) };
        },
      },
      {
        name: 'Rejects mismatched string lengths cleanly',
        expectedLabel: 'false',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: fn('short', 'shorter') === false, actual: String(fn('short', 'shorter')) };
        },
      },
    ],
    solutionExplanation:
      'Evaluating every byte guarantees execution latency does not correlate with how many leading bytes of a secret token matched.',
  },

  // ================= ALGORITHMS =================
  {
    id: 'algo_longest_sub',
    domain: 'algorithms',
    title: 'Longest Substring Without Repeating Characters',
    difficulty: 'Medium',
    exportSymbol: 'lengthOfLongestSubstring',
    timeComplexity: 'O(N)',
    spaceComplexity: 'O(min(N, Alphabet))',
    description:
      'Given string `s`, return the integer length of the longest contiguous substring containing no duplicate characters.',
    hint: 'Track each character’s last seen index in a `Map`, advance `left = Math.max(left, lastSeen.get(ch) + 1)`, and update `maxLen`.',
    starterStub: `function lengthOfLongestSubstring(s) {
  // TODO: sliding window in O(N)
  return 0;
}`,
    referenceSolution: `function lengthOfLongestSubstring(s) {
  const seen = new Map();
  let left = 0, best = 0;
  for (let right = 0; right < s.length; right++) {
    const ch = s[right];
    if (seen.has(ch)) {
      left = Math.max(left, seen.get(ch) + 1);
    }
    seen.set(ch, right);
    best = Math.max(best, right - left + 1);
  }
  return best;
}

console.log('pwwkew ->', lengthOfLongestSubstring('pwwkew'));`,
    tests: [
      {
        name: 'Handles mixed repeating sequence abcabcbb -> 3',
        expectedLabel: '3',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const r = fn('abcabcbb');
          return { passed: r === 3, actual: String(r) };
        },
      },
      {
        name: 'Handles overlapping non-prefix match pwwkew -> 3',
        expectedLabel: '3',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const r = fn('pwwkew');
          return { passed: r === 3, actual: String(r) };
        },
      },
      {
        name: 'Handles empty and uniform strings cleanly',
        expectedLabel: "'' -> 0, 'bbbb' -> 1",
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const r1 = fn('');
          const r2 = fn('bbbb');
          return { passed: r1 === 0 && r2 === 1, actual: `empty=${r1}, uniform=${r2}` };
        },
      },
    ],
    solutionExplanation:
      'Maintaining `Math.max(left, lastIdx + 1)` ensures `left` never steps backward past an already trimmed window boundary.',
  },
  {
    id: 'algo_merge_intervals',
    domain: 'algorithms',
    title: 'Merge Overlapping Time Intervals',
    difficulty: 'Medium',
    exportSymbol: 'mergeIntervals',
    timeComplexity: 'O(N log N)',
    spaceComplexity: 'O(N)',
    description:
      'Given an array of `[start, end]` pairs, merge all overlapping or boundary-touching intervals and return them sorted ascending.',
    hint: 'Sort copies by `[0]`, push first interval to result, then compare each `cur[0] <= last[1]` to extend `last[1] = Math.max(last[1], cur[1])`.',
    starterStub: `function mergeIntervals(intervals) {
  // TODO
  return [];
}`,
    referenceSolution: `function mergeIntervals(intervals) {
  if (!intervals.length) return [];
  const sorted = intervals.map((x) => [...x]).sort((a, b) => a[0] - b[0]);
  const res = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const cur = sorted[i];
    const last = res[res.length - 1];
    if (cur[0] <= last[1]) {
      last[1] = Math.max(last[1], cur[1]);
    } else {
      res.push(cur);
    }
  }
  return res;
}

console.log(mergeIntervals([[1, 3], [2, 6], [8, 10]]));`,
    tests: [
      {
        name: 'Merges overlapping spans cleanly',
        expectedLabel: '[[1,6],[8,10],[15,18]]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn([[1, 3], [2, 6], [8, 10], [15, 18]]);
          return { passed: eq(out, [[1, 6], [8, 10], [15, 18]]), actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Merges boundary-touching unsorted pairs',
        expectedLabel: '[[1,7]]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn([[4, 7], [1, 4]]);
          return { passed: eq(out, [[1, 7]]), actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Handles empty list safely',
        expectedLabel: '[]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn([]);
          return { passed: eq(out, []), actual: JSON.stringify(out) };
        },
      },
    ],
    solutionExplanation:
      'Sorting by start time puts every potential merge candidate consecutively adjacent so one linear pass merges all overlaps.',
  },
  {
    id: 'algo_brackets',
    domain: 'algorithms',
    title: 'Balanced Bracket Stack Validator',
    difficulty: 'Easy',
    exportSymbol: 'isValidBrackets',
    timeComplexity: 'O(N)',
    spaceComplexity: 'O(N)',
    description:
      'Write `isValidBrackets(str)` verifying every `( )`, `{ }`, `[ ]` opens and closes in valid nested LIFO order.',
    hint: 'Push expected closing delimiter when seeing an opener; when seeing a closer, pop and confirm exact equality.',
    starterStub: `function isValidBrackets(str) {
  // TODO
  return false;
}`,
    referenceSolution: `function isValidBrackets(str) {
  const pairs = { '(': ')', '[': ']', '{': '}' };
  const stack = [];
  for (const ch of str) {
    if (pairs[ch]) {
      stack.push(pairs[ch]);
    } else if (stack.pop() !== ch) {
      return false;
    }
  }
  return stack.length === 0;
}

console.log('{[()]} ->', isValidBrackets('{[()]}'));`,
    tests: [
      {
        name: 'Accepts cleanly nested delimiters',
        expectedLabel: "'{[()]}' -> true",
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: fn('{[()]}') === true && fn('()[]{}') === true, actual: String(fn('{[()]}')) };
        },
      },
      {
        name: 'Rejects interleaved crossed brackets',
        expectedLabel: "'([)]' -> false",
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: fn('([)]') === false && fn(']') === false, actual: String(fn('([)]')) };
        },
      },
      {
        name: 'Rejects unclosed openers and accepts empty string',
        expectedLabel: "'((' -> false, '' -> true",
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: fn('((') === false && fn('') === true, actual: `open=${fn('((')}, empty=${fn('')}` };
        },
      },
    ],
    solutionExplanation:
      'Pushing the expected closing bracket reduces lookup branches and catches leftover openers via `stack.length === 0`.',
  },
  {
    id: 'algo_top_k',
    domain: 'algorithms',
    title: 'Top-K Most Frequent Resume Skills',
    difficulty: 'Medium',
    exportSymbol: 'topKFrequentSkills',
    timeComplexity: 'O(N + U log U)',
    spaceComplexity: 'O(U)',
    description:
      'Return the top `k` most frequent skill strings from `skills` ordered by descending frequency (ties broken alphabetically).',
    hint: 'Aggregate counts into a `Map`, sort entries by `(b[1] - a[1]) || a[0].localeCompare(b[0])`, and slice `k`.',
    starterStub: `function topKFrequentSkills(skills, k) {
  // TODO
  return [];
}`,
    referenceSolution: `function topKFrequentSkills(skills, k) {
  const counts = new Map();
  for (const s of skills) counts.set(s, (counts.get(s) || 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, k)
    .map(([skill]) => skill);
}

console.log(topKFrequentSkills(['React', 'SQL', 'React', 'Docker', 'SQL', 'React'], 2));`,
    tests: [
      {
        name: 'Ranks top 2 skills cleanly',
        expectedLabel: "['React', 'SQL']",
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn(['React', 'SQL', 'React', 'Docker', 'SQL', 'React'], 2);
          return { passed: eq(out, ['React', 'SQL']), actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Breaks frequency ties deterministically ascending',
        expectedLabel: "['AWS', 'Go']",
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn(['Go', 'AWS', 'Go', 'AWS', 'CSS'], 2);
          return { passed: eq(out, ['AWS', 'Go']), actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Handles k greater than unique items',
        expectedLabel: "['Python']",
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn(['Python', 'Python'], 5);
          return { passed: eq(out, ['Python']), actual: JSON.stringify(out) };
        },
      },
    ],
    solutionExplanation:
      'Counting unique skills takes O(N); for massive streaming vocabularies, use bucket sort (`O(N)`) or a bounded Min-Heap (`O(N log K)`).',
  },

  // ================= DATA SCIENCE & ML =================
  {
    id: 'ml_cosine',
    domain: 'data_ml',
    title: 'Cosine Similarity Between Skill Vectors',
    difficulty: 'Medium',
    exportSymbol: 'cosineSimilarity',
    timeComplexity: 'O(D) vector dimension',
    spaceComplexity: 'O(1)',
    description:
      'Compute normalized Cosine Similarity in `[0..1]` between equal-length numeric vectors `a` and `b`. Safely return `0` when either norm is zero.',
    hint: 'Sum `a[i] * b[i]`, `a[i]**2`, and `b[i]**2` in one pass. Guard `denom === 0` to prevent `NaN`.',
    starterStub: `function cosineSimilarity(a, b) {
  // TODO: return dot(a, b) / (||a|| * ||b||), returning 0 on zero vectors
  return 0;
}`,
    referenceSolution: `function cosineSimilarity(a, b) {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

console.log('Match score:', cosineSimilarity([1, 1, 0], [1, 1, 0]));`,
    tests: [
      {
        name: 'Identical non-zero vectors yield 1.0',
        expectedLabel: '1.0',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const r = fn([3, 4, 0], [3, 4, 0]);
          return { passed: Math.abs(r - 1) < 1e-6, actual: String(r) };
        },
      },
      {
        name: 'Orthogonal vectors yield 0.0',
        expectedLabel: '0',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const r = fn([1, 0, 0], [0, 1, 0]);
          return { passed: r === 0, actual: String(r) };
        },
      },
      {
        name: 'Zero vector returns 0 cleanly without NaN',
        expectedLabel: '0 (not NaN)',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const r = fn([0, 0, 0], [1, 2, 3]);
          return { passed: r === 0 && !Number.isNaN(r), actual: String(r) };
        },
      },
    ],
    solutionExplanation:
      'Cosine similarity measures orientation angle between TF-IDF or embedding vectors regardless of document length.',
  },
  {
    id: 'ml_zscore',
    domain: 'data_ml',
    title: 'Z-Score Outlier & Latency Spike Detector',
    difficulty: 'Medium',
    exportSymbol: 'detectSpikeIndices',
    timeComplexity: 'O(N)',
    spaceComplexity: 'O(1) aux',
    description:
      'Given numeric telemetry `values` and `threshold`, return array indices whose z-score `(x - mean) / stdDev` exceeds `threshold`. Return `[]` if `stdDev === 0`.',
    hint: 'Compute `mean`, then variance `sum((x - mean)^2) / N`, then `std = Math.sqrt(variance)`. Skip if `std === 0`.',
    starterStub: `function detectSpikeIndices(values, threshold = 1.5) {
  // TODO: compute mean & stdDev and return outlier indices
  return [];
}`,
    referenceSolution: `function detectSpikeIndices(values, threshold = 1.5) {
  if (!values.length) return [];
  const mean = values.reduce((s, x) => s + x, 0) / values.length;
  const variance = values.reduce((s, x) => s + (x - mean) ** 2, 0) / values.length;
  const std = Math.sqrt(variance);
  if (std === 0) return [];
  const spikes = [];
  values.forEach((v, idx) => {
    if ((v - mean) / std > threshold) spikes.push(idx);
  });
  return spikes;
}

console.log('Spike indices:', detectSpikeIndices([10, 11, 10, 12, 95], 1.5));`,
    tests: [
      {
        name: 'Flags clear latency spike index',
        expectedLabel: '[4]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn([10, 11, 10, 12, 95], 1.5);
          return { passed: eq(out, [4]), actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Returns [] for zero-variance uniform series (no divide-by-zero)',
        expectedLabel: '[]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn([20, 20, 20, 20], 1.5);
          return { passed: eq(out, []), actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Returns [] for steady tight values',
        expectedLabel: '[]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn([10, 11, 10, 11], 2.0);
          return { passed: eq(out, []), actual: JSON.stringify(out) };
        },
      },
    ],
    solutionExplanation:
      'Dividing zero-variance samples produces `NaN` unless `std === 0` is explicitly guarded first.',
  },
  {
    id: 'ml_tfidf',
    domain: 'data_ml',
    title: 'Normalized Term Frequency (TF) Map',
    difficulty: 'Easy',
    exportSymbol: 'computeTermFrequency',
    timeComplexity: 'O(N) tokens',
    spaceComplexity: 'O(U) unique tokens',
    description:
      'Compute case-insensitive Term Frequency (`count / totalTokens`) rounded or exact for an array of document words.',
    hint: 'Normalize with `.toLowerCase()`, tally counts, then divide each count by `tokens.length`.',
    starterStub: `function computeTermFrequency(tokens) {
  // TODO: return { lowercaseTerm: count / total }
  return {};
}`,
    referenceSolution: `function computeTermFrequency(tokens) {
  if (!tokens.length) return {};
  const tf = {};
  for (const raw of tokens) {
    const t = String(raw).toLowerCase();
    tf[t] = (tf[t] || 0) + 1;
  }
  for (const k of Object.keys(tf)) {
    tf[k] = tf[k] / tokens.length;
  }
  return tf;
}

console.log(computeTermFrequency(['Python', 'SQL', 'python', 'ML']));`,
    tests: [
      {
        name: 'Folds case and computes exact proportions',
        expectedLabel: "{ python: 0.5, sql: 0.25, ml: 0.25 }",
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const res = fn(['Python', 'SQL', 'python', 'ML']);
          return {
            passed: res?.python === 0.5 && res?.sql === 0.25 && res?.ml === 0.25,
            actual: JSON.stringify(res),
          };
        },
      },
      {
        name: 'Handles empty token array cleanly',
        expectedLabel: '{}',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const res = fn([]);
          return { passed: eq(res, {}), actual: JSON.stringify(res) };
        },
      },
      {
        name: 'Total probability mass equals 1.0',
        expectedLabel: 'sum === 1',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const res = fn(['a', 'b', 'c', 'a', 'b']);
          const sum = Object.values(res || {}).reduce((acc, v) => acc + v, 0);
          return { passed: Math.abs(sum - 1) < 1e-6, actual: `sum=${sum}` };
        },
      },
    ],
    solutionExplanation:
      'Normalizing raw frequencies by document length ensures verbose resumes do not unfairly outscore concise resumes simply via repetition.',
  },

  // ================= CLOUD / DEVOPS / SRE =================
  {
    id: 'ops_pods',
    domain: 'devops',
    title: 'Kubernetes Pod Health & OOMKilled Triager',
    difficulty: 'Easy',
    exportSymbol: 'analyzePodHealth',
    timeComplexity: 'O(P * C)',
    spaceComplexity: 'O(P)',
    description:
      'Return anomaly objects for containers with `restartCount > 5` or `lastState?.terminated?.reason === "OOMKilled"`.',
    hint: 'Guard nested fields with optional chaining `?.` so pods with running containers and no `lastState` do not throw.',
    starterStub: `function analyzePodHealth(pods) {
  // TODO: flag containers with restartCount > 5 or reason === 'OOMKilled'
  return [];
}`,
    referenceSolution: `function analyzePodHealth(pods) {
  const issues = [];
  for (const pod of pods) {
    for (const status of pod.containerStatuses || []) {
      if (status.restartCount > 5) {
        issues.push({ pod: pod.name, issue: 'Frequent Restarts', count: status.restartCount });
      }
      if (status.lastState?.terminated?.reason === 'OOMKilled') {
        issues.push({ pod: pod.name, issue: 'OOMKilled', code: 137 });
      }
    }
  }
  return issues;
}

console.log(analyzePodHealth([{ name: 'api-1', containerStatuses: [{ restartCount: 8 }] }]));`,
    tests: [
      {
        name: 'Flags OOMKilled pods with code 137',
        expectedLabel: 'includes OOMKilled entry',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn([{ name: 'worker-1', containerStatuses: [{ restartCount: 1, lastState: { terminated: { reason: 'OOMKilled' } } }] }]);
          return { passed: Array.isArray(out) && out.length === 1 && out[0].pod === 'worker-1', actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Flags high restartCount > 5 and skips healthy pods',
        expectedLabel: 'only auth-api flagged',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn([
            { name: 'healthy-web', containerStatuses: [{ restartCount: 0 }] },
            { name: 'auth-api', containerStatuses: [{ restartCount: 12 }] },
          ]);
          return { passed: out.length === 1 && out[0].pod === 'auth-api', actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Safely handles pods missing containerStatuses',
        expectedLabel: '[] without throwing',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn([{ name: 'pending-pod' }]);
          return { passed: eq(out, []), actual: JSON.stringify(out) };
        },
      },
    ],
    solutionExplanation:
      'Defensive optional chaining avoids null dereferences when inspecting pods in Pending/ContainerCreating phases.',
  },
  {
    id: 'ops_percentile',
    domain: 'devops',
    title: 'Numeric P95 / P99 Tail Latency Calculator',
    difficulty: 'Medium',
    exportSymbol: 'calculatePercentile',
    timeComplexity: 'O(N log N)',
    spaceComplexity: 'O(N)',
    description:
      'Compute nearest-rank percentile `p` (`0..100`) on numeric latency array `samples`. Return `null` for empty inputs. Watch JS `.sort()` trap!',
    hint: 'Sort numeric copy with `(a, b) => a - b` (default `.sort()` sorts numbers as strings!), then index `Math.max(0, Math.ceil((p / 100) * n) - 1)`.',
    starterStub: `function calculatePercentile(samples, p) {
  // TODO: return null if empty; watch out for JavaScript string sort behavior!
  return null;
}`,
    referenceSolution: `function calculatePercentile(samples, p) {
  if (!samples || !samples.length) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

console.log('P95:', calculatePercentile([100, 12, 5, 45, 9], 95));`,
    tests: [
      {
        name: 'Correctly computes numeric P95 without string-sort bug (100 > 20)',
        expectedLabel: '100',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const r = fn([100, 20, 5, 10, 50], 95);
          return { passed: r === 100, actual: String(r) };
        },
      },
      {
        name: 'Computes P50 median across 4 values cleanly',
        expectedLabel: '20',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const r = fn([80, 10, 20, 40], 50);
          return { passed: r === 20 || r === 40, actual: String(r) };
        },
      },
      {
        name: 'Returns null on empty sample array',
        expectedLabel: 'null',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: fn([], 99) === null, actual: String(fn([], 99)) };
        },
      },
    ],
    solutionExplanation:
      'Passing `(a, b) => a - b` ensures multi-digit latencies like 1000ms sort numerically rather than alphabetically before 20ms.',
  },
  {
    id: 'ops_topo',
    domain: 'devops',
    title: 'Service Deployment Order (Topological DAG)',
    difficulty: 'Hard',
    exportSymbol: 'resolveDeployOrder',
    timeComplexity: 'O(V + E)',
    spaceComplexity: 'O(V + E)',
    description:
      'Given `services` list and `[service, dependsOn]` edges, return a valid deployment order where dependencies boot first, or `null` if cyclic.',
    hint: 'Build `inDegree` counts (`service` needs `dependsOn`, so edge `dependsOn -> service`), enqueue 0 in-degree nodes (Kahn algorithm), and verify `order.length === services.length`.',
    starterStub: `function resolveDeployOrder(services, deps) {
  // deps is array of [service, dependency] meaning dependency must deploy before service
  // Return ordered array or null if a cycle exists
  return [];
}`,
    referenceSolution: `function resolveDeployOrder(services, deps) {
  const graph = new Map(services.map((s) => [s, []]));
  const inDegree = new Map(services.map((s) => [s, 0]));
  for (const [svc, prereq] of deps) {
    if (!graph.has(prereq)) graph.set(prereq, []);
    graph.get(prereq).push(svc);
    inDegree.set(svc, (inDegree.get(svc) || 0) + 1);
  }
  const queue = [];
  for (const [svc, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(svc);
  }
  const order = [];
  while (queue.length) {
    const cur = queue.shift();
    order.push(cur);
    for (const next of graph.get(cur) || []) {
      inDegree.set(next, inDegree.get(next) - 1);
      if (inDegree.get(next) === 0) queue.push(next);
    }
  }
  return order.length === services.length ? order : null;
}

console.log(resolveDeployOrder(['db', 'cache', 'api'], [['api', 'db'], ['api', 'cache']]));`,
    tests: [
      {
        name: 'Boots dependencies before dependent services',
        expectedLabel: 'db & cache appear before api',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const ord = fn(['api', 'db', 'cache'], [['api', 'db'], ['api', 'cache']]);
          const valid = Array.isArray(ord) && ord.length === 3 && ord.indexOf('db') < ord.indexOf('api') && ord.indexOf('cache') < ord.indexOf('api');
          return { passed: valid, actual: JSON.stringify(ord) };
        },
      },
      {
        name: 'Detects circular dependency deadlocks and returns null',
        expectedLabel: 'null',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const ord = fn(['a', 'b'], [['a', 'b'], ['b', 'a']]);
          return { passed: ord === null, actual: JSON.stringify(ord) };
        },
      },
      {
        name: 'Includes standalone services with no dependencies',
        expectedLabel: 'includes all 3 nodes',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const ord = fn(['metrics', 'db', 'api'], [['api', 'db']]);
          return { passed: Array.isArray(ord) && ord.length === 3 && ord.includes('metrics'), actual: JSON.stringify(ord) };
        },
      },
    ],
    solutionExplanation:
      'Kahn BFS guarantees prerequisites finish before dependents and naturally spots deadlocks whenever processed nodes fall short of total services.',
  },

  // ================= CYBERSECURITY =================
  {
    id: 'sec_ssrf',
    domain: 'security',
    title: 'SSRF Defense: Public HTTPS URL Validator',
    difficulty: 'Hard',
    exportSymbol: 'isSafePublicHttpsUrl',
    timeComplexity: 'O(1)',
    spaceComplexity: 'O(1)',
    description:
      'Validate `rawUrl`: accept only valid `https:` URLs and block `localhost`, IPv6 loopback `::1`, cloud metadata `169.254.*`, and private RFC1918 ranges.',
    hint: 'Parse via `new URL(rawUrl)`. Reject anything where `u.protocol !== "https:"` or `u.hostname` matches loopback/private ranges.',
    starterStub: `function isSafePublicHttpsUrl(rawUrl) {
  // TODO: parse URL safely, enforce https:, block localhost/127.x/10.x/169.254.x/192.168.x/172.16-31.x
  return false;
}`,
    referenceSolution: `function isSafePublicHttpsUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    if (h === 'localhost' || h === '[::1]' || h === '::1') return false;
    if (/^(127\\.|10\\.|169\\.254\\.|192\\.168\\.|172\\.(1[6-9]|2\\d|3[01])\\.)/.test(h)) {
      return false;
    }
    return Boolean(h);
  } catch {
    return false;
  }
}

console.log('Metadata blocked?:', !isSafePublicHttpsUrl('http://169.254.169.254/latest/meta-data/'));`,
    tests: [
      {
        name: 'Blocks AWS/GCP metadata IP & private RFC1918 subnets',
        expectedLabel: 'both return false',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const a = fn('https://169.254.169.254/latest');
          const b = fn('https://10.0.12.4/internal');
          const c = fn('https://127.0.0.1:8000/admin');
          return { passed: !a && !b && !c, actual: `meta=${a}, priv10=${b}, loop=${c}` };
        },
      },
      {
        name: 'Rejects unencrypted http:// and malformed URLs',
        expectedLabel: 'false',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: !fn('http://example.com') && !fn('not-a-url'), actual: 'checked http & malformed' };
        },
      },
      {
        name: 'Allows valid public HTTPS destinations',
        expectedLabel: 'true',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const ok = fn('https://api.github.com/repos');
          return { passed: ok === true, actual: String(ok) };
        },
      },
    ],
    solutionExplanation:
      'Production SSRF guards also validate resolved DNS IPs right before connecting and disable automatic HTTP redirects to internal targets.',
  },
  {
    id: 'sec_beaconing',
    domain: 'security',
    title: 'Detect Periodic C2 Beaconing Jitter',
    difficulty: 'Medium',
    exportSymbol: 'isBeaconingPattern',
    timeComplexity: 'O(N)',
    spaceComplexity: 'O(N)',
    description:
      'Given sorted epoch `timestampsSec`, return `true` if `>= 4` timestamps exist and interval jitter `(maxGap - minGap) / avgGap <= maxJitterRatio` (and `avgGap > 0`).',
    hint: 'Compute consecutive diffs `t[i] - t[i-1]`, find min, max, and average gap, then compare `(max - min) / avg <= maxJitterRatio`.',
    starterStub: `function isBeaconingPattern(timestampsSec, maxJitterRatio = 0.2) {
  // TODO
  return false;
}`,
    referenceSolution: `function isBeaconingPattern(timestampsSec, maxJitterRatio = 0.2) {
  if (!Array.isArray(timestampsSec) || timestampsSec.length < 4) return false;
  const gaps = [];
  for (let i = 1; i < timestampsSec.length; i++) {
    gaps.push(timestampsSec[i] - timestampsSec[i - 1]);
  }
  const avg = gaps.reduce((s, g) => s + g, 0) / gaps.length;
  if (avg <= 0) return false;
  const span = Math.max(...gaps) - Math.min(...gaps);
  return span / avg <= maxJitterRatio;
}

console.log('Periodic beacon?:', isBeaconingPattern([0, 60, 122, 180, 241], 0.2));`,
    tests: [
      {
        name: 'Flags steady 60s +/- 2s heartbeat polling',
        expectedLabel: 'true',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const r = fn([0, 60, 122, 180, 241], 0.2);
          return { passed: r === true, actual: String(r) };
        },
      },
      {
        name: 'Ignores irregular human browsing intervals',
        expectedLabel: 'false',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const r = fn([0, 2, 180, 184, 920], 0.2);
          return { passed: r === false, actual: String(r) };
        },
      },
      {
        name: 'Requires at least 4 packet timestamps',
        expectedLabel: 'false for 3 timestamps',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const r = fn([0, 60, 120], 0.2);
          return { passed: r === false, actual: String(r) };
        },
      },
    ],
    solutionExplanation:
      'Low relative inter-arrival spread reveals automated malware check-ins beneath encrypted HTTPS traffic.',
  },
  {
    id: 'sec_bruteforce',
    domain: 'security',
    title: 'Brute-Force Sliding Window Log Detector',
    difficulty: 'Easy',
    exportSymbol: 'detectBruteForceIPs',
    timeComplexity: 'O(E log E)',
    spaceComplexity: 'O(E)',
    description:
      'From auth logs `{ ip, ts, ok }`, return unique flagged IPs having `>= limit` failed attempts (`ok === false`) inside any `windowSec` second span.',
    hint: 'Group failed timestamps per IP, sort ascending, and use two pointers `right - left + 1 >= limit` while shrinking `ts[right] - ts[left] > windowSec`.',
    starterStub: `function detectBruteForceIPs(events, windowSec = 60, limit = 3) {
  // TODO
  return [];
}`,
    referenceSolution: `function detectBruteForceIPs(events, windowSec = 60, limit = 3) {
  const byIp = new Map();
  for (const ev of events) {
    if (ev.ok) continue;
    if (!byIp.has(ev.ip)) byIp.set(ev.ip, []);
    byIp.get(ev.ip).push(ev.ts);
  }
  const flagged = [];
  for (const [ip, times] of byIp.entries()) {
    times.sort((a, b) => a - b);
    let left = 0;
    for (let right = 0; right < times.length; right++) {
      while (times[right] - times[left] > windowSec) left++;
      if (right - left + 1 >= limit) {
        flagged.push(ip);
        break;
      }
    }
  }
  return flagged;
}`,
    tests: [
      {
        name: 'Detects burst failures within sliding window',
        expectedLabel: "['198.51.100.7']",
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const logs = [
            { ip: '198.51.100.7', ts: 100, ok: false },
            { ip: '198.51.100.7', ts: 120, ok: false },
            { ip: '198.51.100.7', ts: 150, ok: false },
            { ip: '203.0.113.2', ts: 100, ok: true },
            { ip: '203.0.113.2', ts: 105, ok: true },
            { ip: '203.0.113.2', ts: 110, ok: true },
          ];
          const out = fn(logs, 60, 3);
          return { passed: eq(out, ['198.51.100.7']), actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Ignores spread-out typos beyond window',
        expectedLabel: '[]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const logs = [
            { ip: '1.1.1.1', ts: 10, ok: false },
            { ip: '1.1.1.1', ts: 100, ok: false },
            { ip: '1.1.1.1', ts: 250, ok: false },
          ];
          const out = fn(logs, 60, 3);
          return { passed: eq(out, []), actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Handles unsorted timestamps safely',
        expectedLabel: "['9.9.9.9']",
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const logs = [
            { ip: '9.9.9.9', ts: 40, ok: false },
            { ip: '9.9.9.9', ts: 10, ok: false },
            { ip: '9.9.9.9', ts: 25, ok: false },
          ];
          const out = fn(logs, 60, 3);
          return { passed: eq(out, ['9.9.9.9']), actual: JSON.stringify(out) };
        },
      },
    ],
    solutionExplanation:
      'Sliding windows accurately detect credential-stuffing bursts even across clock minute boundaries.',
  },

  // ================= MOBILE / GAME / PRODUCT =================
  {
    id: 'mob_fuzzy',
    domain: 'mobile',
    title: 'Command Palette Subsequence Fuzzy Search',
    difficulty: 'Medium',
    exportSymbol: 'fuzzyMatchScore',
    timeComplexity: 'O(T) text length',
    spaceComplexity: 'O(1)',
    description:
      'Match all characters of `query` in order inside `text` (case-insensitive). Return a positive integer score (higher on consecutive hits), or `-1` if no match.',
    hint: 'Walk pointers `qi` and `ti`; award extra bonus when previous index matched consecutively (`prevIdx === ti - 1`) or at word start.',
    starterStub: `function fuzzyMatchScore(query, text) {
  // TODO: return positive score if subsequence matches, else -1
  return -1;
}`,
    referenceSolution: `function fuzzyMatchScore(query, text) {
  const q = query.toLowerCase();
  const t = text.toLowerCase();
  if (!q) return 0;
  let qi = 0, score = 0, prevMatch = -2;
  for (let ti = 0; ti < t.length && qi < q.length; ti++) {
    if (t[ti] === q[qi]) {
      score += prevMatch === ti - 1 ? 10 : 3;
      if (ti === 0) score += 5;
      prevMatch = ti;
      qi++;
    }
  }
  return qi === q.length ? score : -1;
}`,
    tests: [
      {
        name: 'Matches ordered abbreviation queries across words',
        expectedLabel: 'score > 0',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const s = fn('ra', 'Resume Analyzer');
          return { passed: typeof s === 'number' && s > 0, actual: String(s) };
        },
      },
      {
        name: 'Ranks contiguous prefix match higher than scattered match',
        expectedLabel: "score('code', 'Code Lab') > score('code', 'c_o_d_e')",
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const direct = fn('code', 'Code Lab');
          const sparse = fn('code', 'c_o_d_e');
          return { passed: direct > sparse && sparse > 0, actual: `direct=${direct}, sparse=${sparse}` };
        },
      },
      {
        name: 'Returns -1 when character order is invalid',
        expectedLabel: '-1',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: fn('zyx', 'analyzer') === -1, actual: String(fn('zyx', 'analyzer')) };
        },
      },
    ],
    solutionExplanation:
      'Single-pass subsequence scoring powers responsive command palettes and mobile search pickers without external search deps.',
  },
  {
    id: 'game_aabb',
    domain: 'mobile',
    title: '2D Bounding Box (AABB) Collision Check',
    difficulty: 'Easy',
    exportSymbol: 'boxesOverlap',
    timeComplexity: 'O(1)',
    spaceComplexity: 'O(1)',
    description:
      'Implement `boxesOverlap(a, b)` for rectangles `{ x, y, w, h }`. Strict edge-touching without interior overlap should return `false`.',
    hint: 'Two axis-aligned boxes overlap iff both X projections AND Y projections strictly overlap: `a.x < b.x + b.w && a.x + a.w > b.x ...`.',
    starterStub: `function boxesOverlap(a, b) {
  // TODO
  return false;
}`,
    referenceSolution: `function boxesOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}`,
    tests: [
      {
        name: 'Detects intersecting hitboxes',
        expectedLabel: 'true',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const r = fn({ x: 0, y: 0, w: 20, h: 20 }, { x: 10, y: 10, w: 20, h: 20 });
          return { passed: r === true, actual: String(r) };
        },
      },
      {
        name: 'Treats strictly edge-touching boxes as non-overlapping',
        expectedLabel: 'false',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const r = fn({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 });
          return { passed: r === false, actual: String(r) };
        },
      },
      {
        name: 'Handles disjoint separated boxes',
        expectedLabel: 'false',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const r = fn({ x: 0, y: 0, w: 5, h: 5 }, { x: 20, y: 20, w: 5, h: 5 });
          return { passed: r === false, actual: String(r) };
        },
      },
    ],
    solutionExplanation:
      'Separating Axis Theorem on axis-aligned boxes reduces collision checks to 4 float comparisons in O(1).',
  },
  {
    id: 'pm_rice',
    domain: 'ui_ux_product',
    title: 'RICE Product Backlog Prioritization Ranker',
    difficulty: 'Easy',
    exportSymbol: 'rankRoadmapRICE',
    timeComplexity: 'O(N log N)',
    spaceComplexity: 'O(N)',
    description:
      'Compute `score = +((reach * impact * confidence) / Math.max(effort, 0.5)).toFixed(2)` for `{ title, reach, impact, confidence, effort }` items and sort highest score first.',
    hint: 'Map each item to include computed `score`, then `.sort((a, b) => b.score - a.score)`.',
    starterStub: `function rankRoadmapRICE(items) {
  // TODO: return items with numeric 'score' property sorted descending
  return [];
}`,
    referenceSolution: `function rankRoadmapRICE(items) {
  return items
    .map((item) => ({
      ...item,
      score: Number(((item.reach * item.impact * item.confidence) / Math.max(item.effort || 1, 0.5)).toFixed(2)),
    }))
    .sort((a, b) => b.score - a.score);
}`,
    tests: [
      {
        name: 'Ranks higher leverage/lower effort item first',
        expectedLabel: 'Quick Fix beats Heavy Rewrite',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn([
            { title: 'Heavy Rewrite', reach: 100, impact: 2, confidence: 0.8, effort: 10 },
            { title: 'Quick Fix', reach: 500, impact: 2, confidence: 0.9, effort: 1 },
          ]);
          return { passed: out[0]?.title === 'Quick Fix' && out[0]?.score === 900, actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Handles empty backlog cleanly',
        expectedLabel: '[]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: eq(fn([]), []), actual: JSON.stringify(fn([])) };
        },
      },
      {
        name: 'Guards effort = 0 without Infinity/NaN',
        expectedLabel: 'finite numeric score',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn([{ title: 'ZeroEffort', reach: 10, impact: 1, confidence: 1, effort: 0 }]);
          return { passed: Number.isFinite(out?.[0]?.score), actual: JSON.stringify(out) };
        },
      },
    ],
    solutionExplanation:
      'RICE quantifies engineering ROI cleanly and flooring denominator effort avoids divide-by-zero distortion on tiny chores.',
  },

  // ================= EXTRA FRONTEND, ALGORITHMS & SECURITY =================
  {
    id: 'fe_promise_all',
    domain: 'frontend',
    title: 'Implement Custom Promise.all Polyfill',
    difficulty: 'Hard',
    exportSymbol: 'promiseAll',
    timeComplexity: 'O(N) coordination',
    spaceComplexity: 'O(N) result buffer',
    description:
      'Implement `promiseAll(items)` resolving an array of results in original index order (handling raw non-promise values too), and rejecting immediately if any input rejects.',
    hint: 'Return a `new Promise`. Keep a counter of remaining resolutions; assign `results[idx] = val` by index, NOT `.push()`, so slow early items stay at index 0.',
    starterStub: `function promiseAll(items) {
  // TODO: resolve values preserving input index order; reject on first error
  return Promise.resolve([]);
}`,
    referenceSolution: `function promiseAll(items) {
  return new Promise((resolve, reject) => {
    const arr = Array.from(items);
    if (arr.length === 0) return resolve([]);
    const results = new Array(arr.length);
    let completed = 0;
    arr.forEach((item, idx) => {
      Promise.resolve(item)
        .then((val) => {
          results[idx] = val;
          completed++;
          if (completed === arr.length) resolve(results);
        })
        .catch(reject);
    });
  });
}`,
    tests: [
      {
        name: 'Preserves input index order when earlier promise resolves slower',
        expectedLabel: "['slow', 'fast']",
        run: async (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const p1 = new Promise((r) => setTimeout(() => r('slow'), 25));
          const p2 = Promise.resolve('fast');
          const out = await fn([p1, p2]);
          return { passed: eq(out, ['slow', 'fast']), actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Rejects immediately when any child promise rejects',
        expectedLabel: "throws 'boom'",
        run: async (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const slow = new Promise((r) => setTimeout(() => r('ok'), 30));
          const fail = Promise.reject(new Error('boom'));
          fail.catch(() => {});
          try {
            const val = await fn([slow, fail]);
            return { passed: false, actual: `Unexpectedly resolved: ${JSON.stringify(val)}` };
          } catch (e) {
            return { passed: e?.message === 'boom', actual: e?.message || 'rejected' };
          }
        },
      },
      {
        name: 'Handles empty list and primitive scalars cleanly',
        expectedLabel: '[] and [1, 2]',
        run: async (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const a = await fn([]);
          const b = await fn([1, Promise.resolve(2)]);
          return { passed: eq(a, []) && eq(b, [1, 2]), actual: `${JSON.stringify(a)} | ${JSON.stringify(b)}` };
        },
      },
    ],
    solutionExplanation:
      'Storing into `results[idx]` instead of pushing guarantees order matches input positions regardless of resolution timing.',
  },
  {
    id: 'fe_deepclone',
    domain: 'frontend',
    title: 'Deep Object & Circular Graph Cloner',
    difficulty: 'Medium',
    exportSymbol: 'deepClone',
    timeComplexity: 'O(V + E) nodes & properties',
    spaceComplexity: 'O(V) WeakMap table',
    description:
      'Write `deepClone(val, seen = new WeakMap())` deeply duplicating nested plain objects and arrays without sharing nested mutations or looping infinitely on circular refs.',
    hint: 'Return primitives/null as-is; check `seen.get(val)` first; allocate `Array.isArray(val) ? [] : {}`, store in `seen`, then recurse on `Object.keys(val)`.',
    starterStub: `function deepClone(val, seen = new WeakMap()) {
  // TODO: deep copy objects/arrays safely, handling circular references
  return val;
}`,
    referenceSolution: `function deepClone(val, seen = new WeakMap()) {
  if (val === null || typeof val !== 'object') return val;
  if (seen.has(val)) return seen.get(val);
  const copy = Array.isArray(val) ? [] : {};
  seen.set(val, copy);
  for (const key of Object.keys(val)) {
    copy[key] = deepClone(val[key], seen);
  }
  return copy;
}`,
    tests: [
      {
        name: 'Clones nested objects without shared array mutations',
        expectedLabel: 'original untouched when clone nested array mutates',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const orig = { user: 'Ada', tags: ['JS', 'AI'] };
          const cloned = fn(orig);
          if (!cloned || !Array.isArray(cloned.tags)) return { passed: false, actual: 'invalid clone' };
          cloned.tags.push('Rust');
          return { passed: orig.tags.length === 2 && cloned.tags.length === 3, actual: `orig=${orig.tags.length}, clone=${cloned.tags.length}` };
        },
      },
      {
        name: 'Terminates safely on self-referential circular objects',
        expectedLabel: 'cloned.self === cloned && cloned !== orig',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const node = { name: 'root' };
          node.self = node;
          const c = fn(node);
          return { passed: Boolean(c && c !== node && c.self === c), actual: c === node ? 'shallow same ref' : 'circular ok' };
        },
      },
      {
        name: 'Preserves primitives and null cleanly',
        expectedLabel: '42 and null',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: fn(42) === 42 && fn(null) === null, actual: `${fn(42)}, ${fn(null)}` };
        },
      },
    ],
    solutionExplanation:
      'Saving the empty `copy` shell inside a `WeakMap` BEFORE recursing resolves cyclic graphs cleanly without leaking memory.',
  },
  {
    id: 'algo_two_sum',
    domain: 'algorithms',
    title: 'Single-Pass Two Sum Pair Finder',
    difficulty: 'Easy',
    exportSymbol: 'twoSum',
    timeComplexity: 'O(N)',
    spaceComplexity: 'O(N)',
    description:
      'Given `nums` and `target`, return sorted two indices `[i, j]` (`i < j`) whose values sum to `target`, or `null` if no pair exists.',
    hint: 'Keep `Map<value, index>` as you iterate. For each `nums[i]`, check if `target - nums[i]` was already stored.',
    starterStub: `function twoSum(nums, target) {
  // TODO: O(N) hash map lookup returning [i, j]
  return null;
}`,
    referenceSolution: `function twoSum(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (seen.has(need)) return [seen.get(need), i];
    seen.set(nums[i], i);
  }
  return null;
}`,
    tests: [
      {
        name: 'Finds valid index pair in unsorted input',
        expectedLabel: '[1, 2]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn([3, 2, 4], 6);
          return { passed: eq(out, [1, 2]), actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Handles duplicate complement numbers correctly',
        expectedLabel: '[0, 1]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn([3, 3], 6);
          return { passed: eq(out, [0, 1]), actual: JSON.stringify(out) };
        },
      },
      {
        name: 'Returns null when no pair matches',
        expectedLabel: 'null',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: fn([1, 2, 3], 10) === null, actual: JSON.stringify(fn([1, 2, 3], 10)) };
        },
      },
    ],
    solutionExplanation:
      'Inserting into the map AFTER checking complement prevents pairing an index with itself (`3 + 3 = 6`).',
  },
  {
    id: 'algo_group_anagrams',
    domain: 'algorithms',
    title: 'Group Anagram Token Buckets',
    difficulty: 'Medium',
    exportSymbol: 'groupAnagrams',
    timeComplexity: 'O(N * L log L)',
    spaceComplexity: 'O(N * L)',
    description:
      'Group `words` into buckets of anagrams using sorted letter canonical keys. Order of groups or words inside tests is checked canonically.',
    hint: 'Compute signature `word.split("").sort().join("")` inside a `Map<string, string[]>` and return `Array.from(map.values())`.',
    starterStub: `function groupAnagrams(words) {
  // TODO
  return [];
}`,
    referenceSolution: `function groupAnagrams(words) {
  const buckets = new Map();
  for (const w of words) {
    const key = w.split('').sort().join('');
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(w);
  }
  return Array.from(buckets.values());
}`,
    tests: [
      {
        name: 'Groups anagrams together across 3 buckets',
        expectedLabel: "3 groups: ['bat'], ['nat','tan'], ['ate','eat','tea']",
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn(['eat', 'tea', 'tan', 'ate', 'nat', 'bat']);
          const norm = (Array.isArray(out) ? out : [])
            .map((g) => [...g].sort().join(','))
            .sort();
          return {
            passed: eq(norm, ['ate,eat,tea', 'bat', 'nat,tan']),
            actual: JSON.stringify(out),
          };
        },
      },
      {
        name: 'Handles empty array safely',
        expectedLabel: '[]',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: eq(fn([]), []), actual: JSON.stringify(fn([])) };
        },
      },
      {
        name: 'Keeps empty-string group intact',
        expectedLabel: "[['', '']]",
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn(['', '']);
          return { passed: eq(out, [['', '']]), actual: JSON.stringify(out) };
        },
      },
    ],
    solutionExplanation:
      'Two strings are anagrams iff their sorted characters match; for very long strings, a 26-char frequency tuple avoids `L log L` sorting.',
  },
  {
    id: 'algo_coin_change',
    domain: 'algorithms',
    title: 'Minimum Coins DP (Bottom-Up)',
    difficulty: 'Medium',
    exportSymbol: 'minCoins',
    timeComplexity: 'O(Amount * Coins)',
    spaceComplexity: 'O(Amount)',
    description:
      'Given coin denominations `coins` and target `amount`, return the fewest coins needed to sum to `amount`, `0` if `amount === 0`, or `-1` if unreachable.',
    hint: 'Create `dp` array of size `amount + 1` initialized to `Infinity` (`dp[0] = 0`). Transition `dp[x] = Math.min(dp[x], dp[x - c] + 1)`.',
    starterStub: `function minCoins(coins, amount) {
  // TODO: bottom-up Dynamic Programming
  return -1;
}`,
    referenceSolution: `function minCoins(coins, amount) {
  const dp = new Array(amount + 1).fill(Infinity);
  dp[0] = 0;
  for (let a = 1; a <= amount; a++) {
    for (const c of coins) {
      if (a - c >= 0) dp[a] = Math.min(dp[a], dp[a - c] + 1);
    }
  }
  return dp[amount] === Infinity ? -1 : dp[amount];
}`,
    tests: [
      {
        name: 'Finds optimal non-greedy combination [1, 3, 4] -> 6 in 2 coins',
        expectedLabel: '2 (3 + 3)',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const r = fn([1, 3, 4], 6);
          return { passed: r === 2, actual: String(r) };
        },
      },
      {
        name: 'Returns -1 when exact change cannot be formed',
        expectedLabel: '-1 for [2] target 3',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: fn([2], 3) === -1, actual: String(fn([2], 3)) };
        },
      },
      {
        name: 'Returns 0 for zero amount',
        expectedLabel: '0',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: fn([1, 2, 5], 0) === 0, actual: String(fn([1, 2, 5], 0)) };
        },
      },
    ],
    solutionExplanation:
      'Greedy selection fails on `[1, 3, 4]` for target `6` (`4+1+1 = 3 coins` vs optimal `3+3 = 2 coins`). Bottom-up DP guarantees global minimum.',
  },
  {
    id: 'sec_xss_escape',
    domain: 'security',
    title: 'Context-Safe HTML Entity Escaper',
    difficulty: 'Easy',
    exportSymbol: 'escapeHtml',
    timeComplexity: 'O(N)',
    spaceComplexity: 'O(N)',
    description:
      'Write `escapeHtml(raw)` escaping `&`, `<`, `>`, `"`, and `\'` into `&amp;`, `&lt;`, `&gt;`, `&quot;`, and `&#39;` to neutralize reflected HTML/XSS payloads.',
    hint: 'Match `/[&<>"\']/g` cleanly in a single `.replace(...)` pass backed by an entity lookup object (escaping `&` inside the same pass avoids double-encoding!).',
    starterStub: `function escapeHtml(raw) {
  // TODO
  return String(raw || '');
}`,
    referenceSolution: `function escapeHtml(raw) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(raw ?? '').replace(/[&<>"']/g, (ch) => map[ch]);
}`,
    tests: [
      {
        name: 'Neutralizes injected <script> and quotes cleanly',
        expectedLabel: '&lt;script&gt;...&lt;/script&gt;',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn('<script>alert("xss")</script>');
          return { passed: out === '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;', actual: out };
        },
      },
      {
        name: 'Escapes ampersands without double-encoding tags',
        expectedLabel: 'R&amp;D &lt;team&gt;',
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          const out = fn('R&D <team>');
          return { passed: out === 'R&amp;D &lt;team&gt;', actual: out };
        },
      },
      {
        name: 'Handles single quotes cleanly',
        expectedLabel: "it&#39;s safe",
        run: (fn) => {
          if (typeof fn !== 'function') return { passed: false, actual: 'missing' };
          return { passed: fn("it's safe") === 'it&#39;s safe', actual: fn("it's safe") };
        },
      },
    ],
    solutionExplanation:
      'Performing a single regex replacement avoids mutating already-emitted `&lt;` ampersands.',
  },
];

// Fisher-Yates unbiased shuffle
export function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function pickRandomChallenges({
  role = 'Frontend Developer',
  difficulty = 'all',
  excludeIds = [],
  allowCrossDomain = false,
  count = 4,
} = {}) {
  const roleDomains = ROLE_TO_DOMAINS[role] || ['frontend', 'backend', 'algorithms'];
  const diffNorm = (difficulty || 'all').toLowerCase();
  const matchesDiff = (ch) => {
    if (diffNorm === 'all') return true;
    const mapped = diffNorm === 'intermediate' ? 'medium' : diffNorm === 'advanced' ? 'hard' : diffNorm;
    return ch.difficulty.toLowerCase() === mapped || ch.difficulty.toLowerCase() === diffNorm;
  };

  const excluded = new Set(excludeIds);
  const t1 = []; // unseen + role domain + difficulty
  const t2 = []; // unseen + difficulty
  const t3 = []; // unseen + role domain
  const t4 = []; // unseen
  const t5 = []; // fallback

  for (const ch of CODING_CHALLENGES) {
    const isUnseen = !excluded.has(ch.id);
    const inDomain = allowCrossDomain || roleDomains.includes(ch.domain);
    const okDiff = matchesDiff(ch);

    if (isUnseen && inDomain && okDiff) t1.push(ch);
    else if (isUnseen && okDiff) t2.push(ch);
    else if (isUnseen && inDomain) t3.push(ch);
    else if (isUnseen) t4.push(ch);
    else t5.push(ch);
  }

  const picked = [];
  const seen = new Set();
  for (const bucket of [t1, t2, t3, t4, t5]) {
    for (const item of shuffleArray(bucket)) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        picked.push(item);
        if (picked.length >= count) return picked;
      }
    }
  }
  return picked;
}

// Safely evaluate user code in isolated Function scope and execute real assertions
export async function executeChallengeTests(code, challenge) {
  const logs = [];
  const sandboxConsole = {
    log: (...args) =>
      logs.push(args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')),
    warn: (...args) =>
      logs.push('[WARN] ' + args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')),
    error: (...args) =>
      logs.push('[ERR] ' + args.map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ')),
  };

  const tStart = performance.now();

  if (challenge?.exportSymbol === 'CUSTOM_SNIPPET') {
    try {
      const fn = new Function('console', `"use strict";\n${code}`);
      fn(sandboxConsole);
      const elapsedMs = Number((performance.now() - tStart).toFixed(2));
      return {
        passed: true,
        passedCount: 1,
        total: 1,
        elapsedMs,
        logs,
        results: [{ name: 'Snippet executed cleanly', expected: 'Exit code 0', actual: 'Executed cleanly', passed: true }],
      };
    } catch (err) {
      return {
        passed: false,
        passedCount: 0,
        total: 1,
        elapsedMs: Number((performance.now() - tStart).toFixed(2)),
        logs: [...logs, `Runtime Error: ${err.message}`],
        results: [{ name: 'Snippet execution', expected: 'Exit code 0', actual: err.message, passed: false }],
        error: err.message,
      };
    }
  }

  let exported = null;
  try {
    const compiled = new Function(
      'console',
      `"use strict";\n${code}\n;return (typeof ${challenge.exportSymbol} !== "undefined" ? ${challenge.exportSymbol} : null);`
    );
    exported = compiled(sandboxConsole);
  } catch (compileOrRunErr) {
    const elapsedMs = Number((performance.now() - tStart).toFixed(2));
    return {
      passed: false,
      passedCount: 0,
      total: challenge.tests.length,
      elapsedMs,
      logs: [...logs, `Syntax / Runtime Error: ${compileOrRunErr.message}`],
      results: challenge.tests.map((tc) => ({
        name: tc.name,
        expected: tc.expectedLabel,
        actual: compileOrRunErr.message,
        passed: false,
      })),
      error: compileOrRunErr.message,
    };
  }

  const results = [];
  for (const tc of challenge.tests) {
    try {
      const outcome = await tc.run(exported);
      results.push({
        name: tc.name,
        expected: tc.expectedLabel,
        actual: outcome?.actual ?? '',
        passed: Boolean(outcome?.passed),
      });
    } catch (testErr) {
      results.push({
        name: tc.name,
        expected: tc.expectedLabel,
        actual: `Threw: ${testErr.message}`,
        passed: false,
      });
    }
  }

  const elapsedMs = Number((performance.now() - tStart).toFixed(2));
  const passedCount = results.filter((r) => r.passed).length;

  return {
    passed: passedCount === results.length,
    passedCount,
    total: results.length,
    elapsedMs,
    logs,
    results,
  };
}
