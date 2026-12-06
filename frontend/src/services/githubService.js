import api from './api';

export const githubService = {
  getConfig: async () => {
    const res = await api.get('/github/config');
    return res.data;
  },

  saveConfig: async (configData) => {
    const res = await api.post('/github/config', configData);
    return res.data;
  },

  testConnection: async () => {
    const res = await api.post('/github/test-connection');
    return res.data;
  },

  syncRepository: async () => {
    const res = await api.post('/github/sync');
    return res.data;
  },

  getRepoDetails: async () => {
    const res = await api.get('/github/repo');
    return res.data;
  },

  getBranches: async () => {
    const res = await api.get('/github/branches');
    return res.data;
  },

  getPullRequests: async () => {
    const res = await api.get('/github/pulls');
    return res.data;
  },

  getRepoIssues: async () => {
    const res = await api.get('/github/repo-issues');
    return res.data;
  },

  getCommits: async () => {
    const res = await api.get('/github/commits');
    return res.data;
  },

  getIssueCommits: async (issueId) => {
    const res = await api.get(`/issues/${issueId}/commits`);
    return res.data;
  },

  linkCommit: async (issueId, commitData) => {
    const res = await api.post(`/issues/${issueId}/commits`, commitData);
    return res.data;
  },

  unlinkCommit: async (issueId, commitId) => {
    const res = await api.delete(`/issues/${issueId}/commits/${commitId}`);
    return res.data;
  },

  getSyncHistory: async () => {
    const res = await api.get('/github/sync-history');
    return res.data;
  },
};
