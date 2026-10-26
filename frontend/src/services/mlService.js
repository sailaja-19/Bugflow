import api from './api';

export const mlService = {
  getStatus: async () => {
    const res = await api.get('/ml/status');
    return res.data;
  },

  getMetrics: async () => {
    const res = await api.get('/ml/metrics');
    return res.data;
  },

  getAnalytics: async () => {
    const res = await api.get('/ml/analytics');
    return res.data;
  },

  predict: async (predictionInput) => {
    const res = await api.post('/ml/predict', predictionInput);
    return res.data;
  },
};
