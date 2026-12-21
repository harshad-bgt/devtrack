import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import {
  ArrowLeft,
  Bug,
  Calendar,
  CheckSquare,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { getErrorMessage } from "../api/axios";
import { issuesApi, projectsApi, tasksApi } from "../api/resources";
import AlertBanner from "../components/AlertBanner";
import Badge from "../components/Badge";
import ConfirmModal from "../components/ConfirmModal";
import IssueFormModal from "../components/IssueFormModal";
import LoadingSpinner from "../components/LoadingSpinner";
import ProjectFormModal from "../components/ProjectFormModal";
import TaskFormModal from "../components/TaskFormModal";
import { ISSUE_STATUSES, TASK_STATUSES, formatDate } from "../utils/formatters";

const ProjectDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
  const [deleteProjectLoading, setDeleteProjectLoading] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);

  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState(null);
  const [deletingIssue, setDeletingIssue] = useState(null);

  const [itemDeleteLoading, setItemDeleteLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const reloadDetails = () => setRefreshKey((prev) => prev + 1);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    projectsApi
      .getById(id, { signal: controller.signal })
      .then((data) => {
        if (active) {
          setError("");
          setProject(data.project);
          setTasks(data.tasks || []);
          setIssues(data.issues || []);
        }
      })
      .catch((err) => {
        if (active && !axios.isCancel(err)) {
          setError(getErrorMessage(err, "Failed to load project details"));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [id, refreshKey]);

  const handleTaskStatusChange = async (taskId, status) => {
    setUpdatingId(taskId);
    try {
      const data = await tasksApi.updateStatus(taskId, status);
      setTasks((prev) =>
        prev.map((item) => (item._id === taskId ? data.task : item))
      );
      setSuccessMessage(`Task status updated to "${status}".`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update task status"));
    } finally {
      setUpdatingId("");
    }
  };

  const handleIssueStatusChange = async (issueId, status) => {
    setUpdatingId(issueId);
    try {
      const data = await issuesApi.updateStatus(issueId, status);
      setIssues((prev) =>
        prev.map((item) => (item._id === issueId ? data.issue : item))
      );
      setSuccessMessage(`Issue status updated to "${status}".`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update issue status"));
    } finally {
      setUpdatingId("");
    }
  };

  const handleDeleteProject = async () => {
    setDeleteProjectLoading(true);
    try {
      await projectsApi.remove(id);
      navigate("/projects", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete project"));
      setDeleteProjectOpen(false);
      setDeleteProjectLoading(false);
    }
  };

  const handleDeleteTask = async () => {
    if (!deletingTask) return;
    setItemDeleteLoading(true);
    try {
      const deletedTitle = deletingTask.title;
      await tasksApi.remove(deletingTask._id);
      setTasks((prev) => prev.filter((item) => item._id !== deletingTask._id));
      setDeletingTask(null);
      setSuccessMessage(`Task "${deletedTitle}" deleted.`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete task"));
      setDeletingTask(null);
    } finally {
      setItemDeleteLoading(false);
    }
  };

  const handleDeleteIssue = async () => {
    if (!deletingIssue) return;
    setItemDeleteLoading(true);
    try {
      const deletedTitle = deletingIssue.title;
      await issuesApi.remove(deletingIssue._id);
      setIssues((prev) =>
        prev.filter((item) => item._id !== deletingIssue._id)
      );
      setDeletingIssue(null);
      setSuccessMessage(`Issue "${deletedTitle}" deleted.`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete issue"));
      setDeletingIssue(null);
    } finally {
      setItemDeleteLoading(false);
    }
  };

  if (loading) {
    return <LoadingSpinner label="Loading project details..." />;
  }

  if (error && !project) {
    return (
      <div className="space-y-4">
        <AlertBanner variant="error" message={error} onRetry={reloadDetails} />
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Projects</span>
        </Link>
      </div>
    );
  }

  const completedTasks = tasks.filter((t) => t.status === "Done").length;
  const taskProgress = tasks.length
    ? Math.round((completedTasks / tasks.length) * 100)
    : 0;
  const openIssuesCount = issues.filter((i) => i.status !== "Resolved").length;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Projects</span>
        </Link>
      </div>

      <AlertBanner
        variant="success"
        message={successMessage}
        onDismiss={() => setSuccessMessage("")}
      />
      <AlertBanner
        variant="error"
        message={error}
        onDismiss={() => setError("")}
      />

      {/* Project Overview Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-2xl font-bold text-slate-900">
                {project.name}
              </h2>
              <Badge value={project.status} />
              <Badge value={project.priority} />
            </div>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
              {project.description || "No project description provided."}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setProjectModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <Pencil className="h-4 w-4" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setDeleteProjectOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" />
              <span>Delete</span>
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Start Date
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-slate-800">
              <Calendar className="h-4 w-4 text-slate-400" />
              {formatDate(project.startDate)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Deadline
            </p>
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-slate-800">
              <Calendar className="h-4 w-4 text-slate-400" />
              {formatDate(project.deadline)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              Open Issues
            </p>
            <p className="mt-1 text-sm font-semibold text-slate-900">
              {openIssuesCount} / {issues.length} total
            </p>
          </div>
          <div>
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Task Completion</span>
              <span className="font-semibold text-slate-800">
                {completedTasks}/{tasks.length} ({taskProgress}%)
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all"
                style={{ width: `${taskProgress}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Project Tasks & Issues */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Tasks Panel */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-2">
              <CheckSquare className="h-5 w-5 text-indigo-600" />
              <h3 className="text-base font-semibold text-slate-900">
                Tasks ({tasks.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setTaskModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Task</span>
            </button>
          </div>

          {tasks.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No tasks for this project yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {tasks.map((task) => (
                <li
                  key={task._id}
                  className="flex flex-col justify-between gap-3 px-6 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{task.title}</p>
                    {task.description && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                        {task.description}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge value={task.priority} />
                      {task.dueDate && (
                        <span className="text-xs text-slate-500">
                          Due {formatDate(task.dueDate)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      id={`project-task-status-${task._id}`}
                      name="taskStatus"
                      value={task.status}
                      disabled={updatingId === task._id}
                      onChange={(e) =>
                        handleTaskStatusChange(task._id, e.target.value)
                      }
                      aria-label={`Status for ${task.title}`}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
                    >
                      {TASK_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTask(task);
                        setTaskModalOpen(true);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      aria-label={`Edit ${task.title}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingTask(task)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Delete ${task.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Issues Panel */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-2">
              <Bug className="h-5 w-5 text-rose-600" />
              <h3 className="text-base font-semibold text-slate-900">
                Issues ({issues.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingIssue(null);
                setIssueModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Report Issue</span>
            </button>
          </div>

          {issues.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No issues reported for this project yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {issues.map((issue) => (
                <li
                  key={issue._id}
                  className="flex flex-col justify-between gap-3 px-6 py-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{issue.title}</p>
                    {issue.description && (
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                        {issue.description}
                      </p>
                    )}
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge value={issue.severity} />
                      <span className="text-xs text-slate-400">
                        {formatDate(issue.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      id={`project-issue-status-${issue._id}`}
                      name="issueStatus"
                      value={issue.status}
                      disabled={updatingId === issue._id}
                      onChange={(e) =>
                        handleIssueStatusChange(issue._id, e.target.value)
                      }
                      aria-label={`Status for ${issue.title}`}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
                    >
                      {ISSUE_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingIssue(issue);
                        setIssueModalOpen(true);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      aria-label={`Edit ${issue.title}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingIssue(issue)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Delete ${issue.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Modals */}
      <ProjectFormModal
        isOpen={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        onSaved={() => {
          setSuccessMessage("Project details updated successfully.");
          reloadDetails();
        }}
        initialData={project}
      />

      <TaskFormModal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        onSaved={(task, action) => {
          setSuccessMessage(
            `Task "${task?.title || ""}" ${action === "updated" ? "updated" : "created"} successfully.`
          );
          reloadDetails();
        }}
        projects={[project]}
        initialData={editingTask}
        defaultProjectId={project._id}
      />

      <IssueFormModal
        isOpen={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        onSaved={(issue, action) => {
          setSuccessMessage(
            `Issue "${issue?.title || ""}" ${action === "updated" ? "updated" : "reported"} successfully.`
          );
          reloadDetails();
        }}
        projects={[project]}
        initialData={editingIssue}
        defaultProjectId={project._id}
      />

      <ConfirmModal
        isOpen={deleteProjectOpen}
        onClose={() => setDeleteProjectOpen(false)}
        onConfirm={handleDeleteProject}
        loading={deleteProjectLoading}
        title="Delete Project"
        message={`Are you sure you want to delete "${project.name}"? All tasks and issues inside this project will also be deleted.`}
      />

      <ConfirmModal
        isOpen={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={handleDeleteTask}
        loading={itemDeleteLoading}
        title="Delete Task"
        message={`Delete task "${deletingTask?.title}"?`}
      />

      <ConfirmModal
        isOpen={Boolean(deletingIssue)}
        onClose={() => setDeletingIssue(null)}
        onConfirm={handleDeleteIssue}
        loading={itemDeleteLoading}
        title="Delete Issue"
        message={`Delete issue "${deletingIssue?.title}"?`}
      />
    </div>
  );
};

export default ProjectDetails;
