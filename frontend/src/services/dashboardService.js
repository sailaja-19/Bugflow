import api from './api';

export const dashboardService = {
  getStats: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.projectId && params.projectId !== 'ALL' && params.projectId !== 'all') {
      query.append('projectId', params.projectId);
    }
    const queryString = query.toString() ? `?${query.toString()}` : '';
    const res = await api.get(`/dashboard/stats${queryString}`);
    return res.data;
  },
  getRecentIssues: async () => {
    const res = await api.get('/dashboard/recent-issues');
    return res.data;
  },
  getNotifications: async () => {
    const res = await api.get('/notifications');
    return res.data;
  },
};
