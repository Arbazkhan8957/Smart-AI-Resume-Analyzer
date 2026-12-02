import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { apiClient } from '../../api/client';
import { API_ENDPOINTS } from '../../api/endpoints';
import StructuredDiagram from './StructuredDiagram';
import FormattedAnswerBlocks from './FormattedAnswerBlocks';

const CHAT_CATEGORIES = [
  { id: 'all', label: 'All Topics' },
  { id: 'Behavioral', label: 'Behavioral STAR' },
  { id: 'Technical', label: 'Technical Deep Dive' },
  { id: 'System Design', label: 'System Design' },
  { id: 'Coding', label: 'Coding & DSA' },
];

// In-memory store stays intact during tab/route switches, and clears automatically on browser page refresh
const inMemoryChatCache = new Map();

// Clear any legacy persisted sessionStorage keys on fresh page load
if (typeof window !== 'undefined' && window.sessionStorage) {
  try {
    Object.keys(window.sessionStorage).forEach((k) => {
      if (k.startsWith('interview_chat_')) {
        window.sessionStorage.removeItem(k);
      }
    });
  } catch {}
}

export default function MockInterviewChatbot({
  targetRole = 'Frontend Developer',
  resumeText = '',
  claimedSkills = [],
  difficulty = 'all',
  shuffleNonce = 0,
}) {
  const { isDark } = useTheme();
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [turns, setTurns] = useState([]);
  const [activeQuestion, setActiveQuestion] = useState(null);
  const [pinExpanded, setPinExpanded] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [inputText, setInputText] = useState('');
  const [showHintId, setShowHintId] = useState(null);
  const [copiedCodeId, setCopiedCodeId] = useState(null);
  const [speakingId, setSpeakingId] = useState(null);
  const [isListening, setIsListening] = useState(false);
  const [speechNotice, setSpeechNotice] = useState('');

  const askedIdsRef = useRef([]);
  const prevShuffleRef = useRef(shuffleNonce);
  const chatEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const speechBaseTextRef = useRef('');

  const roleKey = targetRole || 'Software Engineer';

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns, loading]);

  const sendChatRequest = useCallback(async ({ action, message = '', userDisplayText = '', overrideCategory = null }) => {
    setLoading(true);
    setErrorMsg('');
    const chosenCat = overrideCategory || categoryFilter;

    if (userDisplayText) {
      setTurns((prev) => [
        ...prev,
        { id: `u-${Date.now()}-${Math.random()}`, role: 'user', text: userDisplayText },
      ]);
    }

    try {
      const historyPayload = turns.slice(-12).map((t) => {
        if (t.role === 'user') return { role: 'user', text: t.text };
        const qInfo = t.active_question
          ? ` [Question (${t.active_question.topic}): ${t.active_question.question}]`
          : '';
        const sInfo = t.solution?.topic ? ` [Solved Topic: ${t.solution.topic}]` : '';
        return {
          role: 'assistant',
          text: `${t.coach_reply || ''}${qInfo}${sInfo}`.trim(),
        };
      });

      const res = await apiClient(API_ENDPOINTS.CAREER_INTERVIEW_CHAT, {
        body: {
          action,
          message,
          active_topic_id: activeQuestion?.id || null,
          active_question: activeQuestion?.question || null,
          target_role: targetRole || 'Software Engineer',
          difficulty,
          category: chosenCat,
          claimed_skills: claimedSkills || [],
          resume_text: resumeText || '',
          asked_ids: askedIdsRef.current.slice(-24),
          history: historyPayload,
        },
      });

      if (res?.active_question?.question || res?.active_question?.id) {
        const dedupKey = res.active_question.id || res.active_question.topic || res.active_question.question;
        askedIdsRef.current = [
          ...askedIdsRef.current.filter((x) => x !== dedupKey).slice(-24),
          dedupKey,
        ];
        setActiveQuestion(res.active_question);
      }

      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}-${Math.random()}`,
          role: 'assistant',
          mode: res?.mode || 'dynamic-ai',
          response_focus: res?.response_focus || 'full',
          coach_reply: res?.coach_reply || '',
          evaluation: res?.evaluation || null,
          solution: res?.solution || null,
          active_question: res?.active_question || null,
          quick_prompts: res?.quick_prompts || [],
        },
      ]);
    } catch (err) {
      console.error('Interview chatbot error:', err);
      setErrorMsg(err?.message || 'AI Coach connection interrupted. Please retry.');
    } finally {
      setLoading(false);
    }
  }, [activeQuestion, categoryFilter, claimedSkills, difficulty, resumeText, targetRole, turns]);

  // Restore in-memory chat during SPA navigation; always starts fresh cleanly after a page refresh
  useEffect(() => {
    const saved = inMemoryChatCache.get(roleKey);
    if (saved && Array.isArray(saved.turns) && saved.turns.length > 0) {
      askedIdsRef.current = Array.isArray(saved.askedIds) ? saved.askedIds : [];
      setActiveQuestion(saved.activeQuestion || null);
      setTurns(saved.turns);
      return;
    }

    askedIdsRef.current = [];
    setTurns([]);
    setActiveQuestion(null);
    setShowHintId(null);

    let cancelled = false;
    async function bootSession() {
      setLoading(true);
      setErrorMsg('');
      try {
        const res = await apiClient(API_ENDPOINTS.CAREER_INTERVIEW_CHAT, {
          body: {
            action: 'start',
            message: '',
            target_role: roleKey,
            difficulty,
            category: categoryFilter,
            claimed_skills: claimedSkills || [],
            resume_text: resumeText || '',
            asked_ids: [],
          },
        });
        if (cancelled) return;
        const firstQ = res?.active_question || null;
        if (firstQ?.id) {
          askedIdsRef.current = [firstQ.id];
          setActiveQuestion(firstQ);
        }
        const initialTurns = [
          {
            id: `a-boot-${Date.now()}`,
            role: 'assistant',
            mode: res?.mode || 'dynamic-ai',
            response_focus: res?.response_focus || 'question',
            coach_reply: res?.coach_reply || '',
            evaluation: res?.evaluation || null,
            solution: res?.solution || null,
            active_question: firstQ,
            quick_prompts: res?.quick_prompts || [],
          },
        ];
        setTurns(initialTurns);
        inMemoryChatCache.set(roleKey, { turns: initialTurns, activeQuestion: firstQ, askedIds: askedIdsRef.current });
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err?.message || 'Unable to start AI Mock Interview session.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    bootSession();
    return () => { cancelled = true; };
  }, [roleKey]);

  // Keep in-memory state synced while active; cleared on full page reload
  useEffect(() => {
    if (turns.length > 0) {
      inMemoryChatCache.set(roleKey, {
        turns: turns.slice(-30),
        activeQuestion,
        askedIds: askedIdsRef.current,
      });
    }
  }, [roleKey, turns, activeQuestion]);

  // Clicking top Shuffle appends a fresh random topic into chat instead of wiping history
  useEffect(() => {
    if (shuffleNonce !== prevShuffleRef.current) {
      prevShuffleRef.current = shuffleNonce;
      if (shuffleNonce > 0) {
        sendChatRequest({
          action: 'next_question',
          userDisplayText: 'Ask me a new random topic.',
        });
      }
    }
  }, [shuffleNonce]);

  const handleResetChat = async () => {
    inMemoryChatCache.delete(roleKey);
    askedIdsRef.current = [];
    setTurns([]);
    setActiveQuestion(null);
    setShowHintId(null);
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiClient(API_ENDPOINTS.CAREER_INTERVIEW_CHAT, {
        body: {
          action: 'start',
          message: '',
          target_role: roleKey,
          difficulty,
          category: categoryFilter,
          claimed_skills: claimedSkills || [],
          resume_text: resumeText || '',
          asked_ids: [],
        },
      });
      const firstQ = res?.active_question || null;
      if (firstQ?.id) {
        askedIdsRef.current = [firstQ.id];
        setActiveQuestion(firstQ);
      }
      setTurns([
        {
          id: `a-reset-${Date.now()}`,
          role: 'assistant',
          mode: res?.mode || 'dynamic-ai',
          response_focus: res?.response_focus || 'question',
          coach_reply: res?.coach_reply || '',
          evaluation: null,
          solution: null,
          active_question: firstQ,
          quick_prompts: res?.quick_prompts || [],
        },
      ]);
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to reset AI Mock Interview session.');
    } finally {
      setLoading(false);
    }
  };

  const handleCategorySwitch = (nextCat) => {
    setCategoryFilter(nextCat);
    sendChatRequest({
      action: 'next_question',
      overrideCategory: nextCat,
      userDisplayText: `Switch focus to ${nextCat === 'all' ? 'All Interview Topics' : nextCat} and ask a random question.`,
    });
  };

  const handleSend = () => {
    const clean = inputText.trim();
    if (!clean || loading) return;
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
    setInputText('');

    sendChatRequest({
      action: 'chat_message',
      message: clean,
      userDisplayText: clean,
    });
  };

  const handleCopyCode = async (turnId, snippet) => {
    if (!snippet) return;
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedCodeId(turnId);
      setTimeout(() => setCopiedCodeId(null), 1800);
    } catch {
      setCopiedCodeId(null);
    }
  };

  const speakText = (id, text) => {
    if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    if (speakingId === id) {
      setSpeakingId(null);
      return;
    }
    const utt = new SpeechSynthesisUtterance(text);
    utt.rate = 0.96;
    utt.onend = () => setSpeakingId(null);
    utt.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utt);
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechNotice('Voice dictation requires Chrome, Edge, or Safari with microphone permission.');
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
    speechBaseTextRef.current = inputText.trim();

    recognition.onresult = (event) => {
      let fullTranscript = '';
      for (let i = 0; i < event.results.length; i++) {
        fullTranscript += event.results[i][0].transcript;
      }
      const clean = fullTranscript.trim();
      const base = speechBaseTextRef.current;
      setInputText(base ? (clean ? `${base} ${clean}` : base) : clean);
    };
    recognition.onerror = (ev) => {
      setIsListening(false);
      if (ev?.error === 'not-allowed') {
        setSpeechNotice('Microphone blocked. Allow microphone access or type your response.');
      }
    };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const renderBoldText = (text) => {
    const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={idx} className="font-extrabold">{part.slice(2, -2)}</strong>;
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const cardBase = isDark
    ? 'bg-[#170D14]/95 border-rose-900/45 text-white surface-card'
    : 'bg-white border-rose-200/80 text-[#2E0F1D] surface-card';
  const subtleBox = isDark ? 'bg-[#120910]/80 border-rose-900/45' : 'bg-[#FFF8FA] border-rose-200/80';
  const mutedText = isDark ? 'text-slate-300' : 'text-[#5E3A4A]';

  const lastTurn = turns[turns.length - 1];

  return (
    <div className="space-y-4">
      {/* Chatbot Control Bar */}
      <div className={`p-4 sm:p-5 rounded-2xl border space-y-3.5 ${cardBase}`}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-2 text-xs font-extrabold px-3 py-1.5 rounded-xl border ${
              isDark ? 'bg-rose-500/15 border-rose-500/35 text-rose-300' : 'bg-rose-50 border-rose-200 text-[#BE185D]'
            }`}>
              <i className="fas fa-robot" />
              AI Mock Interviewer ({targetRole})
            </span>
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${
              isDark ? 'bg-[#120910] border-rose-900/45 text-slate-300' : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'
            }`}>
              Answers + Diagrams + Code
            </span>
            {turns.some((t) => t.mode === 'gemini-ai') && (
              <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${
                isDark ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}>
                <i className="fas fa-bolt mr-1" />
                Gemini Live AI
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                sendChatRequest({
                  action: 'next_question',
                  userDisplayText: 'Ask me a new random interview question.',
                })
              }
              className="interactive-press min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold whitespace-nowrap disabled:opacity-60"
            >
              <i className={`fas ${loading ? 'fa-spinner fa-spin' : 'fa-shuffle'}`} />
              Ask Random Question
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                sendChatRequest({
                  action: 'chat_message',
                  message: 'Ask me an Advanced level random question.',
                  userDisplayText: 'Ask an Advanced level random question.',
                })
              }
              className={`interactive-press min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap disabled:opacity-50 ${
                isDark
                  ? 'bg-[#120910] border-rose-900/45 text-amber-300 hover:border-amber-500/50'
                  : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
              }`}
            >
              <i className="fas fa-bolt" />
              Advance Level Q
            </button>
            <button
              type="button"
              disabled={loading || !activeQuestion}
              onClick={() =>
                sendChatRequest({
                  action: 'reveal_answer',
                  userDisplayText: 'Show me the right answer with full explanation, diagram, and code.',
                })
              }
              className={`interactive-press min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold whitespace-nowrap disabled:opacity-50 ${
                isDark
                  ? 'bg-[#120910] border-rose-900/45 text-slate-200 hover:border-rose-500/50'
                  : 'bg-[#FFF5F7] border-rose-200 text-[#BE185D] hover:bg-rose-100'
              }`}
            >
              <i className="fas fa-lightbulb" />
              Reveal Answer + Diagram + Code
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleResetChat}
              aria-label="Reset chat session"
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold whitespace-nowrap disabled:opacity-50 ${
                isDark
                  ? 'bg-[#120910] border-rose-900/45 text-slate-300 hover:text-white'
                  : 'bg-white border-rose-200 text-[#5E3A4A] hover:text-[#2E0F1D]'
              }`}
            >
              <i className="fas fa-rotate-left" />
              New Chat
            </button>
          </div>
        </div>

        {/* Category Filter Strip */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className={`text-xs font-bold mr-1 ${mutedText}`}>Topic Mode:</span>
          {CHAT_CATEGORIES.map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                disabled={loading}
                onClick={() => handleCategorySwitch(cat.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#E11D48] border-[#E11D48] text-white'
                    : isDark
                    ? 'bg-[#120910] border-rose-900/45 text-slate-300 hover:text-white'
                    : 'bg-white border-rose-200 text-[#5E3A4A] hover:text-[#2E0F1D]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat Conversation Stream */}
      <div className={`p-4 sm:p-6 rounded-2xl border space-y-5 min-h-[420px] max-h-[68vh] overflow-y-auto ${cardBase}`}>
        {turns.map((turn) => {
          if (turn.role === 'user') {
            return (
              <div key={turn.id} className="flex justify-end animate-panel-deal">
                <div className="max-w-[88%] sm:max-w-[75%] rounded-2xl rounded-tr-sm px-4 py-3 bg-[#E11D48] text-white space-y-1">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-rose-100">You</div>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{turn.text}</p>
                </div>
              </div>
            );
          }

          return (
            <div key={turn.id} className="space-y-4 animate-panel-deal">
              {/* Coach Header + Summary Message */}
              <div className={`p-4 sm:p-5 rounded-2xl border space-y-4 ${subtleBox}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-xl bg-[#E11D48] text-white flex items-center justify-center shrink-0 mt-0.5">
                      <i className="fas fa-robot text-xs" />
                    </div>
                    <div className="space-y-1">
                      <div className={`text-xs font-extrabold uppercase tracking-wide ${isDark ? 'text-rose-400' : 'text-[#BE185D]'}`}>
                        AI Interview Mentor
                      </div>
                      <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-100' : 'text-[#2E0F1D]'}`}>
                        {renderBoldText(turn.coach_reply)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* User Answer Evaluation Card */}
                {turn.evaluation && (
                  <div
                    className={`p-4 rounded-xl border space-y-3 ${
                      isDark ? 'bg-[#170D14] border-rose-900/45' : 'bg-white border-rose-200/80'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`text-xs font-extrabold uppercase tracking-wide ${isDark ? 'text-slate-200' : 'text-[#2E0F1D]'}`}>
                        Your Response Evaluation
                      </span>
                      <span
                        className={`text-xs font-black px-2.5 py-1 rounded-lg border tabular-nums ${
                          turn.evaluation.score >= 75
                            ? isDark
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : isDark
                            ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                            : 'bg-amber-50 border-amber-200 text-amber-800'
                        }`}
                      >
                        {turn.evaluation.score}/100 - {turn.evaluation.verdict}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <div className={`text-[11px] font-extrabold uppercase ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                          What You Nailed
                        </div>
                        <ul className="space-y-1">
                          {(turn.evaluation.strengths || []).map((st, idx) => (
                            <li key={idx} className={`text-xs leading-relaxed flex items-start gap-1.5 ${isDark ? 'text-slate-200' : 'text-[#2E0F1D]'}`}>
                              <i className="fas fa-check text-[10px] mt-1 text-emerald-500 shrink-0" />
                              <span>{st}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="space-y-1">
                        <div className={`text-[11px] font-extrabold uppercase ${isDark ? 'text-amber-400' : 'text-amber-700'}`}>
                          Add For Stronger Impact
                        </div>
                        <ul className="space-y-1">
                          {(turn.evaluation.missing_points || []).map((mp, idx) => (
                            <li key={idx} className={`text-xs leading-relaxed flex items-start gap-1.5 ${isDark ? 'text-slate-200' : 'text-[#2E0F1D]'}`}>
                              <i className="fas fa-angle-right text-xs mt-0.5 text-amber-500 shrink-0" />
                              <span>{mp}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                {/* Full / Selective Generated AI Solution based on what user asked */}
                {turn.solution && (
                  <div className="space-y-4 pt-1">
                    {/* 1. Authoritative Right Answer (shown in 'full' or 'answer*' modes) */}
                    {(turn.response_focus === 'full' ||
                      turn.response_focus === 'answer' ||
                      turn.response_focus === 'answer_diagram' ||
                      turn.response_focus === 'answer_code' ||
                      !turn.response_focus) && (
                      <div
                        className={`p-4 rounded-xl border space-y-2.5 ${
                          isDark ? 'bg-emerald-950/20 border-emerald-500/30' : 'bg-emerald-50/50 border-emerald-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h4 className={`text-xs sm:text-sm font-extrabold uppercase tracking-wide flex items-center gap-2 ${
                            isDark ? 'text-emerald-300' : 'text-emerald-800'
                          }`}>
                            <i className="fas fa-circle-check" />
                            <span>Right Answer: {turn.solution.topic}</span>
                          </h4>
                          <button
                            type="button"
                            onClick={() => speakText(`sol-${turn.id}`, turn.solution.right_answer)}
                            className={`text-xs font-bold px-2.5 py-1 rounded-lg border whitespace-nowrap ${
                              isDark ? 'bg-[#170D14] border-rose-900/55 text-slate-200' : 'bg-white border-emerald-200 text-emerald-800'
                            }`}
                          >
                            <i className={`fas ${speakingId === `sol-${turn.id}` ? 'fa-stop' : 'fa-volume-high'} mr-1`} />
                            {speakingId === `sol-${turn.id}` ? 'Stop' : 'Listen'}
                          </button>
                        </div>
                        <FormattedAnswerBlocks text={turn.solution.right_answer} isDark={isDark} />
                      </div>
                    )}

                    {/* 2. Step-by-Step Explanation (shown in 'full' or 'answer*' modes) */}
                    {(turn.response_focus === 'full' ||
                      turn.response_focus === 'answer' ||
                      turn.response_focus === 'answer_diagram' ||
                      turn.response_focus === 'answer_code' ||
                      !turn.response_focus) &&
                      Array.isArray(turn.solution.explanation) &&
                      turn.solution.explanation.length > 0 && (
                      <div className="space-y-2">
                        <h4 className={`text-xs font-extrabold uppercase tracking-wide flex items-center gap-2 ${
                          isDark ? 'text-slate-200' : 'text-[#2E0F1D]'
                        }`}>
                          <i className={`fas fa-list-check ${isDark ? 'text-rose-400' : 'text-[#E11D48]'}`} />
                          <span>Step-by-Step Explanation</span>
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {turn.solution.explanation.map((step, idx) => (
                            <div
                              key={idx}
                              className={`p-3 rounded-xl border space-y-1 ${
                                isDark ? 'bg-[#170D14]/90 border-rose-900/45' : 'bg-white border-rose-200/80'
                              }`}
                            >
                              <div className={`text-xs font-extrabold ${isDark ? 'text-rose-400' : 'text-[#BE185D]'}`}>
                                {step.title}
                              </div>
                              <p className={`text-xs leading-relaxed ${mutedText}`}>{step.detail}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 3. Interactive Visual Diagram (shown in 'full', 'diagram', or 'answer_diagram' mode) */}
                    {(turn.response_focus === 'full' ||
                      turn.response_focus === 'diagram' ||
                      turn.response_focus === 'answer_diagram' ||
                      !turn.response_focus) &&
                      turn.solution.diagram && (
                      <StructuredDiagram diagram={turn.solution.diagram} isDark={isDark} />
                    )}

                    {/* 4. Working Code Solution (shown in 'full', 'code', or 'answer_code' mode) */}
                    {(turn.response_focus === 'full' ||
                      turn.response_focus === 'code' ||
                      turn.response_focus === 'answer_code' ||
                      !turn.response_focus) &&
                      turn.solution.code &&
                      turn.solution.code.snippet && (
                      <div
                        className={`rounded-xl border overflow-hidden ${
                          isDark ? 'border-rose-900/45 bg-[#120910]' : 'border-rose-200/80 bg-[#170D14]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#170D14] border-b border-rose-900/45">
                          <div className="flex flex-wrap items-center gap-2">
                            <i className="fas fa-code text-rose-400 text-xs" />
                            <span className="text-xs font-extrabold text-white">
                              {turn.solution.code.title || 'Code Implementation'}
                            </span>
                            {turn.solution.code.language && (
                              <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                                {turn.solution.code.language}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(turn.id, turn.solution.code.snippet)}
                            className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-rose-900/55 whitespace-nowrap"
                          >
                            <i className={`fas ${copiedCodeId === turn.id ? 'fa-check text-emerald-400' : 'fa-copy'} mr-1`} />
                            {copiedCodeId === turn.id ? 'Copied' : 'Copy Code'}
                          </button>
                        </div>

                        <pre className="p-4 text-xs font-mono leading-relaxed text-slate-100 overflow-x-auto">
                          <code>{turn.solution.code.snippet}</code>
                        </pre>

                        <div className="px-4 py-2.5 bg-[#170D14]/90 border-t border-rose-900/45 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          {turn.solution.code.walkthrough && (
                            <p className="text-xs text-slate-300 leading-relaxed">
                              <strong className="text-white">How it works:</strong> {turn.solution.code.walkthrough}
                            </p>
                          )}
                          {turn.solution.code.complexity && (
                            <span className="text-[11px] font-bold px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 whitespace-nowrap shrink-0">
                              {turn.solution.code.complexity}
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {/* 5. Follow-up Prompt */}
                    {turn.solution.follow_up && (
                      <div
                        className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                          isDark ? 'bg-[#170D14] border-rose-900/45' : 'bg-white border-rose-200/80'
                        }`}
                      >
                        <div className="text-xs leading-relaxed">
                          <span className={`font-extrabold uppercase mr-1.5 ${isDark ? 'text-rose-400' : 'text-[#BE185D]'}`}>
                            Follow-Up:
                          </span>
                          <span className={isDark ? 'text-slate-200' : 'text-[#2E0F1D]'}>{turn.solution.follow_up}</span>
                        </div>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() =>
                            sendChatRequest({
                              action: 'ask_custom',
                              message: `${turn.solution.follow_up} Explain with diagram and code.`,
                              userDisplayText: turn.solution.follow_up,
                            })
                          }
                          className={`text-xs font-bold px-3 py-1.5 rounded-lg border whitespace-nowrap shrink-0 ${
                            isDark
                              ? 'bg-[#120910] border-rose-900/55 text-rose-300 hover:border-rose-500'
                              : 'bg-rose-50 border-rose-200 text-[#BE185D] hover:bg-rose-100'
                          }`}
                        >
                          Explain Follow-Up
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Active / Next Mock Interview Question Card */}
                {turn.active_question && (
                  <div
                    className={`p-4 rounded-xl border space-y-3 ${
                      isDark ? 'bg-[#170D14] border-rose-900/55' : 'bg-white border-[#E11D48]/35'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                          isDark ? 'bg-rose-500/15 border-rose-500/35 text-rose-300' : 'bg-rose-50 border-rose-200 text-[#BE185D]'
                        }`}>
                          {turn.active_question.category}
                        </span>
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                          isDark ? 'bg-slate-800 border-rose-900/55 text-slate-200' : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'
                        }`}>
                          {turn.active_question.difficulty}
                        </span>
                        <span className={`text-xs font-bold ${mutedText}`}>
                          {turn.active_question.topic}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => speakText(`q-${turn.id}`, turn.active_question.question)}
                        className={`text-xs font-bold px-2.5 py-1 rounded-lg border whitespace-nowrap ${
                          isDark ? 'bg-[#120910] border-rose-900/45 text-slate-300' : 'bg-[#FFF5F7] border-rose-200 text-[#2E0F1D]'
                        }`}
                      >
                        <i className={`fas ${speakingId === `q-${turn.id}` ? 'fa-stop' : 'fa-volume-high'} mr-1`} />
                        {speakingId === `q-${turn.id}` ? 'Stop' : 'Speak'}
                      </button>
                    </div>

                    <h4 className={`text-base font-extrabold leading-snug ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
                      {turn.active_question.question}
                    </h4>

                    {showHintId === turn.id && turn.active_question.plain_hint && (
                      <div className={`p-3 rounded-lg border text-xs leading-relaxed ${subtleBox}`}>
                        <span className={`font-extrabold mr-1.5 ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
                          Coach Hint:
                        </span>
                        <span className={isDark ? 'text-slate-200' : 'text-[#2E0F1D]'}>
                          {turn.active_question.plain_hint}
                        </span>
                      </div>
                    )}

                    {Array.isArray(turn.active_question.starter_tags) && turn.active_question.starter_tags.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {turn.active_question.starter_tags.map((tag) => (
                          <span
                            key={tag}
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                              isDark ? 'bg-[#120910] border-rose-900/45 text-slate-300' : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'
                            }`}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Action Buttons Right Under Question */}
                    {turn.id === lastTurn?.id && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() =>
                            sendChatRequest({
                              action: 'reveal_answer',
                              userDisplayText: `Reveal the complete answer, diagram, and code for: "${turn.active_question.topic}"`,
                            })
                          }
                          className="interactive-press min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold whitespace-nowrap"
                        >
                          <i className="fas fa-diagram-project" />
                          Show Right Answer + Diagram + Code
                        </button>
                        {turn.active_question.plain_hint && (
                          <button
                            type="button"
                            onClick={() => setShowHintId((prev) => (prev === turn.id ? null : turn.id))}
                            className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap ${
                              isDark ? 'bg-[#120910] border-rose-900/45 text-slate-200' : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'
                            }`}
                          >
                            {showHintId === turn.id ? 'Hide Hint' : 'Show Hint'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl border border-dashed border-rose-300/60 text-xs font-bold">
            <i className="fas fa-circle-notch fa-spin text-[#E11D48]" />
            <span className={mutedText}>AI Coach is generating your question, explanation, diagram & code...</span>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Permanent Pinned Active Topic & Related Drill Actions */}
      {activeQuestion && (
        <div
          className={`p-3.5 sm:p-4 rounded-2xl border space-y-2.5 ${
            isDark ? 'bg-[#170D14]/95 border-rose-500/35 text-white' : 'bg-[#FFFDFD] border-[#E11D48]/35 text-[#2E0F1D]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className={`text-[11px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded border ${
                isDark ? 'bg-rose-500/15 border-rose-500/35 text-rose-300' : 'bg-rose-50 border-rose-200 text-[#BE185D]'
              }`}>
                Pinned Topic
              </span>
              <span className={`text-xs font-extrabold truncate ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
                {activeQuestion.topic}
              </span>
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded border ${
                isDark ? 'bg-slate-800 border-rose-900/55 text-slate-200' : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'
              }`}>
                {activeQuestion.difficulty}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setPinExpanded((v) => !v)}
              className={`text-xs font-bold px-2.5 py-1 rounded-lg border whitespace-nowrap ${
                isDark ? 'bg-[#120910] border-rose-900/45 text-slate-300' : 'bg-white border-rose-200 text-[#5E3A4A]'
              }`}
            >
              {pinExpanded ? 'Minimize' : 'Show Question'}
            </button>
          </div>

          {pinExpanded && (
            <>
              <p className={`text-xs sm:text-sm font-semibold leading-relaxed ${isDark ? 'text-slate-100' : 'text-[#2E0F1D]'}`}>
                {activeQuestion.question}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    sendChatRequest({
                      action: 'related_question',
                      userDisplayText: `Ask me another related question on ${activeQuestion.topic}.`,
                    })
                  }
                  className="interactive-press min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold whitespace-nowrap disabled:opacity-50"
                >
                  <i className="fas fa-code-branch" />
                  Related Q (Same Topic)
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    sendChatRequest({
                      action: 'deep_dive',
                      userDisplayText: `Show edge cases & production failure modes for ${activeQuestion.topic}.`,
                    })
                  }
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap disabled:opacity-50 ${
                    isDark ? 'bg-[#120910] border-rose-900/45 text-slate-200 hover:border-amber-500/40' : 'bg-white border-rose-200 text-[#2E0F1D] hover:bg-[#FFF5F7]'
                  }`}
                >
                  <i className="fas fa-triangle-exclamation text-amber-500" />
                  Edge Cases & Failures
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    sendChatRequest({
                      action: 'compare_alternatives',
                      userDisplayText: `Compare alternatives & trade-offs for ${activeQuestion.topic}.`,
                    })
                  }
                  className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold whitespace-nowrap disabled:opacity-50 ${
                    isDark ? 'bg-[#120910] border-rose-900/45 text-slate-200 hover:border-emerald-500/40' : 'bg-white border-rose-200 text-[#2E0F1D] hover:bg-[#FFF5F7]'
                  }`}
                >
                  <i className="fas fa-scale-balanced text-emerald-500" />
                  Compare Alternatives
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Quick Follow-Up Suggestions */}
      {lastTurn?.quick_prompts?.length > 0 && !loading && (
        <div className="flex flex-wrap items-center gap-2">
          {lastTurn.quick_prompts.map((promptText) => (
            <button
              key={promptText}
              type="button"
              onClick={() => {
                const lowP = promptText.toLowerCase();
                if (lowP.includes('right answer') || lowP.includes('full explanation')) {
                  sendChatRequest({ action: 'reveal_answer', userDisplayText: promptText });
                } else if (lowP.includes('related question') || lowP.includes('same topic')) {
                  sendChatRequest({ action: 'related_question', userDisplayText: promptText });
                } else if (lowP.includes('edge case') || lowP.includes('failure mode')) {
                  sendChatRequest({ action: 'deep_dive', userDisplayText: promptText });
                } else if (lowP.includes('compare') || lowP.includes('alternative')) {
                  sendChatRequest({ action: 'compare_alternatives', userDisplayText: promptText });
                } else if (lowP.includes('next random')) {
                  sendChatRequest({ action: 'next_question', userDisplayText: promptText });
                } else {
                  sendChatRequest({ action: 'chat_message', message: promptText, userDisplayText: promptText });
                }
              }}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                isDark
                  ? 'bg-[#170D14] border-rose-900/45 text-slate-200 hover:border-rose-500/50'
                  : 'bg-white border-rose-200 text-[#5E3A4A] hover:bg-[#FFF5F7] hover:text-[#2E0F1D]'
              }`}
            >
              {promptText}
            </button>
          ))}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className={`p-3 rounded-xl border text-xs font-medium ${
            isDark ? 'bg-red-950/40 border-red-500/35 text-red-200' : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {errorMsg}
        </div>
      )}

      {/* Composer Input Box */}
      <div className={`p-4 rounded-2xl border space-y-3 ${cardBase}`}>
        {speechNotice && (
          <p className={`text-xs font-medium px-3 py-2 rounded-lg border ${
            isDark ? 'bg-amber-950/40 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}>
            {speechNotice}
          </p>
        )}

        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            rows={3}
            placeholder="Type your interview answer, paste code, OR ask anything (e.g. 'Explain Redis cache stampede with diagram and Python code' or 'Ask me an LRU cache question')..."
            className={`flex-1 rounded-xl border p-3.5 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#E11D48]/50 ${
              isDark
                ? 'bg-[#120910] border-rose-900/45 text-slate-100 placeholder:text-rose-200/75'
                : 'bg-[#FFFDFD] border-rose-200 text-[#2E0F1D] placeholder:text-[#7D5A6C]/80'
            }`}
          />

          <div className="flex sm:flex-col gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleVoiceInput}
              aria-label={isListening ? 'Stop voice dictation' : 'Start voice dictation'}
              className={`min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border text-xs font-bold whitespace-nowrap ${
                isListening
                  ? 'bg-[#E11D48] border-[#E11D48] text-white'
                  : isDark
                  ? 'bg-[#120910] border-rose-900/45 text-slate-200 hover:border-rose-900/55'
                  : 'bg-[#FFF5F7] border-rose-200 text-[#2E0F1D]'
              }`}
            >
              <i className={`fas ${isListening ? 'fa-microphone-slash' : 'fa-microphone'}`} />
              <span>{isListening ? 'Listening' : 'Voice'}</span>
            </button>

            <button
              type="button"
              disabled={loading || !inputText.trim()}
              onClick={handleSend}
              className="interactive-press min-h-[44px] flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs sm:text-sm font-bold whitespace-nowrap disabled:opacity-50"
            >
              <i className={`fas ${loading ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`} />
              <span>Send</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
