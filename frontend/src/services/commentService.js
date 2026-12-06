import api from './api';

export const commentService = {
  getByIssueId: async (issueId) => {
    const res = await api.get(`/issues/${issueId}/comments`);
    return res.data;
  },

  addComment: async (issueId, content) => {
    const res = await api.post(`/issues/${issueId}/comments`, { content });
    return res.data;
  },

  updateComment: async (commentId, content) => {
    const res = await api.put(`/comments/${commentId}`, { content });
    return res.data;
  },

  deleteComment: async (commentId) => {
    const res = await api.delete(`/comments/${commentId}`);
    return res.data;
  },
};
