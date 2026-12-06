import api from './api';

export const authService = {
  login: async (email, password, rememberMe = false) => {
    const response = await api.post('/auth/login', { email, password, rememberMe });
    if (response.data.token) {
      localStorage.setItem('bugflow_token', response.data.token);
      localStorage.setItem('bugflow_user', JSON.stringify(response.data.user));
    }
    return response.data;
  },

  register: async (userData) => {
    const response = await api.post('/auth/register', userData);
    return response.data;
  },

  getCurrentUser: async () => {
    const response = await api.get('/auth/me');
    return response.data;
  },

  updateProfile: async (profileData) => {
    const response = await api.put('/auth/profile', profileData);
    return response.data;
  },

  logout: () => {
    localStorage.removeItem('bugflow_token');
    localStorage.removeItem('bugflow_user');
    localStorage.removeItem('bugpass_token');
    localStorage.removeItem('bugpass_user');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },

  getStoredUser: () => {
    const userStr =
      localStorage.getItem('bugflow_user') ||
      localStorage.getItem('bugpass_user') ||
      localStorage.getItem('user');
    try {
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  },

  getToken: () =>
    localStorage.getItem('bugflow_token') ||
    localStorage.getItem('bugpass_token') ||
    localStorage.getItem('token'),
};
