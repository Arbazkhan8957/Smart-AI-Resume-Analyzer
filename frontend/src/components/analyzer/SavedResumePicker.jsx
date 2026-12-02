import React, { useEffect, useState } from 'react';
import { get } from '../../api/client';
import { API_ENDPOINTS } from '../../api/endpoints';

export default function SavedResumePicker({
  inputMode,
  setInputMode,
  selectedResumeId,
  onSelectResumeId,
  pastedText,
  onChangePastedText,
  onLoadDatasetSample,
  sampleLoading = false,
  isDark,
  uploadZone,
}) {
  const [savedResumes, setSavedResumes] = useState([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');

  useEffect(() => {
    let mounted = true;
    setLoadingSaved(true);
    get(`${API_ENDPOINTS.DASHBOARD_RESUMES}?limit=20`)
      .then((res) => {
        if (!mounted) return;
        const rows = Array.isArray(res?.resumes) ? res.resumes : Array.isArray(res) ? res : [];
        setSavedResumes(rows);
        if (rows.length > 0 && !selectedResumeId) {
          onSelectResumeId(String(rows[0].id));
        }
      })
      .catch(() => {
        if (mounted) setSavedResumes([]);
      })
      .finally(() => {
        if (mounted) setLoadingSaved(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const filteredSaved = savedResumes.filter((r) => {
    const q = searchFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      (r.name || '').toLowerCase().includes(q) ||
      (r.target_role || '').toLowerCase().includes(q) ||
      (r.template || 'uploaded').toLowerCase().includes(q)
    );
  });

  const surface = isDark
    ? 'bg-[#170D14]/95 border-rose-900/45 text-white surface-card'
    : 'bg-white border-pink-200/85 text-[#2E0F1D] surface-card';
  const subtle = isDark
    ? 'bg-[#21121C] border-rose-900/40 text-rose-100'
    : 'bg-[#FFF8FA] border-pink-200/75 text-[#2E0F1D]';
  const muted = isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]';

  return (
    <div className={`rounded-3xl border p-5 sm:p-6 space-y-4 ${surface}`}>
      {/* Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'upload', label: 'Upload PDF / DOCX', icon: 'fa-cloud-arrow-up' },
            { id: 'saved', label: `Saved Resumes (${savedResumes.length})`, icon: 'fa-folder-open' },
            { id: 'text', label: 'Paste Text / Dataset Sample', icon: 'fa-align-left' },
          ].map((m) => {
            const active = inputMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setInputMode(m.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-2 transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-ui-out cursor-pointer ${
                  active ? 'bg-[#E11D48] border-[#E11D48] text-white shadow-sm' : `${subtle} hover:border-rose-400`
                }`}
              >
                <i className={`fas ${m.icon} text-[11px]`} />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onLoadDatasetSample}
          disabled={sampleLoading}
          className={`px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-2 transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-ui-out cursor-pointer shrink-0 disabled:opacity-60 ${
            isDark
              ? 'bg-emerald-950/50 border-emerald-800/60 text-emerald-300 hover:bg-emerald-900/60'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
          }`}
        >
          <i className={`fas ${sampleLoading ? 'fa-spinner fa-spin' : 'fa-flask'}`} />
          <span>{sampleLoading ? 'Sampling Dataset...' : 'Run Live Dataset Sample'}</span>
        </button>
      </div>

      {/* Mode Content */}
      {inputMode === 'upload' && uploadZone}

      {inputMode === 'saved' && (
        <div className="space-y-3">
          {savedResumes.length > 0 && (
            <div className="relative">
              <i className={`fas fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-xs ${muted}`} />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Filter saved resumes by candidate name, role, or template..."
                className={`w-full pl-9 pr-3 py-2 rounded-xl border text-xs outline-none ${
                  isDark
                    ? 'bg-[#120910] border-rose-900/45 text-white placeholder:text-rose-200/75'
                    : 'bg-white border-pink-200 text-[#2E0F1D]'
                }`}
              />
            </div>
          )}

          {loadingSaved ? (
            <p className={`text-xs py-4 text-center ${muted}`}>Loading your saved resumes from workspace...</p>
          ) : filteredSaved.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-60 overflow-y-auto pr-1">
              {filteredSaved.map((r) => {
                const isSelected = String(selectedResumeId) === String(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onSelectResumeId(String(r.id))}
                    className={`p-3.5 rounded-2xl border text-left transition-[transform,background-color,border-color,color,box-shadow,opacity] duration-200 ease-ui-out cursor-pointer space-y-1.5 ${
                      isSelected
                        ? 'bg-[#E11D48] border-[#E11D48] text-white shadow-md'
                        : `${subtle} hover:border-rose-400`
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold truncate">{r.name || `Resume #${r.id}`}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                          isSelected ? 'bg-white/20 text-white' : 'bg-emerald-600 text-white'
                        }`}
                      >
                        {Math.round(r.ats_score || 0)}% ATS
                      </span>
                    </div>
                    <div className={`text-[11px] truncate ${isSelected ? 'text-white/90' : muted}`}>
                      {r.target_role || 'General Profile'}
                    </div>
                    <div className={`text-[10px] font-bold uppercase ${isSelected ? 'text-white/80' : 'text-[#E11D48]'}`}>
                      {r.template ? `${r.template} Template` : 'Uploaded Document'}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className={`p-5 rounded-2xl border text-center text-xs ${subtle}`}>
              {savedResumes.length === 0
                ? 'No saved resumes in workspace yet. Upload a PDF/DOCX above or create one in Resume Builder.'
                : 'No saved resumes match that search query.'}
            </div>
          )}
        </div>
      )}

      {inputMode === 'text' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className={`font-bold ${muted}`}>Paste plain-text CV or inspect loaded dataset sample below:</span>
            {pastedText && (
              <button
                type="button"
                onClick={() => onChangePastedText('')}
                className="text-rose-500 font-bold hover:underline cursor-pointer"
              >
                Clear Text
              </button>
            )}
          </div>
          <textarea
            rows={7}
            value={pastedText}
            onChange={(e) => onChangePastedText(e.target.value)}
            placeholder="Paste resume content (Summary, Skills, Experience, Projects, Education)..."
            className={`w-full rounded-2xl border p-3.5 text-xs leading-relaxed outline-none focus:border-[#E11D48] ${
              isDark
                ? 'bg-[#120910] border-rose-900/45 text-white placeholder:text-rose-200/75'
                : 'bg-white border-pink-200 text-[#2E0F1D]'
            }`}
          />
        </div>
      )}
    </div>
  );
}
