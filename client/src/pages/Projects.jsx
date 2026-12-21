import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  Bug,
  Calendar,
  ExternalLink,
  FolderKanban,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { getErrorMessage } from "../api/axios";
import { projectsApi } from "../api/resources";
import AlertBanner from "../components/AlertBanner";
import Badge from "../components/Badge";
import ConfirmModal from "../components/ConfirmModal";
import LoadingSpinner from "../components/LoadingSpinner";
import Pagination from "../components/Pagination";
import ProjectFormModal from "../components/ProjectFormModal";
import { PRIORITIES, PROJECT_STATUSES, formatDate } from "../utils/formatters";

const PROJECTS_PAGE_SIZE = 9;
const PROJECT_SORT_OPTIONS = [
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
  { value: "deadline:asc", label: "Deadline (earliest)" },
  { value: "deadline:desc", label: "Deadline (latest)" },
  { value: "name:asc", label: "Name (A–Z)" },
];

const Projects = () => {
  const [projects, setProjects] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [sortOption, setSortOption] = useState("createdAt:desc");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [deletingProject, setDeletingProject] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const reloadProjects = () => setRefreshKey((prev) => prev + 1);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const [sortBy, sortOrder] = sortOption.split(":");
        const params = {
          page,
          limit: PROJECTS_PAGE_SIZE,
          sortBy,
          sortOrder,
        };
        if (search.trim()) params.search = search.trim();
        if (statusFilter) params.status = statusFilter;
        if (priorityFilter) params.priority = priorityFilter;

        const data = await projectsApi.list(params, {
          signal: controller.signal,
        });
        if (active) {
          setError("");
          setProjects(data.projects || []);
          setPagination(data.pagination || null);
        }
      } catch (err) {
        if (active && !axios.isCancel(err)) {
          setError(getErrorMessage(err, "Failed to load projects"));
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
  }, [search, statusFilter, priorityFilter, sortOption, page, refreshKey]);

  const handleOpenCreate = () => {
    setEditingProject(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (project) => {
    setEditingProject(project);
    setModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingProject) return;
    setDeleteLoading(true);
    try {
      const targetName = deletingProject.name;
      await projectsApi.remove(deletingProject._id);
      setDeletingProject(null);
      setSuccessMessage(`Project "${targetName}" deleted successfully.`);
      if (projects.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        reloadProjects();
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete project"));
      setDeletingProject(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const hasFilters = Boolean(search.trim() || statusFilter || priorityFilter);

  return (
    <div className="space-y-6">
      <AlertBanner
        variant="success"
        message={successMessage}
        onDismiss={() => setSuccessMessage("")}
      />

      {/* Top Action & Filter Bar */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative min-w-[12rem] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="project-search"
              name="search"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search projects..."
              aria-label="Search projects"
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <select
            id="project-status-filter"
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
            {PROJECT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            id="project-priority-filter"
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
            id="project-sort-filter"
            name="sort"
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value);
              setPage(1);
            }}
            aria-label="Sort projects"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            {PROJECT_SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("");
                setPriorityFilter("");
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Reset
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>New Project</span>
        </button>
      </div>

      <AlertBanner
        variant="error"
        message={error}
        onRetry={reloadProjects}
        onDismiss={() => setError("")}
      />

      {loading ? (
        <LoadingSpinner label="Loading projects..." />
      ) : projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
            <FolderKanban className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            {hasFilters ? "No matching projects" : "No projects yet"}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {hasFilters
              ? "Try clearing or changing your search and filter criteria."
              : "Create your first project to start tracking tasks and bugs."}
          </p>
          {!hasFilters && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span>Create Project</span>
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((project) => {
              const totalTasks = project.taskStats?.total || 0;
              const completedTasks = project.taskStats?.completed || 0;
              const progress = totalTasks
                ? Math.round((completedTasks / totalTasks) * 100)
                : 0;

              return (
                <article
                  key={project._id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        to={`/projects/${project._id}`}
                        className="text-base font-semibold text-slate-900 transition hover:text-indigo-600"
                      >
                        {project.name}
                      </Link>
                      <Badge value={project.status} />
                    </div>

                    <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm text-slate-500">
                      {project.description || "No description provided."}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <Badge value={project.priority} />
                      {project.openIssuesCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-medium text-rose-700">
                          <Bug className="h-3 w-3" />
                          {project.openIssuesCount} open issue
                          {project.openIssuesCount === 1 ? "" : "s"}
                        </span>
                      )}
                    </div>

                    {/* Task Progress */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                        <span>
                          Tasks: {completedTasks}/{totalTasks}
                        </span>
                        <span>{progress}%</span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-indigo-600 transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>

                    {/* Dates */}
                    <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        Start: {formatDate(project.startDate)}
                      </span>
                      <span>Deadline: {formatDate(project.deadline)}</span>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                    <Link
                      to={`/projects/${project._id}`}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600 hover:text-indigo-700"
                    >
                      <span>View Details</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(project)}
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
                        aria-label={`Edit ${project.name}`}
                        title="Edit project"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingProject(project)}
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Delete ${project.name}`}
                        title="Delete project"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination
            pagination={pagination}
            onPageChange={setPage}
            loading={loading}
          />
        </>
      )}

      <ProjectFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={(project, action) => {
          setSuccessMessage(
            `Project "${project?.name || ""}" ${action === "updated" ? "updated" : "created"} successfully.`
          );
          reloadProjects();
        }}
        initialData={editingProject}
      />

      <ConfirmModal
        isOpen={Boolean(deletingProject)}
        onClose={() => setDeletingProject(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteLoading}
        title="Delete Project"
        message={`Are you sure you want to delete "${deletingProject?.name}"? All tasks and issues associated with this project will also be permanently removed.`}
      />
    </div>
  );
};

export default Projects;
