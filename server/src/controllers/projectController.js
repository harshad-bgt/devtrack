import mongoose from "mongoose";
import Project, {
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
} from "../models/Project.js";
import Task from "../models/Task.js";
import Issue from "../models/Issue.js";
import {
  attachProjectMetrics,
  buildPaginationMeta,
  buildSearchFilter,
  isValidObjectId,
  parseOptionalDate,
  parsePaginationAndSort,
  validateEnumField,
  validateTextField,
} from "../utils/validators.js";

const PROJECT_SORT_FIELDS = [
  "createdAt",
  "updatedAt",
  "name",
  "deadline",
  "startDate",
  "status",
  "priority",
];

const isUnsupportedTransactionError = (error) =>
  error?.code === 20 ||
  /Transaction numbers are only allowed on a replica set/i.test(
    error?.message || ""
  );

// @desc    Get all projects for the logged-in user
// @route   GET /api/projects
// @access  Private
export const getProjects = async (req, res) => {
  try {
    const { status, priority, search } = req.query;
    const query = { user: req.user._id };

    if (status !== undefined && status !== "") {
      if (!PROJECT_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid project status filter",
        });
      }
      query.status = status;
    }

    if (priority !== undefined && priority !== "") {
      if (!PROJECT_PRIORITIES.includes(priority)) {
        return res.status(400).json({
          success: false,
          message: "Invalid project priority filter",
        });
      }
      query.priority = priority;
    }

    const pagination = parsePaginationAndSort(req.query, {
      allowedSortFields: PROJECT_SORT_FIELDS,
    });
    if (pagination.error) {
      return res.status(400).json({
        success: false,
        message: pagination.error,
      });
    }

    const searchConditions = buildSearchFilter(search, ["name", "description"]);
    if (searchConditions) {
      query.$or = searchConditions;
    }

    const [total, projects] = await Promise.all([
      Project.countDocuments(query),
      Project.find(query)
        .select("-__v")
        .sort(pagination.sort)
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
    ]);

    const projectsWithMetrics = await attachProjectMetrics(
      projects,
      req.user._id
    );

    return res.status(200).json({
      success: true,
      count: projectsWithMetrics.length,
      projects: projectsWithMetrics,
      pagination: buildPaginationMeta(
        total,
        pagination.page,
        pagination.limit
      ),
    });
  } catch (error) {
    console.error("Get projects error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch projects",
    });
  }
};

// @desc    Get a single project with its tasks and issues
// @route   GET /api/projects/:id
// @access  Private
export const getProjectById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    const project = await Project.findOne({ _id: id, user: req.user._id })
      .select("-__v")
      .lean();

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const [tasks, issues] = await Promise.all([
      Task.find({ project: project._id, user: req.user._id })
        .select("-__v")
        .sort({ createdAt: -1, _id: -1 })
        .lean(),
      Issue.find({ project: project._id, user: req.user._id })
        .select("-__v")
        .sort({ createdAt: -1, _id: -1 })
        .lean(),
    ]);

    const completedTasks = tasks.filter((t) => t.status === "Done").length;
    const openIssuesCount = issues.filter(
      (i) => i.status !== "Resolved"
    ).length;

    return res.status(200).json({
      success: true,
      project: {
        ...project,
        taskStats: {
          total: tasks.length,
          completed: completedTasks,
        },
        openIssuesCount,
      },
      tasks,
      issues,
    });
  } catch (error) {
    console.error("Get project details error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch project details",
    });
  }
};

// @desc    Create a new project
// @route   POST /api/projects
// @access  Private
export const createProject = async (req, res) => {
  try {
    const { name, description, startDate, deadline, status, priority } =
      req.body || {};

    const nameCheck = validateTextField(name, "Project name", {
      required: true,
      min: 2,
      max: 100,
    });
    if (nameCheck.error) {
      return res.status(400).json({ success: false, message: nameCheck.error });
    }

    const descCheck = validateTextField(description, "Description", {
      max: 1000,
    });
    if (descCheck.error) {
      return res.status(400).json({ success: false, message: descCheck.error });
    }

    const statusCheck = validateEnumField(
      status,
      PROJECT_STATUSES,
      "project status",
      "Planning"
    );
    if (statusCheck.error) {
      return res.status(400).json({ success: false, message: statusCheck.error });
    }

    const priorityCheck = validateEnumField(
      priority,
      PROJECT_PRIORITIES,
      "project priority",
      "Medium"
    );
    if (priorityCheck.error) {
      return res.status(400).json({ success: false, message: priorityCheck.error });
    }

    const parsedStart = parseOptionalDate(startDate, "start date");
    if (!parsedStart.valid) {
      return res.status(400).json({ success: false, message: parsedStart.error });
    }

    const parsedDeadline = parseOptionalDate(deadline, "deadline");
    if (!parsedDeadline.valid) {
      return res.status(400).json({ success: false, message: parsedDeadline.error });
    }

    if (
      parsedStart.value &&
      parsedDeadline.value &&
      parsedDeadline.value < parsedStart.value
    ) {
      return res.status(400).json({
        success: false,
        message: "Deadline cannot be earlier than start date",
      });
    }

    const project = await Project.create({
      name: nameCheck.value,
      description: descCheck.value,
      startDate: parsedStart.value ?? null,
      deadline: parsedDeadline.value ?? null,
      status: statusCheck.value,
      priority: priorityCheck.value,
      user: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: "Project created successfully",
      project: {
        ...project.toObject(),
        taskStats: { total: 0, completed: 0 },
        openIssuesCount: 0,
      },
    });
  } catch (error) {
    console.error("Create project error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to create project",
    });
  }
};

// @desc    Update an existing project
// @route   PUT /api/projects/:id
// @access  Private
export const updateProject = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    const project = await Project.findOne({ _id: id, user: req.user._id });

    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    const { name, description, startDate, deadline, status, priority } =
      req.body || {};

    if (name !== undefined) {
      const nameCheck = validateTextField(name, "Project name", {
        required: true,
        min: 2,
        max: 100,
      });
      if (nameCheck.error) {
        return res.status(400).json({ success: false, message: nameCheck.error });
      }
      project.name = nameCheck.value;
    }

    if (description !== undefined) {
      const descCheck = validateTextField(description, "Description", {
        max: 1000,
      });
      if (descCheck.error) {
        return res.status(400).json({ success: false, message: descCheck.error });
      }
      project.description = descCheck.value;
    }

    if (status !== undefined) {
      const statusCheck = validateEnumField(
        status,
        PROJECT_STATUSES,
        "project status"
      );
      if (statusCheck.error) {
        return res.status(400).json({ success: false, message: statusCheck.error });
      }
      project.status = statusCheck.value;
    }

    if (priority !== undefined) {
      const priorityCheck = validateEnumField(
        priority,
        PROJECT_PRIORITIES,
        "project priority"
      );
      if (priorityCheck.error) {
        return res.status(400).json({ success: false, message: priorityCheck.error });
      }
      project.priority = priorityCheck.value;
    }

    const parsedStart = parseOptionalDate(startDate, "start date");
    if (!parsedStart.valid) {
      return res.status(400).json({ success: false, message: parsedStart.error });
    }

    const parsedDeadline = parseOptionalDate(deadline, "deadline");
    if (!parsedDeadline.valid) {
      return res.status(400).json({ success: false, message: parsedDeadline.error });
    }

    const nextStart = parsedStart.provided ? parsedStart.value : project.startDate;
    const nextDeadline = parsedDeadline.provided
      ? parsedDeadline.value
      : project.deadline;

    if (nextStart && nextDeadline && nextDeadline < nextStart) {
      return res.status(400).json({
        success: false,
        message: "Deadline cannot be earlier than start date",
      });
    }

    if (parsedStart.provided) {
      project.startDate = parsedStart.value;
    }
    if (parsedDeadline.provided) {
      project.deadline = parsedDeadline.value;
    }

    await project.save();

    const [projectWithMetrics] = await attachProjectMetrics(
      [project],
      req.user._id
    );

    return res.status(200).json({
      success: true,
      message: "Project updated successfully",
      project: projectWithMetrics,
    });
  } catch (error) {
    console.error("Update project error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update project",
    });
  }
};

// @desc    Delete a project and its tasks and issues
// @route   DELETE /api/projects/:id
// @access  Private
export const deleteProject = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid project ID",
      });
    }

    let deletedProject = null;
    const session = await mongoose.startSession();

    try {
      await session.withTransaction(async () => {
        deletedProject = await Project.findOneAndDelete({
          _id: id,
          user: req.user._id,
        }).session(session);

        if (!deletedProject) return;

        await Promise.all([
          Task.deleteMany({
            project: deletedProject._id,
            user: req.user._id,
          }).session(session),
          Issue.deleteMany({
            project: deletedProject._id,
            user: req.user._id,
          }).session(session),
        ]);
      });
    } catch (txError) {
      if (!isUnsupportedTransactionError(txError)) {
        throw txError;
      }

      // Fallback when connected to a standalone MongoDB instance without replica set transactions
      deletedProject = await Project.findOneAndDelete({
        _id: id,
        user: req.user._id,
      });

      if (deletedProject) {
        await Promise.all([
          Task.deleteMany({ project: deletedProject._id, user: req.user._id }),
          Issue.deleteMany({ project: deletedProject._id, user: req.user._id }),
        ]);
      }
    } finally {
      await session.endSession();
    }

    if (!deletedProject) {
      return res.status(404).json({
        success: false,
        message: "Project not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Project deleted successfully",
    });
  } catch (error) {
    console.error("Delete project error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete project",
    });
  }
};
