"use client";

// Apple маягийн асаах/унтраах товч: role="switch", Space/Enter-ээр ажиллана.

type SwitchProps = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label?: string;
  className?: string;
};

export function Switch({ checked, onCheckedChange, label, className }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`osm-switch ${className ?? ""}`}
      onClick={() => onCheckedChange(!checked)}
    >
      <span className="osm-switch__knob" aria-hidden="true" />
    </button>
  );
}
