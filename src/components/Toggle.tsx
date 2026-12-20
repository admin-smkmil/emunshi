interface ToggleProps {
  checked: boolean;
  description: string;
  disabled?: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}

export function Toggle({
  checked,
  description,
  disabled = false,
  label,
  onChange,
}: ToggleProps) {
  return (
    <div className="setting-row">
      <div className="setting-row__copy">
        <span className="setting-row__label">{label}</span>
        <span className="setting-row__description">{description}</span>
      </div>
      <button
        aria-checked={checked}
        aria-label={label}
        className={`toggle${checked ? " toggle--on" : ""}`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        role="switch"
        type="button"
      >
        <span className="toggle__thumb" aria-hidden="true" />
      </button>
    </div>
  );
}
