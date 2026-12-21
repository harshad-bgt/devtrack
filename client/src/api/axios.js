import axios from "axios";

const CSRF_COOKIE_NAME = "devtrack_csrf";
const MUTATING_METHODS = new Set(["post", "put", "patch", "delete"]);

let inMemoryCsrfToken = "";
let csrfRequestPromise = null;

const getCookieValue = (name) => {
  if (typeof document === "undefined" || !document.cookie) {
    return "";
  }

  for (const part of document.cookie.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      const value = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }

  return "";
};

export const setCsrfToken = (token) => {
  inMemoryCsrfToken = token || "";
};

export const clearCsrfToken = () => {
  inMemoryCsrfToken = "";
  csrfRequestPromise = null;
};

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

export const ensureCsrfToken = async () => {
  const cookieToken = getCookieValue(CSRF_COOKIE_NAME);
  if (cookieToken) {
    inMemoryCsrfToken = cookieToken;
    return cookieToken;
  }

  if (inMemoryCsrfToken) {
    return inMemoryCsrfToken;
  }

  if (!csrfRequestPromise) {
    csrfRequestPromise = api
      .get("/auth/csrf-token")
      .then(({ data }) => {
        inMemoryCsrfToken = data?.csrfToken || getCookieValue(CSRF_COOKIE_NAME) || "";
        return inMemoryCsrfToken;
      })
      .finally(() => {
        csrfRequestPromise = null;
      });
  }

  return csrfRequestPromise;
};

api.interceptors.request.use(
  async (config) => {
    const method = (config.method || "get").toLowerCase();
    if (MUTATING_METHODS.has(method)) {
      const csrfToken = await ensureCsrfToken();
      if (csrfToken) {
        config.headers = config.headers || {};
        config.headers["X-CSRF-Token"] = csrfToken;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || "";

    if (
      status === 403 &&
      !error.config?._csrfRetried &&
      error.response?.data?.message?.toLowerCase().includes("csrf")
    ) {
      clearCsrfToken();
      const freshToken = await ensureCsrfToken();
      if (freshToken) {
        error.config._csrfRetried = true;
        error.config.headers = error.config.headers || {};
        error.config.headers["X-CSRF-Token"] = freshToken;
        return api(error.config);
      }
    }

    if (status === 401) {
      const isPublicOrExpectedAuthCheck =
        requestUrl.includes("/auth/me") ||
        requestUrl.includes("/auth/login") ||
        requestUrl.includes("/auth/register") ||
        requestUrl.includes("/auth/password") ||
        requestUrl.includes("/auth/csrf-token");

      if (!isPublicOrExpectedAuthCheck) {
        window.dispatchEvent(new Event("devtrack:unauthorized"));
      }
    }

    return Promise.reject(error);
  }
);

export const getErrorMessage = (error, fallback = "Something went wrong") => {
  if (error?.response?.data?.message) {
    return error.response.data.message;
  }
  if (error?.code === "ERR_NETWORK" || (error?.request && !error?.response)) {
    return "Unable to reach the server. Please check your connection and try again.";
  }
  return error?.message || fallback;
};

export default api;
