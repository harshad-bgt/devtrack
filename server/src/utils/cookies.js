import crypto from "node:crypto";

export const AUTH_COOKIE_NAME = "devtrack_token";
export const CSRF_COOKIE_NAME = "devtrack_csrf";

const ALLOWED_SAME_SITE = new Set(["lax", "strict", "none"]);
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export const parseCookies = (cookieHeader) => {
  if (!cookieHeader || typeof cookieHeader !== "string") {
    return {};
  }

  const cookies = {};
  for (const part of cookieHeader.split(";")) {
    const separatorIndex = part.indexOf("=");
    if (separatorIndex <= 0) continue;

    const key = part.slice(0, separatorIndex).trim();
    const rawValue = part.slice(separatorIndex + 1).trim();
    if (!key) continue;

    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }

  return cookies;
};

export const getCookieConfig = () => {
  const requestedSameSite = (process.env.COOKIE_SAME_SITE || "lax")
    .trim()
    .toLowerCase();
  const sameSite = ALLOWED_SAME_SITE.has(requestedSameSite)
    ? requestedSameSite
    : "lax";

  let secure = process.env.NODE_ENV === "production";
  if (process.env.COOKIE_SECURE === "true") secure = true;
  if (process.env.COOKIE_SECURE === "false") secure = false;

  // Browsers reject SameSite=None cookies unless Secure is also set
  if (sameSite === "none") {
    secure = true;
  }

  return { sameSite, secure };
};

export const getAuthCookieOptions = () => {
  const { sameSite, secure } = getCookieConfig();
  return {
    httpOnly: true,
    secure,
    sameSite,
    path: "/",
    maxAge: SEVEN_DAYS_MS,
  };
};

export const getClearAuthCookieOptions = () => {
  const { sameSite, secure } = getCookieConfig();
  return {
    httpOnly: true,
    secure,
    sameSite,
    path: "/",
  };
};

export const getCsrfCookieOptions = () => {
  const { sameSite, secure } = getCookieConfig();
  return {
    httpOnly: false,
    secure,
    sameSite,
    path: "/",
    maxAge: SEVEN_DAYS_MS,
  };
};

export const getClearCsrfCookieOptions = () => {
  const { sameSite, secure } = getCookieConfig();
  return {
    httpOnly: false,
    secure,
    sameSite,
    path: "/",
  };
};

export const generateCsrfToken = () => crypto.randomBytes(32).toString("hex");

export const issueCsrfCookie = (res) => {
  const token = generateCsrfToken();
  res.cookie(CSRF_COOKIE_NAME, token, getCsrfCookieOptions());
  return token;
};

export const extractAuthToken = (req) => {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[AUTH_COOKIE_NAME]) {
    return cookies[AUTH_COOKIE_NAME];
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    return token || null;
  }

  return null;
};
