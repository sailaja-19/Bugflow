// Central API configuration for BugFlow
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';


export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: `${API_BASE_URL}/auth/login`,
    REGISTER: `${API_BASE_URL}/auth/register`,
    ME: `${API_BASE_URL}/auth/me`,
  },
  USERS: `${API_BASE_URL}/users`,
  PROJECTS: `${API_BASE_URL}/projects`,
  ISSUES: `${API_BASE_URL}/issues`,
  WORKFLOW_STATES: `${API_BASE_URL}/workflow-states`,
  DASHBOARD: {
    STATS: `${API_BASE_URL}/dashboard/stats`,
    RECENT_ISSUES: `${API_BASE_URL}/dashboard/recent-issues`,
  },
  HEALTH: {
    APP: `${API_BASE_URL}/health`,
    DATABASE: `${API_BASE_URL}/health/database`,
  },
};
