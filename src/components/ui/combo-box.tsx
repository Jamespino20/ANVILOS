"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ComboOption {
  value: string;
  hint?: string;
}

interface ComboBoxProps {
  value: string;
  onChange: (v: string) => void;
  /** Fired when the user picks an option (vs. free typing). */
  onSelect?: (v: string) => void;
  options: ComboOption[];
  placeholder?: string;
  uppercase?: boolean;
}

/**
 * Theme-matched combobox — replaces the native datalist popup (unstyled
 * black box) with a HELM-styled dropdown. Free typing allowed; picking an
 * option fires onSelect for autofill side-effects.
 */
export function ComboBox({
  value,
  onChange,
  onSelect,
  options,
  placeholder,
  uppercase,
}: ComboBoxProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDown(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);

  const q = value.trim().toLowerCase();
  const filtered = q
    ? options.filter(
        (o) =>
          o.value.toLowerCase().includes(q) ||
          (o.hint || "").toLowerCase().includes(q),
      )
    : options;
  const shown = filtered.slice(0, 8);

  function pick(v: string) {
    onChange(v);
    onSelect?.(v);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className="relative">
      <input
        value={value}
        onChange={(e) =>
          onChange(uppercase ? e.target.value.toUpperCase() : e.target.value)
        }
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (e.key === "Enter" && shown.length === 1) pick(shown[0].value);
        }}
        placeholder={placeholder}
        autoComplete="off"
        className={cn(
          "w-full pl-3 pr-9 py-2 border border-[#e2e8f0] rounded-lg text-sm",
          "text-[#0e212c] bg-white focus:outline-none focus:border-[#fd761a]",
          "focus:ring-2 focus:ring-[#fd761a]/10 transition-all",
          uppercase && "font-mono uppercase",
        )}
      />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setOpen((o) => !o)}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-[#64748b] transition-colors"
      >
        <ChevronDown
          className={cn("h-4 w-4 transition-transform", open && "rotate-180")}
        />
      </button>
      {open && shown.length > 0 && (
        <div className="absolute z-50 left-0 right-0 mt-1.5 bg-white border border-[#e2e8f0] rounded-lg shadow-xl shadow-black/10 overflow-hidden">
          <div className="max-h-56 overflow-y-auto py-1">
            {shown.map((o) => {
              const active =
                o.value.toLowerCase() === value.trim().toLowerCase();
              return (
                <button
                  key={o.value}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(o.value)}
                  className={cn(
                    "w-full flex items-center gap-2 px-3.5 py-2 text-left text-sm transition-colors",
                    active
                      ? "bg-[#fd761a]/10 text-[#0e212c]"
                      : "text-[#0e212c] hover:bg-[#f8fafc]",
                  )}
                >
                  {active ? (
                    <Check className="h-3.5 w-3.5 text-[#fd761a] shrink-0" />
                  ) : (
                    <span className="w-3.5 shrink-0" />
                  )}
                  <span className={cn("font-medium", uppercase && "font-mono")}>
                    {o.value}
                  </span>
                  {o.hint && (
                    <span className="text-xs text-[#94a3b8] truncate ml-auto pl-2">
                      {o.hint}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
