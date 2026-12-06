import api from './api';

const buildProjectQuery = (arg) => {
  const pid = arg && typeof arg === 'object' ? arg.projectId : arg;
  if (!pid || pid === 'ALL' || pid === 'all') return '';
  return `?projectId=${encodeURIComponent(pid)}`;
};

export const analyticsService = {
  getQualityAnalytics: async (projectOrParams = null) => {
    const res = await api.get(`/analytics/quality${buildProjectQuery(projectOrParams)}`);
    return res.data;
  },

  getProductivityAnalytics: async (projectOrParams = null) => {
    const res = await api.get(`/analytics/productivity${buildProjectQuery(projectOrParams)}`);
    return res.data;
  },

  getReportSummary: async (projectOrParams = null) => {
    const res = await api.get(`/reports/summary${buildProjectQuery(projectOrParams)}`);
    return res.data;
  },
};
