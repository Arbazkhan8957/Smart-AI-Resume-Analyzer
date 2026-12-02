import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../api/endpoints';
import FormattedAnswerBlocks from './FormattedAnswerBlocks';
import MockInterviewChatbot from './MockInterviewChatbot';

function coerceQuestionText(q) {
  if (typeof q === 'string') return q;
  if (q && typeof q === 'object') return String(q.question || q.text || q.prompt || '');
  return String(q || '');
}

const ROUND_TABS = [
  { id: 'behavioral', label: 'Behavioral STAR', icon: 'fas fa-comments', desc: 'Past ownership, teamwork & decisions' },
  { id: 'technical', label: 'Technical Deep Dive', icon: 'fas fa-code', desc: 'Core concepts explained simply' },
  { id: 'scenario', label: 'System & Incident Scenarios', icon: 'fas fa-fire-flame-curved', desc: 'Production triage & architecture' },
];

const TIMER_PRESETS = [90, 120, 180];

const CATEGORY_FALLBACK_GUIDES = {
  behavioral: {
    plain_meaning: 'Share one real situation from your work, explain what you personally owned, what steps you took, and the measurable result.',
    why_asked: 'Interviewers test ownership, decision quality under constraints, and whether you measure real outcomes.',
    draft_template:
      'Situation:\nIn my role on [project/team], we ran into [specific challenge or goal].\n\nTask:\nI was responsible for [what you personally had to deliver].\n\nAction:\n1. First, I [diagnostic or planning step].\n2. Then, I [core execution or trade-off].\n\nResult:\nThis delivered [measurable % / time saved / reliability gain].',
    answer_blueprint: [
      { step: 'S - Context', prompt: 'Give 1-2 sentences setting the project scale and problem.' },
      { step: 'T - Your Ownership', prompt: 'State what you personally owned, not just the whole team.' },
      { step: 'A - Concrete Actions', prompt: 'Explain the tools, choices, and trade-offs you made.' },
      { step: 'R - Quantified Result', prompt: 'Share a number: % faster, hours saved, or errors avoided.' },
    ],
  },
  technical: {
    plain_meaning: 'Explain the core concept in plain language, walk through how it works internally, and give one practical example from real code.',
    why_asked: 'Interviewers want to know you understand fundamentals deeply enough to explain them simply and debug edge cases.',
    draft_template:
      'Core Concept:\n[Explain what it is in 1-2 simple sentences.]\n\nHow It Works:\n1. [Mechanism or key rule]\n2. [Important edge case or trade-off]\n\nReal Example:\nIn a project, I used this to [solve concrete bug or performance bottleneck] -> [measured impact].',
    answer_blueprint: [
      { step: '1. Simple Definition', prompt: 'Define the concept clearly in one crisp sentence.' },
      { step: '2. How It Works', prompt: 'Walk through the mechanism and main trade-offs.' },
      { step: '3. Concrete Example', prompt: 'Describe where you used or debugged this in practice.' },
    ],
  },
  scenario: {
    plain_meaning: 'Walk calmly through how you would stabilize users first, find the exact root cause, fix it safely, and prevent a repeat.',
    why_asked: 'Interviewers test calm troubleshooting order under pressure rather than random guessing.',
    draft_template:
      'Immediate Triage:\nFirst, check [monitoring/logs/rollback] to protect active users within minutes.\n\nRoot-Cause Investigation:\nNext, isolate whether the bottleneck is [database / API / memory / config] by [diagnostic step].\n\nSafe Fix & Prevention:\nApply [fix], verify in canary/metrics, and add [alert / test / guardrail] so it cannot recur.',
    answer_blueprint: [
      { step: '1. Stabilize Users First', prompt: 'Describe immediate rollback, feature flag, or traffic isolation.' },
      { step: '2. Isolate Root Cause', prompt: 'Name the logs, metrics, or queries that prove what broke.' },
      { step: '3. Fix & Safeguard', prompt: 'Explain the clean fix and the test or monitor added afterward.' },
    ],
  },
};

function getLiveDraftSignals(text) {
  const clean = (text || '').trim();
  const words = clean ? clean.split(/\s+/).length : 0;
  const lower = clean.toLowerCase();

  return {
    words,
    situation: /\b(when|during|while|team|project|production|incident|problem|bottleneck|situation|concept|context)\b/.test(lower) || words >= 28,
    task: /\b(my role|tasked|responsible|needed to|goal|owned|objective|task|works|deliver)\b/.test(lower),
    action: /\b(implemented|architected|designed|built|profiled|debugged|refactored|migrated|automated|optimized|reduced|isolated|indexed|tested|monitored|action|execution|triage)\b/.test(lower),
    result: /(\d+%|\b\d+(?:\.\d+)?\s*(?:ms|s|sec|seconds|min|minutes|hours|users|requests|rps|x|times)\b|\bzero\b|\bresult\b)/.test(lower),
  };
}

export default function InterviewReadyLab({
  targetRole = 'Frontend Developer',
  resumeText = '',
  claimedSkills = [],
  difficulty = 'all',
  shuffleNonce = 0,
}) {
  const { isDark } = useTheme();
  const [studioMode, setStudioMode] = useState('chatbot');
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const [data, setData] = useState(null);
  const [activeCategory, setActiveCategory] = useState('behavioral');
  const [selectedQuestionIndex, setSelectedQuestionIndex] = useState(0);
  const [pinnedQuestion, setPinnedQuestion] = useState(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [evalError, setEvalError] = useState('');
  const [evaluation, setEvaluation] = useState(null);
  const [showSamplePreview, setShowSamplePreview] = useState(false);
  const [copiedSample, setCopiedSample] = useState(false);

  const seenQuestionsRef = useRef([]);
  const lastPrepKeyRef = useRef('');
  const [practiceHistory, setPracticeHistory] = useState([]);

  // Interview Response Timer
  const [timerPreset, setTimerPreset] = useState(120);
  const timerPresetRef = useRef(120);
  const [timerSeconds, setTimerSeconds] = useState(120);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const timerRef = useRef(null);

  // Speech Output & Dictation
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speechNotice, setSpeechNotice] = useState('');
  const recognitionRef = useRef(null);
  const speechBaseTextRef = useRef('');

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (isTimerRunning) {
      timerRef.current = setInterval(() => {
        setTimerSeconds((prev) => {
          if (prev <= 1) {
            setIsTimerRunning(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isTimerRunning]);

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const skillsKey = useMemo(() => (claimedSkills || []).join(','), [claimedSkills]);

  const fetchPrep = useCallback(async () => {
    if (!targetRole) return;
    setLoading(true);
    setApiError('');
    setEvaluation(null);
    setEvalError('');
    setPinnedQuestion(null);
    setUserAnswer('');
    setSelectedQuestionIndex(0);
    setShowSamplePreview(false);
    setSpeechNotice('');
    setIsTimerRunning(false);
    setTimerSeconds(timerPresetRef.current);

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }

    try {
      const res = await apiClient(API_ENDPOINTS.CAREER_INTERVIEW_PREP, {
        body: {
          target_role: targetRole || 'Software Engineer',
          resume_text: resumeText || '',
          claimed_skills: claimedSkills || [],
          difficulty,
          count_per_round: 4,
          exclude_questions: seenQuestionsRef.current.slice(-24),
        },
      });
      setData(res);
      const batchTexts = [
        ...(res?.behavioral || []),
        ...(res?.technical || []),
        ...(res?.scenario || []),
      ]
        .map(coerceQuestionText)
        .filter(Boolean);
      seenQuestionsRef.current = [...seenQuestionsRef.current.slice(-24), ...batchTexts];
    } catch (err) {
      console.error('Interview prep error:', err);
      setApiError(err?.message || 'Unable to load interview questions right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [targetRole, resumeText, skillsKey, difficulty, shuffleNonce]);

  useEffect(() => {
    if (studioMode !== 'guided' || !targetRole) return;
    const reqKey = `${targetRole}|${difficulty}|${shuffleNonce}|${skillsKey}|${(resumeText || '').slice(0, 60)}`;
    if (lastPrepKeyRef.current === reqKey) return;
    lastPrepKeyRef.current = reqKey;
    fetchPrep();
  }, [studioMode, targetRole, difficulty, shuffleNonce, skillsKey, resumeText, fetchPrep]);

  const currentQuestions = useMemo(
    () => (data && Array.isArray(data[activeCategory]) ? data[activeCategory].map(coerceQuestionText).filter(Boolean) : []),
    [data, activeCategory]
  );
  const selectedQuestion = pinnedQuestion || currentQuestions[selectedQuestionIndex] || '';
  const rawMeta = selectedQuestion && data?.question_meta ? data.question_meta[selectedQuestion] : null;
  const fallbackGuide = CATEGORY_FALLBACK_GUIDES[activeCategory] || CATEGORY_FALLBACK_GUIDES.behavioral;

  const questionMeta = useMemo(() => ({
    topic: rawMeta?.topic || ROUND_TABS.find((t) => t.id === activeCategory)?.label || 'Interview Prompt',
    difficulty: rawMeta?.difficulty || 'Intermediate',
    plain_meaning: rawMeta?.plain_meaning || fallbackGuide.plain_meaning,
    why_asked: rawMeta?.why_asked || fallbackGuide.why_asked,
    answer_blueprint:
      Array.isArray(rawMeta?.answer_blueprint) && rawMeta.answer_blueprint.length > 0
        ? rawMeta.answer_blueprint
        : fallbackGuide.answer_blueprint,
    draft_template: rawMeta?.draft_template || fallbackGuide.draft_template,
    follow_ups: Array.isArray(rawMeta?.follow_ups) ? rawMeta.follow_ups : [],
    look_for: Array.isArray(rawMeta?.look_for) ? rawMeta.look_for : [],
    key_terms: Array.isArray(rawMeta?.key_terms) ? rawMeta.key_terms : [],
    sample_answer: rawMeta?.sample_answer || '',
    is_resume_probe: Boolean(rawMeta?.is_resume_probe),
    skill_tag: rawMeta?.skill_tag || null,
  }), [rawMeta, fallbackGuide, activeCategory]);

  const handleSelectQuestion = (idx) => {
    setPinnedQuestion(null);
    setSelectedQuestionIndex(idx);
    setEvaluation(null);
    setEvalError('');
    setUserAnswer('');
    setShowSamplePreview(false);
    setCopiedSample(false);
    setSpeechNotice('');
    setIsTimerRunning(false);
    setTimerSeconds(timerPresetRef.current);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  const handleInsertTemplate = () => {
    const tpl = (questionMeta.draft_template || '').trim();
    if (!tpl) return;
    const current = userAnswer.trim();
    if (!current) {
      setUserAnswer(tpl);
      return;
    }
    const firstHeader = tpl.split('\n')[0]?.trim();
    if (firstHeader && current.includes(firstHeader)) return;
    setUserAnswer(`${current}\n\n${tpl}`);
  };

  const handleCopyText = async (text) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSample(true);
      setTimeout(() => setCopiedSample(false), 1800);
    } catch {
      setCopiedSample(false);
    }
  };

  const speakQuestion = (text) => {
    if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechNotice('Read-aloud speech is unavailable in this browser.');
      return;
    }
    setSpeechNotice('');
    window.speechSynthesis.cancel();
    if (isSpeaking) {
      setIsSpeaking(false);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.96;
    utterance.pitch = 1.0;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechNotice('Voice dictation requires Chrome, Edge, or Safari with microphone access.');
      return;
    }
    setSpeechNotice('');
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';
    speechBaseTextRef.current = userAnswer.trim();

    recognition.onresult = (event) => {
      let fullSessionTranscript = '';
      for (let i = 0; i < event.results.length; i++) {
        fullSessionTranscript += event.results[i][0].transcript;
      }
      const cleanSession = fullSessionTranscript.trim();
      const base = speechBaseTextRef.current;
      setUserAnswer(base ? (cleanSession ? `${base} ${cleanSession}` : base) : cleanSession);
    };
    recognition.onerror = (event) => {
      setIsListening(false);
      if (event?.error === 'not-allowed') {
        setSpeechNotice('Microphone permission blocked. Allow mic access or type your answer.');
      }
    };
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const handleEvaluate = async () => {
    if (!userAnswer.trim()) return;
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
    setEvaluating(true);
    setEvalError('');
    try {
      const res = await apiClient(API_ENDPOINTS.CAREER_INTERVIEW_EVALUATE, {
        body: {
          question: selectedQuestion,
          answer: userAnswer,
          target_role: targetRole || 'Software Engineer',
        },
      });
      setEvaluation(res);
      apiClient(API_ENDPOINTS.CAREER_ACTIVITY, {
        body: {
          activity_type: 'mock_interview',
          target_role: targetRole || 'Software Engineer',
          item_title: String(selectedQuestion || 'Mock Interview Question').slice(0, 180),
          score: Number(res.score ?? 75),
        },
      }).catch(() => {});
      setPracticeHistory((prev) => {
        const nextItem = {
          id: `${Date.now()}`,
          question: selectedQuestion,
          topic: questionMeta.topic,
          category: activeCategory,
          answer: userAnswer,
          evaluation: res,
          score: res.score ?? 0,
          clarity: res.clarity_rating || 'Evaluated',
        };
        const filtered = prev.filter((item) => item.question !== selectedQuestion);
        return [nextItem, ...filtered].slice(0, 8);
      });
    } catch (err) {
      console.error('Eval error:', err);
      setEvalError(err?.message || 'Could not evaluate response right now. Please try again.');
    } finally {
      setEvaluating(false);
    }
  };

  const liveSignals = useMemo(() => getLiveDraftSignals(userAnswer), [userAnswer]);

  const poolTotal = data?.pool_stats
    ? data.pool_stats.total_behavioral + data.pool_stats.total_technical + data.pool_stats.total_scenario
    : 0;

  const historyByQuestion = useMemo(() => {
    const map = {};
    practiceHistory.forEach((h) => {
      map[h.question] = h;
    });
    return map;
  }, [practiceHistory]);

  const diffBadgeClass = (diff) => {
    if (diff === 'Easy') {
      return isDark
        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
        : 'bg-emerald-50 text-emerald-800 border-emerald-200';
    }
    if (diff === 'Advanced') {
      return isDark
        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
        : 'bg-amber-50 text-amber-800 border-amber-200';
    }
    return isDark
      ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
      : 'bg-rose-50 text-[#BE185D] border-rose-200';
  };

  const cardBase = isDark
    ? 'bg-[#170D14]/95 border-rose-900/45 text-white surface-card surface-hover'
    : 'bg-white border-rose-200/80 text-[#2E0F1D] surface-card surface-hover';
  const mutedText = isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]';
  const subtleBox = isDark ? 'bg-[#120910]/70 border-rose-900/45' : 'bg-[#FFF8FA] border-rose-200/80';

  return (
    <div className="space-y-5">
      {/* Studio Mode Switcher: AI Mock Interview Chatbot vs Guided Question Studio */}
      <div
        className={`p-2 rounded-2xl border flex flex-col sm:flex-row items-stretch sm:items-center gap-2 ${cardBase}`}
        role="tablist"
        aria-label="Interview preparation modes"
      >
        <button
          type="button"
          role="tab"
          aria-selected={studioMode === 'chatbot'}
          onClick={() => setStudioMode('chatbot')}
          className={`interactive-press flex-1 min-h-[44px] flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap ${
            studioMode === 'chatbot'
              ? 'bg-[#E11D48] text-white'
              : isDark
              ? 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              : 'text-[#5E3A4A] hover:bg-[#FFF5F7] hover:text-[#2E0F1D]'
          }`}
        >
          <i className="fas fa-robot" />
          <span>AI Mock Interview Chatbot (Answers + Diagrams + Code)</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={studioMode === 'guided'}
          onClick={() => setStudioMode('guided')}
          className={`interactive-press flex-1 min-h-[44px] flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold transition-colors whitespace-nowrap ${
            studioMode === 'guided'
              ? 'bg-[#E11D48] text-white'
              : isDark
              ? 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              : 'text-[#5E3A4A] hover:bg-[#FFF5F7] hover:text-[#2E0F1D]'
          }`}
        >
          <i className="fas fa-compass" />
          <span>Guided Question Studio (STAR Templates & Scorecard)</span>
        </button>
      </div>

      {/* Mode 1: AI Mock Interview Chatbot */}
      <div className={studioMode === 'chatbot' ? 'block' : 'hidden'}>
        <MockInterviewChatbot
          targetRole={targetRole}
          resumeText={resumeText}
          claimedSkills={claimedSkills}
          difficulty={difficulty}
          shuffleNonce={shuffleNonce}
        />
      </div>

      {/* Mode 2: Guided Question Studio */}
      <div className={studioMode === 'guided' ? 'space-y-5' : 'hidden'}>
        {loading && !data ? (
          <div className="space-y-4">
            <div className={`h-24 rounded-2xl border animate-pulse ${isDark ? 'bg-[#170D14] border-rose-900/45' : 'bg-white border-rose-200'}`} />
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              <div className={`xl:col-span-7 h-96 rounded-2xl border animate-pulse ${isDark ? 'bg-[#170D14] border-rose-900/45' : 'bg-white border-rose-200'}`} />
              <div className={`xl:col-span-5 h-96 rounded-2xl border animate-pulse ${isDark ? 'bg-[#170D14] border-rose-900/45' : 'bg-white border-rose-200'}`} />
            </div>
          </div>
        ) : (
          <>
      {/* Studio Control Strip: Role Scope + Timer */}
      <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 ${cardBase}`}>
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-lg border ${
              isDark ? 'bg-rose-500/15 text-rose-300 border-rose-500/30' : 'bg-rose-50 text-[#BE185D] border-rose-200'
            }`}>
              <i className="fas fa-user-tie text-[11px]" />
              {targetRole}
            </span>
            {poolTotal > 0 && (
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg border tabular-nums ${
                isDark ? 'bg-[#120910] border-rose-900/45 text-slate-300' : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'
              }`}>
                {poolTotal}-Question Role Bank
              </span>
            )}
            {practiceHistory.length > 0 && (
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg border tabular-nums ${
                isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}>
                <i className="fas fa-check-circle mr-1" />
                {practiceHistory.length} Evaluated
              </span>
            )}
            {data?.is_live_ai && (
              <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${
                isDark ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}>
                <i className="fas fa-bolt mr-1" />
                Gemini Live AI
              </span>
            )}
          </div>
          <p className={`text-xs sm:text-sm ${mutedText}`}>
            Pick a question below, read what interviewers are asking in plain English, insert the outline, and submit for STAR feedback.
          </p>
        </div>

        {/* Pace Timer Controls */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-start lg:justify-end">
          <div
            className={`inline-flex items-center rounded-xl border p-1 ${
              isDark ? 'bg-[#120910] border-rose-900/45' : 'bg-[#FFF5F7] border-rose-200'
            }`}
            role="group"
            aria-label="Response timer duration"
          >
            {TIMER_PRESETS.map((sec) => (
              <button
                key={sec}
                type="button"
                aria-pressed={timerPreset === sec}
                onClick={() => {
                  timerPresetRef.current = sec;
                  setTimerPreset(sec);
                  setIsTimerRunning(false);
                  setTimerSeconds(sec);
                }}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap tabular-nums ${
                  timerPreset === sec
                    ? 'bg-[#E11D48] text-white'
                    : isDark
                    ? 'text-slate-300 hover:text-white'
                    : 'text-[#5E3A4A] hover:text-[#2E0F1D]'
                }`}
              >
                {sec === 90 ? '90s' : `${sec / 60}m`}
              </button>
            ))}
          </div>

          <div
            className={`inline-flex items-center gap-2.5 px-3 py-1.5 rounded-xl border min-h-[44px] ${
              timerSeconds === 0
                ? 'bg-red-500/15 border-red-500/40 text-red-500'
                : isTimerRunning
                ? isDark
                  ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
                : isDark
                ? 'bg-[#120910] border-rose-900/45 text-slate-200'
                : 'bg-[#FFF5F7] border-rose-200 text-[#2E0F1D]'
            }`}
          >
            <span className="font-mono text-sm font-bold tabular-nums">{formatTime(timerSeconds)}</span>
            <button
              type="button"
              onClick={() => {
                if (timerSeconds === 0) setTimerSeconds(timerPreset);
                setIsTimerRunning((r) => !r);
              }}
              aria-label={isTimerRunning ? 'Pause timer' : 'Start timer'}
              className={`min-h-[30px] px-2.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                isTimerRunning
                  ? 'bg-amber-500 text-white hover:bg-amber-600'
                  : 'bg-[#E11D48] text-white hover:bg-[#BE185D]'
              }`}
            >
              {isTimerRunning ? 'Pause' : timerSeconds === 0 ? 'Restart' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsTimerRunning(false);
                setTimerSeconds(timerPreset);
              }}
              aria-label="Reset timer"
              className={`p-1.5 rounded-lg text-xs ${
                isDark ? 'text-slate-400 hover:text-white' : 'text-[#5E3A4A] hover:text-[#2E0F1D]'
              }`}
            >
              <i className="fas fa-rotate-left" />
            </button>
          </div>
        </div>
      </div>

      {/* API Error Banner with Retry */}
      {apiError && (
        <div
          className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isDark ? 'bg-red-950/40 border-red-500/35 text-red-200' : 'bg-red-50 border-red-200 text-red-800'
          }`}
          role="alert"
        >
          <span className="text-sm font-medium">{apiError}</span>
          <button
            type="button"
            onClick={fetchPrep}
            className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-bold bg-[#E11D48] hover:bg-[#BE185D] text-white whitespace-nowrap shrink-0"
          >
            Retry Loading Questions
          </button>
        </div>
      )}

      {/* Round Tabs + Question Selector Cards */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Interview round categories">
          {ROUND_TABS.map((tab) => {
            const active = activeCategory === tab.id;
            const count = data?.[tab.id]?.length || 0;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => {
                  setActiveCategory(tab.id);
                  handleSelectQuestion(0);
                }}
                className={`interactive-press flex-1 sm:flex-initial min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#E11D48] border-[#E11D48] text-white'
                    : isDark
                    ? 'bg-[#170D14] border-rose-900/45 text-slate-300 hover:text-white hover:border-rose-900/55'
                    : 'bg-white border-rose-200 text-[#2E0F1D] hover:bg-[#FFF5F7]'
                }`}
              >
                <i className={tab.icon} />
                <span>{tab.label}</span>
                {count > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded text-[11px] font-bold tabular-nums ${
                      active
                        ? 'bg-white/20 text-white'
                        : isDark
                        ? 'bg-slate-800 text-slate-300'
                        : 'bg-rose-50 text-[#BE185D]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Question Selector Strip (compact scannable topic cards) */}
        {currentQuestions.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {currentQuestions.map((qText, idx) => {
              const meta = data?.question_meta?.[qText];
              const isSelected = !pinnedQuestion && selectedQuestionIndex === idx;
              const practiced = historyByQuestion[qText];

              return (
                <button
                  key={`${activeCategory}-${idx}-${qText.slice(0, 18)}`}
                  type="button"
                  onClick={() => handleSelectQuestion(idx)}
                  className={`interactive-lift text-left p-3.5 rounded-xl border transition-colors flex flex-col justify-between gap-2 min-h-[96px] ${
                    isSelected
                      ? isDark
                        ? 'bg-rose-500/15 border-rose-500 text-white'
                        : 'bg-[#FFF5F7] border-[#E11D48] text-[#2E0F1D]'
                      : isDark
                      ? 'bg-[#170D14]/90 border-rose-900/45 text-slate-300 hover:border-rose-900/55'
                      : 'bg-white border-rose-200/80 text-[#2E0F1D] hover:bg-[#FFF9FA]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span className={`text-[11px] font-bold uppercase tracking-wide ${
                      isSelected ? (isDark ? 'text-rose-300' : 'text-[#BE185D]') : mutedText
                    }`}>
                      Q{idx + 1} - {meta?.topic || 'Prompt'}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {meta?.difficulty && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${diffBadgeClass(meta.difficulty)}`}>
                          {meta.difficulty}
                        </span>
                      )}
                      {practiced && (
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                          isDark ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-50 text-emerald-800'
                        }`}>
                          {practiced.score}%
                        </span>
                      )}
                    </div>
                  </div>
                  <p className={`text-xs font-semibold line-clamp-2 leading-relaxed ${
                    isSelected ? (isDark ? 'text-white' : 'text-[#2E0F1D]') : isDark ? 'text-slate-200' : 'text-[#2E0F1D]'
                  }`}>
                    {qText}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main 2-Column Studio Workspace: Question & Composer (Left) + Answer Guide & Coach (Right) */}
      {selectedQuestion && (
        <div key={selectedQuestion} className="animate-panel-deal grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: Active Question + Plain English Meaning + Answer Composer */}
          <div className="xl:col-span-7 space-y-5">
            <div className={`p-5 sm:p-6 rounded-2xl border space-y-5 ${cardBase}`}>
              {/* Question Header & Read-Aloud */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${
                    isDark ? 'bg-[#120910] border-rose-900/45 text-slate-200' : 'bg-[#FFF5F7] border-rose-200 text-[#BE185D]'
                  }`}>
                    {questionMeta.topic}
                  </span>
                  <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${diffBadgeClass(questionMeta.difficulty)}`}>
                    {questionMeta.difficulty}
                  </span>
                  {questionMeta.is_resume_probe && (
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${
                      isDark ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}>
                      <i className="fas fa-file-lines mr-1" />
                      Resume Skill{questionMeta.skill_tag ? `: ${questionMeta.skill_tag}` : ''}
                    </span>
                  )}
                  {pinnedQuestion && (
                    <button
                      type="button"
                      onClick={() => handleSelectQuestion(0)}
                      className={`text-xs font-bold px-2.5 py-1 rounded-lg border whitespace-nowrap ${
                        isDark ? 'bg-slate-800 border-rose-900/55 text-slate-200' : 'bg-rose-50 border-rose-200 text-[#BE185D]'
                      }`}
                    >
                      Restored from History (Exit)
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => speakQuestion(selectedQuestion)}
                  className={`interactive-press min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    isSpeaking
                      ? 'bg-[#E11D48] border-[#E11D48] text-white'
                      : isDark
                      ? 'bg-[#120910] border-rose-900/45 text-slate-200 hover:border-rose-900/55'
                      : 'bg-[#FFF5F7] border-rose-200 text-[#2E0F1D] hover:bg-rose-100/70'
                  }`}
                >
                  <i className={`fas ${isSpeaking ? 'fa-stop' : 'fa-volume-high'}`} />
                  {isSpeaking ? 'Stop Audio' : 'Read Aloud'}
                </button>
              </div>

              {/* Clean Single-Focus Interview Question */}
              <h2 className={`text-lg sm:text-xl font-extrabold leading-snug ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
                {selectedQuestion}
              </h2>

              {/* Plain-English Question Clarity Box */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className={`p-3.5 rounded-xl border space-y-1 ${subtleBox}`}>
                  <div className={`flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide ${
                    isDark ? 'text-rose-400' : 'text-[#BE185D]'
                  }`}>
                    <i className="fas fa-circle-question" />
                    <span>What This Question Is Asking</span>
                  </div>
                  <p className={`text-xs sm:text-sm leading-relaxed ${isDark ? 'text-slate-200' : 'text-[#2E0F1D]'}`}>
                    {questionMeta.plain_meaning}
                  </p>
                </div>

                <div className={`p-3.5 rounded-xl border space-y-1 ${subtleBox}`}>
                  <div className={`flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide ${
                    isDark ? 'text-emerald-400' : 'text-emerald-700'
                  }`}>
                    <i className="fas fa-bullseye" />
                    <span>Why Interviewers Ask This</span>
                  </div>
                  <p className={`text-xs sm:text-sm leading-relaxed ${isDark ? 'text-slate-200' : 'text-[#2E0F1D]'}`}>
                    {questionMeta.why_asked}
                  </p>
                </div>
              </div>

              {/* Answer Editor Header & One-Click Template */}
              <div className="space-y-3 pt-1">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <label
                    htmlFor="interview-answer-input"
                    className={`text-sm font-bold ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}
                  >
                    Your Answer Draft
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleInsertTemplate}
                      className={`interactive-press min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap ${
                        isDark
                          ? 'bg-rose-500/15 border-rose-500/35 text-rose-300 hover:bg-rose-500/25'
                          : 'bg-rose-50 border-rose-200 text-[#BE185D] hover:bg-rose-100'
                      }`}
                    >
                      <i className="fas fa-wand-magic-sparkles" />
                      Insert Answer Template
                    </button>
                    <button
                      type="button"
                      onClick={toggleVoiceInput}
                      className={`interactive-press min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap ${
                        isListening
                          ? 'bg-[#E11D48] border-[#E11D48] text-white'
                          : isDark
                          ? 'bg-[#120910] border-rose-900/45 text-slate-300 hover:text-white'
                          : 'bg-white border-rose-200 text-[#5E3A4A] hover:text-[#2E0F1D]'
                      }`}
                    >
                      <i className={`fas ${isListening ? 'fa-microphone-slash' : 'fa-microphone'}`} />
                      {isListening ? 'Stop Mic' : 'Voice Dictate'}
                    </button>
                    {userAnswer.trim() && (
                      <button
                        type="button"
                        onClick={() => setUserAnswer('')}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap ${
                          isDark
                            ? 'bg-[#120910] border-rose-900/45 text-slate-400 hover:text-white'
                            : 'bg-white border-rose-200 text-[#5E3A4A] hover:text-[#2E0F1D]'
                        }`}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {speechNotice && (
                  <p className={`text-xs font-medium px-3 py-2 rounded-lg border ${
                    isDark ? 'bg-amber-950/40 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
                  }`}>
                    {speechNotice}
                  </p>
                )}

                <textarea
                  id="interview-answer-input"
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  rows={8}
                  placeholder="Click 'Insert Answer Template' above for a ready outline, or write Situation, Task, Action, and measurable Result directly..."
                  className={`w-full rounded-xl border p-4 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#E11D48]/50 ${
                    isDark
                      ? 'bg-[#120910] border-rose-900/45 text-slate-100 placeholder:text-rose-200/75'
                      : 'bg-[#FFFDFD] border-rose-200 text-[#2E0F1D] placeholder:text-[#7D5A6C]/80'
                  }`}
                />

                {/* Live Readiness Checklist + Evaluate Action */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`text-xs font-bold tabular-nums mr-1 ${mutedText}`}>
                      {liveSignals.words} words (target 60-130)
                    </span>
                    {[
                      { key: 'situation', label: 'S: Context', on: liveSignals.situation },
                      { key: 'task', label: 'T: Role', on: liveSignals.task },
                      { key: 'action', label: 'A: Actions', on: liveSignals.action },
                      { key: 'result', label: 'R: Metric', on: liveSignals.result },
                    ].map((sig) => (
                      <span
                        key={sig.key}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold border transition-colors ${
                          sig.on
                            ? isDark
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : isDark
                            ? 'bg-[#120910] border-rose-900/45 text-slate-400'
                            : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'
                        }`}
                      >
                        <i className={`fas ${sig.on ? 'fa-check' : 'fa-circle-dot text-[9px]'}`} />
                        {sig.label}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={evaluating || !userAnswer.trim()}
                    onClick={handleEvaluate}
                    className={`interactive-press min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-colors ${
                      evaluating || !userAnswer.trim()
                        ? isDark
                          ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          : 'bg-rose-100 text-rose-400 cursor-not-allowed'
                        : 'bg-[#E11D48] hover:bg-[#BE185D] text-white'
                    }`}
                  >
                    <i className={`fas ${evaluating ? 'fa-spinner fa-spin' : 'fa-wand-sparkles'}`} />
                    {evaluating ? 'Scoring Response...' : 'Evaluate Response'}
                  </button>
                </div>

                {evalError && (
                  <p
                    role="alert"
                    className={`text-xs font-medium px-3 py-2.5 rounded-xl border ${
                      isDark ? 'bg-red-950/40 border-red-500/35 text-red-200' : 'bg-red-50 border-red-200 text-red-800'
                    }`}
                  >
                    {evalError}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Answer Guide & Coaching Breakdown */}
          <div className="xl:col-span-5 space-y-4">
            <div className={`p-5 sm:p-6 rounded-2xl border space-y-5 ${cardBase}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className={`text-base font-extrabold flex items-center gap-2 ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
                  <i className={`fas fa-compass ${isDark ? 'text-rose-400' : 'text-[#E11D48]'}`} />
                  <span>Step-by-Step Answer Guide</span>
                </h3>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                  isDark ? 'bg-slate-800 text-slate-300' : 'bg-rose-50 text-[#BE185D]'
                }`}>
                  Easy Format
                </span>
              </div>

              {/* Numbered Structure Steps */}
              <div className="space-y-2.5">
                {questionMeta.answer_blueprint.map((bp, idx) => (
                  <div
                    key={`${bp.step}-${idx}`}
                    className={`p-3 rounded-xl border flex items-start gap-3 ${subtleBox}`}
                  >
                    <span className="w-6 h-6 rounded-full bg-[#E11D48] text-white text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="space-y-0.5 min-w-0">
                      <div className={`text-xs font-extrabold ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
                        {bp.step}
                      </div>
                      <p className={`text-xs leading-relaxed ${mutedText}`}>{bp.prompt}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* What Evaluators Reward */}
              {questionMeta.look_for.length > 0 && (
                <div className="space-y-2">
                  <div className={`text-xs font-extrabold uppercase tracking-wide ${mutedText}`}>
                    What Evaluators Look For
                  </div>
                  <ul className="space-y-1.5">
                    {questionMeta.look_for.map((point, idx) => (
                      <li key={idx} className={`flex items-start gap-2 text-xs leading-relaxed ${isDark ? 'text-slate-200' : 'text-[#2E0F1D]'}`}>
                        <i className={`fas fa-check text-[10px] mt-1 shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Live-Highlighted Target Concepts */}
              {questionMeta.key_terms.length > 0 && (
                <div className="space-y-2">
                  <div className={`text-xs font-extrabold uppercase tracking-wide ${mutedText}`}>
                    Key Concepts to Mention
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {questionMeta.key_terms.map((term) => {
                      const covered = userAnswer.toLowerCase().includes(term.toLowerCase());
                      return (
                        <span
                          key={term}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                            covered
                              ? isDark
                                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : isDark
                              ? 'bg-[#120910] border-rose-900/45 text-slate-300'
                              : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'
                          }`}
                        >
                          {covered && <i className="fas fa-check text-[10px]" />}
                          {term}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Expected Follow-Up Questions */}
              {questionMeta.follow_ups.length > 0 && (
                <div className={`p-3.5 rounded-xl border space-y-2 ${subtleBox}`}>
                  <div className={`text-xs font-extrabold uppercase tracking-wide ${isDark ? 'text-rose-400' : 'text-[#BE185D]'}`}>
                    Likely Follow-Up Questions
                  </div>
                  <ul className="space-y-1.5">
                    {questionMeta.follow_ups.map((fu, idx) => (
                      <li key={idx} className={`flex items-start gap-2 text-xs leading-relaxed ${isDark ? 'text-slate-200' : 'text-[#2E0F1D]'}`}>
                        <i className="fas fa-arrow-turn-up fa-rotate-90 text-[10px] mt-1 shrink-0 text-[#E11D48]" />
                        <span>{fu}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Optional Pre-Submit Formatted Sample Answer Toggle */}
              {questionMeta.sample_answer && (
                <div className="pt-1 space-y-3">
                  <button
                    type="button"
                    aria-expanded={showSamplePreview}
                    onClick={() => setShowSamplePreview((v) => !v)}
                    className={`interactive-press w-full min-h-[42px] flex items-center justify-between px-4 py-2.5 rounded-xl border text-xs font-bold transition-colors ${
                      showSamplePreview
                        ? isDark
                          ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                          : 'bg-rose-50 border-[#E11D48]/40 text-[#BE185D]'
                        : isDark
                        ? 'bg-[#120910] border-rose-900/45 text-slate-200 hover:border-rose-900/55'
                        : 'bg-[#FFF5F7] border-rose-200 text-[#2E0F1D] hover:bg-rose-100/70'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <i className="fas fa-book-open" />
                      {showSamplePreview ? 'Hide Example Answer' : 'View Formatted Example Answer'}
                    </span>
                    <i className={`fas ${showSamplePreview ? 'fa-chevron-up' : 'fa-chevron-down'}`} />
                  </button>

                  {showSamplePreview && (
                    <div className="animate-panel-deal space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className={`text-[11px] font-bold uppercase tracking-wide ${mutedText}`}>
                          Structured Sample Answer
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyText(questionMeta.sample_answer)}
                          className={`text-xs font-bold px-2.5 py-1 rounded-lg border whitespace-nowrap ${
                            isDark
                              ? 'bg-[#120910] border-rose-900/45 text-slate-300 hover:text-white'
                              : 'bg-white border-rose-200 text-[#5E3A4A] hover:text-[#2E0F1D]'
                          }`}
                        >
                          <i className={`fas ${copiedSample ? 'fa-check text-emerald-500' : 'fa-copy'} mr-1`} />
                          {copiedSample ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                      <FormattedAnswerBlocks text={questionMeta.sample_answer} isDark={isDark} />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Post-Submit STAR Scorecard & Formatted Reference Model Answer */}
      {evaluation && (
        <div className={`animate-panel-deal p-5 sm:p-6 rounded-2xl border space-y-5 ${cardBase}`}>
          <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-dashed ${
            isDark ? 'border-rose-900/45' : 'border-rose-200/80'
          }`}>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className={`text-lg font-extrabold ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
                  Response Evaluation Scorecard
                </h3>
                <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${
                  (evaluation.score ?? 0) >= 75
                    ? isDark
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : isDark
                    ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}>
                  {evaluation.clarity_rating || 'Evaluated'}
                </span>
              </div>
              <p className={`text-xs sm:text-sm ${mutedText}`}>
                Measured across Situation, Task, Action, measurable Result, and role-relevant terminology.
              </p>
            </div>

            <div className={`inline-flex items-baseline gap-1.5 px-4 py-2.5 rounded-xl border shrink-0 ${subtleBox}`}>
              <span className={`text-2xl sm:text-3xl font-black tabular-nums ${
                (evaluation.score ?? 0) >= 75
                  ? isDark ? 'text-emerald-400' : 'text-emerald-700'
                  : isDark ? 'text-rose-400' : 'text-[#E11D48]'
              }`}>
                {evaluation.score ?? 0}
              </span>
              <span className={`text-xs font-bold tabular-nums ${mutedText}`}>/ 100</span>
            </div>
          </div>

          {/* 4-Card STAR Signal Breakdown */}
          {evaluation.star_breakdown && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {['situation', 'task', 'action', 'result'].map((part) => {
                const passed = evaluation.star_status ? Boolean(evaluation.star_status[part]) : true;
                return (
                  <div key={part} className={`p-3.5 rounded-xl border space-y-1.5 ${subtleBox}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-extrabold uppercase tracking-wide ${
                        isDark ? 'text-white' : 'text-[#2E0F1D]'
                      }`}>
                        {part}
                      </span>
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                        passed
                          ? isDark ? 'bg-emerald-500/15 text-emerald-300' : 'bg-emerald-50 text-emerald-800'
                          : isDark ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-50 text-amber-800'
                      }`}>
                        {passed ? 'Present' : 'Missing'}
                      </span>
                    </div>
                    <p className={`text-xs leading-relaxed ${mutedText}`}>
                      {evaluation.star_breakdown[part]}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Strengths vs Improvements */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`p-4 rounded-xl border space-y-2 ${
              isDark ? 'bg-emerald-950/20 border-emerald-500/30' : 'bg-emerald-50/60 border-emerald-200'
            }`}>
              <h4 className={`text-xs font-extrabold uppercase tracking-wide ${
                isDark ? 'text-emerald-300' : 'text-emerald-800'
              }`}>
                <i className="fas fa-circle-check mr-1.5" />
                What Worked Well
              </h4>
              <ul className="space-y-1.5">
                {(evaluation.strengths || []).map((st, idx) => (
                  <li key={idx} className={`text-xs sm:text-sm leading-relaxed flex items-start gap-2 ${
                    isDark ? 'text-slate-200' : 'text-[#2E0F1D]'
                  }`}>
                    <i className="fas fa-plus text-[10px] mt-1.5 shrink-0 text-emerald-600" />
                    <span>{st}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className={`p-4 rounded-xl border space-y-2 ${
              isDark ? 'bg-amber-950/20 border-amber-500/30' : 'bg-amber-50/70 border-amber-200'
            }`}>
              <h4 className={`text-xs font-extrabold uppercase tracking-wide ${
                isDark ? 'text-amber-300' : 'text-amber-800'
              }`}>
                <i className="fas fa-arrow-up-right-dots mr-1.5" />
                How to Strengthen This Answer
              </h4>
              <ul className="space-y-1.5">
                {(evaluation.improvements || []).map((imp, idx) => (
                  <li key={idx} className={`text-xs sm:text-sm leading-relaxed flex items-start gap-2 ${
                    isDark ? 'text-slate-200' : 'text-[#2E0F1D]'
                  }`}>
                    <i className="fas fa-angle-right text-xs mt-1 shrink-0 text-amber-600" />
                    <span>{imp}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Concept Coverage Badges */}
          {((evaluation.matched_keywords?.length || 0) > 0 || (evaluation.missing_keywords?.length || 0) > 0) && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {(evaluation.matched_keywords || []).map((kw) => (
                <span
                  key={`matched-${kw}`}
                  className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                    isDark ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  <i className="fas fa-check text-[10px]" />
                  {kw}
                </span>
              ))}
              {(evaluation.missing_keywords || []).map((kw) => (
                <span
                  key={`missing-${kw}`}
                  className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                    isDark ? 'bg-[#120910] border-rose-900/45 text-slate-300' : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'
                  }`}
                >
                  <i className="fas fa-plus text-[10px] text-[#E11D48]" />
                  Add: {kw}
                </span>
              ))}
            </div>
          )}

          {/* Formatted Reference Model Answer */}
          {evaluation.model_answer && (
            <div className={`p-4 sm:p-5 rounded-xl border space-y-3 ${subtleBox}`}>
              <div className="flex items-center justify-between gap-2">
                <h4 className={`text-xs sm:text-sm font-extrabold uppercase tracking-wide ${
                  isDark ? 'text-rose-400' : 'text-[#BE185D]'
                }`}>
                  <i className="fas fa-star mr-1.5" />
                  Formatted Reference Answer
                </h4>
                <button
                  type="button"
                  onClick={() => handleCopyText(evaluation.model_answer)}
                  className={`text-xs font-bold px-3 py-1 rounded-lg border whitespace-nowrap ${
                    isDark
                      ? 'bg-[#170D14] border-rose-900/45 text-slate-300 hover:text-white'
                      : 'bg-white border-rose-200 text-[#5E3A4A] hover:text-[#2E0F1D]'
                  }`}
                >
                  <i className={`fas ${copiedSample ? 'fa-check text-emerald-500' : 'fa-copy'} mr-1`} />
                  {copiedSample ? 'Copied' : 'Copy Reference'}
                </button>
              </div>
              <FormattedAnswerBlocks text={evaluation.model_answer} isDark={isDark} />
            </div>
          )}
        </div>
      )}

      {/* Session Practice History Log (Appears only once >= 1 response has been evaluated) */}
      {practiceHistory.length > 0 && (
        <div className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${cardBase}`}>
          <div className="flex items-center justify-between gap-2">
            <h3 className={`text-sm font-extrabold flex items-center gap-2 ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
              <i className={`fas fa-clock-rotate-left ${isDark ? 'text-rose-400' : 'text-[#E11D48]'}`} />
              <span>Practiced This Session ({practiceHistory.length})</span>
            </h3>
            <button
              type="button"
              onClick={() => setPracticeHistory([])}
              className={`text-xs font-bold px-2.5 py-1 rounded-lg border whitespace-nowrap ${
                isDark ? 'bg-[#120910] border-rose-900/45 text-slate-400 hover:text-white' : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'
              }`}
            >
              Clear Log
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {practiceHistory.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveCategory(item.category);
                  const idx = (data?.[item.category] || []).indexOf(item.question);
                  if (idx >= 0) {
                    setPinnedQuestion(null);
                    setSelectedQuestionIndex(idx);
                  } else {
                    setPinnedQuestion(item.question);
                  }
                  setUserAnswer(item.answer);
                  setEvaluation(item.evaluation);
                  setEvalError('');
                  setSpeechNotice('');
                }}
                className={`interactive-lift text-left p-3 rounded-xl border space-y-1.5 transition-colors ${subtleBox}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-[11px] font-bold uppercase ${mutedText}`}>{item.topic}</span>
                  <span className={`text-xs font-black tabular-nums ${
                    item.score >= 75
                      ? isDark ? 'text-emerald-400' : 'text-emerald-700'
                      : isDark ? 'text-rose-400' : 'text-[#E11D48]'
                  }`}>
                    {item.score}/100
                  </span>
                </div>
                <p className={`text-xs font-semibold line-clamp-2 ${isDark ? 'text-slate-200' : 'text-[#2E0F1D]'}`}>
                  {item.question}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}
          </>
        )}
      </div>
    </div>
  );
}
