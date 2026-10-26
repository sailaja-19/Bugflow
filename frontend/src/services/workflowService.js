import api from './api';

export const workflowService = {
  getAll: async () => {
    const res = await api.get('/workflow-states');
    return res.data;
  },
  create: async (data) => {
    const res = await api.post('/workflow-states', data);
    return res.data;
  },
  delete: async (id) => {
    const res = await api.delete(`/workflow-states/${id}`);
    return res.data;
  },
};
