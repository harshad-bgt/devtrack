import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import mongoose from "mongoose";
import { rateLimit } from "express-rate-limit";
import csrfProtect from "./middleware/csrfMiddleware.js";
import { rejectMongoOperators } from "./middleware/sanitizeMiddleware.js";
import { createAuthRouter } from "./routes/authRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";
import taskRoutes from "./routes/taskRoutes.js";
import issueRoutes from "./routes/issueRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";

const parseTrustProxy = (value) => {
  if (value === undefined) {
    return process.env.NODE_ENV === "production" ? 1 : false;
  }
  if (value === "true") return true;
  if (value === "false") return false;
  const num = Number(value);
  return Number.isNaN(num) ? false : num;
};

const getAllowedOrigins = () =>
  (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

export const createApp = ({
  authRateLimitMax = 25,
  passwordRateLimitMax = 10,
  apiRateLimitMax = 300,
} = {}) => {
  const app = express();

  app.set("trust proxy", parseTrustProxy(process.env.TRUST_PROXY));
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          return callback(null, true);
        }
        const allowedOrigins = getAllowedOrigins();
        return callback(null, allowedOrigins.includes(origin));
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token"],
    })
  );
  app.use(express.json({ limit: "10kb" }));
  app.use(rejectMongoOperators);

  const requestLogger = morgan("dev");
  app.use((req, res, next) =>
    process.env.NODE_ENV === "test" ? next() : requestLogger(req, res, next)
  );

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: apiRateLimitMax,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: (req) => req.path === "/health" || req.path === "/auth/csrf-token",
    message: {
      success: false,
      message: "Too many requests. Please slow down and try again later.",
    },
  });

  app.get("/", (_req, res) => {
    res.json({
      success: true,
      message: "Welcome to DevTrack API",
    });
  });

  app.get("/api/health", (_req, res) => {
    res.status(200).json({
      success: true,
      message: "DevTrack API is running",
      database:
        mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    });
  });

  app.use("/api", apiLimiter);
  app.use("/api", csrfProtect);

  app.use(
    "/api/auth",
    createAuthRouter({ authRateLimitMax, passwordRateLimitMax })
  );
  app.use("/api/projects", projectRoutes);
  app.use("/api/tasks", taskRoutes);
  app.use("/api/issues", issueRoutes);
  app.use("/api/dashboard", dashboardRoutes);

  app.use((req, res) => {
    res.status(404).json({
      success: false,
      message: `Route not found: ${req.method} ${req.originalUrl}`,
    });
  });

  app.use((err, _req, res, _next) => {
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
      return res.status(400).json({
        success: false,
        message: "Invalid JSON payload",
      });
    }

    if (err.name === "ValidationError") {
      const messages = Object.values(err.errors).map((e) => e.message);
      return res.status(400).json({
        success: false,
        message: messages[0] || "Validation failed",
      });
    }

    if (err.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid identifier format",
      });
    }

    const statusCode = err.status && err.status < 500 ? err.status : 500;
    console.error("Unhandled server error:", err.message);

    return res.status(statusCode).json({
      success: false,
      message: statusCode < 500 ? err.message : "Internal server error",
    });
  });

  return app;
};

export default createApp();
