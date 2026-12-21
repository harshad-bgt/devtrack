import Issue, {
  ISSUE_SEVERITIES,
  ISSUE_STATUSES,
} from "../models/Issue.js";
import {
  buildPaginationMeta,
  buildSearchFilter,
  isValidObjectId,
  parsePaginationAndSort,
  validateEnumField,
  validateTextField,
  verifyOwnedProject,
} from "../utils/validators.js";

const ISSUE_SORT_FIELDS = [
  "createdAt",
  "updatedAt",
  "title",
  "severity",
  "status",
];

// @desc    Get all issues for the logged-in user
// @route   GET /api/issues
// @access  Private
export const getIssues = async (req, res) => {
  try {
    const { project, severity, status, search } = req.query;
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

    if (severity !== undefined && severity !== "") {
      if (!ISSUE_SEVERITIES.includes(severity)) {
        return res.status(400).json({
          success: false,
          message: "Invalid issue severity filter",
        });
      }
      query.severity = severity;
    }

    if (status !== undefined && status !== "") {
      if (!ISSUE_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid issue status filter",
        });
      }
      query.status = status;
    }

    const pagination = parsePaginationAndSort(req.query, {
      allowedSortFields: ISSUE_SORT_FIELDS,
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

    const [total, issues] = await Promise.all([
      Issue.countDocuments(query),
      Issue.find(query)
        .select("-__v")
        .populate("project", "name status priority")
        .sort(pagination.sort)
        .skip(pagination.skip)
        .limit(pagination.limit)
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      count: issues.length,
      issues,
      pagination: buildPaginationMeta(
        total,
        pagination.page,
        pagination.limit
      ),
    });
  } catch (error) {
    console.error("Get issues error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch issues",
    });
  }
};

// @desc    Get a single issue
// @route   GET /api/issues/:id
// @access  Private
export const getIssueById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid issue ID",
      });
    }

    const issue = await Issue.findOne({ _id: id, user: req.user._id })
      .select("-__v")
      .populate("project", "name status priority")
      .lean();

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found",
      });
    }

    return res.status(200).json({
      success: true,
      issue,
    });
  } catch (error) {
    console.error("Get issue error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch issue",
    });
  }
};

// @desc    Create a new issue
// @route   POST /api/issues
// @access  Private
export const createIssue = async (req, res) => {
  try {
    const { title, description, project, severity, status } = req.body || {};

    const titleCheck = validateTextField(title, "Issue title", {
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
      max: 1500,
    });
    if (descCheck.error) {
      return res.status(400).json({ success: false, message: descCheck.error });
    }

    const severityCheck = validateEnumField(
      severity,
      ISSUE_SEVERITIES,
      "issue severity",
      "Medium"
    );
    if (severityCheck.error) {
      return res.status(400).json({ success: false, message: severityCheck.error });
    }

    const statusCheck = validateEnumField(
      status,
      ISSUE_STATUSES,
      "issue status",
      "Open"
    );
    if (statusCheck.error) {
      return res.status(400).json({ success: false, message: statusCheck.error });
    }

    const issue = await Issue.create({
      title: titleCheck.value,
      description: descCheck.value,
      project: projectCheck.project._id,
      severity: severityCheck.value,
      status: statusCheck.value,
      user: req.user._id,
    });

    await issue.populate("project", "name status priority");

    return res.status(201).json({
      success: true,
      message: "Issue reported successfully",
      issue,
    });
  } catch (error) {
    console.error("Create issue error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to create issue",
    });
  }
};

// @desc    Update an issue
// @route   PUT /api/issues/:id
// @access  Private
export const updateIssue = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid issue ID",
      });
    }

    const issue = await Issue.findOne({ _id: id, user: req.user._id });

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found",
      });
    }

    const { title, description, project, severity, status } = req.body || {};

    if (title !== undefined) {
      const titleCheck = validateTextField(title, "Issue title", {
        required: true,
        min: 2,
        max: 150,
      });
      if (titleCheck.error) {
        return res.status(400).json({ success: false, message: titleCheck.error });
      }
      issue.title = titleCheck.value;
    }

    if (description !== undefined) {
      const descCheck = validateTextField(description, "Description", {
        max: 1500,
      });
      if (descCheck.error) {
        return res.status(400).json({ success: false, message: descCheck.error });
      }
      issue.description = descCheck.value;
    }

    if (project !== undefined) {
      const projectCheck = await verifyOwnedProject(project, req.user._id);
      if (projectCheck.errorStatus) {
        return res.status(projectCheck.errorStatus).json({
          success: false,
          message: projectCheck.errorMessage,
        });
      }
      issue.project = projectCheck.project._id;
    }

    if (severity !== undefined) {
      const severityCheck = validateEnumField(
        severity,
        ISSUE_SEVERITIES,
        "issue severity"
      );
      if (severityCheck.error) {
        return res.status(400).json({ success: false, message: severityCheck.error });
      }
      issue.severity = severityCheck.value;
    }

    if (status !== undefined) {
      const statusCheck = validateEnumField(
        status,
        ISSUE_STATUSES,
        "issue status"
      );
      if (statusCheck.error) {
        return res.status(400).json({ success: false, message: statusCheck.error });
      }
      issue.status = statusCheck.value;
    }

    await issue.save();
    await issue.populate("project", "name status priority");

    return res.status(200).json({
      success: true,
      message: "Issue updated successfully",
      issue,
    });
  } catch (error) {
    console.error("Update issue error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update issue",
    });
  }
};

// @desc    Update issue status only
// @route   PATCH /api/issues/:id/status
// @access  Private
export const updateIssueStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid issue ID",
      });
    }

    const statusCheck = validateEnumField(status, ISSUE_STATUSES, "issue status");
    if (statusCheck.error) {
      return res.status(400).json({ success: false, message: statusCheck.error });
    }

    const issue = await Issue.findOneAndUpdate(
      { _id: id, user: req.user._id },
      { status: statusCheck.value },
      { returnDocument: "after", runValidators: true }
    ).populate("project", "name status priority");

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Issue status updated",
      issue,
    });
  } catch (error) {
    console.error("Update issue status error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update issue status",
    });
  }
};

// @desc    Delete an issue
// @route   DELETE /api/issues/:id
// @access  Private
export const deleteIssue = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid issue ID",
      });
    }

    const issue = await Issue.findOneAndDelete({
      _id: id,
      user: req.user._id,
    });

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Issue deleted successfully",
    });
  } catch (error) {
    console.error("Delete issue error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete issue",
    });
  }
};
