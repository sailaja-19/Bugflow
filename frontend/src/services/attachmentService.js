import api from './api';

export const attachmentService = {
  getByIssueId: async (issueId) => {
    const res = await api.get(`/issues/${issueId}/attachments`);
    return res.data;
  },

  upload: async (issueId, file) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post(`/issues/${issueId}/attachments`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return res.data;
  },

  getDownloadUrl: (attachmentId) => {
    return `/api/attachments/${attachmentId}/download`;
  },

  deleteAttachment: async (attachmentId) => {
    const res = await api.delete(`/attachments/${attachmentId}`);
    return res.data;
  },
};
