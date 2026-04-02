import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8081/api',
});

api.interceptors.request.use((config) => {
  config.headers = config.headers || {};
  try {
    const raw = localStorage.getItem('user');
    const user = raw ? JSON.parse(raw) : null;
    if (user?.token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${user.token}`;
    }
  } catch (e) {
    // If localStorage is malformed, don't block requests.
    console.warn('Failed to read auth token from localStorage', e);
  }
  return config;
});

export default api;
