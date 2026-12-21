import crypto from "node:crypto";
import { CSRF_COOKIE_NAME, AUTH_COOKIE_NAME, parseCookies } from "../utils/cookies.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

const getAllowedOrigins = () => {
  const raw = process.env.CLIENT_URL || "http://localhost:5173";
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
};

const tokensMatch = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string" || !a || !b) {
    return false;
  }

  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    return false;
  }

  return crypto.timingSafeEqual(bufA, bufB);
};

/**
 * Enforces double-submit cookie CSRF protection and allowed Origin checks
 * on state-changing requests.
 */
const csrfProtect = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  const originHeader = req.get("origin");
  if (originHeader) {
    const allowedOrigins = getAllowedOrigins();
    if (!allowedOrigins.includes(originHeader)) {
      return res.status(403).json({
        success: false,
        message: "Cross-origin request blocked.",
      });
    }
  }

  const cookies = parseCookies(req.headers.cookie);
  const hasBearerAuth =
    typeof req.headers.authorization === "string" &&
    req.headers.authorization.startsWith("Bearer ");

  // Explicit Bearer token requests without an auth cookie are immune to browser cookie CSRF
  if (hasBearerAuth && !cookies[AUTH_COOKIE_NAME]) {
    return next();
  }

  const cookieToken = cookies[CSRF_COOKIE_NAME];
  const headerToken = req.get("x-csrf-token");

  if (!tokensMatch(cookieToken, headerToken)) {
    return res.status(403).json({
      success: false,
      message: "Invalid or missing CSRF token.",
    });
  }

  return next();
};

export default csrfProtect;
