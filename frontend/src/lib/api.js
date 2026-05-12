import axios from "axios";

export const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({
  baseURL: API,
  withCredentials: true,
});

export function formatApiErrorDetail(detail) {
  if (detail == null) return "Something went wrong. Please try again.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail.map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e))).filter(Boolean).join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem("Jekapicts_token", token);
    api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  } else {
    localStorage.removeItem("Jekapicts_token");
    delete api.defaults.headers.common["Authorization"];
  }
}

// Initialize token from storage on load
const stored = typeof window !== "undefined" ? localStorage.getItem("Jekapicts_token") : null;
if (stored) api.defaults.headers.common["Authorization"] = `Bearer ${stored}`;
