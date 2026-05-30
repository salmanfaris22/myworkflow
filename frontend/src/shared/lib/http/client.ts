import axios from "axios";
import { apiBaseURL } from "@/shared/config/env";
import { STORAGE_KEYS } from "@/shared/constants/storageKeys";

export const http = axios.create({ baseURL: apiBaseURL() });

http.interceptors.request.use((cfg) => {
  const token = localStorage.getItem(STORAGE_KEYS.token);
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});
