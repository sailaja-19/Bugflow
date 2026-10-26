import api from './api';

export const healthService = {
  getAppHealth: async () => {
    const res = await api.get('/health');
    return res.data;
  },
  getDatabaseHealth: async () => {
    const res = await api.get('/health/database');
    return res.data;
  },
};
