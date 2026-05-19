import { useState, type ReactNode } from "react";

interface ConfirmedActionButtonProps {
  label: string;
  confirmLabel?: string;
  warning: string;
  disabled?: boolean;
  icon?: ReactNode;
  onConfirm: () => void;
}

export function ConfirmedActionButton({
  label,
  confirmLabel = `Confirm ${label.toLowerCase()}`,
  warning,
  disabled = false,
  icon,
  onConfirm
}: ConfirmedActionButtonProps) {
  const [pending, setPending] = useState(false);

  if (!pending) {
    return (
      <button type="button" disabled={disabled} onClick={() => setPending(true)}>
        {icon}
        {label}
      </button>
    );
  }

  return (
    <span className="confirmed-action" role="group" aria-label={`${label} confirmation`}>
      <span className="inline-error">{warning}</span>
      <button
        type="button"
        onClick={() => {
          setPending(false);
          onConfirm();
        }}
      >
        {icon}
        {confirmLabel}
      </button>
      <button type="button" onClick={() => setPending(false)}>
        Cancel
      </button>
    </span>
  );
}
