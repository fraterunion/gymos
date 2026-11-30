"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { adminInput } from "@/lib/adminSurface";

type Option = { value: string; label: string };

/**
 * Multiselect anchored to its trigger with the Popover API. Light-dismiss, focus
 * return, and top-layer placement come from the browser. Arrow keys move inside
 * the listbox; Enter and Space toggle the active option.
 */
export function FilterMultiSelect({
  field,
  options,
  selected,
  onChange,
  searchable = false,
}: {
  field: string;
  options: readonly Option[];
  selected: readonly string[];
  onChange: (values: string[]) => void;
  searchable?: boolean;
}) {
  const reactId = useId();
  const panelId = `filter-panel-${reactId}`;
  const listId = `filter-list-${reactId}`;
  const labelId = `filter-label-${reactId}`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedLabels = options.filter((option) => selected.includes(option.value)).map((option) => option.label);
  const summary = selectedLabels.length === 0
    ? "Todos"
    : selectedLabels.length === 1
      ? selectedLabels[0]
      : `${selectedLabels.length} seleccionados`;

  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("es");
    if (!needle) return options;
    return options.filter((option) => option.label.toLocaleLowerCase("es").includes(needle));
  }, [options, query]);
  const activeIndex = filtered.length === 0 ? 0 : Math.min(active, filtered.length - 1);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      (searchRef.current ?? listRef.current)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  function toggle(value: string) {
    onChange(selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value]);
  }

  function move(delta: number) {
    if (filtered.length === 0) return;
    setActive((current) => (current + delta + filtered.length) % filtered.length);
    listRef.current?.focus();
  }

  function onListKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActive(Math.max(0, filtered.length - 1));
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const option = filtered[activeIndex];
      if (option) toggle(option.value);
    }
  }

  const activeId = filtered[activeIndex] ? `${listId}-${filtered[activeIndex].value}` : undefined;

  return (
    <div className="min-w-0">
      <button
        type="button"
        popoverTarget={panelId}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        className={`${adminInput} flex items-center justify-between gap-3 text-left`}
      >
        <span className="min-w-0">
          <span className="text-zinc-500">{field}: </span>
          <span className="text-zinc-900">{summary}</span>
        </span>
        <Chevron />
      </button>
      <div
        id={panelId}
        popover="auto"
        className="comm-filter-panel"
        onToggle={(event) => {
          const next = event.currentTarget.matches(":popover-open");
          setOpen(next);
          setActive(0);
          if (!next) setQuery("");
        }}
      >
        <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-3 py-2">
          <p id={labelId} className="text-sm font-medium text-zinc-900">{field}</p>
          <button
            type="button"
            className="text-xs text-zinc-500 hover:text-zinc-900 disabled:opacity-40"
            disabled={selected.length === 0}
            onClick={() => onChange([])}
          >
            Quitar selección
          </button>
        </div>
        {searchable ? (
          <div className="border-b border-zinc-100 px-3 py-2">
            <label className="sr-only" htmlFor={`${listId}-search`}>Buscar en {field}</label>
            <input
              ref={searchRef}
              id={`${listId}-search`}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  listRef.current?.focus();
                }
              }}
              placeholder="Buscar"
              autoComplete="off"
              className="w-full bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-400"
            />
          </div>
        ) : null}
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-multiselectable="true"
          aria-labelledby={labelId}
          aria-activedescendant={activeId}
          tabIndex={0}
          onKeyDown={onListKeyDown}
          className="max-h-64 overflow-y-auto overscroll-contain py-1 outline-none"
        >
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-zinc-500">Sin coincidencias</p>
          ) : filtered.map((option, index) => {
            const on = selected.includes(option.value);
            return (
              <div
                key={option.value}
                id={`${listId}-${option.value}`}
                role="option"
                aria-selected={on}
                onMouseEnter={() => setActive(index)}
                onClick={() => toggle(option.value)}
                className={`flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm ${
                  index === activeIndex ? "bg-zinc-100 text-zinc-900" : "text-zinc-800"
                }`}
              >
                <span
                  aria-hidden
                  className={`flex size-4 shrink-0 items-center justify-center rounded border ${
                    on ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-300 bg-white"
                  }`}
                >
                  {on ? <Check /> : null}
                </span>
                {option.label}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Chevron() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden className="shrink-0 text-zinc-400">
      <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Check() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden>
      <path d="M2 5.2 4.1 7.2 8 2.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
