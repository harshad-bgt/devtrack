export const PROJECT_STATUSES = ["Planning", "Active", "Completed"];
export const PRIORITIES = ["Low", "Medium", "High"];
export const TASK_STATUSES = ["Todo", "In Progress", "Done"];
export const ISSUE_SEVERITIES = ["Low", "Medium", "High", "Critical"];
export const ISSUE_STATUSES = ["Open", "In Progress", "Resolved"];

export const BADGE_STYLES = {
  // Project statuses
  Planning: "bg-slate-100 text-slate-700 border-slate-200",
  Active: "bg-indigo-50 text-indigo-700 border-indigo-200",
  Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",

  // Task statuses
  Todo: "bg-slate-100 text-slate-700 border-slate-200",
  "In Progress": "bg-amber-50 text-amber-700 border-amber-200",
  Done: "bg-emerald-50 text-emerald-700 border-emerald-200",

  // Issue statuses
  Open: "bg-rose-50 text-rose-700 border-rose-200",
  Resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",

  // Priorities & Severities
  Low: "bg-slate-100 text-slate-600 border-slate-200",
  Medium: "bg-blue-50 text-blue-700 border-blue-200",
  High: "bg-orange-50 text-orange-700 border-orange-200",
  Critical: "bg-rose-100 text-rose-800 border-rose-300",
};

export const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
};

export const toDateInputValue = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

export const getInitials = (name) => {
  if (!name) return "DT";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};
