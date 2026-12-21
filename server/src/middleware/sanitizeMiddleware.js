const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const containsUnsafeOperator = (value, depth = 0) => {
  if (depth > 15 || value === null || typeof value !== "object") {
    return false;
  }

  if (Array.isArray(value)) {
    return value.some((item) => containsUnsafeOperator(item, depth + 1));
  }

  for (const key of Object.keys(value)) {
    if (key.startsWith("$") || key.includes(".") || UNSAFE_KEYS.has(key)) {
      return true;
    }
    if (containsUnsafeOperator(value[key], depth + 1)) {
      return true;
    }
  }

  return false;
};

/**
 * Rejects MongoDB operator keys (e.g., $ne, $gt) and prototype-pollution keys
 * without mutating Express 5's read-only req.query descriptor.
 */
export const rejectMongoOperators = (req, res, next) => {
  if (
    containsUnsafeOperator(req.body) ||
    containsUnsafeOperator(req.query) ||
    containsUnsafeOperator(req.params)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid characters in request payload.",
    });
  }

  return next();
};
