import Task, { TASK_PRIORITIES, TASK_STATUSES } from "../models/Task.js";
import {
  buildPaginationMeta,
  buildSearchFilter,
  isValidObjectId,
  parseOptionalDate,
  parsePaginationAndSort,
  validateEnumField,
  validateTextField,
  verifyOwnedProject,
} from "../utils/validators.js";

const TASK_SORT_FIELDS = [
  "createdAt",
  "updatedAt",
  "title",
  "dueDate",
  "status",
  "priority",
];

// @desc    Get all tasks for the logged-in user
// @route   GET /api/tasks
// @access  Private
export const getTasks = async (req, res) => {
  try {
    const { project, status, priority, search } = req.query;
    const query = { user: req.user._id };

    if (project !== undefined && project !== "") {
      if (!isValidObjectId(project)) {
        return res.status(400).json({
          success: false,
          message: "Invalid project filter ID",
        });
      }
      query.project = project;
    }

    if (status !== undefined && status !== "") {
      if (!TASK_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid task status filter",
        });
      }
      query.status = status;
    }

    if (priority !== undefined && priority !== "") {
      if (!TASK_PRIORITIES.includes(priority)) {
        return res.status(400).json({
          success: false,
          message: "Invalid task priority filter",
        });
      }
      query.priority = priority;
    }

    const pagination = parsePaginationAndSort(req.query, {
      allowedSortFields: TASK_SORT_FIELDS,
    });
    if (pagination.error) {
      return res.status(400).json({
        success: false,
        message: pagination.error,
      });
    }

    const searchConditions = buildSearchFilter(search, ["title", "description"]);
    if (searchConditions) {
      query.$or = searchConditions;
    }

    const [total, tasks] = await Promise.all([
      Task.countDocuments(query),
      Task.find(query)
        .select("-__v")
        .populate("project", "name status priority")
        .sort(pagination.sort)
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      count: tasks.length,
      tasks,
      pagination: buildPaginationMeta(
        total,
        pagination.page,
        pagination.limit
      ),
    });
  } catch (error) {
    console.error("Get tasks error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch tasks",
    });
  }
};

// @desc    Get a single task
// @route   GET /api/tasks/:id
// @access  Private
export const getTaskById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const task = await Task.findOne({ _id: id, user: req.user._id })
      .select("-__v")
      .populate("project", "name status priority")
      .lean();

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    return res.status(200).json({
      success: true,
      task,
    });
  } catch (error) {
    console.error("Get task error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch task",
    });
  }
};

// @desc    Create a new task
// @route   POST /api/tasks
// @access  Private
export const createTask = async (req, res) => {
  try {
    const { title, description, project, status, priority, dueDate } =
      req.body || {};

    const titleCheck = validateTextField(title, "Task title", {
      required: true,
      min: 2,
      max: 150,
    });
    if (titleCheck.error) {
      return res.status(400).json({ success: false, message: titleCheck.error });
    }

    const projectCheck = await verifyOwnedProject(project, req.user._id);
    if (projectCheck.errorStatus) {
      return res.status(projectCheck.errorStatus).json({
        success: false,
        message: projectCheck.errorMessage,
      });
    }

    const descCheck = validateTextField(description, "Description", {
      max: 1000,
    });
    if (descCheck.error) {
      return res.status(400).json({ success: false, message: descCheck.error });
    }

    const statusCheck = validateEnumField(
      status,
      TASK_STATUSES,
      "task status",
      "Todo"
    );
    if (statusCheck.error) {
      return res.status(400).json({ success: false, message: statusCheck.error });
    }

    const priorityCheck = validateEnumField(
      priority,
      TASK_PRIORITIES,
      "task priority",
      "Medium"
    );
    if (priorityCheck.error) {
      return res.status(400).json({ success: false, message: priorityCheck.error });
    }

    const parsedDueDate = parseOptionalDate(dueDate, "due date");
    if (!parsedDueDate.valid) {
      return res.status(400).json({ success: false, message: parsedDueDate.error });
    }

    const task = await Task.create({
      title: titleCheck.value,
      description: descCheck.value,
      project: projectCheck.project._id,
      status: statusCheck.value,
      priority: priorityCheck.value,
      dueDate: parsedDueDate.value ?? null,
      user: req.user._id,
    });

    await task.populate("project", "name status priority");

    return res.status(201).json({
      success: true,
      message: "Task created successfully",
      task,
    });
  } catch (error) {
    console.error("Create task error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to create task",
    });
  }
};

// @desc    Update a task
// @route   PUT /api/tasks/:id
// @access  Private
export const updateTask = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const task = await Task.findOne({ _id: id, user: req.user._id });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    const { title, description, project, status, priority, dueDate } =
      req.body || {};

    if (title !== undefined) {
      const titleCheck = validateTextField(title, "Task title", {
        required: true,
        min: 2,
        max: 150,
      });
      if (titleCheck.error) {
        return res.status(400).json({ success: false, message: titleCheck.error });
      }
      task.title = titleCheck.value;
    }

    if (description !== undefined) {
      const descCheck = validateTextField(description, "Description", {
        max: 1000,
      });
      if (descCheck.error) {
        return res.status(400).json({ success: false, message: descCheck.error });
      }
      task.description = descCheck.value;
    }

    if (project !== undefined) {
      const projectCheck = await verifyOwnedProject(project, req.user._id);
      if (projectCheck.errorStatus) {
        return res.status(projectCheck.errorStatus).json({
          success: false,
          message: projectCheck.errorMessage,
        });
      }
      task.project = projectCheck.project._id;
    }

    if (status !== undefined) {
      const statusCheck = validateEnumField(status, TASK_STATUSES, "task status");
      if (statusCheck.error) {
        return res.status(400).json({ success: false, message: statusCheck.error });
      }
      task.status = statusCheck.value;
    }

    if (priority !== undefined) {
      const priorityCheck = validateEnumField(
        priority,
        TASK_PRIORITIES,
        "task priority"
      );
      if (priorityCheck.error) {
        return res.status(400).json({ success: false, message: priorityCheck.error });
      }
      task.priority = priorityCheck.value;
    }

    const parsedDueDate = parseOptionalDate(dueDate, "due date");
    if (!parsedDueDate.valid) {
      return res.status(400).json({ success: false, message: parsedDueDate.error });
    }
    if (parsedDueDate.provided) {
      task.dueDate = parsedDueDate.value;
    }

    await task.save();
    await task.populate("project", "name status priority");

    return res.status(200).json({
      success: true,
      message: "Task updated successfully",
      task,
    });
  } catch (error) {
    console.error("Update task error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update task",
    });
  }
};

// @desc    Update task status only
// @route   PATCH /api/tasks/:id/status
// @access  Private
export const updateTaskStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const statusCheck = validateEnumField(status, TASK_STATUSES, "task status");
    if (statusCheck.error) {
      return res.status(400).json({ success: false, message: statusCheck.error });
    }

    const task = await Task.findOneAndUpdate(
      { _id: id, user: req.user._id },
      { status: statusCheck.value },
      { returnDocument: "after", runValidators: true }
    ).populate("project", "name status priority");

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Task status updated",
      task,
    });
  } catch (error) {
    console.error("Update task status error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update task status",
    });
  }
};

// @desc    Delete a task
// @route   DELETE /api/tasks/:id
// @access  Private
export const deleteTask = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const task = await Task.findOneAndDelete({ _id: id, user: req.user._id });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Task deleted successfully",
    });
  } catch (error) {
    console.error("Delete task error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete task",
    });
  }
};
