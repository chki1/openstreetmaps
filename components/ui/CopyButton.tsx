"use client";

import { useEffect, useRef, useState } from "react";
import { IconCheck, IconCopy } from "./icons";

/** Утгыг санах ойд хуулж, богино хугацаанд "Хуулсан" гэж харуулна. */
export function CopyButton({ value, label, className = "" }: { value: string; label: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return; // Хөтөч санах ойд хандахыг зөвшөөрөөгүй.
    }
    setCopied(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <button
      type="button"
      onClick={copy}
      title={label}
      aria-label={label}
      className={`inline-grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors hover:bg-line/60 ${
        copied ? "text-emerald-600 dark:text-emerald-400" : "text-muted hover:text-ink"
      } ${className}`}
    >
      {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
      <span className="sr-only" aria-live="polite">
        {copied ? "Хуулсан" : ""}
      </span>
    </button>
  );
}
