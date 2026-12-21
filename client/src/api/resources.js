import api from "./axios";

export const dashboardApi = {
  getStats: (config = {}) => api.get("/dashboard", config).then((res) => res.data),
};

export const projectsApi = {
  list: (params = {}, config = {}) =>
    api.get("/projects", { params, ...config }).then((res) => res.data),
  getById: (id, config = {}) =>
    api.get(`/projects/${id}`, config).then((res) => res.data),
  create: (payload) =>
    api.post("/projects", payload).then((res) => res.data),
  update: (id, payload) =>
    api.put(`/projects/${id}`, payload).then((res) => res.data),
  remove: (id) =>
    api.delete(`/projects/${id}`).then((res) => res.data),
};

export const tasksApi = {
  list: (params = {}, config = {}) =>
    api.get("/tasks", { params, ...config }).then((res) => res.data),
  create: (payload) =>
    api.post("/tasks", payload).then((res) => res.data),
  update: (id, payload) =>
    api.put(`/tasks/${id}`, payload).then((res) => res.data),
  updateStatus: (id, status) =>
    api.patch(`/tasks/${id}/status`, { status }).then((res) => res.data),
  remove: (id) =>
    api.delete(`/tasks/${id}`).then((res) => res.data),
};

export const issuesApi = {
  list: (params = {}, config = {}) =>
    api.get("/issues", { params, ...config }).then((res) => res.data),
  create: (payload) =>
    api.post("/issues", payload).then((res) => res.data),
  update: (id, payload) =>
    api.put(`/issues/${id}`, payload).then((res) => res.data),
  updateStatus: (id, status) =>
    api.patch(`/issues/${id}/status`, { status }).then((res) => res.data),
  remove: (id) =>
    api.delete(`/issues/${id}`).then((res) => res.data),
};
