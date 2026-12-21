import mongoose from "mongoose";
import Project from "../models/Project.js";
import Task from "../models/Task.js";
import Issue from "../models/Issue.js";

export const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

export const validateTextField = (
  value,
  label,
  { required = false, min = 0, max = 1000 } = {}
) => {
  if (value === undefined || value === null) {
    if (required) {
      return { error: `${label} is required` };
    }
    return { value: "" };
  }

  if (typeof value !== "string") {
    return { error: `${label} must be text` };
  }

  const trimmed = value.trim();

  if (required && !trimmed) {
    return { error: `${label} is required` };
  }

  if (trimmed.length > 0 && trimmed.length < min) {
    return {
      error: `${label} must contain between ${min} and ${max} characters`,
    };
  }

  if (trimmed.length > max) {
    return { error: `${label} cannot exceed ${max} characters` };
  }

  return { value: trimmed };
};

export const validateEnumField = (value, allowedValues, label, defaultValue) => {
  const selected = value === undefined ? defaultValue : value;
  if (!allowedValues.includes(selected)) {
    return { error: `Invalid ${label}` };
  }
  return { value: selected };
};

const ISO_DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

export const parseOptionalDate = (value, label = "date") => {
  if (value === undefined) {
    return { provided: false, valid: true, value: undefined };
  }

  if (value === null || value === "") {
    return { provided: true, valid: true, value: null };
  }

  if (typeof value !== "string" && !(value instanceof Date)) {
    return { provided: true, valid: false, value: null, error: `Invalid ${label}` };
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    const dateMatch = ISO_DATE_ONLY_REGEX.exec(trimmed);
    if (dateMatch) {
      const year = Number(dateMatch[1]);
      const month = Number(dateMatch[2]);
      const day = Number(dateMatch[3]);
      const utcDate = new Date(Date.UTC(year, month - 1, day));
      if (
        utcDate.getUTCFullYear() !== year ||
        utcDate.getUTCMonth() !== month - 1 ||
        utcDate.getUTCDate() !== day
      ) {
        return { provided: true, valid: false, value: null, error: `Invalid ${label}` };
      }
      return { provided: true, valid: true, value: utcDate };
    }
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return { provided: true, valid: false, value: null, error: `Invalid ${label}` };
  }

  return { provided: true, valid: true, value: parsed };
};

export const escapeRegex = (text) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Verifies that a project ID is valid and belongs to the authenticated user.
 */
export const verifyOwnedProject = async (projectId, userId) => {
  if (!projectId || typeof projectId !== "string" || !isValidObjectId(projectId)) {
    return { errorStatus: 400, errorMessage: "A valid project is required" };
  }

  const project = await Project.findOne({ _id: projectId, user: userId }).select(
    "_id name status"
  );

  if (!project) {
    return { errorStatus: 404, errorMessage: "Associated project not found" };
  }

  return { project };
};

/**
 * Attaches task completion stats and open issue counts to a list of project documents.
 */
export const attachProjectMetrics = async (projects, userId) => {
  if (projects.length === 0) {
    return [];
  }

  const projectIds = projects.map((p) => p._id);

  const [taskAgg, issueAgg] = await Promise.all([
    Task.aggregate([
      { $match: { user: userId, project: { $in: projectIds } } },
      {
        $group: {
          _id: "$project",
          total: { $sum: 1 },
          completed: {
            $sum: { $cond: [{ $eq: ["$status", "Done"] }, 1, 0] },
          },
        },
      },
    ]),
    Issue.aggregate([
      {
        $match: {
          user: userId,
          project: { $in: projectIds },
          status: { $ne: "Resolved" },
        },
      },
      { $group: { _id: "$project", openCount: { $sum: 1 } } },
    ]),
  ]);

  const taskMap = new Map(
    taskAgg.map((item) => [
      item._id.toString(),
      { total: item.total, completed: item.completed },
    ])
  );
  const issueMap = new Map(
    issueAgg.map((item) => [item._id.toString(), item.openCount])
  );

  return projects.map((project) => {
    const plain =
      typeof project.toObject === "function" ? project.toObject() : project;
    const id = plain._id.toString();
    return {
      ...plain,
      taskStats: taskMap.get(id) || { total: 0, completed: 0 },
      openIssuesCount: issueMap.get(id) || 0,
    };
  });
};

/**
 * Builds a case-insensitive MongoDB regex search filter across given fields.
 */
export const buildSearchFilter = (search, fields) => {
  if (typeof search !== "string" || !search.trim()) {
    return null;
  }
  const regex = new RegExp(escapeRegex(search.trim()), "i");
  return fields.map((field) => ({ [field]: regex }));
};

/**
 * Parses and validates pagination & sorting query parameters with strict allowlists.
 */
export const parsePaginationAndSort = (
  query,
  {
    allowedSortFields = ["createdAt"],
    defaultSortField = "createdAt",
    defaultLimit = 10,
    maxLimit = 100,
  } = {}
) => {
  let page = 1;
  if (query.page !== undefined && query.page !== "") {
    const parsedPage = Number(query.page);
    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      return { error: "Page must be a positive integer" };
    }
    page = parsedPage;
  }

  let limit = defaultLimit;
  if (query.limit !== undefined && query.limit !== "") {
    const parsedLimit = Number(query.limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1) {
      return { error: "Limit must be a positive integer" };
    }
    limit = Math.min(parsedLimit, maxLimit);
  }

  let sortBy = defaultSortField;
  if (query.sortBy !== undefined && query.sortBy !== "") {
    if (
      typeof query.sortBy !== "string" ||
      !allowedSortFields.includes(query.sortBy)
    ) {
      return { error: "Invalid sort field" };
    }
    sortBy = query.sortBy;
  }

  let sortOrder = "desc";
  if (query.sortOrder !== undefined && query.sortOrder !== "") {
    const normalizedOrder = String(query.sortOrder).toLowerCase();
    if (normalizedOrder !== "asc" && normalizedOrder !== "desc") {
      return { error: "Sort order must be asc or desc" };
    }
    sortOrder = normalizedOrder;
  }

  const direction = sortOrder === "asc" ? 1 : -1;
  const sort =
    sortBy === "_id"
      ? { _id: direction }
      : { [sortBy]: direction, _id: direction };

  return {
    page,
    limit,
    skip: (page - 1) * limit,
    sortBy,
    sortOrder,
    sort,
  };
};

export const buildPaginationMeta = (total, page, limit) => {
  const totalPages = Math.ceil(total / limit);
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: totalPages > 0 && page > 1,
  };
};
