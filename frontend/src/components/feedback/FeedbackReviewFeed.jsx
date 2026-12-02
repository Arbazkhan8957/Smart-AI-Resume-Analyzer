import React, { useMemo, useState } from 'react';
import EmptyState from '../ui/EmptyState';

const RATING_FILTERS = [
  { key: 'all', label: 'All Ratings' },
  { key: '5', label: '5 / 5 Only' },
  { key: '4plus', label: '4+ Positive' },
  { key: 'low', label: '1 - 3 Critical' },
];

export default function FeedbackReviewFeed({
  moduleMentions = [],
  reviews = [],
  formatDateTime,
  isDark,
  cardBase,
  subtleBox,
  mutedStyle,
}) {
  const [selectedTopic, setSelectedTopic] = useState('all');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = (reviews || []).filter((rev) => {
      if (selectedTopic !== 'all') {
        const topics = Array.isArray(rev.topics) ? rev.topics : [];
        if (!topics.includes(selectedTopic)) {
          return false;
        }
      }
      if (ratingFilter === '5' && Number(rev.rating) !== 5) return false;
      if (ratingFilter === '4plus' && Number(rev.rating) < 4) return false;
      if (ratingFilter === 'low' && Number(rev.rating) > 3) return false;

      if (q) {
        const haystack = [
          rev.user_experience || '',
          rev.improvement_suggestions || '',
          rev.missing_features || '',
          ...(Array.isArray(rev.topics) ? rev.topics : []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'highest') {
      return [...list].sort((a, b) => Number(b.rating) - Number(a.rating));
    }
    if (sortBy === 'lowest') {
      return [...list].sort((a, b) => Number(a.rating) - Number(b.rating));
    }
    return list;
  }, [reviews, selectedTopic, ratingFilter, searchQuery, sortBy]);

  const hasActiveFilter = selectedTopic !== 'all' || ratingFilter !== 'all' || searchQuery.trim() !== '';

  const resetFilters = () => {
    setSelectedTopic('all');
    setRatingFilter('all');
    setSearchQuery('');
    setSortBy('newest');
  };

  return (
    <>
      {moduleMentions.length > 0 && (
        <section className={`p-5 rounded-2xl border space-y-3 ${cardBase}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-extrabold font-poppins flex items-center gap-2">
              <i className="fas fa-tags text-[#E11D48]" />
              <span>Most Mentioned Modules in Community Feedback</span>
            </h3>
            {selectedTopic !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedTopic('all')}
                className="text-xs font-bold text-[#E11D48] hover:underline cursor-pointer"
              >
                Show all topics
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {moduleMentions.map((m) => {
              const active = selectedTopic === m.topic;
              return (
                <button
                  key={m.topic}
                  type="button"
                  onClick={() => setSelectedTopic(active ? 'all' : m.topic)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-ui-out cursor-pointer ${
                    active
                      ? 'bg-[#E11D48] border-[#E11D48] text-white shadow-sm'
                      : `${subtleBox} hover:border-rose-400`
                  }`}
                >
                  <span>{m.topic}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-black tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-[#E11D48] text-white'
                    }`}
                  >
                    {m.count}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <h3 className="text-sm sm:text-base font-extrabold font-poppins flex items-center gap-2">
            <i className="fas fa-quote-left text-emerald-500" />
            <span>
              Recent Candidate Notes &amp; Suggestions ({filteredReviews.length}
              {reviews.length !== filteredReviews.length ? ` of ${reviews.length}` : ''})
            </span>
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            {RATING_FILTERS.map((opt) => {
              const active = ratingFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setRatingFilter(opt.key)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-ui-out cursor-pointer ${
                    active
                      ? 'bg-[#E11D48] border-[#E11D48] text-white'
                      : isDark
                        ? 'bg-[#20121B] border-rose-900/40 text-rose-200 hover:border-rose-700'
                        : 'bg-pink-50/70 border-pink-200 text-[#7A3550] hover:border-rose-400'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort feedback notes"
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border outline-none cursor-pointer ${
                isDark
                  ? 'bg-[#20121B] border-rose-900/40 text-rose-100'
                  : 'bg-white border-pink-200 text-[#2E0F1D]'
              }`}
            >
              <option value="newest">Newest First</option>
              <option value="highest">Highest Rated</option>
              <option value="lowest">Needs Attention</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <i className={`fas fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-xs ${mutedStyle}`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes, suggestions, or requested features..."
              className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none transition-colors ${
                isDark
                  ? 'bg-[#120910] border-rose-900/40 text-rose-100 placeholder:text-rose-200/75 focus:border-rose-500'
                  : 'bg-white border-pink-200 text-[#2E0F1D] placeholder:text-[#614A56]/80 focus:border-[#E11D48]'
              }`}
            />
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                isDark
                  ? 'border-rose-800/70 text-rose-300 hover:bg-rose-950/60'
                  : 'border-pink-200 text-[#BE185D] bg-pink-50 hover:bg-pink-100'
              }`}
            >
              <i className="fas fa-rotate-left text-[10px]" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        {filteredReviews.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredReviews.map((rev) => (
              <article key={rev.id} className={`p-4 rounded-xl border space-y-2.5 surface-hover ${subtleBox}`}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-white font-extrabold tabular-nums ${
                      Number(rev.rating) >= 4
                        ? 'bg-emerald-600'
                        : Number(rev.rating) === 3
                          ? 'bg-amber-600'
                          : 'bg-[#E11D48]'
                    }`}
                  >
                    {rev.rating} / 5 Overall
                  </span>
                  <span className={`text-[11px] ${mutedStyle}`}>{formatDateTime(rev.timestamp)}</span>
                </div>

                <div className={`text-[11px] font-semibold ${mutedStyle}`}>
                  Usability: {rev.usability_score}/5 • Accuracy: {rev.feature_satisfaction}/5
                </div>

                {Array.isArray(rev.topics) && rev.topics.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {rev.topics.map((topic) => (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => setSelectedTopic(topic)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer ${
                          selectedTopic === topic
                            ? 'bg-[#E11D48] border-[#E11D48] text-white'
                            : isDark
                              ? 'bg-[#170D14] border-rose-900/40 text-rose-300 hover:border-rose-600'
                              : 'bg-white border-pink-200 text-[#9E1438] hover:border-rose-400'
                        }`}
                      >
                        {topic}
                      </button>
                    ))}
                  </div>
                )}

                {rev.user_experience && (
                  <p className="text-xs leading-relaxed">
                    <strong>Experience:</strong> {rev.user_experience}
                  </p>
                )}
                {rev.improvement_suggestions && (
                  <p className={`text-xs leading-relaxed ${mutedStyle}`}>
                    <strong>Suggestions:</strong> {rev.improvement_suggestions}
                  </p>
                )}
                {rev.missing_features && (
                  <p className={`text-xs leading-relaxed ${mutedStyle}`}>
                    <strong>Feature Requests:</strong> {rev.missing_features}
                  </p>
                )}
              </article>
            ))}
          </div>
        ) : (
          <div className="space-y-3 text-center">
            <EmptyState
              icon="fa-comment-dots"
              text={
                reviews.length > 0
                  ? 'No feedback notes match the selected filters.'
                  : 'Star ratings logged; no written review comments yet.'
              }
            />
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-1.5 rounded-xl bg-[#E11D48] text-white text-xs font-bold cursor-pointer hover:bg-[#BE185D]"
              >
                Clear Active Filters
              </button>
            )}
          </div>
        )}
      </section>
    </>
  );
}
