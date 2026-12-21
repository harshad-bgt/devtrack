const LoadingSpinner = ({ label = "Loading...", fullScreen = false }) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center ${
        fullScreen ? "min-h-screen bg-slate-50" : "min-h-[40vh]"
      }`}
    >
      <div className="flex flex-col items-center gap-3">
        <div
          className="h-8 w-8 animate-spin rounded-full border-3 border-indigo-600 border-t-transparent"
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-slate-600">{label}</p>
      </div>
    </div>
  );
};

export default LoadingSpinner;
