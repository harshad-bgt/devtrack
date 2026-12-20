import { BADGE_STYLES } from "../utils/formatters";

const Badge = ({ value, className = "" }) => {
  const style =
    BADGE_STYLES[value] || "bg-slate-100 text-slate-700 border-slate-200";

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style} ${className}`}
    >
      {value}
    </span>
  );
};

export default Badge;
