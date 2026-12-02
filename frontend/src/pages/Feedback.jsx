import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Plotly from 'plotly.js-dist-min';
import createPlotlyComponent from 'react-plotly.js/factory';
import { useToast } from '../context/ToastContext';
import { useTheme } from '../context/ThemeContext';
import { get, post, endpoints } from '../api/client';
import PageHeader from '../components/ui/PageHeader';
import Slider from '../components/ui/Slider';
import EmptyState from '../components/ui/EmptyState';
import { TextAreaField, Button, Alert } from '../components/ui/FormElements';
import FeedbackReviewFeed from '../components/feedback/FeedbackReviewFeed';

const Plot = createPlotlyComponent(Plotly);

const FEATURE_FOCUS_CHIPS = [
  'ATS Resume Builder',
  'Standard & AI Analyzer',
  'SkillMatch-FL Lab',
  'Coding Lab',
  'Mock Interview Lab',
  'Job Search Portals',
  'Unified Dashboard',
  'UI & Dark Mode',
];

function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function Feedback() {
  const navigate = useNavigate();
  const { showSuccess, showError, triggerBalloons } = useToast();
  const { isDark } = useTheme();

  const [activeTab, setActiveTab] = useState('submit'); // 'submit' | 'stats'

  // Quantitative Ratings
  const [rating, setRating] = useState(5);
  const [usabilityScore, setUsabilityScore] = useState(5);
  const [featureSatisfaction, setFeatureSatisfaction] = useState(5);

  // Focus Area Tags + Qualitative Inputs
  const [selectedAreas, setSelectedAreas] = useState([]);
  const [missingFeatures, setMissingFeatures] = useState('');
  const [improvementSuggestions, setImprovementSuggestions] = useState('');
  const [userExperience, setUserExperience] = useState('');

  // Instant Submit State
  const [submitting, setSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState(null);
  const [error, setError] = useState(null);

  // Live Community Telemetry State
  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);

  const fetchStats = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoadingStats(true);
    try {
      const res = await get(endpoints.feedbackStats);
      setStats(res);
    } catch (err) {
      console.error('Failed to load feedback stats:', err);
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    if (activeTab === 'stats') {
      fetchStats({ silent: Boolean(stats) });
    }
  }, [activeTab]);

  const toggleFocusArea = (area) => {
    setSelectedAreas((prev) =>
      prev.includes(area) ? prev.filter((item) => item !== area) : [...prev, area]
    );
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const areaPrefix = selectedAreas.length > 0 ? `[Areas: ${selectedAreas.join(', ')}] ` : '';
      const payload = {
        rating: parseInt(rating, 10),
        usability_score: parseInt(usabilityScore, 10),
        feature_satisfaction: parseInt(featureSatisfaction, 10),
        missing_features: missingFeatures.trim(),
        improvement_suggestions: `${areaPrefix}${improvementSuggestions.trim()}`.trim(),
        user_experience: userExperience.trim(),
      };

      const res = await post(endpoints.feedbackSubmit, payload);
      if (res?.stats) {
        setStats(res.stats);
      } else {
        fetchStats({ silent: true });
      }
      setSubmittedRecord({
        id: res?.id,
        rating: payload.rating,
        usability_score: payload.usability_score,
        feature_satisfaction: payload.feature_satisfaction,
      });
      triggerBalloons();
      showSuccess(`Feedback #${res?.id || ''} saved! Thank you for your input.`);
    } catch (err) {
      const msg = err?.message || 'Unable to save feedback right now.';
      setError(msg);
      showError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setSubmittedRecord(null);
    setRating(5);
    setUsabilityScore(5);
    setFeatureSatisfaction(5);
    setSelectedAreas([]);
    setMissingFeatures('');
    setImprovementSuggestions('');
    setUserExperience('');
    setError(null);
  };

  const cardBase = isDark
    ? 'bg-[#170D14]/95 border-rose-900/45 text-white surface-card surface-hover'
    : 'bg-white border-rose-200/85 text-[#2E0F1D] surface-card surface-hover';
  const subtleBox = isDark
    ? 'bg-[#120910]/85 border-rose-900/45 text-rose-100'
    : 'bg-[#FFF8FA] border-rose-200/80 text-[#2E0F1D]';
  const mutedStyle = isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]';

  const plotlyFontColor = isDark ? '#E2E8F0' : '#2E0F1D';
  const plotlyGridColor = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(225,29,72,0.10)';
  const plotlyBaseLayout = useMemo(
    () => ({
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(0,0,0,0)',
      font: { family: 'Poppins, Inter, sans-serif', color: plotlyFontColor, size: 11 },
      margin: { t: 20, r: 20, b: 34, l: 72 },
      autosize: true,
    }),
    [plotlyFontColor]
  );

  const totalResponses = stats?.total_responses ?? 0;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-10">
      <PageHeader
        badge={`Community Telemetry • ${totalResponses} Reviews Logged`}
        title="Platform Feedback & Quality Diagnostics"
        subtitle="Share direct ratings, feature requests, or bug notes — saved instantly and aggregated dynamically into live community analytics and Admin moderation."
      />

      {/* Segmented Switcher Bar */}
      <nav className={`p-1.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2 ${cardBase}`}>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('submit')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition ${
              activeTab === 'submit'
                ? 'bg-[#E11D48] text-white shadow-xs'
                : mutedStyle
            }`}
          >
            <i className="fas fa-pen-to-square" />
            <span>Submit Feedback</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('stats')}
            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition ${
              activeTab === 'stats'
                ? 'bg-[#E11D48] text-white shadow-xs'
                : mutedStyle
            }`}
          >
            <i className="fas fa-chart-column" />
            <span>Live Community Metrics ({totalResponses})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className={`min-h-[38px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${subtleBox}`}
        >
          <i className="fas fa-chart-pie text-[#E11D48]" />
          <span>Open Unified Dashboard</span>
        </button>
      </nav>

      {/* ===================================================================== */}
      {/* TAB 1: SUBMIT FEEDBACK FORM (INSTANT SAVE, ZERO FAKE DELAYS)          */}
      {/* ===================================================================== */}
      {activeTab === 'submit' && (
        <div className="space-y-6">
          {submittedRecord ? (
            <section className={`rounded-3xl p-8 sm:p-10 text-center space-y-5 border ${cardBase}`}>
              <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-500 flex items-center justify-center text-3xl">
                <i className="fas fa-circle-check" />
              </div>
              <div className="space-y-1.5">
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-extrabold">
                  Feedback #{submittedRecord.id || ''} Recorded
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold font-poppins">
                  Thank You for Improving Smart Resume AI
                </h2>
                <p className={`text-xs sm:text-sm max-w-lg mx-auto ${mutedStyle}`}>
                  Your scores (Overall {submittedRecord.rating}/5 • Usability {submittedRecord.usability_score}/5 • Accuracy {submittedRecord.feature_satisfaction}/5) are immediately live in Community Metrics and Admin Panel.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('stats')}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs sm:text-sm font-bold cursor-pointer inline-flex items-center gap-2"
                >
                  <i className="fas fa-chart-column" />
                  <span>View Live Community Metrics</span>
                </button>
                <Button variant="secondary" onClick={handleResetForm}>
                  Submit Another Review
                </Button>
              </div>
            </section>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Quantitative Ratings Section */}
              <div className="space-y-4">
                <Slider
                  label="Overall Experience Rating"
                  min={1}
                  max={5}
                  value={rating}
                  onChange={setRating}
                  helpText="Rate overall speed, parsing reliability, UI design, and helpfulness across the platform."
                />
                <Slider
                  label="Usability & Navigation Clarity"
                  min={1}
                  max={5}
                  value={usabilityScore}
                  onChange={setUsabilityScore}
                  helpText="How smooth was switching between Resume Builder, Analyzers, Job Search, and Dashboard?"
                />
                <Slider
                  label="ATS Scoring, AI & SkillMatch Accuracy"
                  min={1}
                  max={5}
                  value={featureSatisfaction}
                  onChange={setFeatureSatisfaction}
                  helpText="How accurate and actionable were the keyword gaps, interview drills, and job recommendations?"
                />
              </div>

              {/* Qualitative Feedback Card */}
              <section className={`rounded-2xl p-6 sm:p-7 border space-y-5 ${cardBase}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 border-rose-500/15">
                  <div>
                    <h2 className="text-base sm:text-lg font-extrabold font-poppins flex items-center gap-2">
                      <i className="fas fa-comments text-[#E11D48]" />
                      <span>Qualitative Notes &amp; Feature Requests</span>
                    </h2>
                    <p className={`text-xs mt-0.5 ${mutedStyle}`}>
                      Optionally tag specific modules and share detailed thoughts or missing capabilities.
                    </p>
                  </div>
                </div>

                {/* Module Focus Pills */}
                <div className="space-y-2">
                  <span className="text-xs font-bold block">Tag Platform Areas (Optional)</span>
                  <div className="flex flex-wrap gap-2">
                    {FEATURE_FOCUS_CHIPS.map((area) => {
                      const active = selectedAreas.includes(area);
                      return (
                        <button
                          key={area}
                          type="button"
                          onClick={() => toggleFocusArea(area)}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                            active
                              ? 'bg-[#E11D48] border-[#E11D48] text-white'
                              : subtleBox
                          }`}
                        >
                          {active ? `+ ${area}` : area}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <TextAreaField
                  label="Features or Integrations You Would Like Added"
                  placeholder="e.g., More resume templates, batch resume compare, regional city job alerts..."
                  value={missingFeatures}
                  onChange={setMissingFeatures}
                  rows={3}
                />

                <TextAreaField
                  label="Suggestions to Improve Accuracy or Design"
                  placeholder="Share specific UI, speed, or scoring suggestions..."
                  value={improvementSuggestions}
                  onChange={setImprovementSuggestions}
                  rows={3}
                />

                <TextAreaField
                  label="General Experience or Success Story"
                  placeholder="How did Smart Resume AI help your ATS score or interview preparation?"
                  value={userExperience}
                  onChange={setUserExperience}
                  rows={3}
                />
              </section>

              {error && <Alert type="error" message={error} />}

              {/* Bottom Summary & Instant Submit CTA */}
              <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardBase}`}>
                <div className="text-xs space-y-1">
                  <div className="font-extrabold">Ready to Submit Rating Summary</div>
                  <div className={mutedStyle}>
                    Overall <strong>{rating}/5</strong> • Usability <strong>{usabilityScore}/5</strong> • Accuracy <strong>{featureSatisfaction}/5</strong>
                    {selectedAreas.length > 0 && ` • ${selectedAreas.length} tag(s)`}
                  </div>
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  disabled={submitting}
                  className="min-w-[200px] py-3 px-6 shadow-md"
                >
                  <i className={`fas ${submitting ? 'fa-spinner fa-spin' : 'fa-paper-plane'}`} />
                  <span>{submitting ? 'Saving Feedback...' : 'Submit Feedback Now'}</span>
                </Button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: LIVE COMMUNITY METRICS & VERIFIED REVIEWS FEED                 */}
      {/* ===================================================================== */}
      {activeTab === 'stats' && (
        <div className="space-y-6">
          <div className={`p-5 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${cardBase}`}>
            <div>
              <h2 className="text-lg font-extrabold font-poppins flex items-center gap-2">
                <i className="fas fa-chart-column text-[#E11D48]" />
                <span>Real-Time Community Feedback Analytics</span>
              </h2>
              <p className={`text-xs ${mutedStyle}`}>
                Aggregated directly from saved candidate reviews in the database.
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchStats()}
              className={`min-h-[38px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${subtleBox}`}
            >
              <i className={`fas fa-arrows-rotate ${loadingStats ? 'fa-spin' : ''}`} />
              <span>Refresh Stats</span>
            </button>
          </div>

          {loadingStats && !stats ? (
            <div className={`p-10 rounded-2xl border text-center space-y-3 ${cardBase}`}>
              <div className="w-10 h-10 border-4 border-rose-200 border-t-[#E11D48] rounded-full animate-spin mx-auto" />
              <p className={`text-xs font-semibold ${mutedStyle}`}>Loading live community metrics...</p>
            </div>
          ) : (
            <>
              {/* 5 Dynamic KPI Cards */}
              <section className="grid grid-cols-2 md:grid-cols-5 gap-3.5 stagger-children">
                {[
                  { label: 'Total Reviews', val: totalResponses.toLocaleString(), icon: 'fa-comments', color: '#E11D48' },
                  { label: 'Avg Overall', val: `${Number(stats?.avg_rating || 0).toFixed(1)} / 5`, icon: 'fa-star', color: '#BE185D' },
                  { label: 'Avg Usability', val: `${Number(stats?.avg_usability || 0).toFixed(1)} / 5`, icon: 'fa-bullseye', color: '#059669' },
                  { label: 'ATS Accuracy', val: `${Number(stats?.avg_satisfaction || 0).toFixed(1)} / 5`, icon: 'fa-face-smile', color: '#D97706' },
                  { label: 'Positive (4-5 Star)', val: `${Number(stats?.positive_share_pct || 0).toFixed(0)}%`, icon: 'fa-thumbs-up', color: '#059669' },
                ].map((card) => (
                  <div key={card.label} className={`p-4 rounded-2xl border space-y-1.5 interactive-lift surface-hover ${cardBase}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[10px] font-bold uppercase tracking-wider ${mutedStyle}`}>{card.label}</span>
                      <i className={`fas ${card.icon} text-xs`} style={{ color: card.color }} />
                    </div>
                    <div className="text-2xl font-black tabular-nums font-poppins" style={{ color: card.color }}>
                      {card.val}
                    </div>
                  </div>
                ))}
              </section>

              {totalResponses === 0 ? (
                <EmptyState
                  icon="fa-comments"
                  text="No community reviews submitted yet. Be the first to rate Smart Resume AI on the Submit Feedback tab."
                />
              ) : (
                <>
                  {/* Charts Row: Star Distribution + Dimension Benchmark */}
                  <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className={`p-5 rounded-2xl border space-y-2 ${cardBase}`}>
                      <h3 className="text-sm sm:text-base font-extrabold font-poppins flex items-center gap-2">
                        <i className="fas fa-star text-[#E11D48]" />
                        <span>Rating Distribution (1 to 5 Stars)</span>
                      </h3>
                      <Plot
                        data={[
                          {
                            type: 'bar',
                            orientation: 'h',
                            y: (stats?.rating_distribution || []).map((r) => `${r.rating} Stars`),
                            x: (stats?.rating_distribution || []).map((r) => r.count),
                            text: (stats?.rating_distribution || []).map((r) => `${r.pct}%`),
                            textposition: 'auto',
                            marker: { color: ['#059669', '#10B981', '#E11D48', '#D97706', '#EF4444'] },
                          },
                        ]}
                        layout={{ ...plotlyBaseLayout, height: 240, xaxis: { title: 'Count', dtick: 1, gridcolor: plotlyGridColor } }}
                        config={{ displayModeBar: false, responsive: true }}
                        className="w-full"
                      />
                    </div>

                    <div className={`p-5 rounded-2xl border space-y-2 ${cardBase}`}>
                      <h3 className="text-sm sm:text-base font-extrabold font-poppins flex items-center gap-2">
                        <i className="fas fa-sliders text-emerald-500" />
                        <span>Dimension Averages (Out of 5.0)</span>
                      </h3>
                      <Plot
                        data={[
                          {
                            type: 'bar',
                            x: ['Overall Rating', 'Usability Score', 'ATS & AI Satisfaction'],
                            y: [
                              Number(stats?.avg_rating || 0),
                              Number(stats?.avg_usability || 0),
                              Number(stats?.avg_satisfaction || 0),
                            ],
                            marker: { color: ['#E11D48', '#059669', '#D97706'] },
                          },
                        ]}
                        layout={{
                          ...plotlyBaseLayout,
                          margin: { t: 20, r: 20, b: 40, l: 42 },
                          height: 240,
                          yaxis: { range: [0, 5.2], dtick: 1, gridcolor: plotlyGridColor },
                        }}
                        config={{ displayModeBar: false, responsive: true }}
                        className="w-full"
                      />
                    </div>
                  </section>

                  <FeedbackReviewFeed
                    moduleMentions={stats?.module_mentions || []}
                    reviews={stats?.recent_reviews || []}
                    formatDateTime={formatDateTime}
                    isDark={isDark}
                    cardBase={cardBase}
                    subtleBox={subtleBox}
                    mutedStyle={mutedStyle}
                  />
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
