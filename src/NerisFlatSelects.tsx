import {
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Search } from "lucide-react";
import { type NerisValueOption } from "./nerisMetadata";

function normalizeNerisEnumValue(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, "_").replace(/\//g, "_").toUpperCase();
  if (!cleaned) {
    return "";
  }
  return cleaned.replace(/[^A-Z0-9_|]/g, "");
}

interface NerisFlatMultiOptionSelectProps {
  inputId: string;
  value: string;
  options: NerisValueOption[];
  onChange: (nextValue: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  maxSelections?: number;
  usePortal?: boolean;
  disabled?: boolean;
  isOptionDisabled?: (optionValue: string) => boolean;
}

export function NerisFlatMultiOptionSelect({
  inputId,
  value,
  options,
  onChange,
  placeholder,
  searchPlaceholder,
  maxSelections,
  usePortal = false,
  disabled = false,
  isOptionDisabled,
}: NerisFlatMultiOptionSelectProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [panelStyle, setPanelStyle] = useState<CSSProperties>({});

  const selectedValues = Array.from(
    new Set(
      value
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0)
        .map((entry) => normalizeNerisEnumValue(entry)),
    ),
  );
  const selectedValueSet = new Set<string>(selectedValues);
  const selectionLimitReached =
    typeof maxSelections === "number" &&
    maxSelections > 0 &&
    selectedValueSet.size >= maxSelections;
  const selectedOptions = options.filter((option) =>
    selectedValueSet.has(normalizeNerisEnumValue(option.value)),
  );
  const normalizedSearch = searchTerm.trim().toLowerCase();
  const filteredOptions = normalizedSearch
    ? options.filter(
        (option) =>
          option.label.toLowerCase().includes(normalizedSearch) ||
          option.value.toLowerCase().includes(normalizedSearch),
      )
    : options;

  useLayoutEffect(() => {
    if (!isOpen || !usePortal || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openAbove = spaceBelow < 280 && spaceAbove > spaceBelow;
    const maxPanelHeight = openAbove ? Math.min(480, spaceAbove) : Math.min(480, Math.max(320, spaceBelow));
    setPanelStyle({
      position: "fixed",
      ...(openAbove ? { top: "auto", bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4, bottom: "auto" }),
      left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 280) - 8)),
      width: Math.max(rect.width, 280),
      maxHeight: `${maxPanelHeight}px`,
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
      zIndex: 100000,
    });
  }, [isOpen, usePortal]);

  useEffect(() => {
    if (!isOpen || disabled) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      const inContainer = containerRef.current?.contains(target);
      const inPanel = panelRef.current?.contains(target);
      if (!inContainer && !inPanel) {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen, disabled]);

  useEffect(() => {
    if (!isOpen || disabled) {
      return;
    }
    searchInputRef.current?.focus({ preventScroll: true });
  }, [isOpen, disabled]);

  return (
    <div className="neris-incident-type-select" ref={containerRef}>
      <button
        ref={triggerRef}
        id={inputId}
        type="button"
        className={`neris-incident-type-select-trigger${disabled ? " disabled" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        disabled={disabled}
        onMouseDown={(event) => {
          event.preventDefault();
        }}
        onClick={() => {
          if (disabled) {
            return;
          }
          if (!isOpen && usePortal && triggerRef.current) {
            const rect = triggerRef.current.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom - 12;
            const spaceAbove = rect.top - 12;
            const openAbove = spaceBelow < 280 && spaceAbove > spaceBelow;
            const maxPanelHeight = openAbove
              ? Math.min(480, spaceAbove)
              : Math.min(480, Math.max(320, spaceBelow));
            setPanelStyle({
              position: "fixed",
              ...(openAbove
                ? { top: "auto", bottom: window.innerHeight - rect.top + 4 }
                : { top: rect.bottom + 4, bottom: "auto" }),
              left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 280) - 8)),
              width: Math.max(rect.width, 280),
              maxHeight: `${maxPanelHeight}px`,
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              zIndex: 100000,
            });
          }
          setIsOpen((previous) => !previous);
          if (isOpen) {
            setSearchTerm("");
          }
        }}
      >
        <div className="neris-selected-pill-row">
          {selectedOptions.length ? (
            selectedOptions.map((selected) => (
              <span key={`${inputId}-${selected.value}`} className="neris-selected-pill">
                {selected.label}
              </span>
            ))
          ) : (
            <span
              className={
                placeholder && placeholder.length > 0 ? "neris-incident-type-placeholder" : undefined
              }
            >
              {placeholder ?? "Select one or more options"}
            </span>
          )}
        </div>
        <ChevronDown
          size={15}
          className={`neris-incident-type-trigger-icon${isOpen ? " open" : ""}`}
        />
      </button>

      {isOpen && !disabled ? (
        usePortal ? (
          createPortal(
            <div
              ref={panelRef}
              className="neris-incident-type-select-panel neris-incident-type-select-panel-portal"
              style={panelStyle}
              onWheel={(e) => e.stopPropagation()}
            >
              <div className="neris-incident-type-search-row">
                <Search size={14} />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchTerm}
                  placeholder={searchPlaceholder ?? "Search options..."}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
                {searchTerm ? (
                  <button
                    type="button"
                    className="neris-incident-type-search-clear"
                    onClick={() => setSearchTerm("")}
                  >
                    Clear
                  </button>
                ) : null}
              </div>
              {typeof maxSelections === "number" ? (
                <p
                  className={`neris-incident-type-selection-limit${
                    selectionLimitReached ? " reached" : ""
                  }`}
                >
                  Selected {selectedValueSet.size} of {maxSelections} allowed.
                </p>
              ) : null}
              <div
                className="neris-incident-type-options-scroll"
                role="listbox"
                onWheel={(e) => e.stopPropagation()}
              >
                {filteredOptions.length ? (
                  <div className="neris-incident-type-item-list">
                    {filteredOptions.map((option) => {
                      const optionNormalized = normalizeNerisEnumValue(option.value);
                      const isSelected = selectedValueSet.has(optionNormalized);
                      const optionDisabled = Boolean(isOptionDisabled?.(option.value));
                      const isDisabled = (selectionLimitReached && !isSelected) || optionDisabled;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          className={`neris-incident-type-item${isSelected ? " selected" : ""}${
                            isDisabled ? " disabled" : ""
                          }`}
                          aria-selected={isSelected}
                          disabled={isDisabled}
                          onClick={() => {
                            if (isDisabled) return;
                            const nextSelected = new Set(selectedValueSet);
                            if (nextSelected.has(optionNormalized)) {
                              nextSelected.delete(optionNormalized);
                            } else {
                              nextSelected.add(optionNormalized);
                            }
                            const nextOrderedValues = options
                              .map((entry) => entry.value)
                              .filter((entryValue) =>
                                nextSelected.has(normalizeNerisEnumValue(entryValue)),
                              );
                            onChange(nextOrderedValues.join(","));
                          }}
                        >
                          <span className="neris-incident-type-item-checkbox">
                            <input type="checkbox" tabIndex={-1} readOnly checked={isSelected} />
                          </span>
                          <span>{option.label}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="neris-incident-type-empty">No options match your search.</p>
                )}
              </div>
            </div>,
            document.body,
          )
        ) : (
          <div className="neris-incident-type-select-panel">
            <div className="neris-incident-type-search-row">
              <Search size={14} />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                placeholder={searchPlaceholder ?? "Search options..."}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
              {searchTerm ? (
                <button
                  type="button"
                  className="neris-incident-type-search-clear"
                  onClick={() => setSearchTerm("")}
                >
                  Clear
                </button>
              ) : null}
            </div>
            {typeof maxSelections === "number" ? (
              <p
                className={`neris-incident-type-selection-limit${
                  selectionLimitReached ? " reached" : ""
                }`}
              >
                Selected {selectedValueSet.size} of {maxSelections} allowed.
              </p>
            ) : null}
            <div
              className="neris-incident-type-options-scroll"
              role="listbox"
              onWheel={(e) => e.stopPropagation()}
            >
              {filteredOptions.length ? (
                <div className="neris-incident-type-item-list">
                  {filteredOptions.map((option) => {
                    const optionNormalized = normalizeNerisEnumValue(option.value);
                    const isSelected = selectedValueSet.has(optionNormalized);
                    const optionDisabled = Boolean(isOptionDisabled?.(option.value));
                    const isDisabled = (selectionLimitReached && !isSelected) || optionDisabled;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        className={`neris-incident-type-item${isSelected ? " selected" : ""}${
                          isDisabled ? " disabled" : ""
                        }`}
                        aria-selected={isSelected}
                        disabled={isDisabled}
                        onClick={() => {
                          if (isDisabled) return;
                          const nextSelected = new Set(selectedValueSet);
                          if (nextSelected.has(optionNormalized)) {
                            nextSelected.delete(optionNormalized);
                          } else {
                            nextSelected.add(optionNormalized);
                          }
                          const nextOrderedValues = options
                            .map((entry) => entry.value)
                            .filter((entryValue) =>
                              nextSelected.has(normalizeNerisEnumValue(entryValue)),
                            );
                          onChange(nextOrderedValues.join(","));
                        }}
                      >
                        <span className="neris-incident-type-item-checkbox">
                          <input type="checkbox" tabIndex={-1} readOnly checked={isSelected} />
                        </span>
                        <span>{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="neris-incident-type-empty">No options match your search.</p>
              )}
            </div>
          </div>
        )
      ) : null}
    </div>
  );
}

interface NerisFlatSingleOptionSelectProps {
  inputId: string;
  value: string;
  options: NerisValueOption[];
  onChange: (nextValue: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  usePortal?: boolean;
  disabled?: boolean;
  isOptionDisabled?: (optionValue: string) => boolean;
  allowClear?: boolean;
  /** Offered when a search finds nothing, for example "Add Vendor". Receives the typed search text. */
  createOption?: { label: string; onCreate: (searchTerm: string) => void };
}

/** Fixed position for a portal panel: below the trigger, or above it when there is more room there. */
function singlePanelStyle(rect: DOMRect): CSSProperties {
  const width = Math.max(rect.width, 260);
  const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
  const spaceBelow = window.innerHeight - rect.bottom - 12;
  const spaceAbove = rect.top - 12;
  if (spaceBelow < 280 && spaceAbove > spaceBelow) {
    const height = Math.min(480, spaceAbove);
    return {
      position: "fixed",
      top: "auto",
      bottom: window.innerHeight - rect.top + 4,
      left,
      width,
      maxHeight: `${height}px`,
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
      zIndex: 100000,
    };
  }
  const height = Math.min(480, Math.max(160, spaceBelow));
  return {
    position: "fixed",
    top: rect.bottom + 4,
    bottom: "auto",
    left,
    width,
    maxHeight: `${height}px`,
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    zIndex: 100000,
  };
}

export function NerisFlatSingleOptionSelect({
  inputId,
  value,
  options,
  onChange,
  placeholder,
  searchPlaceholder,
  usePortal = false,
  disabled = false,
  isOptionDisabled,
  allowClear = false,
  createOption,
}: NerisFlatSingleOptionSelectProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [panelStyle, setPanelStyle] = useState<CSSProperties>({});

  const normalizedValue = normalizeNerisEnumValue(value);
  const selectedOption =
    options.find((option) => option.value === value) ??
    options.find((option) => option.value === normalizedValue);
  const normalizedSearch = searchTerm.trim().toLowerCase();
  const createButton =
    createOption && searchTerm.trim() ? (
      <button
        type="button"
        className="secondary-button compact-button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          const typed = searchTerm.trim();
          setIsOpen(false);
          setSearchTerm("");
          createOption.onCreate(typed);
        }}
      >
        + {createOption.label} "{searchTerm.trim()}"
      </button>
    ) : null;
  const emptyState = createButton ? (
    <div className="neris-single-select-create-row">
      <p className="neris-incident-type-empty">No options match your search.</p>
      {createButton}
    </div>
  ) : (
    <p className="neris-incident-type-empty">No options match your search.</p>
  );
  const filteredOptions = normalizedSearch
    ? options.filter(
        (option) =>
          option.label.toLowerCase().includes(normalizedSearch) ||
          option.value.toLowerCase().includes(normalizedSearch),
      )
    : options;
  const createAfterMatches =
    createButton && !options.some((option) => option.label.trim().toLowerCase() === normalizedSearch) ? (
      <div className="neris-single-select-create-row">{createButton}</div>
    ) : null;

  useLayoutEffect(() => {
    if (!isOpen || !usePortal) return;
    const place = () => {
      if (!triggerRef.current) return;
      const rect = triggerRef.current.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) {
        setIsOpen(false);
        return;
      }
      setPanelStyle(singlePanelStyle(rect));
    };
    place();
    const onScroll = (event: Event) => {
      if (panelRef.current && event.target instanceof Node && panelRef.current.contains(event.target)) return;
      place();
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", place);
    };
  }, [isOpen, usePortal]);

  useEffect(() => {
    if (!isOpen || disabled) {
      return;
    }
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      const inContainer = containerRef.current?.contains(target);
      const inPanel = panelRef.current?.contains(target);
      if (!inContainer && !inPanel) {
        setIsOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen, disabled]);

  useEffect(() => {
    if (!isOpen || disabled) {
      return;
    }
    searchInputRef.current?.focus({ preventScroll: true });
  }, [isOpen, disabled]);

  return (
    <div className="neris-incident-type-select" ref={containerRef}>
      <button
        ref={triggerRef}
        id={inputId}
        type="button"
        className={`neris-incident-type-select-trigger${disabled ? " disabled" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        disabled={disabled}
        onMouseDown={(event) => {
          event.preventDefault();
        }}
        onClick={() => {
          if (disabled) {
            return;
          }
          if (!isOpen && usePortal && triggerRef.current) {
            setPanelStyle(singlePanelStyle(triggerRef.current.getBoundingClientRect()));
          }
          setIsOpen((previous) => !previous);
          if (isOpen) {
            setSearchTerm("");
          }
        }}
      >
        <div className="neris-selected-pill-row">
          {selectedOption ? (
            <span className="neris-selected-pill">{selectedOption.label}</span>
          ) : (
            <span
              className={
                placeholder && placeholder.length > 0 ? "neris-incident-type-placeholder" : undefined
              }
            >
              {placeholder ?? "Select an option"}
            </span>
          )}
        </div>
        <ChevronDown
          size={15}
          className={`neris-incident-type-trigger-icon${isOpen ? " open" : ""}`}
        />
      </button>

      {isOpen && !disabled ? (
        usePortal ? (
          createPortal(
            <div
              ref={panelRef}
              className="neris-incident-type-select-panel neris-single-select-panel-portal"
              style={panelStyle}
              onWheel={(e) => e.stopPropagation()}
            >
              <div className="neris-incident-type-search-row">
                <Search size={14} />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchTerm}
                  placeholder={searchPlaceholder ?? "Search options..."}
                  onChange={(event) => setSearchTerm(event.target.value)}
                />
                {searchTerm ? (
                  <button
                    type="button"
                    className="neris-incident-type-search-clear"
                    onClick={() => setSearchTerm("")}
                  >
                    Clear
                  </button>
                ) : null}
              </div>
              {allowClear && normalizedValue ? (
                <div className="neris-single-select-clear-row">
                  <button
                    type="button"
                    className="neris-incident-type-search-clear"
                    onClick={() => {
                      onChange("");
                      setIsOpen(false);
                      setSearchTerm("");
                    }}
                  >
                    Clear selection
                  </button>
                </div>
              ) : null}
              <div
                className="neris-incident-type-options-scroll"
                role="listbox"
                onWheel={(e) => e.stopPropagation()}
              >
                {filteredOptions.length ? (
                  <div className="neris-incident-type-item-list">
                    {filteredOptions.map((option) => {
                      const isSelected = option.value === normalizedValue;
                      const optionDisabled = Boolean(isOptionDisabled?.(option.value));
                      return (
                        <button
                          key={option.value}
                          type="button"
                          className={`neris-incident-type-item${isSelected ? " selected" : ""}${
                            optionDisabled ? " disabled" : ""
                          }`}
                          aria-selected={isSelected}
                          aria-disabled={optionDisabled}
                        onMouseDown={(event) => {
                          event.preventDefault();
                        }}
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                            if (optionDisabled) return;
                            onChange(option.value);
                            setIsOpen(false);
                            setSearchTerm("");
                          }}
                        >
                          <span>{option.label}</span>
                        </button>
                      );
                    })}
                    {createAfterMatches}
                  </div>
                ) : (
                  emptyState
                )}
              </div>
            </div>,
            document.body,
          )
        ) : (
          <div className="neris-incident-type-select-panel">
            <div className="neris-incident-type-search-row">
              <Search size={14} />
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                placeholder={searchPlaceholder ?? "Search options..."}
                onChange={(event) => setSearchTerm(event.target.value)}
              />
              {searchTerm ? (
                <button
                  type="button"
                  className="neris-incident-type-search-clear"
                  onClick={() => setSearchTerm("")}
                >
                  Clear
                </button>
              ) : null}
            </div>
            {allowClear && normalizedValue ? (
              <div className="neris-single-select-clear-row">
                <button
                  type="button"
                  className="neris-incident-type-search-clear"
                  onClick={() => {
                    onChange("");
                    setIsOpen(false);
                    setSearchTerm("");
                  }}
                >
                  Clear selection
                </button>
              </div>
            ) : null}
            <div
              className="neris-incident-type-options-scroll"
              role="listbox"
              onWheel={(e) => e.stopPropagation()}
            >
              {filteredOptions.length ? (
                <div className="neris-incident-type-item-list">
                  {filteredOptions.map((option) => {
                    const isSelected = option.value === normalizedValue;
                    const optionDisabled = Boolean(isOptionDisabled?.(option.value));
                    return (
                      <button
                        key={option.value}
                        type="button"
                        className={`neris-incident-type-item${isSelected ? " selected" : ""}${
                          optionDisabled ? " disabled" : ""
                        }`}
                        aria-selected={isSelected}
                        aria-disabled={optionDisabled}
                      onMouseDown={(event) => {
                        event.preventDefault();
                      }}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                          if (optionDisabled) {
                            return;
                          }
                          onChange(option.value);
                          setIsOpen(false);
                          setSearchTerm("");
                        }}
                      >
                        <span>{option.label}</span>
                      </button>
                    );
                  })}
                  {createAfterMatches}
                </div>
              ) : (
                emptyState
              )}
            </div>
          </div>
        )
      ) : null}
    </div>
  );
}
