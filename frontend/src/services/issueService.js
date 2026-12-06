import api from './api';

export const issueService = {
  getAll: async (params) => {
    const res = await api.get('/issues', { params });
    return res.data;
  },
  getPaginated: async (params = {}) => {
    const res = await api.get('/issues', { params: { ...params, paginated: 1 } });
    return res.data;
  },
  getById: async (id) => {
    const res = await api.get(`/issues/${id}`);
    return res.data;
  },
  getByKey: async (issueKey) => {
    const res = await api.get(`/issues/key/${issueKey}`);
    return res.data;
  },
  create: async (data) => {
    const res = await api.post('/issues', data);
    return res.data;
  },
  update: async (id, data) => {
    const res = await api.put(`/issues/${id}`, data);
    return res.data;
  },
  delete: async (id) => {
    const res = await api.delete(`/issues/${id}`);
    return res.data;
  },
  updateStatus: async (id, status, resolutionNotes = null, autoTransition = true) => {
    const payload = { status, autoTransition };
    if (resolutionNotes) payload.resolutionNotes = resolutionNotes;
    const res = await api.patch(`/issues/${id}/status`, payload);
    return res.data;
  },
  assignDeveloper: async (id, developerId) => {
    const res = await api.patch(`/issues/${id}/assign`, { developerId });
    return res.data;
  },
  getPriorityAdvice: async (data) => {
    const res = await api.post('/issues/priority-advisor', data);
    return res.data;
  },
  getProjectIssues: async (projectId) => {
    const res = await api.get(`/projects/${projectId}/issues`);
    return res.data;
  },
};
