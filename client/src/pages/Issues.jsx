import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { Bug, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { getErrorMessage } from "../api/axios";
import { issuesApi, projectsApi } from "../api/resources";
import AlertBanner from "../components/AlertBanner";
import Badge from "../components/Badge";
import ConfirmModal from "../components/ConfirmModal";
import IssueFormModal from "../components/IssueFormModal";
import LoadingSpinner from "../components/LoadingSpinner";
import Pagination from "../components/Pagination";
import {
  ISSUE_SEVERITIES,
  ISSUE_STATUSES,
  formatDate,
} from "../utils/formatters";

const ISSUES_PAGE_SIZE = 10;
const ISSUE_SORT_OPTIONS = [
  { value: "createdAt:desc", label: "Newest first" },
  { value: "createdAt:asc", label: "Oldest first" },
  { value: "severity:desc", label: "Severity (Z–A)" },
  { value: "title:asc", label: "Title (A–Z)" },
];

const Issues = () => {
  const [issues, setIssues] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [projects, setProjects] = useState([]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortOption, setSortOption] = useState("createdAt:desc");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState(null);
  const [deletingIssue, setDeletingIssue] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const reloadIssues = () => setRefreshKey((prev) => prev + 1);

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
        // Project filter list is optional if issues request also reports an error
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
          limit: ISSUES_PAGE_SIZE,
          sortBy,
          sortOrder,
        };
        if (search.trim()) params.search = search.trim();
        if (projectFilter) params.project = projectFilter;
        if (severityFilter) params.severity = severityFilter;
        if (statusFilter) params.status = statusFilter;

        const data = await issuesApi.list(params, { signal: controller.signal });
        if (active) {
          setError("");
          setIssues(data.issues || []);
          setPagination(data.pagination || null);
        }
      } catch (err) {
        if (active && !axios.isCancel(err)) {
          setError(getErrorMessage(err, "Failed to load issues"));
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
  }, [search, projectFilter, severityFilter, statusFilter, sortOption, page, refreshKey]);

  const handleStatusChange = async (issueId, status) => {
    setUpdatingId(issueId);
    try {
      const data = await issuesApi.updateStatus(issueId, status);
      setIssues((prev) =>
        prev.map((issue) => (issue._id === issueId ? data.issue : issue))
      );
      setSuccessMessage(`Issue marked as "${status}".`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update issue status"));
    } finally {
      setUpdatingId("");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingIssue) return;
    setDeleteLoading(true);
    try {
      const deletedTitle = deletingIssue.title;
      await issuesApi.remove(deletingIssue._id);
      setDeletingIssue(null);
      setSuccessMessage(`Issue "${deletedTitle}" deleted successfully.`);
      if (issues.length === 1 && page > 1) {
        setPage((prev) => prev - 1);
      } else {
        reloadIssues();
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete issue"));
      setDeletingIssue(null);
    } finally {
      setDeleteLoading(false);
    }
  };

  const hasFilters = Boolean(
    search.trim() || projectFilter || severityFilter || statusFilter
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
              id="issue-search"
              name="search"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search issues..."
              aria-label="Search issues"
              className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>

          <select
            id="issue-project-filter"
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
            id="issue-severity-filter"
            name="severity"
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by severity"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            <option value="">All Severities</option>
            {ISSUE_SEVERITIES.map((severity) => (
              <option key={severity} value={severity}>
                {severity}
              </option>
            ))}
          </select>

          <select
            id="issue-status-filter"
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
            {ISSUE_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>

          <select
            id="issue-sort-filter"
            name="sort"
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value);
              setPage(1);
            }}
            aria-label="Sort issues"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          >
            {ISSUE_SORT_OPTIONS.map((opt) => (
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
                setSeverityFilter("");
                setStatusFilter("");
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
              setEditingIssue(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Report Issue</span>
          </button>
        </div>
      </div>

      {!loading && projectsLoaded && projects.length === 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Create a project first before reporting issues.{" "}
          <Link to="/projects" className="font-semibold underline">
            Go to Projects
          </Link>
        </div>
      )}

      <AlertBanner
        variant="error"
        message={error}
        onRetry={reloadIssues}
        onDismiss={() => setError("")}
      />

      {loading ? (
        <LoadingSpinner label="Loading issues..." />
      ) : issues.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <Bug className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            {hasFilters ? "No matching issues" : "No issues reported"}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {hasFilters
              ? "Try changing or clearing your active filters."
              : "Log bugs and track their resolution status across your projects."}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs md:block">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Issue</th>
                  <th className="px-4 py-3.5">Project</th>
                  <th className="px-4 py-3.5">Severity</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Reported</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {issues.map((issue) => (
                  <tr key={issue._id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <p className="font-medium text-slate-900">{issue.title}</p>
                      {issue.description && (
                        <p className="mt-0.5 line-clamp-1 max-w-md text-xs text-slate-500">
                          {issue.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      {issue.project?._id ? (
                        <Link
                          to={`/projects/${issue.project._id}`}
                          className="font-medium text-indigo-600 hover:text-indigo-700"
                        >
                          {issue.project.name}
                        </Link>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <Badge value={issue.severity} />
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <select
                        id={`issue-status-${issue._id}`}
                        name="status"
                        value={issue.status}
                        disabled={updatingId === issue._id}
                        onChange={(e) =>
                          handleStatusChange(issue._id, e.target.value)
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
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-slate-500">
                      {formatDate(issue.createdAt)}
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingIssue(issue);
                            setModalOpen(true);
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
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {issues.map((issue) => (
              <div
                key={issue._id}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {issue.title}
                    </p>
                    {issue.project?._id && (
                      <Link
                        to={`/projects/${issue.project._id}`}
                        className="mt-0.5 inline-block text-xs font-medium text-indigo-600"
                      >
                        {issue.project.name}
                      </Link>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingIssue(issue);
                        setModalOpen(true);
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
                </div>

                {issue.description && (
                  <p className="mt-2 text-xs text-slate-500">
                    {issue.description}
                  </p>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Badge value={issue.severity} />
                  <select
                    id={`mobile-issue-status-${issue._id}`}
                    name="mobileStatus"
                    value={issue.status}
                    disabled={updatingId === issue._id}
                    onChange={(e) =>
                      handleStatusChange(issue._id, e.target.value)
                    }
                    aria-label={`Status for ${issue.title}`}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 disabled:opacity-60"
                  >
                    {ISSUE_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs text-slate-400">
                    {formatDate(issue.createdAt)}
                  </span>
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

      <IssueFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={(issue, action) => {
          setSuccessMessage(
            `Issue "${issue?.title || ""}" ${action === "updated" ? "updated" : "reported"} successfully.`
          );
          reloadIssues();
        }}
        projects={projects}
        initialData={editingIssue}
      />

      <ConfirmModal
        isOpen={Boolean(deletingIssue)}
        onClose={() => setDeletingIssue(null)}
        onConfirm={handleConfirmDelete}
        loading={deleteLoading}
        title="Delete Issue"
        message={`Are you sure you want to delete issue "${deletingIssue?.title}"?`}
      />
    </div>
  );
};

export default Issues;
