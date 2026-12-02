import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { apiClient } from '../api/client';
import { API_ENDPOINTS } from '../api/endpoints';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { useJobRoles } from '../hooks/useJobRoles';
import Expander from '../components/ui/Expander';
import { TextField, TextAreaField, Alert } from '../components/ui/FormElements';
import ResumePreviewSheet from '../components/builder/ResumePreviewSheet';
import { triggerBalloons } from '../components/layout/Balloons';
import Snow from '../components/layout/Snow';

const DRAFT_STORAGE_KEY = 'smart_resume_builder_draft_v2';

const TEMPLATE_OPTIONS = [
  { id: 'Classic ATS', tag: 'Single-Column High Parse' },
  { id: 'Modern', tag: 'Rose Accent Executive' },
  { id: 'Professional', tag: 'Crisp Left-Aligned' },
  { id: 'Minimal', tag: 'Serif Editorial' },
  { id: 'Creative', tag: 'Compact Engineering' },
];

const EMPTY_PERSONAL = {
  full_name: '',
  headline: '',
  email: '',
  phone: '',
  location: '',
  linkedin: '',
  github: '',
  portfolio: '',
};

const EMPTY_SKILLS = {
  technical: '',
  tools: '',
  soft: '',
  languages: '',
};

const SECTIONS = [
  { id: 'all', label: 'All Sections', icon: 'fas fa-layer-group' },
  { id: 'personal', label: 'Contact', icon: 'fas fa-id-card' },
  { id: 'summary', label: 'Summary', icon: 'fas fa-align-left' },
  { id: 'experience', label: 'Experience', icon: 'fas fa-briefcase' },
  { id: 'projects', label: 'Projects', icon: 'fas fa-code-branch' },
  { id: 'education', label: 'Education', icon: 'fas fa-graduation-cap' },
  { id: 'skills', label: 'Skills & Certs', icon: 'fas fa-sliders' },
];

function splitLines(val) {
  if (Array.isArray(val)) return val.map((x) => String(x).trim()).filter(Boolean);
  if (typeof val === 'string') return val.split('\n').map((s) => s.trim()).filter(Boolean);
  return [];
}

function moveItem(arr, index, delta) {
  const target = index + delta;
  if (target < 0 || target >= arr.length) return arr;
  const copy = [...arr];
  const [moved] = copy.splice(index, 1);
  copy.splice(target, 0, moved);
  return copy;
}

export default function Builder() {
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const { isDark } = useTheme();
  const { showSuccess, showError } = useToast();
  const fileInputRef = useRef(null);
  const auditReqIdRef = useRef(0);

  // Clear any legacy local draft so every page load / refresh starts empty
  useEffect(() => {
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {}
  }, []);

  const { categories: roleCatalog } = useJobRoles();
  const [targetCategory, setTargetCategory] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [versionLabel, setVersionLabel] = useState('');
  const [jobDescription, setJobDescription] = useState('');

  const [template, setTemplate] = useState('Classic ATS');
  const [personalInfo, setPersonalInfo] = useState(EMPTY_PERSONAL);
  const [summary, setSummary] = useState('');
  const [experience, setExperience] = useState([]);
  const [projects, setProjects] = useState([]);
  const [education, setEducation] = useState([]);
  const [skills, setSkills] = useState(EMPTY_SKILLS);
  const [certifications, setCertifications] = useState('');

  const [activeSection, setActiveSection] = useState('all');
  const [mobilePane, setMobilePane] = useState('editor'); // 'editor' | 'preview'
  const [showJdBox, setShowJdBox] = useState(false);

  // Dynamic Backend States
  const [atsAudit, setAtsAudit] = useState(null);
  const [auditLoading, setAuditLoading] = useState(false);
  const [starterLoading, setStarterLoading] = useState(false);
  const [importingFile, setImportingFile] = useState(false);
  const [enhancingKey, setEnhancingKey] = useState(null);
  const [summarizing, setSummarizing] = useState(false);
  const [exportingFormat, setExportingFormat] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState(null);
  const [submittedPayloadSig, setSubmittedPayloadSig] = useState('');
  const [validationError, setValidationError] = useState('');
  const [lastExport, setLastExport] = useState(null);
  const [showSnow, setShowSnow] = useState(false);
  const [baselineAtsScore, setBaselineAtsScore] = useState(null);
  const [scanMissingSkills, setScanMissingSkills] = useState([]);

  // Tailored Cover Letter Generator State
  const [coverOpen, setCoverOpen] = useState(false);
  const [companyName, setCompanyName] = useState('');
  const [coverTone, setCoverTone] = useState('professional');
  const [coverMaskPii, setCoverMaskPii] = useState(true);
  const [coverLetter, setCoverLetter] = useState('');
  const [coverLoading, setCoverLoading] = useState(false);
  const [coverExporting, setCoverExporting] = useState('');

  // Initialize default category/role once cached roleCatalog resolves
  useEffect(() => {
    const cats = Object.keys(roleCatalog);
    if (cats.length > 0 && !targetCategory) {
      const defaultCat = cats[0];
      const defaultRoles = Object.keys(roleCatalog[defaultCat] || {});
      setTargetCategory(defaultCat);
      setTargetRole(defaultRoles[0] || '');
    }
  }, [roleCatalog, targetCategory]);

  const categoryOptions = useMemo(() => Object.keys(roleCatalog), [roleCatalog]);
  const roleOptions = useMemo(
    () => (targetCategory && roleCatalog[targetCategory] ? Object.keys(roleCatalog[targetCategory]) : []),
    [roleCatalog, targetCategory]
  );

  // Structured payload matching ResumeBuilder schema
  const builderPayload = useMemo(
    () => ({
      template,
      target_category: targetCategory,
      target_role: targetRole,
      version_label: versionLabel.trim(),
      job_description: jobDescription,
      baseline_ats_score: baselineAtsScore,
      personal_info: personalInfo,
      summary: summary.trim(),
      experience: experience.map((exp) => ({
        ...exp,
        responsibilities: splitLines(exp.responsibilities),
        achievements: splitLines(exp.achievements),
      })),
      projects: projects.map((proj) => ({
        ...proj,
        responsibilities: splitLines(proj.responsibilities),
        achievements: splitLines(proj.achievements),
      })),
      education: education.map((edu) => ({
        ...edu,
        achievements: splitLines(edu.achievements),
      })),
      skills: {
        technical: splitLines(skills.technical),
        tools: splitLines(skills.tools),
        soft: splitLines(skills.soft),
        languages: splitLines(skills.languages),
      },
      certifications: splitLines(certifications),
    }),
    [template, targetCategory, targetRole, versionLabel, jobDescription, baselineAtsScore, personalInfo, summary, experience, projects, education, skills, certifications]
  );

  // Intentionally do not persist drafts across refreshes or submissions

  // Real-time Backend ATS Score & Gap Audit (~10ms, 150ms debounced)
  const runLiveATSAudit = useCallback(async (payload) => {
    const reqId = ++auditReqIdRef.current;
    setAuditLoading(true);
    try {
      const res = await apiClient(API_ENDPOINTS.BUILDER_ATS_AUDIT, { body: payload });
      if (reqId === auditReqIdRef.current) {
        setAtsAudit(res);
      }
    } catch {
      // keep silent during typing if offline
    } finally {
      if (reqId === auditReqIdRef.current) {
        setAuditLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      runLiveATSAudit(builderPayload);
    }, 150);
    return () => clearTimeout(timer);
  }, [builderPayload, runLiveATSAudit]);

  const applyStructuredProfile = (data) => {
    if (data.template) setTemplate(data.template);
    if (data.target_category) setTargetCategory(data.target_category);
    if (data.target_role) setTargetRole(data.target_role);
    if (data.personal_info) {
      setPersonalInfo((prev) => ({
        ...EMPTY_PERSONAL,
        ...data.personal_info,
        headline: data.personal_info.headline || data.target_role || prev.headline || '',
      }));
    }
    if (data.summary !== undefined) setSummary(data.summary);
    if (Array.isArray(data.experience)) setExperience(data.experience);
    if (Array.isArray(data.projects)) setProjects(data.projects);
    if (Array.isArray(data.education)) setEducation(data.education);
    if (data.skills) {
      setSkills({
        technical: Array.isArray(data.skills.technical) ? data.skills.technical.join('\n') : (data.skills.technical || ''),
        tools: Array.isArray(data.skills.tools) ? data.skills.tools.join('\n') : (data.skills.tools || ''),
        soft: Array.isArray(data.skills.soft) ? data.skills.soft.join('\n') : (data.skills.soft || ''),
        languages: Array.isArray(data.skills.languages) ? data.skills.languages.join('\n') : (data.skills.languages || ''),
      });
    }
    if (data.certifications !== undefined) {
      setCertifications(Array.isArray(data.certifications) ? data.certifications.join('\n') : (data.certifications || ''));
    }
    setLastExport(null);
    setValidationError('');
  };

  // Optional one-time clone prefill when navigated directly from Dashboard ("Clone to Builder")
  useEffect(() => {
    const incoming = routeLocation.state?.cloneResume;
    if (!incoming) return;

    const parseJsonList = (val) => {
      if (Array.isArray(val)) return val;
      if (typeof val === 'string' && val.trim().startsWith('[')) {
        try {
          const p = JSON.parse(val);
          return Array.isArray(p) ? p : [];
        } catch {
          return [];
        }
      }
      return [];
    };

    const parseSkillsObj = (val) => {
      let obj = val;
      if (typeof val === 'string' && val.trim().startsWith('{')) {
        try {
          obj = JSON.parse(val);
        } catch {
          obj = val;
        }
      }
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
        return obj;
      }
      return { technical: Array.isArray(obj) ? obj : (typeof obj === 'string' ? obj : '') };
    };

    applyStructuredProfile({
      template: incoming.template || 'Classic ATS',
      target_category: incoming.target_category || '',
      target_role: incoming.target_role || '',
      personal_info: {
        full_name: incoming.name || '',
        headline: incoming.target_role || '',
        email: incoming.email || '',
        phone: incoming.phone || '',
        linkedin: incoming.linkedin || '',
        github: incoming.github || '',
        portfolio: incoming.portfolio || '',
      },
      summary: incoming.summary || '',
      experience: parseJsonList(incoming.experience).map((e) =>
        typeof e === 'object' ? { ...e, responsibilities: Array.isArray(e.responsibilities) ? e.responsibilities.join('\n') : (e.responsibilities || ''), achievements: Array.isArray(e.achievements) ? e.achievements.join('\n') : (e.achievements || '') } : { position: '', company: '', start_date: '', end_date: '', description: String(e), responsibilities: '', achievements: '' }
      ),
      projects: parseJsonList(incoming.projects).map((p) =>
        typeof p === 'object' ? { ...p, responsibilities: Array.isArray(p.responsibilities) ? p.responsibilities.join('\n') : (p.responsibilities || ''), achievements: Array.isArray(p.achievements) ? p.achievements.join('\n') : (p.achievements || '') } : { name: String(p), technologies: '', description: '', responsibilities: '', achievements: '', link: '' }
      ),
      education: parseJsonList(incoming.education).map((ed) =>
        typeof ed === 'object' ? { ...ed, achievements: Array.isArray(ed.achievements) ? ed.achievements.join('\n') : (ed.achievements || '') } : { school: String(ed), degree: '', field: '', graduation_date: '', gpa: '', achievements: '' }
      ),
      skills: parseSkillsObj(incoming.skills),
    });
    setVersionLabel(incoming.version_label ? `${incoming.version_label} (v2)` : `Resume #${incoming.id} (Updated)`);

    navigate('/builder', { replace: true, state: null });
    showSuccess(`Loaded Resume #${incoming.id} into Builder for editing.`);
  }, [routeLocation.state, navigate, showSuccess]);

  // Pre-fill Builder directly from Analyzer "Fix Missing Skills in Builder" action
  useEffect(() => {
    const fix = routeLocation.state?.fixFromAnalyzer;
    if (!fix) return;

    const toExpList = (items) =>
      (Array.isArray(items) ? items : []).map((e) =>
        typeof e === 'object'
          ? {
              company: e.company || '',
              position: e.position || fix.target_role || '',
              start_date: e.start_date || '',
              end_date: e.end_date || '',
              description: e.description || '',
              responsibilities: Array.isArray(e.responsibilities) ? e.responsibilities.join('\n') : (e.responsibilities || ''),
              achievements: Array.isArray(e.achievements) ? e.achievements.join('\n') : (e.achievements || ''),
            }
          : {
              company: '',
              position: fix.target_role || '',
              start_date: '',
              end_date: '',
              description: String(e),
              responsibilities: '',
              achievements: '',
            }
      );

    const toEduList = (items) =>
      (Array.isArray(items) ? items : []).map((ed) =>
        typeof ed === 'object'
          ? {
              school: ed.school || '',
              degree: ed.degree || '',
              field: ed.field || '',
              graduation_date: ed.graduation_date || '',
              gpa: ed.gpa || '',
              achievements: Array.isArray(ed.achievements) ? ed.achievements.join('\n') : (ed.achievements || ''),
            }
          : { school: String(ed), degree: '', field: '', graduation_date: '', gpa: '', achievements: '' }
      );

    const skillsObj =
      fix.skills && typeof fix.skills === 'object' && !Array.isArray(fix.skills)
        ? fix.skills
        : { technical: Array.isArray(fix.skills) ? fix.skills : [] };

    applyStructuredProfile({
      template: 'Classic ATS',
      target_category: fix.target_category || '',
      target_role: fix.target_role || '',
      personal_info: {
        full_name: fix.personal_info?.name || fix.personal_info?.full_name || '',
        email: fix.personal_info?.email || '',
        phone: fix.personal_info?.phone || '',
        linkedin: fix.personal_info?.linkedin || '',
        github: fix.personal_info?.github || '',
        portfolio: fix.personal_info?.portfolio || '',
      },
      summary: fix.summary || '',
      experience: toExpList(fix.experience),
      projects: fix.projects || [],
      education: toEduList(fix.education),
      skills: skillsObj,
    });
    if (fix.job_description) {
      setJobDescription(fix.job_description);
      setShowJdBox(true);
    }
    if (typeof fix.baseline_ats_score === 'number' && fix.baseline_ats_score > 0) {
      setBaselineAtsScore(fix.baseline_ats_score);
    }
    if (Array.isArray(fix.missing_skills)) {
      setScanMissingSkills(fix.missing_skills);
    }
    if (fix.version_label) {
      setVersionLabel(fix.version_label);
    }

    navigate('/builder', { replace: true, state: null });
    showSuccess(`Loaded scan into Builder (Baseline ATS: ${fix.baseline_ats_score ?? '--'}%). Click missing skills to boost your score.`);
  }, [routeLocation.state, navigate, showSuccess]);

  const handleLoadRoleStarter = async () => {
    setStarterLoading(true);
    try {
      const res = await apiClient(API_ENDPOINTS.BUILDER_STARTER, {
        body: { category: targetCategory, role: targetRole },
      });
      applyStructuredProfile(res);
      showSuccess(`Loaded ATS starter for ${res.target_role}`);
    } catch (err) {
      showError(err?.message || 'Could not load starter template.');
    } finally {
      setStarterLoading(false);
    }
  };

  const handleImportResumeFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportingFile(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await apiClient(API_ENDPOINTS.BUILDER_STARTER, { body: form });
      applyStructuredProfile(res);
      showSuccess(`Imported ${res.extracted_word_count || 0} words from ${res.source_file}`);
    } catch (err) {
      showError(err?.message || 'Failed to extract fields from uploaded file.');
    } finally {
      setImportingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const resetFormFields = useCallback((resetTemplateAndRole = true) => {
    setPersonalInfo(EMPTY_PERSONAL);
    setSummary('');
    setExperience([]);
    setProjects([]);
    setEducation([]);
    setSkills(EMPTY_SKILLS);
    setCertifications('');
    setJobDescription('');
    setVersionLabel('');
    setShowJdBox(false);
    setBaselineAtsScore(null);
    setScanMissingSkills([]);
    setCoverLetter('');
    setActiveSection('all');
    setValidationError('');
    setLastExport(null);
    if (resetTemplateAndRole) {
      setTemplate('Classic ATS');
      const cats = Object.keys(roleCatalog);
      if (cats.length > 0) {
        const defaultCat = cats[0];
        const defaultRoles = Object.keys(roleCatalog[defaultCat] || {});
        setTargetCategory(defaultCat);
        setTargetRole(defaultRoles[0] || '');
      }
    }
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {}
  }, [roleCatalog]);

  const handleClearAll = () => {
    resetFormFields(true);
    setSubmittedResult(null);
    setSubmittedPayloadSig('');
    showSuccess('Cleared all builder fields.');
  };

  // Dynamic Experience/Project/Education updaters
  const addExperience = () =>
    setExperience((prev) => [
      ...prev,
      { company: '', position: targetRole || '', start_date: '', end_date: '', description: '', responsibilities: '', achievements: '' },
    ]);
  const updateExperience = (idx, field, val) =>
    setExperience((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item)));
  const removeExperience = (idx) => setExperience((prev) => prev.filter((_, i) => i !== idx));

  const addProject = () =>
    setProjects((prev) => [
      ...prev,
      { name: '', technologies: '', description: '', responsibilities: '', achievements: '', link: '' },
    ]);
  const updateProject = (idx, field, val) =>
    setProjects((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item)));
  const removeProject = (idx) => setProjects((prev) => prev.filter((_, i) => i !== idx));

  const addEducation = () =>
    setEducation((prev) => [
      ...prev,
      { school: '', degree: '', field: '', graduation_date: '', gpa: '', achievements: '' },
    ]);
  const updateEducation = (idx, field, val) =>
    setEducation((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item)));
  const removeEducation = (idx) => setEducation((prev) => prev.filter((_, i) => i !== idx));

  // Single-request Batch Bullet Enhancement (< 5ms)
  const handleEnhanceBullets = async (idx, type = 'experience', field = 'responsibilities') => {
    const list = type === 'experience' ? experience : projects;
    const rawLines = splitLines(list[idx]?.[field] || '');
    if (rawLines.length === 0) {
      showError('Enter at least one bullet line first to polish.');
      return;
    }
    const key = `${type}-${idx}-${field}`;
    setEnhancingKey(key);
    try {
      const res = await apiClient(API_ENDPOINTS.BUILDER_ENHANCE, {
        body: {
          action: 'bullets',
          bullets: rawLines,
          target_role: list[idx]?.position || targetRole || list[idx]?.name || 'Software Engineer',
        },
      });
      const updated = (res?.enhanced_bullets || rawLines).join('\n');
      if (type === 'experience') updateExperience(idx, field, updated);
      else updateProject(idx, field, updated);
      showSuccess(`Polished ${rawLines.length} bullet(s) for ATS impact.`);
    } catch (err) {
      showError(err?.message || 'Could not polish bullets right now.');
    } finally {
      setEnhancingKey(null);
    }
  };

  const handleAutoSummary = async () => {
    setSummarizing(true);
    try {
      const res = await apiClient(API_ENDPOINTS.BUILDER_ENHANCE, {
        body: { action: 'summary', ...builderPayload },
      });
      if (res?.suggested_summary) {
        setSummary(res.suggested_summary);
        showSuccess('Generated tailored ATS summary.');
      }
    } catch (err) {
      showError(err?.message || 'Could not draft summary right now.');
    } finally {
      setSummarizing(false);
    }
  };

  const handleAddMissingSkill = (kw) => {
    const existing = splitLines(skills.technical);
    if (existing.some((x) => x.toLowerCase() === kw.toLowerCase())) return;
    setSkills((prev) => ({
      ...prev,
      technical: [...existing, kw].join('\n'),
    }));
    showSuccess(`Added "${kw}" to Technical Skills`);
  };

  const handleSubmitResume = async () => {
    setValidationError('');
    if (!personalInfo.full_name.trim()) {
      const msg = 'Please enter your full name in Personal Information before submitting.';
      setValidationError(msg);
      showError(msg);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!personalInfo.email.trim()) {
      const msg = 'Please enter your email address in Personal Information before submitting.';
      setValidationError(msg);
      showError(msg);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const submittedPayloadSnapshot = builderPayload;
    const currentSig = JSON.stringify(submittedPayloadSnapshot);
    setSubmitting(true);
    try {
      const res = await apiClient(API_ENDPOINTS.BUILDER_SUBMIT, {
        body: submittedPayloadSnapshot,
      });
      setSubmittedResult({ ...res, payloadSnapshot: submittedPayloadSnapshot });
      setSubmittedPayloadSig(currentSig);
      resetFormFields(true);
      setShowSnow(true);
      triggerBalloons();
      showSuccess(`Resume #${res.resume_id} submitted & saved (ATS ${res.ats_score}%). Form cleared.`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const cleanMsg = String(err?.message || 'Failed to submit resume.').replace(/^[⚠️❌]\s*/, '');
      setValidationError(cleanMsg);
      showError(cleanMsg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateCoverLetter = async () => {
    const combinedText = [
      summary,
      experience.map((e) => [e.position, e.company, e.description, e.responsibilities, e.achievements].filter(Boolean).join(' ')).join('\n'),
      Object.values(skills).filter(Boolean).join(', '),
    ].filter(Boolean).join('\n\n').trim();

    if (!combinedText) {
      showError('Add a brief Summary, Experience, or Skills first (or Load Role Starter) to generate a tailored cover letter.');
      return;
    }
    setCoverLoading(true);
    try {
      const res = await apiClient(API_ENDPOINTS.BUILDER_COVER_LETTER, {
        body: {
          candidate_name: personalInfo.full_name || 'Candidate',
          email: personalInfo.email || '',
          phone: personalInfo.phone || '',
          resume_text: combinedText,
          target_role: targetRole || 'Software Engineer',
          company_name: companyName || 'Hiring Team',
          job_description: jobDescription || '',
          tone: coverTone,
          mask_pii: coverMaskPii,
        },
      });
      setCoverLetter(res?.cover_letter || '');
      showSuccess(`Generated tailored cover letter (${res?.model_used || 'Engine'})`);
    } catch (err) {
      showError(err?.message || 'Cover letter generation failed.');
    } finally {
      setCoverLoading(false);
    }
  };

  const handleExportCoverLetter = async (fmt = 'docx') => {
    if (!coverLetter.trim()) return;
    setCoverExporting(fmt);
    try {
      const resp = await apiClient(API_ENDPOINTS.BUILDER_COVER_LETTER_EXPORT, {
        body: {
          cover_letter: coverLetter,
          format: fmt,
          title: `${targetRole || 'Career'} Cover Letter - ${companyName || 'Application'}`,
        },
      });
      const blob = await resp.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cover_letter.${fmt}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showSuccess(`Downloaded cover_letter.${fmt}`);
    } catch (err) {
      showError(err?.message || 'Could not export cover letter.');
    } finally {
      setCoverExporting('');
    }
  };

  const handleExport = async (format = 'pdf', overridePayload = null) => {
    setValidationError('');
    const activePayload = overridePayload || builderPayload;
    const activeName = (activePayload.personal_info?.full_name || '').trim();
    const activeEmail = (activePayload.personal_info?.email || '').trim();

    if (!activeName) {
      setValidationError('Please enter your full name in Personal Information.');
      return;
    }
    if (!activeEmail) {
      setValidationError('Please enter your email address in Personal Information.');
      return;
    }

    const currentSig = JSON.stringify(activePayload);
    const alreadySubmittedSameData = Boolean(overridePayload) || Boolean(submittedResult && submittedPayloadSig === currentSig);

    setExportingFormat(format);
    try {
      const response = await apiClient(API_ENDPOINTS.BUILDER_GENERATE, {
        body: { ...activePayload, format, skip_save: alreadySubmittedSameData },
      });
      if (!alreadySubmittedSameData) {
        setSubmittedPayloadSig(currentSig);
      }
      const blob = await response.blob();
      const slug = activeName.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'resume';
      const filename = `${slug}_ATS_resume.${format}`;
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      setLastExport({
        format: format.toUpperCase(),
        filename,
        timestamp: new Date().toLocaleTimeString(),
        payloadSnapshot: activePayload,
      });
      setShowSnow(true);
      triggerBalloons();
      showSuccess(`Downloaded ${filename}`);
    } catch (err) {
      const cleanMsg = String(err?.message || 'Failed to generate resume.').replace(/^[⚠️❌]\s*/, '');
      setValidationError(cleanMsg);
      showError(cleanMsg);
    } finally {
      setExportingFormat(null);
    }
  };

  // Consistent Theme Styling (Explicit isDark, Zero White-on-Light Contrast Bugs)
  const cardBase = isDark
    ? 'bg-[#170D14]/95 border-rose-900/45 text-white surface-card surface-hover'
    : 'bg-white border-rose-200/85 text-[#2E0F1D] surface-card surface-hover';
  const subtleBox = isDark ? 'bg-[#120910]/85 border-rose-900/45 text-rose-100' : 'bg-[#FFF8FA] border-rose-200/80 text-[#2E0F1D]';
  const headingStyle = `text-base sm:text-lg font-extrabold font-poppins flex items-center gap-2 ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`;
  const labelStyle = `text-xs sm:text-sm font-bold ${isDark ? 'text-rose-200' : 'text-[#2E0F1D]'}`;
  const mutedStyle = isDark ? 'text-rose-200/85' : 'text-[#5E3A4A]';

  const atsScore = atsAudit?.overall_ats_score ?? 0;
  const atsTone =
    atsScore >= 80
      ? isDark ? 'text-emerald-400' : 'text-emerald-700'
      : atsScore >= 55
      ? 'text-[#E11D48]'
      : 'text-amber-500';

  const showSec = (id) => activeSection === 'all' || activeSection === id;

  return (
    <div className="space-y-5">
      {showSnow && <Snow onComplete={() => setShowSnow(false)} />}

      {/* Studio Command Bar */}
      <header className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
        {/* Top Row: Badge + Title */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 text-xs font-extrabold px-2.5 py-1 rounded-lg border ${
              isDark ? 'bg-rose-500/15 border-rose-500/35 text-rose-300' : 'bg-rose-50 border-rose-200 text-[#BE185D]'
            }`}>
              <i className="fas fa-file-signature text-[11px]" />
              ATS-First Dynamic Resume Studio
            </span>
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${subtleBox}`}>
              Single-Column Parser Safe / Fresh Form on Refresh &amp; Submit
            </span>
          </div>
          <h1 className={`text-2xl sm:text-3xl font-extrabold tracking-tight font-poppins leading-tight ${isDark ? 'text-white' : 'text-[#2E0F1D]'}`}>
            ATS Resume Maker &amp; Live Audit Workspace
          </h1>
          <p className={`text-xs sm:text-sm max-w-2xl leading-relaxed ${mutedStyle}`}>
            Build, import, and optimize single-column resumes with live role-keyword gap tracking, 1-click bullet enhancement, real-time A4 preview, and direct PDF/DOCX export.
          </p>
        </div>

        {/* Action Buttons Row */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx"
            onChange={handleImportResumeFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={importingFile}
            onClick={() => fileInputRef.current?.click()}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              isDark ? 'bg-[#120910] border-rose-900/45 text-slate-200 hover:border-rose-500/50 hover:bg-rose-900/20' : 'bg-[#FFF5F7] border-rose-200 text-[#BE185D] hover:bg-rose-100'
            }`}
          >
            <i className={`fas ${importingFile ? 'fa-spinner fa-spin' : 'fa-file-import'} text-[11px]`} />
            <span>{importingFile ? 'Importing...' : 'Import PDF / DOCX'}</span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmitResume}
            className="interactive-press min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shadow-sm transition-all"
          >
            <i className={`fas ${submitting ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'} text-[11px]`} />
            <span>{submitting ? 'Submitting...' : 'Submit & Save Resume'}</span>
          </button>

          <button
            type="button"
            disabled={exportingFormat !== null}
            onClick={() => handleExport('docx')}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors ${
              isDark ? 'bg-[#120910] border-rose-900/45 text-emerald-300 hover:border-emerald-500/50 hover:bg-emerald-900/20' : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            <i className={`fas ${exportingFormat === 'docx' ? 'fa-spinner fa-spin' : 'fa-file-word'} text-[11px]`} />
            <span>{exportingFormat === 'docx' ? 'Generating...' : 'Download Word (.docx)'}</span>
          </button>

          <button
            type="button"
            disabled={exportingFormat !== null}
            onClick={() => handleExport('pdf')}
            className="interactive-press min-h-[40px] px-3.5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] active:scale-95 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-all shadow-sm"
          >
            <i className={`fas ${exportingFormat === 'pdf' ? 'fa-spinner fa-spin' : 'fa-file-pdf'} text-[11px]`} />
            <span>{exportingFormat === 'pdf' ? 'Generating...' : 'Download ATS PDF'}</span>
          </button>

          <button
            type="button"
            onClick={() => setCoverOpen((v) => !v)}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              coverOpen
                ? 'bg-[#E11D48] border-[#E11D48] text-white'
                : isDark ? 'bg-[#120910] border-rose-900/45 text-rose-200 hover:border-rose-500/50 hover:bg-rose-900/20' : 'bg-[#FFF5F7] border-rose-200 text-[#BE185D] hover:bg-rose-100'
            }`}
          >
            <i className="fas fa-envelope-open-text text-[11px]" />
            <span>Cover Letter</span>
          </button>

          <button
            type="button"
            onClick={handleClearAll}
            title="Reset all fields"
            className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              isDark ? 'bg-[#120910] border-rose-900/45 text-slate-300 hover:text-red-400 hover:border-red-500/40' : 'bg-white border-rose-200 text-[#5E3A4A] hover:text-red-600 hover:border-red-300'
            }`}
          >
            <i className="fas fa-rotate-left text-[11px]" />
            <span>Clear</span>
          </button>
        </div>

        {/* Dynamic Target Role + Starter Bar */}
        <div className={`p-3.5 rounded-xl border grid grid-cols-1 md:grid-cols-12 gap-3 items-end ${subtleBox}`}>
          <div className="md:col-span-4">
            <label className={`block text-[11px] font-bold uppercase mb-1 ${mutedStyle}`}>Target Industry</label>
            <select
              value={targetCategory}
              onChange={(e) => {
                const nextCat = e.target.value;
                setTargetCategory(nextCat);
                const nextRoles = Object.keys(roleCatalog[nextCat] || {});
                setTargetRole(nextRoles[0] || '');
              }}
              className={`w-full min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                isDark ? 'bg-[#170D14] border-rose-900/45 text-white' : 'bg-white border-rose-200 text-[#2E0F1D]'
              }`}
            >
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className={`block text-[11px] font-bold uppercase mb-1 ${mutedStyle}`}>Target Job Role</label>
            <select
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className={`w-full min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                isDark ? 'bg-[#170D14] border-rose-900/45 text-white' : 'bg-white border-rose-200 text-[#2E0F1D]'
              }`}
            >
              {roleOptions.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={starterLoading || !targetRole}
              onClick={handleLoadRoleStarter}
              className={`flex-1 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                isDark ? 'bg-rose-500/15 border-rose-500/35 text-rose-300 hover:bg-rose-500/25' : 'bg-rose-50 border-rose-200 text-[#BE185D] hover:bg-rose-100'
              }`}
            >
              <i className={`fas ${starterLoading ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} />
              <span>Load Role Starter</span>
            </button>
            <button
              type="button"
              onClick={() => setShowJdBox((v) => !v)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                showJdBox || jobDescription.trim()
                  ? 'bg-[#E11D48] border-[#E11D48] text-white'
                  : isDark ? 'bg-[#170D14] border-rose-900/45 text-slate-300' : 'bg-white border-rose-200 text-[#5E3A4A]'
              }`}
            >
              <i className="fas fa-crosshairs" />
              <span>Target JD</span>
            </button>
          </div>
        </div>

        {showJdBox && (
          <div className={`p-3.5 rounded-xl border space-y-2 ${subtleBox}`}>
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Paste Target Job Description (Optional) for Live Custom Keyword Matching</span>
              {jobDescription.trim() && (
                <button type="button" onClick={() => setJobDescription('')} className="text-[#E11D48] hover:underline">
                  Clear JD
                </button>
              )}
            </div>
            <textarea
              rows={3}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              placeholder="Paste job requirements here to extract real missing keywords into the ATS Audit..."
              className={`w-full rounded-xl border p-3 text-xs ${
                isDark ? 'bg-[#170D14] border-rose-900/45 text-white' : 'bg-white border-rose-200 text-[#2E0F1D]'
              }`}
            />
          </div>
        )}

        {/* Section Filter & Mobile Pane Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-dashed border-rose-200/40">
          <div className="flex flex-wrap gap-1.5 pt-1">
            {SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`min-h-[34px] px-3 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  activeSection === sec.id
                    ? 'bg-[#E11D48] border-[#E11D48] text-white shadow-sm'
                    : isDark
                    ? 'bg-[#120910] border-rose-900/45 text-slate-300 hover:border-rose-500/50 hover:text-rose-200'
                    : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A] hover:border-rose-300 hover:bg-rose-50'
                }`}
              >
                <i className={`${sec.icon} text-[10px]`} />
                <span>{sec.label}</span>
              </button>
            ))}
          </div>

          <div className="flex xl:hidden gap-1.5 shrink-0">
            {[
              { id: 'editor', label: 'Edit Form', icon: 'fas fa-pen' },
              { id: 'preview', label: `Preview (${atsScore}%)`, icon: 'fas fa-eye' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMobilePane(m.id)}
                className={`min-h-[34px] px-3 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition-all ${
                  mobilePane === m.id
                    ? 'bg-[#E11D48] border-[#E11D48] text-white shadow-sm'
                    : subtleBox
                }`}
              >
                <i className={`${m.icon} text-[10px]`} />
                <span>{m.label}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      {validationError && <Alert type="error" message={validationError} />}
      {submittedResult && (
        <section className={`p-4 sm:p-5 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
          isDark
            ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
            : 'bg-emerald-50 border-emerald-200 text-emerald-950'
        }`}>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-600 text-white">
                <i className="fas fa-circle-check" />
                Submitted &amp; Saved
              </span>
              <span className="text-xs font-extrabold">
                Resume ID #{submittedResult.resume_id}
              </span>
              <span className={`text-xs font-semibold ${isDark ? 'text-emerald-300/90' : 'text-emerald-800'}`}>
                • {submittedResult.name} ({submittedResult.email})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              <span>Role: <strong>{submittedResult.target_role || 'General'}</strong></span>
              <span>Template: <strong>{submittedResult.template || template}</strong></span>
              <span>Saved ATS Score: <strong className="text-emerald-500">{submittedResult.ats_score}%</strong></span>
              <span>Keywords: <strong>{submittedResult.keyword_match_score}%</strong></span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="min-h-[38px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <i className="fas fa-table-columns" />
              <span>View in Admin &amp; Submissions Panel</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('pdf', submittedResult.payloadSnapshot)}
              disabled={exportingFormat !== null}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <i className="fas fa-file-pdf" />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('docx', submittedResult.payloadSnapshot)}
              disabled={exportingFormat !== null}
              className={`min-h-[38px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                isDark ? 'border-emerald-500/35 text-emerald-200 hover:bg-emerald-900/40' : 'border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-100'
              }`}
            >
              <i className="fas fa-file-word" />
              <span>Word</span>
            </button>
            <button
              type="button"
              onClick={() => setSubmittedResult(null)}
              aria-label="Dismiss confirmation"
              className={`min-h-[38px] px-2.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                isDark ? 'border-emerald-500/30 text-emerald-300 hover:bg-emerald-900/40' : 'border-emerald-300 text-emerald-800 hover:bg-emerald-100'
              }`}
            >
              <i className="fas fa-xmark" />
            </button>
          </div>
        </section>
      )}
      {lastExport && (
        <div className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-xs font-semibold ${
          isDark ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
        }`}>
          <span className="inline-flex items-center gap-2">
            <i className="fas fa-circle-check" />
            Exported {lastExport.format}: <strong>{lastExport.filename}</strong> ({lastExport.timestamp})
          </span>
          <button
            type="button"
            onClick={() => handleExport(lastExport.format.toLowerCase(), lastExport.payloadSnapshot || null)}
            className="underline font-bold cursor-pointer"
          >
            Re-Download
          </button>
        </div>
      )}

      {/* SPLIT-PANE STUDIO: EDITOR LEFT (7 COLS) + LIVE ATS & A4 PAPER RIGHT (5 COLS) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT PANE: STRUCTURED EDITOR */}
        <div className={`xl:col-span-7 space-y-5 ${mobilePane === 'preview' ? 'hidden xl:block' : ''}`}>
          {/* Contact & Personal Info */}
          {showSec('personal') && (
            <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
              <h2 className={headingStyle}>
                <i className="fas fa-id-card text-[#E11D48]" />
                <span>Personal Info &amp; Contact Links</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                <TextField
                  label="Full Name"
                  value={personalInfo.full_name}
                  onChange={(val) => setPersonalInfo({ ...personalInfo, full_name: val })}
                  placeholder="Alex Rivera"
                  required
                />
                <TextField
                  label="Professional Headline"
                  value={personalInfo.headline}
                  onChange={(val) => setPersonalInfo({ ...personalInfo, headline: val })}
                  placeholder={targetRole || 'Full Stack Software Engineer'}
                />
                <TextField
                  label="Email"
                  type="email"
                  value={personalInfo.email}
                  onChange={(val) => setPersonalInfo({ ...personalInfo, email: val })}
                  placeholder="alex@example.com"
                  required
                />
                <TextField
                  label="Phone"
                  value={personalInfo.phone}
                  onChange={(val) => setPersonalInfo({ ...personalInfo, phone: val })}
                  placeholder="+1 (555) 234-5678"
                />
                <TextField
                  label="Location"
                  value={personalInfo.location}
                  onChange={(val) => setPersonalInfo({ ...personalInfo, location: val })}
                  placeholder="San Francisco, CA / Remote"
                />
                <TextField
                  label="LinkedIn URL"
                  value={personalInfo.linkedin}
                  onChange={(val) => setPersonalInfo({ ...personalInfo, linkedin: val })}
                  placeholder="https://linkedin.com/in/username"
                />
                <TextField
                  label="GitHub URL"
                  value={personalInfo.github}
                  onChange={(val) => setPersonalInfo({ ...personalInfo, github: val })}
                  placeholder="https://github.com/username"
                />
                <TextField
                  label="Portfolio Website"
                  value={personalInfo.portfolio}
                  onChange={(val) => setPersonalInfo({ ...personalInfo, portfolio: val })}
                  placeholder="https://portfolio.dev"
                />
              </div>
            </section>
          )}

          {/* Professional Summary */}
          {showSec('summary') && (
            <section className={`p-5 sm:p-6 rounded-2xl border space-y-3 ${cardBase}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className={headingStyle}>
                  <i className="fas fa-align-left text-[#E11D48]" />
                  <span>Professional Summary</span>
                </h2>
                <button
                  type="button"
                  disabled={summarizing}
                  onClick={handleAutoSummary}
                  className={`min-h-[36px] px-3 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    isDark ? 'bg-rose-500/15 border-rose-500/35 text-rose-300' : 'bg-rose-50 border-rose-200 text-[#BE185D]'
                  }`}
                >
                  <i className={`fas ${summarizing ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} />
                  <span>Draft Tailored Summary</span>
                </button>
              </div>
              <TextAreaField
                value={summary}
                onChange={setSummary}
                placeholder="Write 2-3 high-signal sentences summarizing your core engineering skills, experience, and measurable impact..."
                rows={4}
              />
            </section>
          )}

          {/* Work Experience */}
          {showSec('experience') && (
            <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className={headingStyle}>
                  <i className="fas fa-briefcase text-[#E11D48]" />
                  <span>Work Experience ({experience.length})</span>
                </h2>
                <button
                  type="button"
                  onClick={addExperience}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <i className="fas fa-plus" />
                  <span>Add Experience</span>
                </button>
              </div>

              {experience.length === 0 && (
                <div className={`p-5 rounded-xl border border-dashed text-center text-xs ${subtleBox} ${mutedStyle}`}>
                  No experience added yet. Click <strong>Add Experience</strong> or <strong>Load Role Starter</strong> above.
                </div>
              )}

              {experience.map((exp, idx) => (
                <Expander
                  key={idx}
                  title={`${exp.position || `Experience ${idx + 1}`}${exp.company ? ` @ ${exp.company}` : ''}`}
                  defaultOpen={true}
                >
                  <div className="space-y-3">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => setExperience((prev) => moveItem(prev, idx, -1))}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-bold disabled:opacity-40 ${subtleBox}`}
                        title="Move Up"
                      >
                        <i className="fas fa-arrow-up" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === experience.length - 1}
                        onClick={() => setExperience((prev) => moveItem(prev, idx, 1))}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-bold disabled:opacity-40 ${subtleBox}`}
                        title="Move Down"
                      >
                        <i className="fas fa-arrow-down" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <TextField
                        label="Job Title / Position"
                        value={exp.position}
                        onChange={(val) => updateExperience(idx, 'position', val)}
                        placeholder="Software Engineer"
                      />
                      <TextField
                        label="Company Name"
                        value={exp.company}
                        onChange={(val) => updateExperience(idx, 'company', val)}
                        placeholder="Apex Systems"
                      />
                      <TextField
                        label="Start Date"
                        value={exp.start_date}
                        onChange={(val) => updateExperience(idx, 'start_date', val)}
                        placeholder="Jan 2022"
                      />
                      <TextField
                        label="End Date"
                        value={exp.end_date}
                        onChange={(val) => updateExperience(idx, 'end_date', val)}
                        placeholder="Present"
                      />
                    </div>

                    <TextAreaField
                      label="Role Overview (optional)"
                      value={exp.description}
                      onChange={(val) => updateExperience(idx, 'description', val)}
                      placeholder="Brief scope of role..."
                      rows={2}
                    />

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className={labelStyle}>Key Responsibilities (one bullet per line)</span>
                        <button
                          type="button"
                          disabled={enhancingKey === `experience-${idx}-responsibilities`}
                          onClick={() => handleEnhanceBullets(idx, 'experience', 'responsibilities')}
                          className={`text-xs px-2.5 py-1 rounded-lg border font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                            isDark ? 'bg-rose-500/15 border-rose-500/35 text-rose-300' : 'bg-rose-50 border-rose-200 text-[#BE185D]'
                          }`}
                        >
                          <i className={`fas ${enhancingKey === `experience-${idx}-responsibilities` ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} />
                          <span>ATS Polish All</span>
                        </button>
                      </div>
                      <TextAreaField
                        value={exp.responsibilities}
                        onChange={(val) => updateExperience(idx, 'responsibilities', val)}
                        placeholder="Built REST APIs using Django and PostgreSQL..."
                        rows={3}
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className={labelStyle}>Quantified Achievements (one per line)</span>
                        <button
                          type="button"
                          disabled={enhancingKey === `experience-${idx}-achievements`}
                          onClick={() => handleEnhanceBullets(idx, 'experience', 'achievements')}
                          className={`text-xs px-2.5 py-1 rounded-lg border font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                            isDark ? 'bg-rose-500/15 border-rose-500/35 text-rose-300' : 'bg-rose-50 border-rose-200 text-[#BE185D]'
                          }`}
                        >
                          <i className={`fas ${enhancingKey === `experience-${idx}-achievements` ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} />
                          <span>ATS Polish All</span>
                        </button>
                      </div>
                      <TextAreaField
                        value={exp.achievements}
                        onChange={(val) => updateExperience(idx, 'achievements', val)}
                        placeholder="Reduced API p95 latency by 38% across 50k daily requests"
                        rows={2}
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeExperience(idx)}
                        className="px-3 py-1.5 rounded-xl border border-red-500/30 text-red-500 hover:bg-red-500/10 text-xs font-bold cursor-pointer"
                      >
                        Remove Experience
                      </button>
                    </div>
                  </div>
                </Expander>
              ))}
            </section>
          )}

          {/* Projects */}
          {showSec('projects') && (
            <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className={headingStyle}>
                  <i className="fas fa-code-branch text-[#E11D48]" />
                  <span>Projects ({projects.length})</span>
                </h2>
                <button
                  type="button"
                  onClick={addProject}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <i className="fas fa-plus" />
                  <span>Add Project</span>
                </button>
              </div>

              {projects.map((proj, idx) => (
                <Expander key={idx} title={proj.name || `Project ${idx + 1}`} defaultOpen={true}>
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <TextField
                        label="Project Name"
                        value={proj.name}
                        onChange={(val) => updateProject(idx, 'name', val)}
                        placeholder="Smart AI Resume Analyzer"
                      />
                      <TextField
                        label="Technologies Used"
                        value={proj.technologies}
                        onChange={(val) => updateProject(idx, 'technologies', val)}
                        placeholder="React, Django, PostgreSQL, Docker"
                      />
                    </div>
                    <TextField
                      label="Repository / Live Link"
                      value={proj.link}
                      onChange={(val) => updateProject(idx, 'link', val)}
                      placeholder="https://github.com/..."
                    />
                    <TextAreaField
                      label="Project Overview"
                      value={proj.description}
                      onChange={(val) => updateProject(idx, 'description', val)}
                      placeholder="Brief goal and architecture..."
                      rows={2}
                    />
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className={labelStyle}>Key Implementation &amp; Impact Bullets</span>
                        <button
                          type="button"
                          disabled={enhancingKey === `project-${idx}-responsibilities`}
                          onClick={() => handleEnhanceBullets(idx, 'project', 'responsibilities')}
                          className={`text-xs px-2.5 py-1 rounded-lg border font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                            isDark ? 'bg-rose-500/15 border-rose-500/35 text-rose-300' : 'bg-rose-50 border-rose-200 text-[#BE185D]'
                          }`}
                        >
                          <i className={`fas ${enhancingKey === `project-${idx}-responsibilities` ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'}`} />
                          <span>ATS Polish All</span>
                        </button>
                      </div>
                      <TextAreaField
                        value={proj.responsibilities}
                        onChange={(val) => updateProject(idx, 'responsibilities', val)}
                        placeholder="Designed automated test pipeline..."
                        rows={3}
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeProject(idx)}
                        className="px-3 py-1.5 rounded-xl border border-red-500/30 text-red-500 hover:bg-red-500/10 text-xs font-bold cursor-pointer"
                      >
                        Remove Project
                      </button>
                    </div>
                  </div>
                </Expander>
              ))}
            </section>
          )}

          {/* Education */}
          {showSec('education') && (
            <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className={headingStyle}>
                  <i className="fas fa-graduation-cap text-[#E11D48]" />
                  <span>Education ({education.length})</span>
                </h2>
                <button
                  type="button"
                  onClick={addEducation}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <i className="fas fa-plus" />
                  <span>Add Education</span>
                </button>
              </div>

              {education.map((edu, idx) => (
                <Expander key={idx} title={edu.school || `Education ${idx + 1}`} defaultOpen={true}>
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                      <TextField
                        label="School / University"
                        value={edu.school}
                        onChange={(val) => updateEducation(idx, 'school', val)}
                        placeholder="National Institute of Technology"
                      />
                      <TextField
                        label="Degree"
                        value={edu.degree}
                        onChange={(val) => updateEducation(idx, 'degree', val)}
                        placeholder="Bachelor of Technology"
                      />
                      <TextField
                        label="Field of Study"
                        value={edu.field}
                        onChange={(val) => updateEducation(idx, 'field', val)}
                        placeholder="Computer Science"
                      />
                      <TextField
                        label="Graduation Date"
                        value={edu.graduation_date}
                        onChange={(val) => updateEducation(idx, 'graduation_date', val)}
                        placeholder="May 2024"
                      />
                    </div>
                    <TextField
                      label="GPA / Score (optional)"
                      value={edu.gpa}
                      onChange={(val) => updateEducation(idx, 'gpa', val)}
                      placeholder="3.85 / 4.0"
                    />
                    <TextAreaField
                      label="Honors & Coursework (one per line)"
                      value={edu.achievements}
                      onChange={(val) => updateEducation(idx, 'achievements', val)}
                      placeholder="Data Structures, Distributed Systems, Machine Learning"
                      rows={2}
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeEducation(idx)}
                        className="px-3 py-1.5 rounded-xl border border-red-500/30 text-red-500 hover:bg-red-500/10 text-xs font-bold cursor-pointer"
                      >
                        Remove Education
                      </button>
                    </div>
                  </div>
                </Expander>
              ))}
            </section>
          )}

          {/* Skills & Certifications */}
          {showSec('skills') && (
            <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 ${cardBase}`}>
              <h2 className={headingStyle}>
                <i className="fas fa-sliders text-[#E11D48]" />
                <span>Skills &amp; Certifications</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
                <TextAreaField
                  label="Technical Skills (one per line)"
                  value={skills.technical}
                  onChange={(val) => setSkills({ ...skills, technical: val })}
                  placeholder="Python&#10;Django&#10;React&#10;PostgreSQL"
                  rows={4}
                />
                <TextAreaField
                  label="Tools & Platforms (one per line)"
                  value={skills.tools}
                  onChange={(val) => setSkills({ ...skills, tools: val })}
                  placeholder="Git&#10;Docker&#10;Linux"
                  rows={4}
                />
                <TextAreaField
                  label="Soft Skills (one per line)"
                  value={skills.soft}
                  onChange={(val) => setSkills({ ...skills, soft: val })}
                  placeholder="Communication&#10;Problem Solving&#10;Leadership"
                  rows={3}
                />
                <TextAreaField
                  label="Languages (one per line)"
                  value={skills.languages}
                  onChange={(val) => setSkills({ ...skills, languages: val })}
                  placeholder="English (Fluent)&#10;Hindi (Native)"
                  rows={3}
                />
              </div>
              <TextAreaField
                label="Certifications & Awards (one per line)"
                value={certifications}
                onChange={setCertifications}
                placeholder="AWS Certified Developer Associate&#10;Meta Frontend Developer Certificate"
                rows={2}
              />
            </section>
          )}

          {/* Tailored Cover Letter Studio Drawer */}
          {coverOpen && (
            <section className={`p-5 sm:p-6 rounded-2xl border space-y-4 animate-fade-in ${cardBase}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className={headingStyle}>
                    <i className="fas fa-envelope-open-text text-[#E11D48]" />
                    <span>Tailored 1-Page Cover Letter Generator</span>
                  </h2>
                  <p className={`text-xs ${mutedStyle}`}>
                    Aligns your matched skills and impact bullets cleanly to a company and target role, with optional PII masking.
                  </p>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={coverMaskPii}
                    onChange={(e) => setCoverMaskPii(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600"
                  />
                  <span>Mask PII Before AI</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <TextField
                  label="Company Name"
                  value={companyName}
                  onChange={setCompanyName}
                  placeholder="e.g., Stripe, Razorpay, Infosys"
                />
                <div>
                  <label className={`block font-bold mb-1 ${labelStyle}`}>Letter Tone</label>
                  <select
                    value={coverTone}
                    onChange={(e) => setCoverTone(e.target.value)}
                    className={`w-full min-h-[42px] px-3 py-2 rounded-xl border font-semibold ${
                      isDark ? 'bg-[#120910] border-rose-900/45 text-white' : 'bg-[#FFFDFD] border-rose-200 text-[#2E0F1D]'
                    }`}
                  >
                    <option value="professional">Executive Professional</option>
                    <option value="enthusiastic">Enthusiastic Builder</option>
                    <option value="concise">Direct &amp; Concise</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    disabled={coverLoading}
                    onClick={handleGenerateCoverLetter}
                    className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white font-bold cursor-pointer disabled:opacity-60"
                  >
                    <i className={`fas ${coverLoading ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'} mr-1.5`} />
                    <span>{coverLoading ? 'Drafting...' : 'Generate Cover Letter'}</span>
                  </button>
                </div>
              </div>

              {coverLetter && (
                <div className="space-y-3">
                  <textarea
                    rows={10}
                    value={coverLetter}
                    onChange={(e) => setCoverLetter(e.target.value)}
                    className={`w-full rounded-xl border p-3.5 text-xs sm:text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#E11D48]/50 ${
                      isDark ? 'bg-[#120910] border-rose-900/45 text-white' : 'bg-[#FFFDFD] border-rose-200 text-[#2E0F1D]'
                    }`}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(coverLetter);
                        showSuccess('Copied cover letter to clipboard.');
                      }}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${subtleBox}`}
                    >
                      <i className="fas fa-copy mr-1.5" /> Copy Text
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(coverExporting)}
                      onClick={() => handleExportCoverLetter('docx')}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                        isDark ? 'bg-[#120910] border-emerald-500/40 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      }`}
                    >
                      <i className="fas fa-file-word mr-1.5" /> {coverExporting === 'docx' ? 'Exporting...' : 'Download DOCX'}
                    </button>
                    <button
                      type="button"
                      disabled={Boolean(coverExporting)}
                      onClick={() => handleExportCoverLetter('pdf')}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-[#E11D48] hover:bg-[#BE185D] text-white text-xs font-bold cursor-pointer"
                    >
                      <i className="fas fa-file-pdf mr-1.5" /> {coverExporting === 'pdf' ? 'Exporting...' : 'Download PDF'}
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Bottom Form Submit & Version Snapshot Card */}
          <section className={`p-5 sm:p-6 rounded-2xl border ${cardBase}`}>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2 min-w-0 flex-1">
                <h2 className="text-base font-extrabold flex items-center gap-2">
                  <i className="fas fa-paper-plane text-emerald-500" />
                  <span>Save Version Snapshot &amp; Track Progress</span>
                </h2>
                <p className={`text-xs leading-relaxed ${mutedStyle}`}>
                  Submitting stores your profile, template <strong>{template}</strong>, and live ATS score&nbsp;
                  <span className={atsTone}>{atsScore}%</span> for side-by-side Version Compare in Dashboard.
                </p>
                <div className="max-w-sm">
                  <input
                    type="text"
                    value={versionLabel}
                    onChange={(e) => setVersionLabel(e.target.value)}
                    placeholder="Version tag (e.g. v2 Google Backend, ATS Tuned)"
                    className={`w-full min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                      isDark ? 'bg-[#120910] border-rose-900/45 text-white' : 'bg-[#FFFDFD] border-rose-200 text-[#2E0F1D]'
                    }`}
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmitResume}
                  className="interactive-press min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-sm transition-all"
                >
                  <i className={`fas ${submitting ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-up'}`} />
                  <span>{submitting ? 'Submitting Resume...' : 'Submit & Save Version'}</span>
                </button>
                {submittedResult && (
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard')}
                    className={`min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      isDark ? 'border-rose-900/55 text-emerald-300 hover:bg-[#2C1826]' : 'border-emerald-300 text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
                    }`}
                  >
                    <i className="fas fa-arrow-up-right-from-square" />
                    <span>Open Version Compare in Dashboard</span>
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT PANE: STICKY LIVE ATS SCORE HUD + LIVE A4 PAPER PREVIEW */}
        <aside className={`xl:col-span-5 xl:sticky xl:top-5 space-y-4 ${mobilePane === 'editor' ? 'hidden xl:block' : ''}`}>
          {/* Live ATS Readiness Audit Card */}
          <div className={`p-4 sm:p-5 rounded-2xl border space-y-3.5 ${cardBase}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold flex items-center gap-2">
                  <i className="fas fa-shield-halved text-[#E11D48] shrink-0" />
                  <span>Live ATS Compatibility Audit</span>
                </h2>
                <p className={`text-[11px] mt-0.5 ${mutedStyle}`}>
                  {targetRole ? `Evaluated for ${targetRole}` : 'Real-time parser & keyword readiness'}
                </p>
              </div>
              <div className="text-right shrink-0">
                <div className={`text-3xl font-black tabular-nums leading-none ${atsTone}`}>
                  {atsAudit ? `${atsScore}%` : '--'}
                </div>
                <div className={`text-[10px] font-bold uppercase mt-1 ${mutedStyle}`}>
                  {auditLoading ? (
                    <span className="inline-flex items-center gap-1"><i className="fas fa-spinner fa-spin" /> Updating...</span>
                  ) : atsAudit?.length_status || 'ATS Score'}
                </div>
              </div>
            </div>

            {/* Baseline vs Current Delta */}
            {baselineAtsScore !== null && atsAudit && (
              <div className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 ${
                atsScore - baselineAtsScore >= 0
                  ? isDark ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : isDark ? 'bg-amber-500/15 border-amber-500/35 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}>
                <span className="inline-flex items-center gap-1.5">
                  <i className={`fas ${atsScore - baselineAtsScore >= 0 ? 'fa-arrow-trend-up text-emerald-500' : 'fa-arrow-trend-down text-amber-500'}`} />
                  Before vs After Scan
                </span>
                <span className="tabular-nums font-black">
                  {baselineAtsScore}% → {atsScore}%&nbsp;
                  <span className={atsScore - baselineAtsScore >= 0 ? 'text-emerald-500' : 'text-amber-500'}>
                    ({atsScore - baselineAtsScore >= 0 ? '+' : ''}{(atsScore - baselineAtsScore).toFixed(1)} pts)
                  </span>
                </span>
              </div>
            )}

            {atsAudit && (
              <>
                {/* Score Breakdown Grid */}
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className={`p-2.5 rounded-xl border ${subtleBox}`}>
                    <div className={`text-[10px] font-bold uppercase mb-1 ${mutedStyle}`}>Keywords</div>
                    <div className="font-black tabular-nums text-[#E11D48] text-sm">{atsAudit.keyword_match_score}%</div>
                  </div>
                  <div className={`p-2.5 rounded-xl border ${subtleBox}`}>
                    <div className={`text-[10px] font-bold uppercase mb-1 ${mutedStyle}`}>Action / Metrics</div>
                    <div className="font-black tabular-nums text-emerald-500 text-sm">
                      {atsAudit.quantified_count}/{atsAudit.bullets_total}
                    </div>
                  </div>
                  <div className={`p-2.5 rounded-xl border ${subtleBox}`}>
                    <div className={`text-[10px] font-bold uppercase mb-1 ${mutedStyle}`}>Words</div>
                    <div className="font-black tabular-nums text-sm">{atsAudit.word_count}</div>
                  </div>
                </div>

                {/* Clickable Missing Keywords (Merged Scan Gaps + Live Audit) */}
                {(scanMissingSkills.length > 0 || atsAudit.missing_keywords?.length > 0) && (() => {
                  const merged = [...new Set([...scanMissingSkills, ...(atsAudit.missing_keywords || [])])];
                  const shown = merged.slice(0, 12);
                  return (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className={`text-[11px] font-bold uppercase ${mutedStyle}`}>
                          <i className="fas fa-circle-exclamation text-amber-500 mr-1" />
                          Missing Role Keywords ({merged.length}):
                        </div>
                        {merged.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(merged.join('\n')).then(
                                () => showSuccess('All missing keywords copied to clipboard.'),
                                () => showError('Failed to copy keywords.')
                              );
                            }}
                            className={`text-[10px] font-bold inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border transition-colors ${
                              isDark ? 'border-amber-500/30 text-amber-400 hover:bg-amber-500/10' : 'border-amber-200 text-amber-700 hover:bg-amber-50'
                            }`}
                          >
                            <i className="fas fa-copy text-[9px]" />
                            Copy All
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {shown.map((kw) => (
                          <button
                            key={kw}
                            type="button"
                            onClick={() => handleAddMissingSkill(kw)}
                            title={`Click to add "${kw}" to Technical Skills`}
                            className={`px-2 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-all hover:scale-105 ${
                              isDark
                                ? 'bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20'
                                : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                            }`}
                          >
                            <i className="fas fa-plus text-[9px]" />
                            <span>{kw}</span>
                          </button>
                        ))}
                        {merged.length > 12 && (
                          <span className={`px-2 py-1 text-[10px] font-semibold ${mutedStyle}`}>
                            +{merged.length - 12} more
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })()}

                {/* Suggestions */}
                {atsAudit.suggestions?.length > 0 && (
                  <div className={`p-3 rounded-xl border text-[11px] space-y-1.5 ${subtleBox}`}>
                    <div className={`text-[10px] font-bold uppercase mb-1 ${mutedStyle}`}>
                      <i className="fas fa-lightbulb text-amber-500 mr-1" />
                      Tips to Improve Score:
                    </div>
                    {atsAudit.suggestions.slice(0, 3).map((tip, i) => (
                      <div key={i} className={`flex items-start gap-1.5 ${mutedStyle}`}>
                        <i className="fas fa-circle-info text-[#E11D48] mt-0.5 shrink-0 text-[10px]" />
                        <span>{tip}</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Template Selector + Live A4 Paper Preview */}
          <div className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${cardBase}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wide text-[#E11D48]">
                Template Style ({template})
              </span>
              <span className={`text-[11px] font-semibold ${mutedStyle}`}>
                Single-Column Vector Layout
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {TEMPLATE_OPTIONS.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setTemplate(tpl.id)}
                  title={tpl.tag}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                    template === tpl.id
                      ? 'bg-[#E11D48] border-[#E11D48] text-white'
                      : isDark ? 'bg-[#120910] border-rose-900/45 text-slate-300' : 'bg-[#FFF5F7] border-rose-200 text-[#5E3A4A]'
                  }`}
                >
                  {tpl.id}
                </button>
              ))}
            </div>

            <div className="max-h-[68vh] overflow-y-auto pr-1 rounded-xl">
              <ResumePreviewSheet
                template={template}
                personalInfo={personalInfo}
                targetRole={targetRole}
                summary={summary}
                experience={experience}
                projects={projects}
                education={education}
                skills={skills}
                certifications={certifications}
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
