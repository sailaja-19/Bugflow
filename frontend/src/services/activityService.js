import api from './api';

export const activityService = {
  getByIssueId: async (issueId) => {
    const res = await api.get(`/issues/${issueId}/activities`);
    return res.data;
  },
};
