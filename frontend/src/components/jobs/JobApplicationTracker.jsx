import React, { useState, useEffect, useCallback } from 'react';
import { get, post, apiClient, endpoints } from '../../api/client';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';

const STATUS_OPTIONS = [
  { id: 'saved', label: 'Saved', color: 'bg-slate-500/15 text-slate-400 border-slate-500/30' },
  { id: 'applied', label: 'Applied', color: 'bg-sky-500/15 text-sky-400 border-sky-500/30' },
  { id: 'interviewing', label: 'Interviewing', color: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  { id: 'offer', label: 'Offer', color: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  { id: 'rejected', label: 'Rejected', color: 'bg-rose-500/15 text-rose-400 border-rose-500/30' },
];

export default function JobApplicationTracker({
  refreshKey = 0,
  onChanged,
  onTailorApplication,
  defaultResumeId = '',
}) {
  const { isDark } = useTheme();
  const { showSuccess, showError } = useToast();

  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [companyName, setCompanyName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [locationVal, setLocationVal] = useState('');
  const [portalSource, setPortalSource] = useState('Direct Portal');
  const [jobUrl, setJobUrl] = useState('');
  const [statusVal, setStatusVal] = useState('applied');
  const [notesVal, setNotesVal] = useState('');

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await get(endpoints.JOBS_APPLICATIONS);
      setApplications(Array.isArray(res?.applications) ? res.applications : []);
    } catch {
      setApplications([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications, refreshKey]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!companyName.trim() || !roleTitle.trim()) {
      showError('Please enter both Company Name and Role Title.');
      return;
    }
    setSubmitting(true);
    try {
      const body = {
        company_name: companyName.trim(),
        role_title: roleTitle.trim(),
        location: locationVal.trim(),
        portal_source: portalSource.trim() || 'Direct Portal',
        job_url: jobUrl.trim(),
        status: statusVal,
        notes: notesVal.trim(),
      };
      if (defaultResumeId) body.resume_id = Number(defaultResumeId);
      const res = await post(endpoints.JOBS_APPLICATIONS, body);
      if (res?.application) {
        setApplications((prev) => [res.application, ...prev]);
      }
      setCompanyName('');
      setRoleTitle('');
      setLocationVal('');
      setJobUrl('');
      setNotesVal('');
      setShowAddForm(false);
      showSuccess('Added job to Application Tracker!');
      onChanged?.();
    } catch (err) {
      showError(err?.message || 'Could not create application.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (appId, nextStatus) => {
    setUpdatingId(appId);
    try {
      const res = await apiClient(endpoints.JOBS_APPLICATION_DETAIL(appId), {
        method: 'PATCH',
        body: { status: nextStatus },
      });
      if (res?.application) {
        setApplications((prev) => prev.map((a) => (a.id === appId ? res.application : a)));
      }
      showSuccess(`Updated status to ${nextStatus}`);
      onChanged?.();
    } catch (err) {
      showError(err?.message || 'Could not update application status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (appId) => {
    setDeletingId(appId);
    try {
      await apiClient(endpoints.JOBS_APPLICATION_DETAIL(appId), { method: 'DELETE' });
      setApplications((prev) => prev.filter((a) => a.id !== appId));
      showSuccess('Removed from tracker.');
      onChanged?.();
    } catch (err) {
      showError(err?.message || 'Could not delete application.');
    } finally {
      setDeletingId(null);
    }
  };

  const cardBase = isDark ? 'bg-[#170D14]/95 border-rose-900/45 text-white' : 'bg-white border-rose-200/85 text-[#2E0F1D]';
  const subtleBox = isDark ? 'bg-[#120910]/85 border-rose-900/45 text-rose-100' : 'bg-[#FFF5F7] border-rose-200/80 text-[#2E0F1D]';
  const mutedStyle = isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]';

  const counts = {
    all: applications.length,
    saved: applications.filter((a) => a.status === 'saved').length,
    applied: applications.filter((a) => a.status === 'applied').length,
    interviewing: applications.filter((a) => a.status === 'interviewing').length,
    offer: applications.filter((a) => a.status === 'offer').length,
    rejected: applications.filter((a) => a.status === 'rejected').length,
  };

  const filtered = statusFilter === 'all'
    ? applications
    : applications.filter((a) => a.status === statusFilter);

  return (
    <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold font-poppins flex items-center gap-2">
            <i className="fas fa-clipboard-check text-emerald-500" />
            <span>Personal Job Application Pipeline ({applications.length})</span>
          </h2>
          <p className={`text-xs mt-0.5 ${mutedStyle}`}>
            Track applications from Saved → Applied → Interviewing → Offer, and sync directly with your Career Readiness score.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="interactive-press min-h-[38px] px-3.5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <i className={`fas ${showAddForm ? 'fa-xmark' : 'fa-plus'}`} />
          <span>{showAddForm ? 'Close Form' : 'Log Application'}</span>
        </button>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {[{ id: 'all', label: 'All' }, ...STATUS_OPTIONS].map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setStatusFilter(st.id)}
            className={`px-3 py-1 rounded-xl border text-xs font-bold cursor-pointer transition ${
              statusFilter === st.id
                ? 'bg-[#E11D48] border-[#E11D48] text-white'
                : subtleBox
            }`}
          >
            {st.label} ({counts[st.id] ?? 0})
          </button>
        ))}
      </div>

      {/* Add Application Form */}
      {showAddForm && (
        <form onSubmit={handleCreate} className={`p-4 rounded-xl border grid grid-cols-1 md:grid-cols-3 gap-3 text-xs ${subtleBox}`}>
          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Company Name (e.g. Stripe)"
            required
            className={`min-h-[38px] px-3 py-2 rounded-xl border font-semibold ${cardBase}`}
          />
          <input
            type="text"
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
            placeholder="Role Title (e.g. Backend Engineer)"
            required
            className={`min-h-[38px] px-3 py-2 rounded-xl border font-semibold ${cardBase}`}
          />
          <select
            value={statusVal}
            onChange={(e) => setStatusVal(e.target.value)}
            className={`min-h-[38px] px-3 py-2 rounded-xl border font-semibold ${cardBase}`}
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
          <input
            type="text"
            value={locationVal}
            onChange={(e) => setLocationVal(e.target.value)}
            placeholder="Location (e.g. Remote / Bangalore)"
            className={`min-h-[38px] px-3 py-2 rounded-xl border font-semibold ${cardBase}`}
          />
          <input
            type="text"
            value={portalSource}
            onChange={(e) => setPortalSource(e.target.value)}
            placeholder="Source (LinkedIn, Remotive, Referral)"
            className={`min-h-[38px] px-3 py-2 rounded-xl border font-semibold ${cardBase}`}
          />
          <input
            type="url"
            value={jobUrl}
            onChange={(e) => setJobUrl(e.target.value)}
            placeholder="Job Posting URL (optional)"
            className={`min-h-[38px] px-3 py-2 rounded-xl border font-semibold ${cardBase}`}
          />
          <input
            type="text"
            value={notesVal}
            onChange={(e) => setNotesVal(e.target.value)}
            placeholder="Notes / Next follow-up / Interview stage"
            className={`md:col-span-2 min-h-[38px] px-3 py-2 rounded-xl border font-semibold ${cardBase}`}
          />
          <button
            type="submit"
            disabled={submitting}
            className="min-h-[38px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Saving...' : 'Save Application'}
          </button>
        </form>
      )}

      {/* Application List */}
      {loading ? (
        <div className={`p-6 rounded-xl border text-center text-xs ${subtleBox} ${mutedStyle}`}>
          Loading your tracked job applications...
        </div>
      ) : filtered.length === 0 ? (
        <div className={`p-6 rounded-xl border border-dashed text-center text-xs ${subtleBox} ${mutedStyle}`}>
          No applications in this stage yet. Click <strong>Track Job</strong> on any live opening or <strong>Log Application</strong> above.
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
          {filtered.map((app) => {
            const stMeta = STATUS_OPTIONS.find((s) => s.id === app.status) || STATUS_OPTIONS[0];
            return (
              <div
                key={app.id}
                className={`p-3.5 rounded-xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${subtleBox}`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-sm">{app.role_title}</span>
                    <span className={`text-xs font-bold ${mutedStyle}`}>@ {app.company_name}</span>
                    {app.jd_fit_score !== null && app.jd_fit_score !== undefined && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold tabular-nums">
                        {Number(app.jd_fit_score).toFixed(1)}% Fit
                      </span>
                    )}
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${stMeta.color}`}>
                      {app.portal_source || 'Direct Portal'}
                    </span>
                  </div>
                  <div className={`text-[11px] flex flex-wrap items-center gap-2 ${mutedStyle}`}>
                    {app.location && <span><i className="fas fa-location-dot mr-1" />{app.location}</span>}
                    {app.updated_label && <span>• Updated {app.updated_label}</span>}
                    {app.notes && <span className="italic">• {app.notes}</span>}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={app.status}
                    disabled={updatingId === app.id}
                    onChange={(e) => handleStatusChange(app.id, e.target.value)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer ${cardBase}`}
                  >
                    {STATUS_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>{o.label}</option>
                    ))}
                  </select>

                  {onTailorApplication && (
                    <button
                      type="button"
                      onClick={() => onTailorApplication(app)}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#E11D48] hover:bg-[#BE185D] text-white text-[11px] font-bold cursor-pointer"
                    >
                      Tailor CV
                    </button>
                  )}

                  {app.job_url && (
                    <a
                      href={app.job_url}
                      target="_blank"
                      rel="noreferrer"
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 ${cardBase}`}
                    >
                      <span>Link</span>
                      <i className="fas fa-arrow-up-right-from-square text-[9px]" />
                    </a>
                  )}

                  <button
                    type="button"
                    disabled={deletingId === app.id}
                    onClick={() => handleDelete(app.id)}
                    title="Delete application"
                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-red-500/30 text-red-500 hover:bg-red-500/10 text-xs font-bold cursor-pointer"
                  >
                    <i className="fas fa-trash-can" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
