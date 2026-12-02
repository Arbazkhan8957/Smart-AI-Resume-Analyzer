import React, { useState, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext';
import { API_ENDPOINTS } from '../../api/endpoints';
import DarkDropdown from '../ui/DarkDropdown';
import { Alert, Spinner } from '../ui/FormElements';

function getCookie(name) {
  let cookieValue = null;
  if (document.cookie && document.cookie !== '') {
    const parts = document.cookie.split(';');
    for (let i = 0; i < parts.length; i += 1) {
      const c = parts[i].trim();
      if (c.startsWith(`${name}=`)) {
        cookieValue = decodeURIComponent(c.slice(name.length + 1));
        break;
      }
    }
  }
  return cookieValue;
}

export default function BatchRanker({ jobRolesData }) {
  const { isDark } = useTheme();
  const inputRef = useRef(null);

  const categories = Object.keys(jobRolesData || {});
  const [selectedCategory, setSelectedCategory] = useState(categories[0] || 'Software Development and Engineering');
  const [selectedRole, setSelectedRole] = useState('Full Stack Developer');
  const [jobDescription, setJobDescription] = useState('');
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const roleOptions = selectedCategory && jobRolesData?.[selectedCategory]
    ? Object.keys(jobRolesData[selectedCategory])
    : ['Full Stack Developer', 'Backend Developer', 'Data Scientist', 'DevOps Engineer'];

  const handleFilesSelected = (incomingList) => {
    const picked = Array.from(incomingList || []).filter((f) => /\.(pdf|docx)$/i.test(f.name));
    if (picked.length === 0) {
      setError('Please select valid PDF or DOCX resume files (max 12 files).');
      return;
    }
    setError('');
    setFiles((prev) => {
      const map = new Map(prev.map((f) => [f.name, f]));
      picked.forEach((f) => map.set(f.name, f));
      return Array.from(map.values()).slice(0, 12);
    });
  };

  const buildFormData = (exportFormat = 'json') => {
    const fd = new FormData();
    files.forEach((f) => fd.append('files', f));
    fd.append('job_role_category', selectedCategory);
    fd.append('job_role', selectedRole);
    fd.append('job_description', jobDescription);
    fd.append('export_format', exportFormat);
    return fd;
  };

  const handleRankCandidates = async () => {
    if (files.length === 0) {
      setError('Please add at least one PDF or DOCX resume.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const resp = await fetch(API_ENDPOINTS.RESUME_BATCH_RANK, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRFToken': getCookie('csrftoken') || '' },
        body: buildFormData('json'),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Batch ranking failed');
      setResult(data);
    } catch (err) {
      setError(err.message || 'Unable to rank uploaded resumes right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportShortlist = async (fmt) => {
    if (files.length === 0) return;
    setExporting(fmt);
    try {
      const resp = await fetch(API_ENDPOINTS.RESUME_BATCH_RANK, {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-CSRFToken': getCookie('csrftoken') || '' },
        body: buildFormData(fmt),
      });
      if (!resp.ok) throw new Error('Export failed');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ranked_candidates.${fmt}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || 'Could not export ranked shortlist.');
    } finally {
      setExporting('');
    }
  };

  const cardBase = isDark
    ? 'bg-[#180D15]/95 border-rose-900/50 text-white surface-card surface-hover'
    : 'bg-white border-pink-200/90 text-[#2E0F1D] surface-card surface-hover';
  const subtleBox = isDark ? 'bg-[#120910] border-rose-900/45 text-rose-100' : 'bg-[#FFF8FA] border-pink-200 text-[#2E0F1D]';
  const muted = isDark ? 'text-rose-200/80' : 'text-[#5E3A4A]';

  return (
    <div className="space-y-6 animate-panel-deal">
      <div className={`p-5 sm:p-6 rounded-3xl border space-y-5 ${cardBase}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold font-poppins flex items-center gap-2">
              <i className="fas fa-ranking-star text-[#E11D48]" />
              <span>Multi-Resume Batch Candidate Ranker (HR Shortlist Mode)</span>
            </h2>
            <p className={`text-xs sm:text-sm mt-0.5 ${muted}`}>
              Drop up to 12 PDF/DOCX resumes at once to rank candidates by ATS compliance, target keywords, and TF-IDF cosine fit against a job description.
            </p>
          </div>
          {result?.candidates?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleExportShortlist('csv')}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${subtleBox} hover:border-[#E11D48]`}
              >
                <i className="fas fa-file-csv mr-1.5 text-emerald-500" />
                {exporting === 'csv' ? 'Exporting...' : 'Export CSV'}
              </button>
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleExportShortlist('xlsx')}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold cursor-pointer"
              >
                <i className="fas fa-file-excel mr-1.5" />
                {exporting === 'xlsx' ? 'Exporting...' : 'Export Excel (.xlsx)'}
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {categories.length > 0 && (
            <DarkDropdown
              label="Target Industry Domain"
              options={categories}
              value={selectedCategory}
              onChange={(cat) => {
                setSelectedCategory(cat);
                const roles = Object.keys(jobRolesData[cat] || {});
                setSelectedRole(roles[0] || '');
              }}
            />
          )}
          <DarkDropdown
            label="Target Job Role"
            options={roleOptions}
            value={selectedRole}
            onChange={setSelectedRole}
          />
        </div>

        <div>
          <label className={`block text-xs font-bold mb-1.5 ${muted}`}>
            Target Job Description (Optional — improves TF-IDF cosine similarity ranking)
          </label>
          <textarea
            rows={3}
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste job requirements (e.g. Python, Django, Docker, PostgreSQL, REST APIs, Kubernetes)..."
            className={`w-full rounded-2xl border p-3 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#E11D48]/50 ${subtleBox}`}
          />
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFilesSelected(e.dataTransfer.files);
          }}
          className={`border-2 border-dashed rounded-2xl p-6 text-center space-y-3 ${
            isDark ? 'border-rose-900/50 bg-[#120910]' : 'border-pink-300 bg-pink-50/40'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".pdf,.docx"
            onChange={(e) => handleFilesSelected(e.target.files)}
            className="hidden"
          />
          <i className="fas fa-layer-group text-2xl text-[#E11D48]" />
          <div className="text-sm font-bold">
            {files.length > 0 ? `${files.length} Resume(s) Queued for Ranking` : 'Drag & Drop Multiple PDF / DOCX Resumes Here'}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer"
            >
              Add Resume Files
            </button>
            {files.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFiles([]);
                  setResult(null);
                }}
                className={`px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${subtleBox}`}
              >
                Clear Queue
              </button>
            )}
          </div>
          {files.length > 0 && (
            <div className="flex flex-wrap justify-center gap-1.5 pt-2">
              {files.map((f) => (
                <span key={f.name} className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border ${subtleBox}`}>
                  {f.name}
                  <button
                    type="button"
                    onClick={() => setFiles((prev) => prev.filter((x) => x.name !== f.name))}
                    className="ml-1.5 text-red-500 font-bold cursor-pointer"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={loading || files.length === 0}
          onClick={handleRankCandidates}
          className="interactive-press w-full sm:w-auto px-6 py-3 rounded-2xl bg-gradient-to-r from-[#E11D48] via-[#BE185D] to-[#9F1239] text-white text-sm font-bold shadow-lg shadow-rose-500/20 disabled:opacity-50 cursor-pointer"
        >
          <i className={`fas ${loading ? 'fa-spinner fa-spin' : 'fa-trophy'} mr-2`} />
          {loading ? 'Ranking Candidates...' : `Rank ${files.length || ''} Candidates Side-by-Side`}
        </button>

        {error && <Alert type="error" message={error} />}
        {loading && <Spinner message="Parsing resumes and computing ATS + JD Cosine ranking..." />}
      </div>

      {result?.candidates?.length > 0 && (
        <div className={`p-5 sm:p-6 rounded-3xl border space-y-4 ${cardBase}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base sm:text-lg font-extrabold font-poppins">
              Ranked Leaderboard for {result.target_role} ({result.ranked_count} Ranked)
            </h3>
          </div>

          <div className="space-y-3">
            {result.candidates.map((c) => (
              <div key={c.filename} className={`p-4 rounded-2xl border space-y-2.5 ${subtleBox} surface-hover`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm ${
                      c.rank === 1
                        ? 'bg-amber-500 text-white'
                        : c.rank === 2
                        ? 'bg-slate-400 text-white'
                        : 'bg-[#E11D48]/15 text-[#E11D48]'
                    }`}>
                      #{c.rank}
                    </span>
                    <div>
                      <div className="font-extrabold text-sm">{c.candidate_name}</div>
                      <div className={`text-[11px] font-mono ${muted}`}>
                        {c.filename} {c.email ? `· ${c.email}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                    <span className="px-2.5 py-1 rounded-lg bg-[#E11D48] text-white font-black">
                      {c.composite_score}% Composite
                    </span>
                    <span className={`px-2 py-1 rounded-lg border font-bold ${cardBase}`}>
                      ATS {c.ats_score}%
                    </span>
                    <span className={`px-2 py-1 rounded-lg border font-bold ${cardBase}`}>
                      JD Cosine {c.jd_similarity}%
                    </span>
                    <span className={`px-2.5 py-1 rounded-lg border font-bold ${
                      c.verdict === 'Strong Shortlist'
                        ? isDark ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : c.verdict === 'Review'
                        ? isDark ? 'bg-amber-500/15 border-amber-500/35 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
                        : 'bg-red-500/15 border-red-500/30 text-red-500'
                    }`}>
                      {c.verdict}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {(c.matched_skills || []).slice(0, 8).map((s) => (
                    <span key={s} className={`px-2 py-0.5 rounded border font-semibold ${
                      isDark ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}>
                      ✓ {s}
                    </span>
                  ))}
                  {(c.missing_skills || []).slice(0, 6).map((m) => (
                    <span key={m} className={`px-2 py-0.5 rounded border font-semibold ${
                      isDark ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}>
                      Missing: {m}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
