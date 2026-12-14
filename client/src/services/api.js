import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'token';
export const USER_STORAGE_KEY = 'user';
const configuredApiUrl = import.meta.env.VITE_API_URL?.trim();
const apiOrigin = configuredApiUrl
  ? configuredApiUrl.replace(/\/+$/, '')
  : 'https://invoice-generator-backend-db8p.onrender.com';
export const API_BASE_URL = apiOrigin.endsWith('/api')
  ? apiOrigin.slice(0, -4)
  : apiOrigin;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      if (window.location.pathname !== '/login') window.location.assign('/login');
    }
    return Promise.reject(error);
  }
);

export default api;
