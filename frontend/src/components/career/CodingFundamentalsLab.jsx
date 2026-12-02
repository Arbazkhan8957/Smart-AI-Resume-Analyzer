import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { useTheme } from '../../context/ThemeContext';
import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../api/endpoints';
import {
  CODING_CHALLENGES,
  ALGORITHM_PATTERN_MATRIX,
  DOMAIN_LABELS,
  pickRandomChallenges,
  executeChallengeTests,
} from '../../data/codingChallenges';

const SESSION_STORAGE_KEY = 'smart_resume_coding_lab_progress_v2';

function readSavedProgress() {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return { solvedIds: [], bugsSolved: [], outputsSolved: [], blitzStreak: 0 };
    const parsed = JSON.parse(raw);
    return {
      solvedIds: Array.isArray(parsed.solvedIds) ? parsed.solvedIds : [],
      bugsSolved: Array.isArray(parsed.bugsSolved) ? parsed.bugsSolved : [],
      outputsSolved: Array.isArray(parsed.outputsSolved) ? parsed.outputsSolved : [],
      blitzStreak: typeof parsed.blitzStreak === 'number' ? parsed.blitzStreak : 0,
    };
  } catch {
    return { solvedIds: [], bugsSolved: [], outputsSolved: [], blitzStreak: 0 };
  }
}

export default function CodingFundamentalsLab({
  targetRole = 'Frontend Developer',
  missingSkills = [],
  claimedSkills = [],
  difficulty = 'all',
  activeView = 'all',
  setActiveView,
  shuffleNonce = 0,
}) {
  const { isDark } = useTheme();
  const initialProgress = useMemo(() => readSavedProgress(), []);

  // Stable string keys to prevent spurious effect re-runs on empty array identities
  const missingKey = (missingSkills || []).join('|');
  const claimedKey = (claimedSkills || []).join('|');

  // Persisted practice counters
  const [solvedChallengeIds, setSolvedChallengeIds] = useState(initialProgress.solvedIds);
  const [solvedBugIds, setSolvedBugIds] = useState(initialProgress.bugsSolved);
  const [solvedOutputIds, setSolvedOutputIds] = useState(initialProgress.outputsSolved);
  const [blitzStreak, setBlitzStreak] = useState(initialProgress.blitzStreak);

  useEffect(() => {
    try {
      localStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({
          solvedIds: solvedChallengeIds,
          bugsSolved: solvedBugIds,
          outputsSolved: solvedOutputIds,
          blitzStreak,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [solvedChallengeIds, solvedBugIds, solvedOutputIds, blitzStreak]);

  // Backend dynamic payload & independent per-section loading state
  const [loadingSection, setLoadingSection] = useState('');
  const [apiError, setApiError] = useState('');
  const [data, setData] = useState(null);
  const [quizCount, setQuizCount] = useState(10);

  const seenRef = useRef({
    challenges: [],
    quiz: [],
    tracks: [],
    bugs: [],
    output: [],
    drills: [],
  });

  // ---------------- MODULE 1: CODE SANDBOX (30 CHALLENGES + CATALOG BROWSER) ----------------
  const [allowCrossDomain, setAllowCrossDomain] = useState(false);
  const [showCatalog, setShowCatalog] = useState(false);
  const [catalogDomain, setCatalogDomain] = useState('all');
  const [dealtChallenges, setDealtChallenges] = useState(() =>
    pickRandomChallenges({ role: targetRole, difficulty, count: 6 })
  );
  const [selectedChallenge, setSelectedChallenge] = useState(() => dealtChallenges[0]);
  const [customSnippetMeta, setCustomSnippetMeta] = useState(null);
  const [code, setCode] = useState(() => dealtChallenges[0]?.starterStub || '');
  const [testRun, setTestRun] = useState(null);
  const [runningCode, setRunningCode] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showSolutionNotes, setShowSolutionNotes] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // ---------------- MODULE 2: BUG HUNT & OUTPUT LAB ----------------
  const [activeBugIdx, setActiveBugIdx] = useState(0);
  const [bugAnswers, setBugAnswers] = useState({});
  const [activeOutputIdx, setActiveOutputIdx] = useState(0);
  const [outputAnswers, setOutputAnswers] = useState({});

  // ---------------- MODULE 3: QUIZ ARENA ----------------
  const [instantFeedback, setInstantFeedback] = useState(true);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [submittedQuiz, setSubmittedQuiz] = useState(false);
  const [quizScore, setQuizScore] = useState(0);

  // ---------------- MODULE 4: BLUEPRINTS COPY TRACKER ----------------
  const [copiedTrackId, setCopiedTrackId] = useState('');

  // ---------------- MODULE 5: MATRIX + BIG-O BLITZ ----------------
  const [patternFilter, setPatternFilter] = useState('');
  const [drillIdx, setDrillIdx] = useState(0);
  const [drillSelectedOpt, setDrillSelectedOpt] = useState(null);

  const selectChallenge = useCallback((ch, useSolution = false) => {
    setCustomSnippetMeta(null);
    setSelectedChallenge(ch);
    setCode(useSolution ? ch.referenceSolution : ch.starterStub);
    setTestRun(null);
    setShowHint(false);
    setShowSolutionNotes(false);
  }, []);

  const openScratchpad = () => {
    setCustomSnippetMeta({
      id: 'scratchpad',
      title: 'Free JS Scratchpad',
      exportSymbol: 'CUSTOM_SNIPPET',
      tests: [{ name: 'Execute custom code', expectedLabel: 'Exit 0' }],
    });
    setCode(
      `// Write any custom JavaScript algorithm or test snippet here\nconst skills = ['Python', 'SQL', 'React', 'Docker'];\nconsole.log('Sorted skills:', [...skills].sort());`
    );
    setTestRun(null);
  };

  const dealNewChallengeHand = useCallback(
    (overrideCrossDomain) => {
      const cross = typeof overrideCrossDomain === 'boolean' ? overrideCrossDomain : allowCrossDomain;
      const hand = pickRandomChallenges({
        role: targetRole,
        difficulty,
        allowCrossDomain: cross,
        excludeIds: seenRef.current.challenges,
        count: 6,
      });
      seenRef.current.challenges = [
        ...seenRef.current.challenges.slice(-18),
        ...hand.map((c) => c.id),
      ];
      setDealtChallenges(hand);
      if (hand.length > 0) selectChallenge(hand[0], false);
    },
    [allowCrossDomain, targetRole, difficulty, selectChallenge]
  );

  useEffect(() => {
    dealNewChallengeHand();
  }, [targetRole, difficulty, allowCrossDomain, shuffleNonce]);

  const fetchBackendFundamentals = useCallback(
    async ({ focusSection = 'all', requestedCount = quizCount } = {}) => {
      setLoadingSection(focusSection);
      setApiError('');

      if (focusSection === 'all' || focusSection === 'quiz') {
        setSelectedAnswers({});
        setSubmittedQuiz(false);
        setQuizScore(0);
      }
      if (focusSection === 'all' || focusSection === 'bugs') {
        setBugAnswers({});
        setActiveBugIdx(0);
      }
      if (focusSection === 'all' || focusSection === 'output') {
        setOutputAnswers({});
        setActiveOutputIdx(0);
      }
      if (focusSection === 'all' || focusSection === 'drills') {
        setDrillIdx(0);
        setDrillSelectedOpt(null);
      }

      try {
        const res = await apiClient(API_ENDPOINTS.CAREER_CODING_FUNDAMENTALS, {
          body: {
            target_role: targetRole || 'Frontend Developer',
            missing_skills: missingSkills || [],
            claimed_skills: claimedSkills || [],
            difficulty,
            quiz_count: requestedCount,
            focus_section: focusSection,
            exclude_ids: {
              quiz: seenRef.current.quiz.slice(-36),
              tracks: seenRef.current.tracks.slice(-12),
              bugs: seenRef.current.bugs.slice(-12),
              output: seenRef.current.output.slice(-10),
              drills: seenRef.current.drills.slice(-12),
            },
          },
        });

        if (res?.quiz?.length) {
          seenRef.current.quiz = [
            ...seenRef.current.quiz.slice(-36),
            ...res.quiz.map((q) => q.source_id || q.id),
          ];
        }
        if (res?.tracks?.length) {
          seenRef.current.tracks = [
            ...seenRef.current.tracks.slice(-12),
            ...res.tracks.map((t) => t.id).filter(Boolean),
          ];
        }
        if (res?.debug_challenges?.length) {
          seenRef.current.bugs = [
            ...seenRef.current.bugs.slice(-12),
            ...res.debug_challenges.map((b) => b.source_id || b.id),
          ];
        }
        if (res?.output_drills?.length) {
          seenRef.current.output = [
            ...seenRef.current.output.slice(-10),
            ...res.output_drills.map((o) => o.source_id || o.id),
          ];
        }
        if (res?.complexity_drills?.length) {
          seenRef.current.drills = [
            ...seenRef.current.drills.slice(-12),
            ...res.complexity_drills.map((d) => d.source_id || d.id),
          ];
        }

        if (focusSection === 'all') {
          setData(res);
        } else {
          setData((prev) => ({
            ...(prev || {}),
            pool_stats: res.pool_stats || prev?.pool_stats,
            ...(focusSection === 'quiz' ? { quiz: res.quiz } : {}),
            ...(focusSection === 'bugs' ? { debug_challenges: res.debug_challenges } : {}),
            ...(focusSection === 'output' ? { output_drills: res.output_drills } : {}),
            ...(focusSection === 'tracks' ? { tracks: res.tracks } : {}),
            ...(focusSection === 'drills' ? { complexity_drills: res.complexity_drills } : {}),
          }));
        }
      } catch (err) {
        setApiError(err?.message || 'Unable to load randomized sets. Please try again.');
      } finally {
        setLoadingSection('');
      }
    },
    [targetRole, missingKey, claimedKey, difficulty, quizCount]
  );

  useEffect(() => {
    fetchBackendFundamentals({ focusSection: 'all', requestedCount: quizCount });
  }, [targetRole, missingKey, difficulty, shuffleNonce, fetchBackendFundamentals]);

  const handleRunCode = async () => {
    if (runningCode) return;
    setRunningCode(true);
    const activeTarget = customSnippetMeta || selectedChallenge;
    const outcome = await executeChallengeTests(code, activeTarget);
    setTestRun(outcome);
    setRunningCode(false);

    if (!customSnippetMeta && outcome.passed && selectedChallenge?.id) {
      setSolvedChallengeIds((prev) =>
        prev.includes(selectedChallenge.id) ? prev : [...prev, selectedChallenge.id]
      );
      apiClient(API_ENDPOINTS.CAREER_ACTIVITY, {
        body: {
          activity_type: 'coding_challenge',
          target_role: targetRole,
          item_title: selectedChallenge.title || selectedChallenge.id,
          score: 100,
        },
      }).catch(() => {});
    }
  };

  const handleEditorKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleRunCode();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.target;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      setCode(code.slice(0, start) + '  ' + code.slice(end));
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  const handleLoadRunnableSnippet = (snippetCode, titleLabel) => {
    setCustomSnippetMeta({
      id: 'custom_snippet',
      title: titleLabel,
      exportSymbol: 'CUSTOM_SNIPPET',
      tests: [{ name: 'Execute snippet in sandbox', expectedLabel: 'Clean exit' }],
    });
    setCode(snippetCode);
    setTestRun(null);
    if (setActiveView && activeView !== 'all') {
      setActiveView('playground');
    }
    requestAnimationFrame(() => {
      document.getElementById('coding-playground-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  // Filtered catalog challenges
  const catalogList = useMemo(() => {
    return CODING_CHALLENGES.filter((c) => catalogDomain === 'all' || c.domain === catalogDomain);
  }, [catalogDomain]);

  // Bug Hunt handlers
  const activeBugs = data?.debug_challenges || [];
  const currentBug = activeBugs[activeBugIdx] || null;
  const handleDiagnoseBug = (bug, optIdx) => {
    if (bugAnswers[bug.id] !== undefined) return;
    setBugAnswers((prev) => ({ ...prev, [bug.id]: optIdx }));
    if (optIdx === bug.correct_index) {
      const srcId = bug.source_id || bug.id;
      setSolvedBugIds((prev) => (prev.includes(srcId) ? prev : [...prev, srcId]));
    }
  };

  // Predict Output handlers
  const activeOutputs = data?.output_drills || [];
  const currentOutput = activeOutputs[activeOutputIdx] || null;
  const handlePickOutput = (drill, optIdx) => {
    if (outputAnswers[drill.id] !== undefined) return;
    setOutputAnswers((prev) => ({ ...prev, [drill.id]: optIdx }));
    if (optIdx === drill.correct_index) {
      const srcId = drill.source_id || drill.id;
      setSolvedOutputIds((prev) => (prev.includes(srcId) ? prev : [...prev, srcId]));
    }
  };

  // Quiz handlers
  const activeQuiz = data?.quiz || [];
  const answeredCount = Object.keys(selectedAnswers).length;
  const currentQuizPct =
    submittedQuiz && activeQuiz.length ? Math.round((quizScore / activeQuiz.length) * 100) : null;

  const handleSubmitQuiz = () => {
    if (!activeQuiz.length) return;
    let correct = 0;
    activeQuiz.forEach((q) => {
      if (selectedAnswers[q.id] === q.correct_index) correct++;
    });
    setQuizScore(correct);
    setSubmittedQuiz(true);
    const pct = Math.round((correct / activeQuiz.length) * 100);
    apiClient(API_ENDPOINTS.CAREER_ACTIVITY, {
      body: {
        activity_type: 'coding_quiz',
        target_role: targetRole,
        item_title: `${targetRole} Quiz (${correct}/${activeQuiz.length})`,
        score: pct,
      },
    }).catch(() => {});
    if (pct >= 75) {
      try {
        confetti({ particleCount: 75, spread: 70, origin: { y: 0.65 } });
      } catch {
        // Ignore confetti errors in headless runs
      }
    }
  };

  const categoryBreakdown = useMemo(() => {
    if (!submittedQuiz || !activeQuiz.length) return [];
    const map = {};
    activeQuiz.forEach((q) => {
      const cat = q.category || 'Engineering';
      if (!map[cat]) map[cat] = { cat, total: 0, correct: 0 };
      map[cat].total += 1;
      if (selectedAnswers[q.id] === q.correct_index) map[cat].correct += 1;
    });
    return Object.values(map);
  }, [submittedQuiz, activeQuiz, selectedAnswers]);

  // Complexity Blitz handlers
  const activeDrills = data?.complexity_drills || [];
  const currentDrill = activeDrills[drillIdx] || null;
  const handleAnswerDrill = (optIdx) => {
    if (!currentDrill || drillSelectedOpt !== null) return;
    setDrillSelectedOpt(optIdx);
    if (optIdx === currentDrill.correct_index) {
      setBlitzStreak((s) => s + 1);
    } else {
      setBlitzStreak(0);
    }
  };
  const handleNextDrill = () => {
    if (drillIdx + 1 < activeDrills.length) {
      setDrillIdx((i) => i + 1);
      setDrillSelectedOpt(null);
    } else {
      fetchBackendFundamentals({ focusSection: 'drills' });
    }
  };

  const filteredPatterns = useMemo(() => {
    const q = patternFilter.trim().toLowerCase();
    if (!q) return ALGORITHM_PATTERN_MATRIX;
    return ALGORITHM_PATTERN_MATRIX.filter(
      (p) =>
        p.pattern.toLowerCase().includes(q) ||
        p.domain.toLowerCase().includes(q) ||
        p.cue.toLowerCase().includes(q) ||
        p.sampleProblem.toLowerCase().includes(q)
    );
  }, [patternFilter]);

  const codeLineCount = useMemo(() => Math.max(12, code.split('\n').length), [code]);
  const showPlayground = activeView === 'all' || activeView === 'playground';
  const showReviewLab = activeView === 'all' || activeView === 'review';
  const showQuiz = activeView === 'all' || activeView === 'quiz';
  const showBlueprints = activeView === 'all' || activeView === 'blueprints';

  const panelSurface = isDark
    ? 'bg-[#170D14] border-rose-900/45 text-white surface-card surface-hover'
    : 'bg-white border-pink-200/85 text-[#2E0F1D] surface-card surface-hover';

  const subtleCardSurface = isDark
    ? 'bg-[#0F070E] border-rose-900/45 text-rose-100 surface-hover'
    : 'bg-[#FFF5F8] border-pink-200/85 text-[#2E0F1D] surface-hover';

  const difficultyBadgeClass = (diffLabel) => {
    const val = (diffLabel || '').toLowerCase();
    if (val === 'hard' || val === 'advanced') {
      return isDark
        ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
        : 'bg-rose-50 text-rose-700 border-rose-200';
    }
    if (val === 'medium' || val === 'intermediate') {
      return isDark
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
        : 'bg-amber-50 text-amber-800 border-amber-200';
    }
    return isDark
      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200';
  };

  return (
    <div className="space-y-6 w-full">
      {/* Error Recovery Banner */}
      {apiError && (
        <div
          role="alert"
          className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
            isDark
              ? 'bg-rose-950/40 border-rose-500/40 text-rose-200'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
            <i className="fas fa-triangle-exclamation text-rose-500" aria-hidden="true" />
            <span>{apiError}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchBackendFundamentals({ focusSection: 'all', requestedCount: quizCount })}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#E11D48] hover:bg-[#BE185D] text-white transition cursor-pointer"
          >
            Retry Random Draw
          </button>
        </div>
      )}

      {/* =====================================================================
          MODULE 1: LIVE CODE SANDBOX (30 CHALLENGES + SCRATCHPAD)
         ===================================================================== */}
      {showPlayground && (
        <section
          id="coding-playground-section"
          className={`rounded-2xl border p-5 sm:p-6 space-y-5 animate-panel-deal ${panelSurface}`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-black/10 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg sm:text-xl font-bold font-poppins flex items-center gap-2">
                <i className="fas fa-terminal text-rose-500" aria-hidden="true" />
                <span>Code &amp; Unit Assertion Sandbox</span>
              </h2>
              <span className={`text-xs font-mono tabular-nums px-2.5 py-0.5 rounded-lg border ${subtleCardSurface}`}>
                Solved {solvedChallengeIds.length} / {CODING_CHALLENGES.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={showCatalog}
                onClick={() => setShowCatalog((v) => !v)}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border interactive-press whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  showCatalog ? 'bg-[#BE185D] text-white border-[#BE185D]' : subtleCardSurface
                }`}
              >
                <i className="fas fa-book text-[11px]" aria-hidden="true" />
                <span>All {CODING_CHALLENGES.length} Problems</span>
              </button>

              <button
                type="button"
                onClick={openScratchpad}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border interactive-press whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  customSnippetMeta?.id === 'scratchpad'
                    ? 'bg-[#BE185D] text-white border-[#BE185D]'
                    : subtleCardSurface
                }`}
              >
                <i className="fas fa-pen-to-square text-[11px]" aria-hidden="true" />
                <span>JS Scratchpad</span>
              </button>

              <button
                type="button"
                aria-pressed={allowCrossDomain}
                onClick={() => setAllowCrossDomain((prev) => !prev)}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border interactive-press whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  allowCrossDomain ? 'bg-[#BE185D] text-white border-[#BE185D]' : subtleCardSurface
                }`}
              >
                <i className="fas fa-globe text-[11px]" aria-hidden="true" />
                <span>{allowCrossDomain ? 'All 8 Domains' : 'Role-Matched'}</span>
              </button>

              <button
                type="button"
                onClick={() => dealNewChallengeHand()}
                className="min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#E11D48] hover:bg-[#BE185D] text-white interactive-lift whitespace-nowrap flex items-center gap-2 cursor-pointer"
              >
                <i className="fas fa-shuffle" aria-hidden="true" />
                <span>Shuffle 6 Problems</span>
              </button>
            </div>
          </div>

          {/* Optional All-30 Catalog Browser Drawer */}
          {showCatalog && (
            <div className={`p-4 rounded-xl border space-y-3 animate-panel-deal ${subtleCardSurface}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCatalogDomain('all')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                      catalogDomain === 'all'
                        ? 'bg-[#E11D48] text-white border-[#E11D48]'
                        : isDark
                          ? 'bg-[#170D14] border-white/10 text-slate-300'
                          : 'bg-white border-pink-200 text-gray-700'
                    }`}
                  >
                    All ({CODING_CHALLENGES.length})
                  </button>
                  {Object.entries(DOMAIN_LABELS).map(([domKey, domLabel]) => (
                    <button
                      key={domKey}
                      type="button"
                      onClick={() => setCatalogDomain(domKey)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${
                        catalogDomain === domKey
                          ? 'bg-[#E11D48] text-white border-[#E11D48]'
                          : isDark
                            ? 'bg-[#170D14] border-white/10 text-slate-300'
                            : 'bg-white border-pink-200 text-gray-700'
                      }`}
                    >
                      {domLabel}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowCatalog(false)}
                  className="text-xs font-bold opacity-75 hover:opacity-100 cursor-pointer"
                >
                  Close
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto pr-1">
                {catalogList.map((ch) => {
                  const solved = solvedChallengeIds.includes(ch.id);
                  const active = !customSnippetMeta && selectedChallenge?.id === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        selectChallenge(ch, false);
                        setShowCatalog(false);
                      }}
                      className={`p-2.5 rounded-xl border text-left text-xs transition cursor-pointer flex items-center justify-between gap-2 ${
                        active
                          ? 'border-[#E11D48] bg-rose-500/15 font-bold'
                          : isDark
                            ? 'bg-[#170D14] border-white/10 hover:border-white/25'
                            : 'bg-white border-pink-200 hover:bg-pink-50'
                      }`}
                    >
                      <span className="truncate">{ch.title}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {solved && <i className="fas fa-circle-check text-emerald-500" aria-hidden="true" />}
                        <span className={`text-[10px] px-1.5 py-0.5 rounded border ${difficultyBadgeClass(ch.difficulty)}`}>
                          {ch.difficulty}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Dealt Hand of 6 Randomized Challenges */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {dealtChallenges.map((ch) => {
              const isSelected = !customSnippetMeta && selectedChallenge?.id === ch.id;
              const isSolved = solvedChallengeIds.includes(ch.id);
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => selectChallenge(ch, false)}
                  className={`text-left p-3.5 rounded-xl border interactive-press cursor-pointer flex flex-col justify-between gap-2 ${
                    isSelected
                      ? isDark
                        ? 'bg-rose-950/50 border-rose-500 text-white'
                        : 'bg-[#FFF0F5] border-[#E11D48] text-[#2E0F1D]'
                      : isDark
                        ? 'bg-[#0F070E] border-white/10 text-slate-300 hover:border-white/25'
                        : 'bg-[#FFF9FB] border-pink-100 text-[#2E0F1D] hover:bg-[#FFF0F5]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${difficultyBadgeClass(ch.difficulty)}`}>
                        {ch.difficulty}
                      </span>
                      <span className={`text-[10px] font-medium ${isDark ? 'text-slate-300' : 'text-[#5E3A4A]'}`}>
                        {DOMAIN_LABELS[ch.domain] || ch.domain}
                      </span>
                    </div>
                    {isSolved && (
                      <i className="fas fa-circle-check text-emerald-500 text-xs" title="Solved" aria-hidden="true" />
                    )}
                  </div>
                  <div className="font-semibold text-xs sm:text-sm leading-snug line-clamp-1">
                    {ch.title}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Problem Specification Bar */}
          {customSnippetMeta ? (
            <div className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${subtleCardSurface}`}>
              <div>
                <h3 className="text-sm sm:text-base font-bold font-poppins">{customSnippetMeta.title}</h3>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-300' : 'text-gray-600'}`}>
                  Edit freely and execute directly against the browser console.
                </p>
              </div>
              <button
                type="button"
                onClick={() => selectChallenge(dealtChallenges[0], false)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#BE185D] text-white cursor-pointer"
              >
                Back to Unit Test Challenge
              </button>
            </div>
          ) : (
            selectedChallenge && (
              <div className={`p-4 rounded-xl border space-y-2.5 ${subtleCardSurface}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base sm:text-lg font-bold font-poppins">{selectedChallenge.title}</h3>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${difficultyBadgeClass(selectedChallenge.difficulty)}`}>
                      {selectedChallenge.difficulty}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                    <span className={`px-2 py-0.5 rounded-lg border ${
                      isDark ? 'bg-[#170D14] border-white/10 text-slate-300' : 'bg-white border-pink-200 text-gray-700'
                    }`}>
                      Time: {selectedChallenge.timeComplexity}
                    </span>
                    <span className={`px-2 py-0.5 rounded-lg border ${
                      isDark ? 'bg-[#170D14] border-white/10 text-slate-300' : 'bg-white border-pink-200 text-gray-700'
                    }`}>
                      Space: {selectedChallenge.spaceComplexity}
                    </span>
                  </div>
                </div>

                <p className={`text-xs sm:text-sm leading-relaxed max-w-4xl ${isDark ? 'text-slate-200' : 'text-[#5E3A4A]'}`}>
                  {selectedChallenge.description}
                </p>

                <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowHint((h) => !h)}
                    className={`min-h-[32px] text-xs font-bold flex items-center gap-1.5 cursor-pointer interactive-press ${
                      isDark ? 'text-rose-300 hover:text-rose-200' : 'text-[#BE185D] hover:text-[#9D174D]'
                    }`}
                  >
                    <i className={`fas ${showHint ? 'fa-eye-slash' : 'fa-lightbulb'}`} aria-hidden="true" />
                    <span>{showHint ? 'Hide Hint' : 'Hint'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => selectChallenge(selectedChallenge, true)}
                    className={`min-h-[32px] text-xs font-bold flex items-center gap-1.5 cursor-pointer interactive-press ${
                      isDark ? 'text-emerald-300 hover:text-emerald-200' : 'text-emerald-700 hover:text-emerald-800'
                    }`}
                  >
                    <i className="fas fa-wand-magic-sparkles" aria-hidden="true" />
                    <span>Load Solution</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => selectChallenge(selectedChallenge, false)}
                    className={`min-h-[32px] text-xs font-bold flex items-center gap-1.5 cursor-pointer interactive-press ${
                      isDark ? 'text-slate-300 hover:text-white' : 'text-[#5E3A4A] hover:text-[#2E0F1D]'
                    }`}
                  >
                    <i className="fas fa-rotate-left" aria-hidden="true" />
                    <span>Reset Stub</span>
                  </button>
                </div>

                {showHint && (
                  <div className={`p-3 rounded-xl border text-xs leading-relaxed ${
                    isDark ? 'bg-[#170D14] border-amber-500/30 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}>
                    <strong className="font-bold">Hint: </strong>
                    {selectedChallenge.hint}
                  </div>
                )}
              </div>
            )
          )}

          {/* Split Editor + Live Assertions */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
            <div className="xl:col-span-7 flex flex-col rounded-2xl overflow-hidden border border-black/20 dark:border-white/15 bg-[#090D16]">
              <div className="px-4 py-2.5 bg-[#06090F] border-b border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <i className="fas fa-file-code text-rose-400 text-xs" aria-hidden="true" />
                  <span className="text-xs font-mono text-slate-300 font-semibold">
                    {customSnippetMeta ? 'sandbox.js' : `${selectedChallenge?.exportSymbol || 'solution'}.js`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(code);
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 1800);
                  }}
                  className="text-xs text-slate-300 hover:text-white transition flex items-center gap-1.5 cursor-pointer"
                >
                  <i className={`fas ${copiedCode ? 'fa-check text-emerald-400' : 'fa-copy'}`} aria-hidden="true" />
                  <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <div className="flex flex-1 min-h-[260px] sm:min-h-[360px] max-h-[460px] overflow-auto bg-[#090D16]">
                <div
                  aria-hidden="true"
                  className="select-none py-4 px-3 text-right font-mono text-[13px] leading-6 text-slate-500 bg-[#06090F] border-r border-white/5 tabular-nums shrink-0"
                >
                  {Array.from({ length: codeLineCount }).map((_, idx) => (
                    <div key={idx}>{idx + 1}</div>
                  ))}
                </div>
                <textarea
                  aria-label="JavaScript code editor"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  onKeyDown={handleEditorKeyDown}
                  spellCheck="false"
                  wrap="off"
                  rows={Math.max(15, codeLineCount)}
                  className="coding-lab-editor flex-1 w-full bg-[#090D16] text-emerald-300 font-mono text-[13px] p-4 focus:outline-none resize-none leading-6 whitespace-pre overflow-x-auto overflow-y-hidden"
                />
              </div>

              <div className="px-4 py-3 bg-[#06090F] border-t border-white/10 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={handleRunCode}
                  disabled={runningCode}
                  className="w-full sm:w-auto justify-center min-h-[38px] px-5 py-2 rounded-xl text-xs font-bold bg-[#E11D48] hover:bg-[#BE185D] text-white interactive-lift whitespace-nowrap flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <i className={`fas ${runningCode ? 'fa-spinner animate-spin' : 'fa-play'}`} aria-hidden="true" />
                  <span>{runningCode ? 'Evaluating...' : 'Run Tests (Ctrl+Enter)'}</span>
                </button>
              </div>
            </div>

            <div className="xl:col-span-5 flex flex-col gap-4">
              <div className={`p-4 rounded-2xl border ${subtleCardSurface}`}>
                <div className="flex items-center justify-between mb-3 gap-2">
                  <span className="text-xs font-bold">Unit Test Assertions</span>
                  {testRun && (
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-lg border tabular-nums ${
                        testRun.passed
                          ? isDark
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : isDark
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {testRun.passedCount} / {testRun.total} Passed ({testRun.elapsedMs} ms)
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  {(testRun?.results ||
                    (customSnippetMeta
                      ? customSnippetMeta.tests.map((t) => ({ name: t.name, expected: t.expectedLabel, passed: null }))
                      : (selectedChallenge?.tests || []).map((t) => ({
                          name: t.name,
                          expected: t.expectedLabel,
                          passed: null,
                        })))).map((tc, i) => (
                    <div
                      key={i}
                      className={`p-3 rounded-xl border text-xs space-y-1 transition ${
                        tc.passed === true
                          ? isDark
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                          : tc.passed === false
                            ? isDark
                              ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                              : 'bg-rose-50 border-rose-200 text-rose-900'
                            : isDark
                              ? 'bg-[#170D14] border-white/10 text-slate-300'
                              : 'bg-white border-pink-100 text-gray-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 font-semibold">
                          <i
                            className={`fas mt-0.5 ${
                              tc.passed === true
                                ? 'fa-circle-check text-emerald-500'
                                : tc.passed === false
                                  ? 'fa-circle-xmark text-rose-500'
                                  : 'fa-circle-dot opacity-45'
                            }`}
                            aria-hidden="true"
                          />
                          <span>{tc.name}</span>
                        </div>
                        <span className="font-mono text-[10px] shrink-0 opacity-80">
                          {tc.passed === true ? 'PASS' : tc.passed === false ? 'FAIL' : 'READY'}
                        </span>
                      </div>
                      <div className="font-mono text-[11px] pl-5 opacity-85 break-all">
                        <span>Expected: {tc.expected}</span>
                        {tc.actual !== undefined && tc.passed !== null && (
                          <span className="block">Actual: {tc.actual}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex-1 flex flex-col rounded-2xl overflow-hidden border border-black/20 dark:border-white/15 bg-[#090D16] min-h-[145px]">
                <div className="px-4 py-2 bg-[#06090F] border-b border-white/10 flex items-center justify-between text-xs font-mono text-slate-300">
                  <span>Console Output</span>
                  {testRun && (
                    <span className="text-[11px] text-emerald-400 tabular-nums">{testRun.elapsedMs} ms</span>
                  )}
                </div>
                <pre className="flex-1 p-3.5 text-xs font-mono text-slate-200 overflow-y-auto max-h-[170px] whitespace-pre-wrap">
                  {testRun
                    ? testRun.logs.length > 0
                      ? testRun.logs.join('\n')
                      : testRun.passed
                        ? 'All assertions passed cleanly.'
                        : 'Execution finished with failing assertions. Inspect Expected vs Actual or click "Load Solution".'
                    : 'Run tests to view stdout and assertion checks.'}
                </pre>
              </div>

              {!customSnippetMeta && selectedChallenge && (
                <div className={`p-3.5 rounded-xl border ${subtleCardSurface}`}>
                  <button
                    type="button"
                    onClick={() => setShowSolutionNotes((s) => !s)}
                    className={`w-full flex items-center justify-between text-xs font-bold cursor-pointer ${
                      isDark ? 'text-rose-300' : 'text-[#BE185D]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <i className="fas fa-book-open" aria-hidden="true" />
                      <span>Optimal Approach</span>
                    </span>
                    <i className={`fas ${showSolutionNotes ? 'fa-chevron-up' : 'fa-chevron-down'}`} aria-hidden="true" />
                  </button>
                  {showSolutionNotes && (
                    <p
                      className={`mt-2.5 pt-2.5 border-t text-xs leading-relaxed ${
                        isDark ? 'border-white/10 text-slate-300' : 'border-pink-200 text-gray-700'
                      }`}
                    >
                      {selectedChallenge.solutionExplanation}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          MODULE 2A: PRODUCTION BUG HUNT (20 SCENARIOS, 4 PER DEAL)
         ===================================================================== */}
      {showReviewLab && (
        <section
          id="bug-hunt-section"
          className={`rounded-2xl border p-5 sm:p-6 space-y-5 animate-panel-deal ${panelSurface}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/10 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg sm:text-xl font-bold font-poppins flex items-center gap-2">
                <i className="fas fa-bug text-rose-500" aria-hidden="true" />
                <span>Spot &amp; Fix the Production Bug</span>
              </h2>
              <span className={`text-xs font-mono tabular-nums px-2.5 py-0.5 rounded-lg border ${subtleCardSurface}`}>
                Diagnosed {solvedBugIds.length} / {data?.pool_stats?.total_bugs || 20}
              </span>
            </div>
            <button
              type="button"
              onClick={() => fetchBackendFundamentals({ focusSection: 'bugs' })}
              disabled={Boolean(loadingSection)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#E11D48] hover:bg-[#BE185D] text-white transition whitespace-nowrap flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <i className={`fas fa-shuffle ${loadingSection === 'bugs' ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Shuffle 4 Bugs</span>
            </button>
          </div>

          {loadingSection === 'bugs' || loadingSection === 'all' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className={`lg:col-span-6 h-56 rounded-2xl animate-pulse ${isDark ? 'bg-white/5' : 'bg-pink-100/60'}`} />
              <div className={`lg:col-span-6 h-56 rounded-2xl animate-pulse ${isDark ? 'bg-white/5' : 'bg-pink-100/60'}`} />
            </div>
          ) : (
            activeBugs.length > 0 &&
            currentBug && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {activeBugs.map((bug, idx) => {
                    const chosen = bugAnswers[bug.id];
                    const solved = chosen === bug.correct_index;
                    const active = activeBugIdx === idx;
                    return (
                      <button
                        key={bug.id}
                        type="button"
                        onClick={() => setActiveBugIdx(idx)}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? isDark
                              ? 'bg-rose-950/50 border-rose-500 text-white'
                              : 'bg-[#FFF0F5] border-[#E11D48] text-[#2E0F1D]'
                            : subtleCardSurface
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">
                              {bug.language}
                            </span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${difficultyBadgeClass(bug.difficulty)}`}>
                              {bug.difficulty}
                            </span>
                          </div>
                          <div className="text-xs font-bold truncate">{bug.title}</div>
                        </div>
                        {chosen !== undefined && (
                          <i
                            className={`fas shrink-0 ${
                              solved ? 'fa-circle-check text-emerald-500' : 'fa-circle-xmark text-rose-500'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-6 space-y-3">
                    <div
                      className={`p-3 rounded-xl border text-xs leading-relaxed ${
                        isDark
                          ? 'bg-amber-950/30 border-amber-500/30 text-amber-200'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      <strong className="font-bold">Symptom: </strong>
                      {currentBug.symptom}
                    </div>

                    <div className="rounded-2xl overflow-hidden border border-black/20 dark:border-white/15 bg-[#090D16]">
                      <div className="px-4 py-2 bg-[#06090F] border-b border-white/10 flex items-center justify-between text-xs font-mono text-slate-300">
                        <span>Buggy Code ({currentBug.language})</span>
                        {currentBug.runnable_js && (
                          <button
                            type="button"
                            onClick={() => handleLoadRunnableSnippet(currentBug.buggy_code, `Bug: ${currentBug.title}`)}
                            className="text-rose-300 hover:text-rose-200 font-bold flex items-center gap-1.5 cursor-pointer"
                          >
                            <i className="fas fa-play text-[10px]" aria-hidden="true" />
                            <span>Run in Sandbox</span>
                          </button>
                        )}
                      </div>
                      <pre className="p-4 text-xs font-mono text-rose-200 overflow-x-auto leading-relaxed">
                        <code>{currentBug.buggy_code}</code>
                      </pre>
                    </div>
                  </div>

                  <div className="lg:col-span-6 space-y-2.5">
                    {currentBug.options.map((opt, optIdx) => {
                      const chosen = bugAnswers[currentBug.id];
                      const isAnswered = chosen !== undefined;
                      const isSelected = chosen === optIdx;
                      const isRight = optIdx === currentBug.correct_index;

                      let styleClass = isDark
                        ? 'bg-[#0F070E] border-white/10 text-slate-200 hover:border-white/25'
                        : 'bg-[#FFF5F8] border-pink-200 text-gray-800 hover:bg-pink-100/60';
                      if (isAnswered) {
                        if (isRight) {
                          styleClass = isDark
                            ? 'bg-emerald-500/15 border-emerald-500 text-emerald-200 font-semibold'
                            : 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                        } else if (isSelected) {
                          styleClass = isDark
                            ? 'bg-rose-500/15 border-rose-500 text-rose-200'
                            : 'bg-rose-50 border-rose-500 text-rose-900';
                        }
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => handleDiagnoseBug(currentBug, optIdx)}
                          className={`w-full p-3 rounded-xl border text-left text-xs sm:text-sm transition cursor-pointer flex items-start gap-2.5 ${styleClass}`}
                        >
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-mono font-bold shrink-0 mt-0.5 ${
                              isSelected ? 'bg-[#E11D48] text-white' : 'bg-black/10 dark:bg-white/10'
                            }`}
                          >
                            {String.fromCharCode(65 + optIdx)}
                          </span>
                          <span className="leading-snug flex-1">{opt}</span>
                        </button>
                      );
                    })}

                    {bugAnswers[currentBug.id] !== undefined && (
                      <div className="space-y-3 pt-1 animate-panel-deal">
                        <div
                          className={`p-3 rounded-xl border text-xs leading-relaxed ${
                            isDark ? 'bg-[#0F070E] border-emerald-500/30 text-slate-200' : 'bg-emerald-50 border-emerald-200 text-gray-800'
                          }`}
                        >
                          <strong className="text-emerald-600 dark:text-emerald-400 mr-1">Root Cause:</strong>
                          {currentBug.explanation}
                        </div>

                        <div className="rounded-2xl overflow-hidden border border-emerald-500/30 bg-[#090D16]">
                          <div className="px-4 py-2 bg-[#06090F] border-b border-white/10 flex items-center justify-between text-xs font-mono text-emerald-300">
                            <span>Verified Fix</span>
                            {currentBug.runnable_js && (
                              <button
                                type="button"
                                onClick={() => handleLoadRunnableSnippet(currentBug.fixed_code, `Fixed: ${currentBug.title}`)}
                                className="text-emerald-300 hover:text-emerald-200 font-bold flex items-center gap-1.5 cursor-pointer"
                              >
                                <i className="fas fa-play text-[10px]" aria-hidden="true" />
                                <span>Test Fix</span>
                              </button>
                            )}
                          </div>
                          <pre className="p-3.5 text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed">
                            <code>{currentBug.fixed_code}</code>
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )
          )}
        </section>
      )}

      {/* =====================================================================
          MODULE 2B: PREDICT EXECUTION OUTPUT (16 PUZZLES, 4 PER DEAL)
         ===================================================================== */}
      {showReviewLab && (
        <section
          id="output-predict-section"
          className={`rounded-2xl border p-5 sm:p-6 space-y-5 animate-panel-deal ${panelSurface}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/10 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg sm:text-xl font-bold font-poppins flex items-center gap-2">
                <i className="fas fa-square-poll-horizontal text-rose-500" aria-hidden="true" />
                <span>Predict the Execution Output</span>
              </h2>
              <span className={`text-xs font-mono tabular-nums px-2.5 py-0.5 rounded-lg border ${subtleCardSurface}`}>
                Solved {solvedOutputIds.length} / {data?.pool_stats?.total_output_drills || 16}
              </span>
            </div>
            <button
              type="button"
              onClick={() => fetchBackendFundamentals({ focusSection: 'output' })}
              disabled={Boolean(loadingSection)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#BE185D] hover:bg-[#9D174D] text-white transition whitespace-nowrap flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <i className={`fas fa-shuffle ${loadingSection === 'output' ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Shuffle 4 Output Drills</span>
            </button>
          </div>

          {loadingSection === 'output' || loadingSection === 'all' ? (
            <div className={`h-48 rounded-2xl animate-pulse ${isDark ? 'bg-white/5' : 'bg-pink-100/60'}`} />
          ) : (
            activeOutputs.length > 0 &&
            currentOutput && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {activeOutputs.map((drill, idx) => {
                    const chosen = outputAnswers[drill.id];
                    const solved = chosen === drill.correct_index;
                    const active = activeOutputIdx === idx;
                    return (
                      <button
                        key={drill.id}
                        type="button"
                        onClick={() => setActiveOutputIdx(idx)}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? isDark
                              ? 'bg-rose-950/50 border-rose-500 text-white'
                              : 'bg-[#FFF0F5] border-[#E11D48] text-[#2E0F1D]'
                            : subtleCardSurface
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">
                              {drill.language}
                            </span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${difficultyBadgeClass(drill.difficulty)}`}>
                              {drill.difficulty}
                            </span>
                          </div>
                          <div className="text-xs font-bold truncate">{drill.title}</div>
                        </div>
                        {chosen !== undefined && (
                          <i
                            className={`fas shrink-0 ${
                              solved ? 'fa-circle-check text-emerald-500' : 'fa-circle-xmark text-rose-500'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-black/20 dark:border-white/15 bg-[#090D16]">
                    <div className="px-4 py-2 bg-[#06090F] border-b border-white/10 flex items-center justify-between text-xs font-mono text-slate-300">
                      <span>Trace Code ({currentOutput.language})</span>
                      {currentOutput.language === 'javascript' && (
                        <button
                          type="button"
                          onClick={() => handleLoadRunnableSnippet(currentOutput.code, currentOutput.title)}
                          className="text-emerald-300 hover:text-emerald-200 font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <i className="fas fa-play text-[10px]" aria-hidden="true" />
                          <span>Verify in Sandbox</span>
                        </button>
                      )}
                    </div>
                    <pre className="p-4 text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed">
                      <code>{currentOutput.code}</code>
                    </pre>
                  </div>

                  <div className="lg:col-span-6 space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {currentOutput.options.map((opt, idx) => {
                        const chosen = outputAnswers[currentOutput.id];
                        const answered = chosen !== undefined;
                        const isSel = chosen === idx;
                        const isRight = idx === currentOutput.correct_index;

                        let cls = isDark
                          ? 'bg-[#0F070E] border-white/10 text-slate-200 hover:border-white/25'
                          : 'bg-[#FFF5F8] border-pink-200 text-gray-800 hover:bg-pink-100/60';
                        if (answered) {
                          if (isRight) {
                            cls = isDark
                              ? 'bg-emerald-500/15 border-emerald-500 text-emerald-200 font-semibold'
                              : 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                          } else if (isSel) {
                            cls = isDark
                              ? 'bg-rose-500/15 border-rose-500 text-rose-200'
                              : 'bg-rose-50 border-rose-500 text-rose-900';
                          }
                        }

                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => handlePickOutput(currentOutput, idx)}
                            className={`p-3 rounded-xl border text-left text-xs font-mono transition cursor-pointer ${cls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {outputAnswers[currentOutput.id] !== undefined && (
                      <div className={`p-3.5 rounded-xl border text-xs leading-relaxed animate-panel-deal ${subtleCardSurface}`}>
                        <strong className="text-emerald-600 dark:text-emerald-400 mr-1">Execution Trace:</strong>
                        {currentOutput.explanation}
                      </div>
                    )}
                  </div>
                </div>
              </>
            )
          )}
        </section>
      )}

      {/* =====================================================================
          MODULE 3: RANDOMIZED TECHNICAL INTERVIEW QUIZ ARENA (84 QUESTIONS)
         ===================================================================== */}
      {showQuiz && (
        <section
          id="quiz-arena-section"
          className={`rounded-2xl border p-5 sm:p-6 space-y-5 animate-panel-deal ${panelSurface}`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-black/10 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg sm:text-xl font-bold font-poppins flex items-center gap-2">
                <i className="fas fa-list-check text-rose-500" aria-hidden="true" />
                <span>Technical Interview Quiz Arena</span>
              </h2>
              <span className={`text-xs font-mono tabular-nums px-2.5 py-0.5 rounded-lg border ${subtleCardSurface}`}>
                {answeredCount} / {activeQuiz.length} ({data?.pool_stats?.total_questions || 84} bank)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className={`flex items-center gap-1 p-1 rounded-xl border ${subtleCardSurface}`} role="group" aria-label="Questions per round">
                {[6, 10, 15].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    aria-pressed={quizCount === cnt}
                    onClick={() => {
                      setQuizCount(cnt);
                      fetchBackendFundamentals({ focusSection: 'quiz', requestedCount: cnt });
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer tabular-nums ${
                      quizCount === cnt
                        ? 'bg-[#BE185D] text-white'
                        : isDark
                          ? 'text-slate-300 hover:bg-white/5'
                          : 'text-gray-700 hover:bg-white'
                    }`}
                  >
                    {cnt} Qs
                  </button>
                ))}
              </div>

              <button
                type="button"
                aria-pressed={instantFeedback}
                onClick={() => setInstantFeedback((v) => !v)}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  instantFeedback
                    ? isDark
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : subtleCardSurface
                }`}
              >
                <i className="fas fa-bolt" aria-hidden="true" />
                <span>Instant Check</span>
              </button>

              <button
                type="button"
                onClick={() => fetchBackendFundamentals({ focusSection: 'quiz', requestedCount: quizCount })}
                disabled={Boolean(loadingSection)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#E11D48] hover:bg-[#BE185D] text-white transition whitespace-nowrap flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <i className={`fas fa-shuffle ${loadingSection === 'quiz' ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Shuffle Unseen Quiz</span>
              </button>
            </div>
          </div>

          {submittedQuiz && activeQuiz.length > 0 && (
            <div
              className={`p-5 rounded-2xl border space-y-3 animate-panel-deal ${
                currentQuizPct >= 75
                  ? isDark
                    ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : isDark
                    ? 'bg-amber-950/35 border-amber-500/40 text-amber-200'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base sm:text-lg font-bold font-poppins tabular-nums">
                    Final Score: {quizScore} / {activeQuiz.length} Correct ({currentQuizPct}%)
                  </h3>
                  <p className="text-xs sm:text-sm opacity-90">
                    {currentQuizPct >= 75
                      ? 'Strong command demonstrated across this random interview draw.'
                      : 'Review highlighted notes below and draw a fresh unseen round.'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAnswers({});
                      setSubmittedQuiz(false);
                      setQuizScore(0);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      isDark ? 'bg-[#170D14] border-white/15 text-white' : 'bg-white border-pink-200 text-gray-800'
                    }`}
                  >
                    Retake Set
                  </button>
                  <button
                    type="button"
                    onClick={() => fetchBackendFundamentals({ focusSection: 'quiz', requestedCount: quizCount })}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-[#E11D48] hover:bg-[#BE185D] text-white cursor-pointer"
                  >
                    Next Unseen Quiz
                  </button>
                </div>
              </div>

              {categoryBreakdown.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-black/10 dark:border-white/10">
                  {categoryBreakdown.map((item) => (
                    <span
                      key={item.cat}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums border ${
                        isDark ? 'bg-[#170D14] border-white/10 text-slate-200' : 'bg-white border-black/10 text-gray-800'
                      }`}
                    >
                      {item.cat}: {item.correct}/{item.total}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {loadingSection === 'quiz' || loadingSection === 'all' ? (
            <div className="space-y-4">
              {[1, 2, 3].map((sk) => (
                <div key={sk} className={`p-5 rounded-2xl border animate-pulse space-y-3 ${subtleCardSurface}`}>
                  <div className="h-4 w-48 rounded bg-black/10 dark:bg-white/10" />
                  <div className="h-5 w-3/4 rounded bg-black/10 dark:bg-white/10" />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                    <div className="h-11 rounded-xl bg-black/10 dark:bg-white/10" />
                    <div className="h-11 rounded-xl bg-black/10 dark:bg-white/10" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-4">
              {activeQuiz.map((q, qIdx) => {
                const chosen = selectedAnswers[q.id];
                const isAnswered = chosen !== undefined;
                const showValidation = submittedQuiz || (instantFeedback && isAnswered);
                const isCorrect = chosen === q.correct_index;

                return (
                  <div key={q.id || qIdx} className={`rounded-2xl border p-4 sm:p-5 space-y-3.5 ${subtleCardSurface}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border ${
                          isDark ? 'bg-rose-500/15 text-rose-300 border-rose-500/30' : 'bg-white text-[#BE185D] border-pink-200'
                        }`}>
                          {q.category || 'Engineering'}
                        </span>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${difficultyBadgeClass(q.difficulty)}`}>
                          {q.difficulty || 'Intermediate'}
                        </span>
                      </div>

                      {showValidation && (
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-lg border flex items-center gap-1.5 ${
                            isCorrect
                              ? isDark
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : isDark
                                ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                        >
                          <i className={`fas ${isCorrect ? 'fa-check' : 'fa-xmark'}`} aria-hidden="true" />
                          <span>{isCorrect ? 'Correct' : 'Incorrect'}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-start gap-3">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold font-mono tabular-nums shrink-0 ${
                          isDark ? 'bg-[#21121C] text-rose-300' : 'bg-pink-100 text-[#9D174D]'
                        }`}
                      >
                        {qIdx + 1}
                      </span>
                      <h3 className={`text-sm sm:text-base font-bold leading-snug ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
                        {q.question}
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:pl-10">
                      {q.options.map((opt, optIdx) => {
                        const isSelected = chosen === optIdx;
                        let optStyle = isDark
                          ? 'bg-[#170D14] border-white/10 text-slate-200 hover:border-white/25'
                          : 'bg-white border-pink-200/80 text-gray-800 hover:bg-pink-50/70';

                        if (showValidation) {
                          if (optIdx === q.correct_index) {
                            optStyle = isDark
                              ? 'bg-emerald-500/15 border-emerald-500 text-emerald-200 font-semibold'
                              : 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                          } else if (isSelected) {
                            optStyle = isDark
                              ? 'bg-rose-500/15 border-rose-500 text-rose-200 font-semibold'
                              : 'bg-rose-50 border-rose-500 text-rose-900 font-semibold';
                          }
                        } else if (isSelected) {
                          optStyle = isDark
                            ? 'bg-rose-950/70 border-rose-500 text-white font-semibold'
                            : 'bg-pink-100 border-[#E11D48] text-[#9D174D] font-semibold';
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() =>
                              setSelectedAnswers((prev) => ({
                                ...prev,
                                [q.id]: optIdx,
                              }))
                            }
                            className={`p-3 rounded-xl border text-left text-xs sm:text-sm transition cursor-pointer flex items-start gap-2.5 ${optStyle}`}
                          >
                            <span
                              className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-mono font-bold shrink-0 mt-0.5 ${
                                isSelected ? 'bg-[#E11D48] text-white' : 'bg-black/10 dark:bg-white/10'
                              }`}
                            >
                              {String.fromCharCode(65 + optIdx)}
                            </span>
                            <span className="leading-snug">{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {showValidation && q.explanation && (
                      <div
                        className={`sm:ml-10 p-3 rounded-xl border text-xs leading-relaxed ${
                          isDark
                            ? 'bg-[#170D14] border-white/10 text-slate-300'
                            : 'bg-white border-emerald-200 text-gray-800'
                        }`}
                      >
                        <strong className="text-emerald-600 dark:text-emerald-400 mr-1.5">Explanation:</strong>
                        {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {!(loadingSection === 'quiz' || loadingSection === 'all') && !submittedQuiz && activeQuiz.length > 0 && (
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={handleSubmitQuiz}
                disabled={answeredCount === 0}
                className="px-7 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-[#E11D48] hover:bg-[#BE185D] text-white transition disabled:opacity-50 cursor-pointer flex items-center gap-2 whitespace-nowrap"
              >
                <i className="fas fa-check-double" aria-hidden="true" />
                <span>Submit &amp; Score Round</span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* =====================================================================
          MODULE 4: ARCHITECTURE BLUEPRINTS (20 PATTERNS, 6 PER DEAL)
         ===================================================================== */}
      {showBlueprints && (
        <section
          id="blueprints-section"
          className={`rounded-2xl border p-5 sm:p-6 space-y-5 animate-panel-deal ${panelSurface}`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-black/10 dark:border-white/10">
            <h2 className="text-lg sm:text-xl font-bold font-poppins flex items-center gap-2">
              <i className="fas fa-diagram-project text-rose-500" aria-hidden="true" />
              <span>Architecture Blueprints ({data?.pool_stats?.total_blueprints || 20} pool)</span>
            </h2>
            <button
              type="button"
              onClick={() => fetchBackendFundamentals({ focusSection: 'tracks' })}
              disabled={Boolean(loadingSection)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#BE185D] hover:bg-[#9D174D] text-white transition whitespace-nowrap flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <i className={`fas fa-shuffle ${loadingSection === 'tracks' ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Shuffle 6 Blueprints</span>
            </button>
          </div>

          {loadingSection === 'tracks' || loadingSection === 'all' ? (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {[1, 2].map((i) => (
                <div key={i} className={`h-52 rounded-2xl animate-pulse ${isDark ? 'bg-white/5' : 'bg-pink-100/60'}`} />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
              {(data?.tracks || []).map((track, idx) => (
                <article
                  key={track.id || idx}
                  className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 ${subtleCardSurface}`}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className={`text-sm sm:text-base font-bold font-poppins leading-snug ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
                        {track.title}
                      </h3>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${difficultyBadgeClass(track.level)}`}>
                          {track.level}
                        </span>
                        {track.runnable_js && track.code_snippet && (
                          <button
                            type="button"
                            onClick={() => handleLoadRunnableSnippet(track.code_snippet, track.title)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#E11D48] hover:bg-[#BE185D] text-white transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <i className="fas fa-play text-[9px]" aria-hidden="true" />
                            <span>Run</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {track.key_concepts?.map((c, i) => (
                        <span
                          key={i}
                          className={`text-[11px] font-medium px-2.5 py-0.5 rounded-lg border ${
                            isDark ? 'bg-[#170D14] border-white/10 text-slate-300' : 'bg-white border-pink-200 text-gray-700'
                          }`}
                        >
                          {c}
                        </span>
                      ))}
                    </div>

                    {track.code_snippet && (
                      <div className="rounded-xl overflow-hidden border border-black/15 dark:border-white/10 bg-[#090D16]">
                        <div className="px-3 py-1.5 text-[10px] font-mono bg-[#06090F] text-slate-400 border-b border-white/10 flex items-center justify-between">
                          <span className="uppercase">{track.language || 'code'}</span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(track.code_snippet);
                              setCopiedTrackId(track.id || String(idx));
                              setTimeout(() => setCopiedTrackId(''), 1800);
                            }}
                            className="text-slate-300 hover:text-white cursor-pointer"
                          >
                            {copiedTrackId === (track.id || String(idx)) ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <pre className="p-3.5 text-xs font-mono overflow-x-auto text-rose-200 leading-relaxed">
                          <code>{track.code_snippet}</code>
                        </pre>
                      </div>
                    )}
                  </div>

                  {track.common_interview_trap && (
                    <div
                      className={`p-3 rounded-xl border text-xs leading-relaxed flex items-start gap-2.5 ${
                        isDark
                          ? 'bg-amber-950/30 border-amber-500/30 text-amber-200'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      <i className="fas fa-triangle-exclamation text-amber-500 mt-0.5 shrink-0" aria-hidden="true" />
                      <div>
                        <strong className="font-bold">Trap: </strong>
                        <span>{track.common_interview_trap}</span>
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* =====================================================================
          MODULE 5: ALGORITHM PATTERN MATRIX (10) + COMPLEXITY BLITZ (18)
         ===================================================================== */}
      {showBlueprints && (
        <section
          id="complexity-section"
          className={`rounded-2xl border p-5 sm:p-6 space-y-5 animate-panel-deal ${panelSurface}`}
        >
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-7 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-lg font-bold font-poppins flex items-center gap-2">
                  <i className="fas fa-table-cells text-rose-500" aria-hidden="true" />
                  <span>Algorithm Pattern &amp; Big-O Matrix ({ALGORITHM_PATTERN_MATRIX.length})</span>
                </h2>
                <div className="w-full sm:w-56">
                  <label htmlFor="pattern-filter-input" className="sr-only">
                    Filter algorithm patterns
                  </label>
                  <input
                    id="pattern-filter-input"
                    type="text"
                    value={patternFilter}
                    onChange={(e) => setPatternFilter(e.target.value)}
                    placeholder="Filter pattern or cue..."
                    className={`w-full px-3 py-2 rounded-xl text-xs border focus:outline-none ${
                      isDark
                        ? 'bg-[#0F070E] border-white/15 text-white placeholder-rose-200/75'
                        : 'bg-[#FFF5F8] border-pink-200 text-[#2E0F1D] placeholder-[#6E3A52]/80'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredPatterns.map((item) => (
                  <div key={item.pattern} className={`p-3.5 rounded-xl border space-y-1.5 ${subtleCardSurface}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-bold">{item.pattern}</span>
                      <span className="text-[10px] font-mono tabular-nums px-2 py-0.5 rounded bg-rose-500/15 text-rose-500">
                        {item.time} / {item.space}
                      </span>
                    </div>
                    <p className={`text-xs leading-relaxed ${isDark ? 'text-rose-100/90' : 'text-[#3B1927]'}`}>
                      {item.cue}
                    </p>
                    <p className={`text-[11px] font-mono ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>
                      {item.sampleProblem}
                    </p>
                  </div>
                ))}
                {filteredPatterns.length === 0 && (
                  <div className={`sm:col-span-2 p-6 text-center rounded-xl border text-xs ${subtleCardSurface}`}>
                    No patterns matched "{patternFilter}".
                  </div>
                )}
              </div>
            </div>

            <div className={`xl:col-span-5 rounded-2xl border p-5 space-y-4 ${subtleCardSurface}`}>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/10 dark:border-white/10">
                <div>
                  <h3 className="text-base font-bold font-poppins flex items-center gap-2">
                    <i className="fas fa-gauge-high text-rose-500" aria-hidden="true" />
                    <span>Big-O Complexity Blitz</span>
                  </h3>
                  <p className={`text-xs tabular-nums ${isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]'}`}>
                    Card {drillIdx + 1}/{Math.max(activeDrills.length, 1)} | Streak: <strong className="text-rose-500">{blitzStreak}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fetchBackendFundamentals({ focusSection: 'drills' })}
                    disabled={Boolean(loadingSection)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      isDark ? 'bg-[#170D14] border-white/15 text-slate-200' : 'bg-white border-pink-200 text-gray-800'
                    }`}
                    title="Deal 6 fresh Big-O cards"
                  >
                    <i className={`fas fa-shuffle ${loadingSection === 'drills' ? 'animate-spin' : ''}`} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextDrill}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#E11D48] hover:bg-[#BE185D] text-white transition cursor-pointer whitespace-nowrap flex items-center gap-1.5"
                  >
                    <span>Next</span>
                    <i className="fas fa-forward-step text-[10px]" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {loadingSection === 'drills' ? (
                <div className="h-44 rounded-xl animate-pulse bg-black/10 dark:bg-white/10" />
              ) : currentDrill ? (
                <div className="space-y-3" key={currentDrill.id}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold">{currentDrill.title}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${difficultyBadgeClass(currentDrill.difficulty)}`}>
                      {currentDrill.difficulty}
                    </span>
                  </div>

                  <pre className="p-3.5 rounded-xl bg-[#090D16] text-emerald-300 font-mono text-xs overflow-x-auto leading-relaxed border border-white/10">
                    <code>{currentDrill.code}</code>
                  </pre>

                  <div className="space-y-2">
                    {currentDrill.options.map((opt, idx) => {
                      const answered = drillSelectedOpt !== null;
                      const isSel = drillSelectedOpt === idx;
                      const isRight = idx === currentDrill.correct_index;

                      let btnCls = isDark
                        ? 'bg-[#170D14] border-white/10 text-slate-200 hover:border-white/25'
                        : 'bg-white border-pink-200 text-gray-800 hover:bg-pink-50';
                      if (answered) {
                        if (isRight) {
                          btnCls = isDark
                            ? 'bg-emerald-500/15 border-emerald-500 text-emerald-200 font-semibold'
                            : 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold';
                        } else if (isSel) {
                          btnCls = isDark
                            ? 'bg-rose-500/15 border-rose-500 text-rose-200'
                            : 'bg-rose-50 border-rose-500 text-rose-900';
                        }
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleAnswerDrill(idx)}
                          className={`w-full p-2.5 rounded-xl border text-left text-xs font-mono transition cursor-pointer ${btnCls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>

                  {drillSelectedOpt !== null && (
                    <div
                      className={`p-3 rounded-xl border text-xs leading-relaxed animate-panel-deal ${
                        isDark ? 'bg-[#170D14] border-white/10 text-slate-300' : 'bg-white border-emerald-200 text-gray-800'
                      }`}
                    >
                      <strong className="text-emerald-600 dark:text-emerald-400 mr-1">Analysis:</strong>
                      {currentDrill.explanation}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
