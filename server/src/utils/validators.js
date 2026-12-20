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

export const parseOptionalDate = (value, label = "date") => {
  if (value === undefined) {
    return { provided: false, valid: true, value: undefined };
  }

  if (value === null || value === "") {
    return { provided: true, valid: true, value: null };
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
    const id = project._id.toString();
    return {
      ...project.toObject(),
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
