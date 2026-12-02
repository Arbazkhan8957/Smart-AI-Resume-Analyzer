import { API_ENDPOINTS } from './endpoints';

// Reusable fetch wrapper with credentials & CSRF token handling
function getCookie(name) {
  let cookieValue = null;
  if (document.cookie && document.cookie !== '') {
    const cookies = document.cookie.split(';');
    for (let i = 0; i < cookies.length; i++) {
      const cookie = cookies[i].trim();
      if (cookie.substring(0, name.length + 1) === (name + '=')) {
        cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
        break;
      }
    }
  }
  return cookieValue;
}

export async function apiClient(endpoint, options = {}) {
  const { body, headers = {}, ...customConfig } = options;
  const csrfToken = getCookie('csrftoken');

  const config = {
    method: body ? 'POST' : 'GET',
    credentials: 'include',
    ...customConfig,
    headers: {
      ...headers,
    },
  };

  if (csrfToken && ['POST', 'PUT', 'DELETE', 'PATCH'].includes(config.method.toUpperCase())) {
    config.headers['X-CSRFToken'] = csrfToken;
  }

  if (body) {
    if (body instanceof FormData) {
      config.body = body;
    } else {
      config.headers['Content-Type'] = 'application/json';
      config.body = JSON.stringify(body);
    }
  }

  const response = await fetch(endpoint, config);

  if (!response.ok) {
    let errorData;
    try {
      errorData = await response.json();
    } catch {
      errorData = { error: response.statusText || 'An unexpected error occurred' };
    }
    const error = new Error(errorData.error || errorData.detail || 'Request failed');
    error.status = response.status;
    error.data = errorData;
    throw error;
  }

  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    return await response.json();
  }
  return response;
}

export async function get(endpoint, options = {}) {
  return await apiClient(endpoint, { ...options, method: 'GET' });
}

export async function post(endpoint, body, options = {}) {
  return await apiClient(endpoint, { ...options, method: 'POST', body });
}

export async function getBlob(endpoint, options = {}) {
  const response = await apiClient(endpoint, { ...options, method: 'GET' });
  if (response instanceof Response) {
    return await response.blob();
  }
  return response;
}

export const endpoints = {
  ...API_ENDPOINTS,
  builderSubmit: API_ENDPOINTS.BUILDER_SUBMIT,
  dashboardOverview: API_ENDPOINTS.DASHBOARD_OVERVIEW,
  dashboardMetrics: API_ENDPOINTS.DASHBOARD_METRICS,
  dashboardCharts: API_ENDPOINTS.DASHBOARD_CHARTS,
  dashboardInsights: API_ENDPOINTS.DASHBOARD_INSIGHTS,
  dashboardFilters: API_ENDPOINTS.DASHBOARD_FILTERS,
  dashboardResumes: API_ENDPOINTS.DASHBOARD_RESUMES,
  dashboardResumeDetail: API_ENDPOINTS.DASHBOARD_RESUME_DETAIL,
  dashboardFeedbackDetail: API_ENDPOINTS.DASHBOARD_FEEDBACK_DETAIL,
  dashboardExport: API_ENDPOINTS.DASHBOARD_EXPORT,
  dashboardExportFiltered: `${API_ENDPOINTS.DASHBOARD_EXPORT}filtered/`,
  aiStatsReset: API_ENDPOINTS.AI_STATS_RESET,
  flRuns: API_ENDPOINTS.FL_RUNS,
  flPredict: API_ENDPOINTS.FL_PREDICT,
  profileScore: API_ENDPOINTS.PROFILE_SCORE,
  jobsRecommend: API_ENDPOINTS.JOBS_RECOMMEND,
  adminLogs: API_ENDPOINTS.ADMIN_LOGS,
  adminLogsExport: API_ENDPOINTS.ADMIN_LOGS_EXPORT,
  jobHub: API_ENDPOINTS.JOBS_HUB,
  jobJdFit: API_ENDPOINTS.JOBS_JD_FIT,
  jobInsights: API_ENDPOINTS.JOB_INSIGHTS,
  jobSuggestions: API_ENDPOINTS.JOB_SUGGESTIONS,
  jobLocations: API_ENDPOINTS.LOCATION_SUGGESTIONS,
  jobFilters: API_ENDPOINTS.JOB_FILTERS,
  jobPortalSearch: API_ENDPOINTS.JOB_PORTAL_SEARCH,
  jobLinkedInStart: API_ENDPOINTS.LINKEDIN_START,
  jobLinkedInSearch: API_ENDPOINTS.LINKEDIN_START,
  jobLinkedInStatus: API_ENDPOINTS.LINKEDIN_STATUS,
  jobLinkedInTask: '/api/jobs/linkedin/',
  companies: API_ENDPOINTS.COMPANIES,
  feedbackSubmit: API_ENDPOINTS.FEEDBACK_SUBMIT,
  feedbackStats: API_ENDPOINTS.FEEDBACK_STATS,
  builderGenerate: API_ENDPOINTS.BUILDER_GENERATE,
};
