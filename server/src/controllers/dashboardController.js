import Project from "../models/Project.js";
import Task from "../models/Task.js";
import Issue from "../models/Issue.js";
import { attachProjectMetrics } from "../utils/validators.js";

// @desc    Get dashboard statistics and recent items
// @route   GET /api/dashboard
// @access  Private
export const getDashboardStats = async (req, res) => {
  try {
    const userId = req.user._id;

    const [
      projectStatusAgg,
      taskStatusAgg,
      issueStatusAgg,
      recentProjectsRaw,
      recentTasks,
      recentIssues,
    ] = await Promise.all([
      Project.aggregate([
        { $match: { user: userId } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Task.aggregate([
        { $match: { user: userId } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Issue.aggregate([
        { $match: { user: userId } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Project.find({ user: userId })
        .select("name status priority deadline createdAt")
        .sort({ createdAt: -1, _id: -1 })
        .limit(5)
        .lean(),
      Task.find({ user: userId })
        .select("title project status priority dueDate createdAt")
        .populate("project", "name")
        .sort({ createdAt: -1, _id: -1 })
        .limit(5)
        .lean(),
      Issue.find({ user: userId })
        .select("title project status severity createdAt")
        .populate("project", "name")
        .sort({ createdAt: -1, _id: -1 })
        .limit(5)
        .lean(),
    ]);

    const toMap = (rows) =>
      Object.fromEntries(rows.map((row) => [row._id, row.count]));

    const projectCounts = toMap(projectStatusAgg);
    const taskCounts = toMap(taskStatusAgg);
    const issueCounts = toMap(issueStatusAgg);

    const planningProjects = projectCounts["Planning"] || 0;
    const activeProjects = projectCounts["Active"] || 0;
    const completedProjects = projectCounts["Completed"] || 0;
    const totalProjects =
      planningProjects + activeProjects + completedProjects;

    const pendingTasks = taskCounts["Todo"] || 0;
    const inProgressTasks = taskCounts["In Progress"] || 0;
    const completedTasks = taskCounts["Done"] || 0;
    const totalTasks = pendingTasks + inProgressTasks + completedTasks;

    const openIssues = issueCounts["Open"] || 0;
    const inProgressIssues = issueCounts["In Progress"] || 0;
    const resolvedIssues = issueCounts["Resolved"] || 0;
    const totalIssues = openIssues + inProgressIssues + resolvedIssues;

    const completionRate =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const recentProjects = await attachProjectMetrics(
      recentProjectsRaw,
      userId
    );

    return res.status(200).json({
      success: true,
      stats: {
        totalProjects,
        planningProjects,
        activeProjects,
        completedProjects,
        totalTasks,
        pendingTasks,
        inProgressTasks,
        completedTasks,
        totalIssues,
        openIssues,
        inProgressIssues,
        resolvedIssues,
        completionRate,
      },
      recentProjects,
      recentTasks,
      recentIssues,
    });
  } catch (error) {
    console.error("Dashboard stats error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to load dashboard statistics",
    });
  }
};
