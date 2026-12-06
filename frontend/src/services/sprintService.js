import api from './api';

export const sprintService = {
  getAll: async (projectId = null, status = null) => {
    let url = '/sprints';
    const params = new URLSearchParams();
    if (projectId && projectId !== 'ALL') params.append('projectId', projectId);
    if (status && status !== 'ALL') params.append('status', status);
    if (params.toString()) url += `?${params.toString()}`;
    const res = await api.get(url);
    return res.data;
  },

  getById: async (id) => {
    const res = await api.get(`/sprints/${id}`);
    return res.data;
  },

  create: async (sprintData) => {
    const res = await api.post('/sprints', sprintData);
    return res.data;
  },

  update: async (id, sprintData) => {
    const res = await api.put(`/sprints/${id}`, sprintData);
    return res.data;
  },

  updateStatus: async (id, status) => {
    const res = await api.patch(`/sprints/${id}/status`, { status });
    return res.data;
  },

  delete: async (id) => {
    const res = await api.delete(`/sprints/${id}`);
    return res.data;
  },

  getBoard: async (sprintId) => {
    const res = await api.get(`/sprints/${sprintId}/board`);
    return res.data;
  },

  assignIssue: async (sprintId, issueId) => {
    const res = await api.post(`/sprints/${sprintId}/assign-issue`, { issueId });
    return res.data;
  },

  removeIssue: async (sprintId, issueId) => {
    const res = await api.post(`/sprints/${sprintId}/remove-issue`, { issueId });
    return res.data;
  },

  getBacklog: async (projectId = null) => {
    let url = '/backlog';
    if (projectId && projectId !== 'ALL') url += `?projectId=${projectId}`;
    const res = await api.get(url);
    return res.data;
  },
};
