"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

export type SmartSelectOption = {
  value: string;
  label: string;
  sublabel?: string;
  disabled?: boolean;
};

type SmartSelectProps = {
  options: SmartSelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  placeholder?: string;
  ariaLabel?: string;
  required?: boolean;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  onSearchChange?: (query: string) => void;
  allowClear?: boolean;
  id?: string;
  className?: string;
};

export function SmartSelect({
  options,
  value: controlledValue,
  defaultValue = "",
  onChange,
  name,
  placeholder = "Select",
  ariaLabel,
  required = false,
  disabled = false,
  searchable,
  searchPlaceholder = "Search…",
  onSearchChange,
  allowClear = false,
  id,
  className = "",
}: SmartSelectProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const value = controlledValue !== undefined ? controlledValue : uncontrolledValue;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [openUpward, setOpenUpward] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const isSearchable = searchable ?? (options.length >= 8 || Boolean(onSearchChange));
  const selected = options.find((opt) => opt.value === value);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || onSearchChange) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel?.toLowerCase().includes(q) ?? false),
    );
  }, [options, query, onSearchChange]);

  useEffect(() => {
    if (!open) return;
    const rect = rootRef.current?.getBoundingClientRect();
    if (rect) {
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 280 && rect.top > spaceBelow);
    }
    const timer = window.setTimeout(() => {
      if (isSearchable) searchRef.current?.focus();
    }, 10);

    const handleOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, isSearchable]);

  function handleToggle() {
    if (disabled) return;
    setOpen((prev) => {
      if (!prev) {
        setQuery("");
        setActiveIndex(filtered.findIndex((opt) => opt.value === value));
      }
      return !prev;
    });
  }

  function handleSelect(nextValue: string) {
    if (controlledValue === undefined) {
      setUncontrolledValue(nextValue);
    }
    onChange?.(nextValue);
    setOpen(false);
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (!open) {
      if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        handleToggle();
      }
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => Math.min(filtered.length - 1, prev + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => Math.max(0, prev - 1));
    } else if (event.key === "Enter" && activeIndex >= 0 && filtered[activeIndex]) {
      event.preventDefault();
      if (!filtered[activeIndex].disabled) {
        handleSelect(filtered[activeIndex].value);
      }
    }
  }

  return (
    <div
      ref={rootRef}
      className={`ux-select-root ${className}`.trim()}
      onKeyDown={handleKeyDown}
    >
      {name && <input type="hidden" name={name} value={value} />}
      {required && !value && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          className="ux-select-required-proxy"
        />
      )}
      <button
        id={id}
        type="button"
        role="combobox"
        aria-controls={listboxId}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={handleToggle}
        className="ux-select-trigger"
      >
        <span className={selected ? "ux-select-value" : "ux-select-placeholder"}>
          {selected ? selected.label : placeholder}
        </span>
        <span className="ux-select-chevron" aria-hidden="true">
          ▾
        </span>
      </button>

      {open && (
        <>
          <div className="ux-select-backdrop" onClick={() => setOpen(false)} />
          <div
            className={`ux-select-popover ${openUpward ? "ux-select-popover-up" : ""}`}
            role="dialog"
            aria-label={ariaLabel ?? placeholder}
          >
            <div className="ux-select-sheet-head">
              <strong>{ariaLabel ?? placeholder}</strong>
              <button
                type="button"
                className="ux-select-close"
                onClick={() => setOpen(false)}
              >
                Close
              </button>
            </div>
            {isSearchable && (
              <div className="ux-select-search-wrap">
                <input
                  ref={searchRef}
                  type="search"
                  className="ux-select-search"
                  placeholder={searchPlaceholder}
                  value={query}
                  onChange={(event) => {
                    const next = event.target.value;
                    setQuery(next);
                    setActiveIndex(0);
                    onSearchChange?.(next);
                  }}
                />
              </div>
            )}
            {allowClear && value && !required && (
              <div className="ux-select-actions-bar">
                <button
                  type="button"
                  className="ux-select-action-link"
                  onClick={() => handleSelect("")}
                >
                  Clear selection
                </button>
              </div>
            )}
            <ul id={listboxId} role="listbox" className="ux-select-list">
              {filtered.length === 0 ? (
                <li className="ux-select-empty">No matching options</li>
              ) : (
                filtered.map((opt, index) => {
                  const isSelected = opt.value === value;
                  const isActive = index === activeIndex;
                  return (
                    <li key={opt.value}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={opt.disabled}
                        onClick={() => handleSelect(opt.value)}
                        className={`ux-select-option ${isSelected ? "is-selected" : ""} ${isActive ? "is-active" : ""}`}
                      >
                        <span className="ux-select-radio" aria-hidden="true">
                          {isSelected ? "●" : "○"}
                        </span>
                        <span className="ux-select-option-text">
                          <span>{opt.label}</span>
                          {opt.sublabel && <small>{opt.sublabel}</small>}
                        </span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

type MultiSelectDropdownProps = {
  options: SmartSelectOption[];
  values: string[];
  onChange: (values: string[]) => void;
  name?: string;
  allLabel?: string;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  id?: string;
  className?: string;
};

export function MultiSelectDropdown({
  options,
  values,
  onChange,
  name,
  allLabel = "All",
  placeholder = "Select",
  ariaLabel,
  disabled = false,
  searchable,
  searchPlaceholder = "Search…",
  id,
  className = "",
}: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [openUpward, setOpenUpward] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const isSearchable = searchable ?? options.length >= 8;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel?.toLowerCase().includes(q) ?? false),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const rect = rootRef.current?.getBoundingClientRect();
    if (rect) {
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 300 && rect.top > spaceBelow);
    }
    const timer = window.setTimeout(() => {
      if (isSearchable) searchRef.current?.focus();
    }, 10);

    const handleOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, isSearchable]);

  const selectedLabels = options
    .filter((opt) => values.includes(opt.value))
    .map((opt) => opt.label);

  const displayLabel =
    values.length === 0
      ? allLabel || placeholder
      : selectedLabels.length <= 2 && selectedLabels.length > 0
        ? selectedLabels.join(", ")
        : `${values.length} selected`;

  function toggleValue(val: string) {
    if (values.includes(val)) {
      onChange(values.filter((v) => v !== val));
    } else {
      onChange([...values, val]);
    }
  }

  function selectAll() {
    onChange(filtered.filter((o) => !o.disabled).map((o) => o.value));
  }

  function clearAll() {
    onChange([]);
  }

  return (
    <div ref={rootRef} className={`ux-select-root ${className}`.trim()}>
      {name &&
        values.map((val) => (
          <input key={val} type="hidden" name={name} value={val} />
        ))}
      <button
        id={id}
        type="button"
        role="combobox"
        aria-controls={listboxId}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          setOpen((prev) => {
            if (!prev) setQuery("");
            return !prev;
          });
        }}
        className="ux-select-trigger"
      >
        <span className={values.length > 0 ? "ux-select-value" : "ux-select-placeholder"}>
          {displayLabel}
        </span>
        <span className="ux-select-chevron" aria-hidden="true">
          ▾
        </span>
      </button>

      {open && (
        <>
          <div className="ux-select-backdrop" onClick={() => setOpen(false)} />
          <div
            className={`ux-select-popover ${openUpward ? "ux-select-popover-up" : ""}`}
            role="dialog"
            aria-label={ariaLabel ?? placeholder}
          >
            <div className="ux-select-sheet-head">
              <strong>{ariaLabel ?? placeholder}</strong>
              <button
                type="button"
                className="ux-select-close"
                onClick={() => setOpen(false)}
              >
                Done
              </button>
            </div>
            {isSearchable && (
              <div className="ux-select-search-wrap">
                <input
                  ref={searchRef}
                  type="search"
                  className="ux-select-search"
                  placeholder={searchPlaceholder}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
            )}
            <div className="ux-select-actions-bar">
              <button
                type="button"
                className="ux-select-action-link"
                onClick={selectAll}
              >
                Select all
              </button>
              <button
                type="button"
                className="ux-select-action-link"
                onClick={clearAll}
              >
                Clear selection
              </button>
            </div>
            <ul
              id={listboxId}
              role="listbox"
              aria-multiselectable="true"
              className="ux-select-list"
            >
              {filtered.length === 0 ? (
                <li className="ux-select-empty">No matching options</li>
              ) : (
                filtered.map((opt) => {
                  const checked = values.includes(opt.value);
                  return (
                    <li key={opt.value}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={checked}
                        disabled={opt.disabled}
                        onClick={() => toggleValue(opt.value)}
                        className={`ux-select-option ${checked ? "is-selected" : ""}`}
                      >
                        <span className="ux-select-checkbox" aria-hidden="true">
                          {checked ? "☑" : "☐"}
                        </span>
                        <span className="ux-select-option-text">
                          <span>{opt.label}</span>
                          {opt.sublabel && <small>{opt.sublabel}</small>}
                        </span>
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
