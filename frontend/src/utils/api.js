import axios from "axios";

const API = axios.create({
  baseURL: process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:4000",
  timeout: 30000,
});

// Add token to requests if available
export const setAuthToken = (token) => {
  if (token) {
    API.defaults.headers.common["Authorization"] = `Bearer ${token}`;
  } else {
    delete API.defaults.headers.common["Authorization"];
  }
};

// Interceptor to handle auth errors
API.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid - user should re-login
      if (typeof window !== "undefined") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export const AuthAPI = {
  register: (data) => API.post("/api/auth/register", data).then(r => r.data),
  login: (email, password) => 
    API.post("/api/auth/login", { email, password }).then(r => r.data),
  getMe: () => API.get("/api/auth/me").then(r => r.data),
  updateProfile: (data) => API.put("/api/auth/profile", data).then(r => r.data),
  logout: () => API.post("/api/auth/logout").then(r => r.data),
};

export const TasksAPI = {
  list:      (p={})  => API.get("/api/tasks", { params: p }).then(r => r.data),
  get:       (id)    => API.get(`/api/tasks/${id}`).then(r => r.data),
  create:    (d)     => API.post("/api/tasks", d).then(r => r.data),
  linkChain: (id, c) => API.patch(`/api/tasks/${id}/chain`, { chain_task_id: c }).then(r => r.data),
  accept:    (id, contributor_address) =>
    API.patch(`/api/tasks/${id}/accept`, { contributor_address }).then((r) => r.data),
  submit:    (id, d) => API.post(`/api/tasks/${id}/submit`, d).then(r => r.data),
  verify:    (id)    => API.get(`/api/tasks/${id}/verify`).then(r => r.data),
  release:   (id, s) => API.post(`/api/tasks/${id}/release`, { score: s }).then(r => r.data),
};

export const ReputationAPI = {
  get: (address) => API.get(`/api/reputation/${address}`).then(r => r.data)
};

export default API;