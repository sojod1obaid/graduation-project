import axios from "axios";
import { getAuthToken } from "./utils/authStorage.js";

// Base URL configurable via Vite env (VITE_API_BASE). If not set, fallback to the
// current hardcoded backend used in the project.
export const API_BASE =
  import.meta.env.VITE_API_BASE ||
  "https://seashell-yak-446971.hostingersite.com/api";

// Create an axios instance with the base URL
const api = axios.create({
  baseURL: API_BASE,
  timeout: 15000,
  headers: {
    Accept: "application/json",
  },
});

// Attach Authorization header automatically when a token exists in localStorage
api.interceptors.request.use(
  (config) => {
    try {
      const token = getAuthToken();
      if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (e) {
      // ignore localStorage errors
    }
    return config;
  },
  (error) => Promise.reject(error),
);

export default api;
