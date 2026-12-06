import axios from 'axios';
import { API_BASE_URL } from '../config/apiConfig';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token =
      localStorage.getItem('bugflow_token') ||
      localStorage.getItem('bugpass_token') ||
      localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for consistent error unwrapping and token expiry handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const reqUrl = error.config?.url || '';
    let message = 'An unexpected server error occurred. Please try again.';

    if (error.response?.data?.message) {
      message = error.response.data.message;
    } else if (error.code === 'ECONNABORTED' || (error.message && error.message.toLowerCase().includes('timeout'))) {
      message = 'Server request timed out. Please verify the backend is running and try again.';
    } else if (error.code === 'ERR_NETWORK' || (error.message && error.message.toLowerCase().includes('network'))) {
      message = 'Unable to connect to the backend server. Please verify the backend is running.';
    } else if (status === 401) {
      message = reqUrl.includes('/auth/login')
        ? 'Invalid email or password. Please try again.'
        : 'Session expired or unauthorized. Please sign in again.';
    } else if (status === 403) {
      message = 'Access denied: you do not have permission for this action.';
    } else if (error.message && !error.message.toLowerCase().includes('exceeded')) {
      message = error.message;
    }

    if (status === 401 && !reqUrl.includes('/auth/login')) {
      localStorage.removeItem('bugflow_token');
      localStorage.removeItem('bugflow_user');
      localStorage.removeItem('bugpass_token');
      localStorage.removeItem('bugpass_user');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.dispatchEvent(new CustomEvent('bugflow-unauthorized', { detail: { message } }));
    }

    const err = new Error(message);
    err.status = status;
    return Promise.reject(err);
  }
);

export default api;
