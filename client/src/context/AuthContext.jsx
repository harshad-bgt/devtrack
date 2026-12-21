import { createContext, useContext, useEffect, useState } from "react";
import api, { clearCsrfToken, ensureCsrfToken, setCsrfToken } from "../api/axios";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionMessage, setSessionMessage] = useState("");

  useEffect(() => {
    let active = true;

    // Clean up legacy localStorage token if present from earlier builds
    try {
      localStorage.removeItem("devtrack_token");
    } catch {
      // Ignore storage access errors in restricted browser contexts
    }

    api
      .get("/auth/me")
      .then(({ data }) => {
        if (active) {
          setUser(data.user);
          ensureCsrfToken().catch(() => {});
        }
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearCsrfToken();
      setUser(null);
      setLoading(false);
      setSessionMessage("Your session has expired. Please sign in again.");
    };

    window.addEventListener("devtrack:unauthorized", handleUnauthorized);
    return () =>
      window.removeEventListener("devtrack:unauthorized", handleUnauthorized);
  }, []);

  const clearSessionMessage = () => setSessionMessage("");

  const login = async (credentials) => {
    const { data } = await api.post("/auth/login", credentials);
    if (data.csrfToken) {
      setCsrfToken(data.csrfToken);
    }
    setSessionMessage("");
    setUser(data.user);
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post("/auth/register", payload);
    if (data.csrfToken) {
      setCsrfToken(data.csrfToken);
    }
    setSessionMessage("");
    setUser(data.user);
    return data;
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // Always clear client session state even if cookie expired or offline
    } finally {
      clearCsrfToken();
      setSessionMessage("");
      setUser(null);
    }
  };

  const updateProfile = async (name) => {
    const { data } = await api.put("/auth/profile", { name });
    setUser(data.user);
    return data;
  };

  const changePassword = async (currentPassword, newPassword) => {
    const { data } = await api.put("/auth/password", {
      currentPassword,
      newPassword,
    });
    if (data.csrfToken) {
      setCsrfToken(data.csrfToken);
    }
    return data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        sessionMessage,
        clearSessionMessage,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        updateProfile,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
