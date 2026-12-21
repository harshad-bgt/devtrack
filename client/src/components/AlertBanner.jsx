import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

const VARIANT_STYLES = {
  error: {
    container: "border-rose-200 bg-rose-50 text-rose-800",
    icon: AlertCircle,
    role: "alert",
  },
  success: {
    container: "border-emerald-200 bg-emerald-50 text-emerald-800",
    icon: CheckCircle2,
    role: "status",
  },
  info: {
    container: "border-indigo-200 bg-indigo-50 text-indigo-800",
    icon: Info,
    role: "status",
  },
};

const AlertBanner = ({
  variant = "error",
  message,
  onDismiss,
  onRetry,
  className = "",
}) => {
  if (!message) return null;

  const config = VARIANT_STYLES[variant] || VARIANT_STYLES.error;
  const Icon = config.icon;

  return (
    <div
      role={config.role}
      aria-live="polite"
      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${config.container} ${className}`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
        <span className="break-words">{message}</span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="rounded-lg bg-white/80 px-2.5 py-1 text-xs font-semibold text-current ring-1 ring-current/20 transition hover:bg-white"
          >
            Retry
          </button>
        )}
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="rounded-lg p-1 opacity-75 transition hover:bg-black/5 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
};

export default AlertBanner;
