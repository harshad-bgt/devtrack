import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import {
  ArrowRight,
  Bug,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListTodo,
  Plus,
} from "lucide-react";
import { getErrorMessage } from "../api/axios";
import { dashboardApi } from "../api/resources";
import { useAuth } from "../context/AuthContext";
import AlertBanner from "../components/AlertBanner";
import Badge from "../components/Badge";
import LoadingSpinner from "../components/LoadingSpinner";
import ProjectFormModal from "../components/ProjectFormModal";
import { formatDate } from "../utils/formatters";

const Dashboard = () => {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const reloadDashboard = () => {
    setError("");
    setLoading(true);
    setRefreshKey((prev) => prev + 1);
  };

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    dashboardApi
      .getStats({ signal: controller.signal })
      .then((data) => {
        if (active) {
          setError("");
          setDashboard(data);
        }
      })
      .catch((err) => {
        if (active && !axios.isCancel(err)) {
          setError(getErrorMessage(err, "Failed to load dashboard data"));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [refreshKey]);

  if (loading) {
    return <LoadingSpinner label="Loading dashboard..." />;
  }

  if (error) {
    return <AlertBanner variant="error" message={error} onRetry={reloadDashboard} />;
  }

  const stats = dashboard?.stats || {};
  const recentProjects = dashboard?.recentProjects || [];
  const recentTasks = dashboard?.recentTasks || [];

  const totalTasks = stats.totalTasks || 0;
  const todoPercent = totalTasks
    ? Math.round((stats.pendingTasks / totalTasks) * 100)
    : 0;
  const inProgressPercent = totalTasks
    ? Math.round((stats.inProgressTasks / totalTasks) * 100)
    : 0;
  const donePercent = totalTasks
    ? Math.max(0, 100 - todoPercent - inProgressPercent)
    : 0;

  const statCards = [
    {
      label: "Total Projects",
      value: stats.totalProjects ?? 0,
      icon: FolderKanban,
      iconBg: "bg-indigo-50 text-indigo-600",
      to: "/projects",
    },
    {
      label: "Total Tasks",
      value: stats.totalTasks ?? 0,
      icon: ListTodo,
      iconBg: "bg-slate-100 text-slate-700",
      to: "/tasks",
    },
    {
      label: "Pending Tasks",
      value: stats.pendingTasks ?? 0,
      icon: Clock,
      iconBg: "bg-slate-100 text-slate-600",
      to: "/tasks",
    },
    {
      label: "In Progress",
      value: stats.inProgressTasks ?? 0,
      icon: Clock,
      iconBg: "bg-amber-50 text-amber-600",
      to: "/tasks",
    },
    {
      label: "Completed Tasks",
      value: stats.completedTasks ?? 0,
      icon: CheckCircle2,
      iconBg: "bg-emerald-50 text-emerald-600",
      to: "/tasks",
    },
  ];

  return (
    <div className="space-y-6">
      <AlertBanner
        variant="success"
        message={successMessage}
        onDismiss={() => setSuccessMessage("")}
      />

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
            Hello, {user?.name}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Here is a live summary of your projects, tasks, and open issues.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setProjectModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>New Project</span>
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-200 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">
                  {card.label}
                </span>
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${card.iconBg}`}
                >
                  <Icon className="h-4.5 w-4.5" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold text-slate-900">
                {card.value}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Progress Visualization + Issue/Project Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Overall Task Progress
              </h3>
              <p className="mt-0.5 text-sm text-slate-500">
                {stats.completedTasks ?? 0} of {totalTasks} tasks completed
              </p>
            </div>
            <span className="text-2xl font-bold text-indigo-600">
              {stats.completionRate ?? 0}%
            </span>
          </div>

          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="flex h-full w-full">
              {stats.completedTasks > 0 && (
                <div
                  className="bg-emerald-500 transition-all duration-300"
                  style={{ width: `${donePercent}%` }}
                  title={`Done: ${stats.completedTasks}`}
                />
              )}
              {stats.inProgressTasks > 0 && (
                <div
                  className="bg-amber-400 transition-all duration-300"
                  style={{ width: `${inProgressPercent}%` }}
                  title={`In Progress: ${stats.inProgressTasks}`}
                />
              )}
              {stats.pendingTasks > 0 && (
                <div
                  className="bg-slate-300 transition-all duration-300"
                  style={{ width: `${todoPercent}%` }}
                  title={`Todo: ${stats.pendingTasks}`}
                />
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600">
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
              Done ({stats.completedTasks ?? 0})
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              In Progress ({stats.inProgressTasks ?? 0})
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
              Todo ({stats.pendingTasks ?? 0})
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900">
              Issues &amp; Projects
            </h3>
            <Link
              to="/issues"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              <Bug className="h-3.5 w-3.5" />
              <span>Issues</span>
            </Link>
          </div>

          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Active Projects</span>
              <span className="font-semibold text-slate-900">
                {stats.activeProjects ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Completed Projects</span>
              <span className="font-semibold text-slate-900">
                {stats.completedProjects ?? 0}
              </span>
            </div>
            <div className="border-t border-slate-100 pt-3 flex items-center justify-between text-sm">
              <span className="text-slate-600">Open Issues</span>
              <span className="font-semibold text-rose-600">
                {stats.openIssues ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">In-Progress Issues</span>
              <span className="font-semibold text-amber-600">
                {stats.inProgressIssues ?? 0}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600">Resolved Issues</span>
              <span className="font-semibold text-emerald-600">
                {stats.resolvedIssues ?? 0}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Projects & Recent Tasks */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Projects */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-base font-semibold text-slate-900">
              Recent Projects
            </h3>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              <span>View all</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {recentProjects.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm text-slate-500">
                No projects yet. Create your first project to get started.
              </p>
              <button
                type="button"
                onClick={() => setProjectModalOpen(true)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-4 w-4" />
                <span>Create Project</span>
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentProjects.map((project) => {
                const taskTotal = project.taskStats?.total || 0;
                const taskDone = project.taskStats?.completed || 0;
                return (
                  <li key={project._id}>
                    <Link
                      to={`/projects/${project._id}`}
                      className="flex items-center justify-between gap-4 px-6 py-4 transition hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {project.name}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {taskDone}/{taskTotal} tasks done
                          {project.deadline
                            ? ` • Due ${formatDate(project.deadline)}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge value={project.priority} />
                        <Badge value={project.status} />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Recent Tasks */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <h3 className="text-base font-semibold text-slate-900">
              Recent Tasks
            </h3>
            <Link
              to="/tasks"
              className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-700"
            >
              <span>View all</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {recentTasks.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm text-slate-500">
                No tasks created yet. Add tasks inside a project or the Tasks
                page.
              </p>
              <Link
                to="/tasks"
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <span>Go to Tasks</span>
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentTasks.map((task) => (
                <li
                  key={task._id}
                  className="flex items-center justify-between gap-4 px-6 py-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {task.title}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-500">
                      {task.project?.name || "Unknown Project"}
                      {task.dueDate ? ` • Due ${formatDate(task.dueDate)}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge value={task.priority} />
                    <Badge value={task.status} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ProjectFormModal
        isOpen={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        onSaved={(project) => {
          setSuccessMessage(
            project?.name
              ? `Project "${project.name}" created successfully.`
              : "Project created successfully."
          );
          reloadDashboard();
        }}
      />
    </div>
  );
};

export default Dashboard;
