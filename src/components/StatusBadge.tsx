import { connectionLabel, type ConnectionState } from "../lib/types";

interface StatusBadgeProps {
  state: ConnectionState | "checking";
  onClick?: () => void;
  compact?: boolean;
}

export function StatusBadge({ state, onClick, compact = false }: StatusBadgeProps) {
  const label = connectionLabel(state);
  const content = (
    <>
      <span aria-hidden="true" className={`status-dot status-dot--${state}`} />
      <span>{label}</span>
    </>
  );

  if (onClick) {
    return (
      <button
        aria-label={`${label}. Check connection again`}
        className={`status-badge status-badge--${state}${compact ? " status-badge--compact" : ""}`}
        onClick={onClick}
        title="Check connection again"
        type="button"
      >
        {content}
      </button>
    );
  }

  return (
    <span
      className={`status-badge status-badge--${state}${compact ? " status-badge--compact" : ""}`}
      role="status"
    >
      {content}
    </span>
  );
}
