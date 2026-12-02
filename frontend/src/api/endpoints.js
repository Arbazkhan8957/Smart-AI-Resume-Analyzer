export const API_ENDPOINTS = {
  // Health & Diagnostics
  HEALTH: '/api/health/',

  // Authentication & Session
  CSRF: '/api/auth/csrf/',
  AUTH_LOGIN: '/api/auth/login/',
  AUTH_LOGOUT: '/api/auth/logout/',
  AUTH_ME: '/api/auth/me/',
  AUTH_REGISTER: '/api/auth/register/',
  AUTH_FORGOT_PASSWORD: '/api/auth/forgot-password/',
  AUTH_VERIFY_RESET_CODE: '/api/auth/verify-code/',
  AUTH_RESET_PASSWORD: '/api/auth/reset-password/',

  // Roles & Courses
  JOB_ROLES: '/api/job-roles/',
  COURSES: '/api/courses/',

  // Resume Analyzers
  RESUME_ANALYZE: '/api/resume/analyze/',
  RESUME_BATCH_RANK: '/api/resume/batch-rank/',
  RESUME_GITHUB_VERIFY: '/api/resume/github-verify/',
  AI_ANALYZE: '/api/ai/analyze/',
  AI_DOWNLOAD_PDF: '/api/ai/download-pdf/',
  AI_STATS: '/api/ai/stats/',
  AI_STATS_RESET: '/api/ai/stats/reset/',

  // Resume Builder
  BUILDER_GENERATE: '/api/builder/generate/',
  BUILDER_SUBMIT: '/api/builder/submit/',
  BUILDER_ATS_AUDIT: '/api/builder/ats-audit/',
  BUILDER_STARTER: '/api/builder/starter/',
  BUILDER_ENHANCE: '/api/builder/enhance/',
  BUILDER_COVER_LETTER: '/api/builder/cover-letter/',
  BUILDER_COVER_LETTER_EXPORT: '/api/builder/cover-letter/export/',

  // Dashboard & Admin
  DASHBOARD_OVERVIEW: '/api/dashboard/overview/',
  DASHBOARD_METRICS: '/api/dashboard/metrics/',
  DASHBOARD_CHARTS: '/api/dashboard/charts/',
  DASHBOARD_INSIGHTS: '/api/dashboard/insights/',
  DASHBOARD_FILTERS: '/api/dashboard/filters/',
  DASHBOARD_RESUMES: '/api/dashboard/resumes/',
  DASHBOARD_RESUMES_COMPARE: '/api/dashboard/resumes/compare/',
  DASHBOARD_RESUME_DETAIL: (id) => `/api/dashboard/resumes/${id}/`,
  DASHBOARD_FEEDBACK_DETAIL: (id) => `/api/dashboard/feedback/${id}/`,
  DASHBOARD_EXPORT: '/api/dashboard/export/',
  ADMIN_LOGS: '/api/admin-logs/',
  ADMIN_LOGS_EXPORT: '/api/admin-logs/export/',

  // Job Search & Companies
  JOBS_HUB: '/api/jobs/hub/',
  JOBS_LIVE_FEED: '/api/jobs/live-feed/',
  JOBS_JD_FIT: '/api/jobs/jd-fit/',
  JOBS_APPLICATIONS: '/api/jobs/applications/',
  JOBS_APPLICATION_DETAIL: (id) => `/api/jobs/applications/${id}/`,
  JOB_SUGGESTIONS: '/api/jobs/suggestions/',
  LOCATION_SUGGESTIONS: '/api/jobs/locations/',
  JOB_FILTERS: '/api/jobs/filters/',
  JOB_INSIGHTS: '/api/jobs/insights/',
  JOB_PORTAL_SEARCH: '/api/jobs/portal-search/',
  LINKEDIN_START: '/api/jobs/linkedin/',
  LINKEDIN_STATUS: (taskId) => `/api/jobs/linkedin/${taskId}/`,
  COMPANIES: '/api/companies/',

  // Feedback
  FEEDBACK_SUBMIT: '/api/feedback/',
  FEEDBACK_STATS: '/api/feedback/stats/',

  // Profile Score
  PROFILE_SCORE: '/api/profile-score/',

  // Career Acceleration Suite
  CAREER_GAP_ANALYSIS: '/api/career/gap-analysis/',
  CAREER_CODING_FUNDAMENTALS: '/api/career/coding-fundamentals/',
  CAREER_INTERVIEW_PREP: '/api/career/interview-prep/',
  CAREER_INTERVIEW_EVALUATE: '/api/career/interview-evaluate/',
  CAREER_INTERVIEW_CHAT: '/api/career/interview-chat/',
  CAREER_ACTIVITY: '/api/career/activity/',

  // SkillMatch-FL & Job Recommendation
  FL_RUNS: '/api/fl/runs/',
  FL_RUN_DETAIL: (id) => `/api/fl/runs/${id}/`,
  FL_PREDICT: '/api/fl/predict/',
  FL_SIMULATE: '/api/fl/simulate/',
  FL_RESEARCH_CONTEXT: '/api/fl/research-context/',
  FL_DATASET: '/api/fl/dataset/',
  FL_SAMPLE_RESUME: '/api/fl/sample-resume/',
  FL_PRIVACY_AUDIT: '/api/fl/privacy-audit/',
  FL_VIVA_ASK: '/api/fl/viva-ask/',
  FL_TRAIN: '/api/fl/train/',
  FL_RETRAIN_RESUMES: '/api/fl/retrain-resumes/',
  JOBS_RECOMMEND: '/api/jobs/recommend/',
};

