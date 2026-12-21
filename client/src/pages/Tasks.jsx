import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  CheckSquare,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { getErrorMessage } from "../api/axios";
import { projectsApi, tasksApi } from "../api/resources";
import AlertBanner from "../components/AlertBanner";
import ConfirmModal from "../components/ConfirmModal";
import LoadingSpinner from "../components/LoadingSpinner";
import Pagination from "../components/Pagination";
import TaskFormModal from "../components/TaskFormModal";
import { PRIORITIES, TASK_STATUSES, formatDate } from "../utils/formatters";

const TASKS_PAGE_SIZE = 10;
const TASK_SORT_OPTIONS = [
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
  { value: "dueDate:asc", label: "Due date (soonest)" },
  { value: "dueDate:desc", label: "Due date (latest)" },
  { value: "title:asc", label: "Title (A–Z)" },
];

const Tasks = () => {
  const [tasks, setTasks] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [projects, setProjects] = useState([]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [sortOption, setSortOption] = useState("createdAt:desc");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const reloadTasks = () => setRefreshKey((prev) => prev + 1);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    projectsApi
      .list(
        { limit: 100, sortBy: "name", sortOrder: "asc" },
        { signal: controller.signal }
      )
      .then((data) => {
        if (active) setProjects(data.projects || []);
      })
      .catch(() => {
        // Project filter list is optional if tasks request also reports an error
      })
      .finally(() => {
        if (active) setProjectsLoaded(true);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const [sortBy, sortOrder] = sortOption.split(":");
        const params = {
          page,
          limit: TASKS_PAGE_SIZE,
          sortBy,
          sortOrder,
        };
        if (search.trim()) params.search = search.trim();
        if (projectFilter) params.project = projectFilter;
        if (statusFilter) params.status = statusFilter;
        if (priorityFilter) params.priority = priorityFilter;

        const data = await tasksApi.list(params, { signal: controller.signal });
        if (active) {
          setError("");
          setTasks(data.tasks || []);
          setPagination(data.pagination || null);
        }
      } catch (err) {
        if (active && !axios.isCancel(err)) {
          setError(getErrorMessage(err, "Failed to load tasks"));
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, projectFilter, statusFilter, priorityFilter, sortOption, page, refreshKey]);

  const handleStatusChange = async (taskId, status) => {
    setUpdatingId(taskId);
    try {
      const data = await tasksApi.updateStatus(taskId, status);
      setTasks((prev) =>
        prev.map((task) => (task._id === taskId ? data.task : task))
      );
      setSuccessMessage(`Task marked as "${status}".`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update task status"));
    } finally {
      setUpdatingId("");
    }
  };

  const handlePriorityChange = async (taskId, priority) => {
    setUpdatingId(taskId);
    try {
      const data = await tasksApi.update(taskId, { priority });
      setTasks((prev) =>
        prev.map((task) => (task._id === taskId ? data.task : task))
      );
      setSuccessMessage(`Task priority updated to "${priority}".`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update task priority"));
    } finally {
      setUpdatingId("");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTask) return;
    setDeleteLoading(true);
    try {
      const deletedTitle = deletingTask.title;
      await tasksApi.remove(deletingTask._id);
      setDeletingTask(null);
      setSuccessMessage(`Task "${deletedTitle}" deleted successfully.`);
      if (tasks.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        reloadTasks();
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete task"));
      setDeletingTask(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const hasFilters = Boolean(
    search.trim() || projectFilter || statusFilter || priorityFilter
  );

  return (
    <div className="space-y-6">
      <AlertBanner
        variant="success"
        message={successMessage}
        onDismiss={() => setSuccessMessage("")}
      />

      {/* Search & Filter Bar */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs xl:flex-row xl:items-center xl:justify-between">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="task-search"
              name="search"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search tasks..."
              aria-label="Search tasks"
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <select
            id="task-project-filter"
            name="project"
            value={projectFilter}
            onChange={(e) => {
              setProjectFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by project"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            <option value="">All Projects</option>
            {projects.map((proj) => (
              <option key={proj._id} value={proj._id}>
                {proj.name}
              </option>
            ))}
          </select>

          <select
            id="task-status-filter"
            name="status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            <option value="">All Statuses</option>
            {TASK_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            id="task-priority-filter"
            name="priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by priority"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            <option value="">All Priorities</option>
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {priority}
              </option>
            ))}
          </select>

          <select
            id="task-sort-filter"
            name="sort"
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value);
              setPage(1);
            }}
            aria-label="Sort tasks"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            {TASK_SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setProjectFilter("");
                setStatusFilter("");
                setPriorityFilter("");
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Reset
            </button>
          )}
          <button
            type="button"
            disabled={projects.length === 0}
            onClick={() => {
              setEditingTask(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {!loading && projectsLoaded && projects.length === 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Create a project first before adding tasks.{" "}
          <Link to="/projects" className="font-semibold underline">
            Go to Projects
          </Link>
        </div>
      )}

      <AlertBanner
        variant="error"
        message={error}
        onRetry={reloadTasks}
        onDismiss={() => setError("")}
      />

      {loading ? (
        <LoadingSpinner label="Loading tasks..." />
      ) : tasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
            <CheckSquare className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            {hasFilters ? "No matching tasks" : "No tasks yet"}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {hasFilters
              ? "Try adjusting your search or filter selections."
              : "Create your first task and assign it to a project."}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs md:block">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Task</th>
                  <th className="px-4 py-3.5">Project</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Priority</th>
                  <th className="px-4 py-3.5">Due Date</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((task) => (
                  <tr key={task._id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <p className="font-medium text-slate-900">{task.title}</p>
                      {task.description && (
                        <p className="mt-0.5 line-clamp-1 max-w-md text-xs text-slate-500">
                          {task.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      {task.project?._id ? (
                        <Link
                          to={`/projects/${task.project._id}`}
                          className="font-medium text-indigo-600 hover:text-indigo-700"
                        >
                          {task.project.name}
                        </Link>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <select
                        id={`task-status-${task._id}`}
                        name="status"
                        value={task.status}
                        disabled={updatingId === task._id}
                        onChange={(e) =>
                          handleStatusChange(task._id, e.target.value)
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
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <select
                        id={`task-priority-${task._id}`}
                        name="priority"
                        value={task.priority}
                        disabled={updatingId === task._id}
                        onChange={(e) =>
                          handlePriorityChange(task._id, e.target.value)
                        }
                        aria-label={`Priority for ${task.title}`}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
                      >
                        {PRIORITIES.map((priority) => (
                          <option key={priority} value={priority}>
                            {priority}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-slate-500">
                      {formatDate(task.dueDate)}
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTask(task);
                            setModalOpen(true);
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {tasks.map((task) => (
              <div
                key={task._id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">{task.title}</p>
                    {task.project?._id && (
                      <Link
                        to={`/projects/${task.project._id}`}
                        className="mt-0.5 inline-block text-xs font-medium text-indigo-600"
                      >
                        {task.project.name}
                      </Link>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTask(task);
                        setModalOpen(true);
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
                </div>

                {task.description && (
                  <p className="mt-2 text-xs text-slate-500">
                    {task.description}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <select
                    id={`mobile-task-status-${task._id}`}
                    name="mobileStatus"
                    value={task.status}
                    disabled={updatingId === task._id}
                    onChange={(e) =>
                      handleStatusChange(task._id, e.target.value)
                    }
                    aria-label={`Status for ${task.title}`}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 disabled:opacity-60"
                  >
                    {TASK_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                  <select
                    id={`mobile-task-priority-${task._id}`}
                    name="mobilePriority"
                    value={task.priority}
                    disabled={updatingId === task._id}
                    onChange={(e) =>
                      handlePriorityChange(task._id, e.target.value)
                    }
                    aria-label={`Priority for ${task.title}`}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 disabled:opacity-60"
                  >
                    {PRIORITIES.map((priority) => (
                      <option key={priority} value={priority}>
                        {priority}
                      </option>
                    ))}
                  </select>
                  {task.dueDate && (
                    <span className="text-xs text-slate-500">
                      Due {formatDate(task.dueDate)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Pagination
            pagination={pagination}
            onPageChange={setPage}
            loading={loading}
          />
        </>
      )}

      <TaskFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={(task, action) => {
          setSuccessMessage(
            `Task "${task?.title || ""}" ${action === "updated" ? "updated" : "created"} successfully.`
          );
          reloadTasks();
        }}
        projects={projects}
        initialData={editingTask}
      />

      <ConfirmModal
        isOpen={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteLoading}
        title="Delete Task"
        message={`Are you sure you want to delete task "${deletingTask?.title}"?`}
      />
    </div>
  );
};

export default Tasks;
