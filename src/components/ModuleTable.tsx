import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Filter, X } from "lucide-react";
import {
  getTablePrefs,
  resetTablePrefs,
  saveTablePrefs,
  type TableFilter,
  type TableFilterOperator,
  type TablePrefs,
} from "../api/tablePrefs";

/**
 * CLICKABLE-LIST table for the operations modules: TH-SORT headers, drag-to-resize, column reorder,
 * Configure Table (show/hide and reorder columns) and Filters. Each member's view is saved on the server per table.
 */

export interface ModuleTableColumn<T> {
  id: string;
  label: string;
  width?: number;
  render: (row: T) => ReactNode;
  /** Value used for sorting and filtering. Leave out to make the column unsortable and unfilterable. */
  value?: (row: T) => string | number;
  /** Hidden until the member turns it on in Configure Table. */
  defaultHidden?: boolean;
}

interface ModuleTableProps<T> {
  tableId: string;
  columns: ModuleTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  emptyText: string;
  defaultSort?: { id: string; direction: "asc" | "desc" };
  /** Shown on the left of the toolbar, for example filter chips. */
  toolbarStart?: ReactNode;
  /** Rows that stay above the rest whatever the sort; pinned rows keep the sort among themselves. */
  pinTop?: (row: T) => boolean;
}

const MIN_COLUMN_WIDTH = 70;
const DEFAULT_COLUMN_WIDTH = 160;
const MAX_FILTERS = 20;

const OPERATOR_LABELS: { id: TableFilterOperator; label: string; needsValue: boolean }[] = [
  { id: "contains", label: "Contains", needsValue: true },
  { id: "equals", label: "Is", needsValue: true },
  { id: "notEquals", label: "Is not", needsValue: true },
  { id: "startsWith", label: "Starts with", needsValue: true },
  { id: "isEmpty", label: "Is empty", needsValue: false },
  { id: "notEmpty", label: "Is not empty", needsValue: false },
];

/** The browser-only layout older versions saved. Claimed once by the first member who opens the table. */
function readLegacyLayout(tableId: string): TablePrefs | null {
  try {
    const raw = window.localStorage.getItem(`fu.table.${tableId}`);
    return raw ? (JSON.parse(raw) as TablePrefs) : null;
  } catch {
    return null;
  }
}

function removeLegacyLayout(tableId: string): void {
  try {
    window.localStorage.removeItem(`fu.table.${tableId}`);
  } catch {
    // Storage blocked: nothing to clean up.
  }
}

function matchesFilter(cell: string, filter: TableFilter): boolean {
  const left = cell.trim().toLowerCase();
  const right = filter.value.trim().toLowerCase();
  switch (filter.operator) {
    case "isEmpty":
      return left === "";
    case "notEmpty":
      return left !== "";
    case "equals":
      return right === "" || left === right;
    case "notEquals":
      return right === "" || left !== right;
    case "startsWith":
      return right === "" || left.startsWith(right);
    default:
      return right === "" || left.includes(right);
  }
}

/** Three small gears, the Configure Table button. */
function ThreeGearsIcon() {
  const gear = (cx: number, cy: number, radius: number) => (
    <g key={`${cx}-${cy}`}>
      <circle cx={cx} cy={cy} r={radius} />
      <circle cx={cx} cy={cy} r={radius + 1.3} pathLength={16} strokeDasharray="1 1" strokeWidth={1.5} />
    </g>
  );
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      aria-hidden="true"
      focusable="false"
    >
      {gear(8.5, 8.5, 3.2)}
      {gear(18, 6.5, 1.7)}
      {gear(15.5, 17, 2.6)}
    </svg>
  );
}

function ModalShell({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);
  return createPortal(
    <div className="department-editor-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <article className="panel department-editor-modal table-config-modal" onClick={(event) => event.stopPropagation()}>
        <div className="panel-header">
          <h2>{title}</h2>
          <button type="button" className="secondary-button compact-button" onClick={onClose}>
            Done
          </button>
        </div>
        {children}
      </article>
    </div>,
    document.body,
  );
}

export function ModuleTable<T>({
  tableId,
  columns,
  rows,
  rowKey,
  onRowClick,
  emptyText,
  defaultSort,
  toolbarStart,
  pinTop,
}: ModuleTableProps<T>) {
  const [layout, setLayout] = useState<TablePrefs>({});
  const [ready, setReady] = useState(false);
  const [sort, setSort] = useState<{ id: string; direction: "asc" | "desc" } | null>(defaultSort ?? null);
  const [configOpen, setConfigOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [dragColumnId, setDragColumnId] = useState<string | null>(null);
  const resizeRef = useRef<{ id: string; startX: number; startWidth: number } | null>(null);
  const layoutRef = useRef(layout);
  const saveTimer = useRef<number | null>(null);
  const savePending = useRef(false);

  const flushSave = useCallback(() => {
    if (saveTimer.current !== null) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    if (!savePending.current) return;
    savePending.current = false;
    void saveTablePrefs(tableId, layoutRef.current).catch(() => undefined);
  }, [tableId]);

  /** Updates the screen now and saves this member's view a moment later (typing in a filter saves once). */
  const commit = useCallback(
    (next: TablePrefs) => {
      layoutRef.current = next;
      setLayout(next);
      savePending.current = true;
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(flushSave, 500);
    },
    [flushSave],
  );

  useEffect(() => () => flushSave(), [flushSave]);

  useEffect(() => {
    let active = true;
    const apply = (prefs: TablePrefs) => {
      layoutRef.current = prefs;
      setLayout(prefs);
    };
    void getTablePrefs(tableId)
      .then(({ prefs }) => {
        if (!active) return;
        if (prefs) {
          apply(prefs);
          return;
        }
        const legacy = readLegacyLayout(tableId);
        if (!legacy) return;
        apply(legacy);
        void saveTablePrefs(tableId, legacy)
          .then(() => removeLegacyLayout(tableId))
          .catch(() => undefined);
      })
      .catch(() => {
        if (active) apply(readLegacyLayout(tableId) ?? {});
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [tableId]);

  const orderedColumns = useMemo(() => {
    const byId = new Map(columns.map((column) => [column.id, column]));
    const ordered = (layout.order ?? [])
      .map((id) => byId.get(id))
      .filter((column): column is ModuleTableColumn<T> => Boolean(column));
    for (const column of columns) {
      if (!ordered.includes(column)) ordered.push(column);
    }
    return ordered;
  }, [columns, layout.order]);

  const isVisible = useCallback(
    (column: ModuleTableColumn<T>) => layout.visibility?.[column.id] ?? !column.defaultHidden,
    [layout.visibility],
  );
  const shownColumns = useMemo(() => {
    const shown = orderedColumns.filter(isVisible);
    return shown.length > 0 ? shown : orderedColumns.slice(0, 1);
  }, [orderedColumns, isVisible]);

  const filterableColumns = useMemo(() => columns.filter((column) => column.value), [columns]);
  const activeFilters = useMemo(
    () => (layout.filters ?? []).filter((filter) => filterableColumns.some((column) => column.id === filter.columnId)),
    [layout.filters, filterableColumns],
  );

  const widthOf = (column: ModuleTableColumn<T>) =>
    layout.widths?.[column.id] ?? column.width ?? DEFAULT_COLUMN_WIDTH;

  useEffect(() => {
    const handleMove = (event: PointerEvent) => {
      const active = resizeRef.current;
      if (!active) return;
      const nextWidth = Math.max(MIN_COLUMN_WIDTH, active.startWidth + event.clientX - active.startX);
      const next = { ...layoutRef.current, widths: { ...layoutRef.current.widths, [active.id]: nextWidth } };
      layoutRef.current = next;
      setLayout(next);
    };
    const handleUp = () => {
      if (!resizeRef.current) return;
      resizeRef.current = null;
      document.body.classList.remove("resizing-dispatch-columns");
      commit(layoutRef.current);
    };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      document.body.classList.remove("resizing-dispatch-columns");
    };
  }, [commit]);

  const startResize = (column: ModuleTableColumn<T>, event: ReactPointerEvent<HTMLSpanElement>) => {
    event.preventDefault();
    event.stopPropagation();
    resizeRef.current = { id: column.id, startX: event.clientX, startWidth: widthOf(column) };
    document.body.classList.add("resizing-dispatch-columns");
  };

  const handleSort = (columnId: string) => {
    setSort((previous) =>
      previous?.id === columnId
        ? { id: columnId, direction: previous.direction === "asc" ? "desc" : "asc" }
        : { id: columnId, direction: "asc" },
    );
  };

  const handleColumnDrop = (targetId: string) => {
    if (!dragColumnId || dragColumnId === targetId) return;
    const ids = orderedColumns.map((column) => column.id);
    const from = ids.indexOf(dragColumnId);
    const to = ids.indexOf(targetId);
    ids.splice(to, 0, ...ids.splice(from, 1));
    commit({ ...layout, order: ids });
    setDragColumnId(null);
  };

  const toggleColumn = (column: ModuleTableColumn<T>) => {
    const visible = isVisible(column);
    if (visible && orderedColumns.filter(isVisible).length <= 1) return;
    commit({ ...layout, visibility: { ...layout.visibility, [column.id]: !visible } });
  };

  const resetView = () => {
    layoutRef.current = {};
    setLayout({});
    savePending.current = false;
    if (saveTimer.current !== null) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    void resetTablePrefs(tableId).catch(() => undefined);
  };

  const setFilters = (filters: TableFilter[]) => commit({ ...layout, filters });
  const addFilter = () => {
    const first = filterableColumns[0];
    if (!first || (layout.filters ?? []).length >= MAX_FILTERS) return;
    setFilters([
      ...(layout.filters ?? []),
      { id: `f${Date.now().toString(36)}`, columnId: first.id, operator: "contains", value: "" },
    ]);
  };
  const updateFilter = (id: string, patch: Partial<TableFilter>) =>
    setFilters((layout.filters ?? []).map((filter) => (filter.id === id ? { ...filter, ...patch } : filter)));
  const removeFilter = (id: string) => setFilters((layout.filters ?? []).filter((filter) => filter.id !== id));

  const filteredRows = useMemo(() => {
    const usable = activeFilters
      .map((filter) => ({
        filter,
        column: filterableColumns.find((column) => column.id === filter.columnId),
        needsValue: OPERATOR_LABELS.find((entry) => entry.id === filter.operator)?.needsValue ?? true,
      }))
      .filter((entry) => entry.column && (!entry.needsValue || entry.filter.value.trim() !== ""));
    if (usable.length === 0) return rows;
    return rows.filter((row) => usable.every((entry) => matchesFilter(String(entry.column!.value!(row) ?? ""), entry.filter)));
  }, [activeFilters, filterableColumns, rows]);

  const visibleRows = useMemo(() => {
    const column = sort ? columns.find((entry) => entry.id === sort.id) : undefined;
    const sorted = !sort || !column?.value
      ? filteredRows
      : [...filteredRows].sort((a, b) => {
          const factor = sort.direction === "asc" ? 1 : -1;
          const left = column.value!(a);
          const right = column.value!(b);
          if (typeof left === "number" && typeof right === "number") return (left - right) * factor;
          return String(left).localeCompare(String(right), undefined, { numeric: true }) * factor;
        });
    if (!pinTop) return sorted;
    return [...sorted.filter((row) => pinTop(row)), ...sorted.filter((row) => !pinTop(row))];
  }, [columns, filteredRows, pinTop, sort]);

  const filtersOn = filteredRows.length !== rows.length;

  return (
    <div className="module-table">
      <div className="module-table-toolbar">
        <div className="module-table-toolbar-start">{toolbarStart}</div>
        <div className="module-table-toolbar-end">
          {filterableColumns.length > 0 ? (
            <button
              type="button"
              className={`secondary-button compact-button ${activeFilters.length > 0 ? "department-toggle-active" : ""}`}
              onClick={() => setFiltersOpen(true)}
            >
              <Filter size={14} aria-hidden="true" />
              Filters{activeFilters.length > 0 ? ` (${activeFilters.length})` : ""}
            </button>
          ) : null}
          <button
            type="button"
            className="secondary-button compact-button table-config-button"
            onClick={() => setConfigOpen(true)}
            aria-label="Configure table"
            title="Configure table"
          >
            <ThreeGearsIcon />
          </button>
        </div>
      </div>
      {configOpen ? (
        <ModalShell title="Configure Table" onClose={() => setConfigOpen(false)}>
          <p className="field-hint">
            Check the columns you want to see and drag rows to change their order. This is saved for your login only.
          </p>
          <ul className="drag-order-list">
            {orderedColumns.map((column) => (
              <li
                key={`${tableId}-order-${column.id}`}
                draggable
                onDragStart={() => setDragColumnId(column.id)}
                onDragEnd={() => setDragColumnId(null)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => handleColumnDrop(column.id)}
              >
                <div className="drag-order-row">
                  <label className="table-config-check">
                    <input type="checkbox" checked={isVisible(column)} onChange={() => toggleColumn(column)} />
                    <span>{column.label}</span>
                  </label>
                  <span className="drag-handle" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <div className="table-config-footer">
            <button type="button" className="secondary-button compact-button" onClick={resetView}>
              Reset to default
            </button>
          </div>
        </ModalShell>
      ) : null}
      {filtersOpen ? (
        <ModalShell title="Filters" onClose={() => setFiltersOpen(false)}>
          <p className="field-hint">
            Show only the rows that match every filter below. Filters are saved for your login until you remove them.
          </p>
          {(layout.filters ?? []).length === 0 ? <p className="field-hint">No filters yet.</p> : null}
          <div className="table-filter-list">
            {(layout.filters ?? []).map((filter) => {
              const needsValue = OPERATOR_LABELS.find((entry) => entry.id === filter.operator)?.needsValue ?? true;
              return (
                <div key={filter.id} className="table-filter-row">
                  <select
                    className="fu-select"
                    value={filter.columnId}
                    aria-label="Filter column"
                    onChange={(event) => updateFilter(filter.id, { columnId: event.target.value })}
                  >
                    {filterableColumns.map((column) => (
                      <option key={column.id} value={column.id}>
                        {column.label}
                      </option>
                    ))}
                  </select>
                  <select
                    className="fu-select"
                    value={filter.operator}
                    aria-label="Filter condition"
                    onChange={(event) => updateFilter(filter.id, { operator: event.target.value as TableFilterOperator })}
                  >
                    {OPERATOR_LABELS.map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    className="table-filter-value"
                    value={filter.value}
                    disabled={!needsValue}
                    placeholder={needsValue ? "Value" : ""}
                    aria-label="Filter value"
                    onChange={(event) => updateFilter(filter.id, { value: event.target.value })}
                  />
                  <button
                    type="button"
                    className="secondary-button compact-button"
                    aria-label="Remove filter"
                    title="Remove filter"
                    onClick={() => removeFilter(filter.id)}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
          <div className="table-config-footer">
            <button type="button" className="secondary-button compact-button" onClick={addFilter}>
              Add filter
            </button>
            {(layout.filters ?? []).length > 0 ? (
              <button type="button" className="secondary-button compact-button" onClick={() => setFilters([])}>
                Clear all
              </button>
            ) : null}
          </div>
        </ModalShell>
      ) : null}
      {!ready ? (
        <p className="field-hint">Loading...</p>
      ) : (
        <div className="table-wrapper">
          <table className="module-table-grid">
            <colgroup>
              {shownColumns.map((column) => (
                <col key={column.id} style={{ width: `${widthOf(column)}px` }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                {shownColumns.map((column) => (
                  <th key={column.id}>
                    <div className="user-table-header-control">
                      {column.value ? (
                        <button
                          type="button"
                          className={`table-sort-button module-table-sort-button ${sort?.id === column.id ? "table-sort-button-active" : ""}`}
                          onClick={() => handleSort(column.id)}
                          aria-label={`Sort by ${column.label}`}
                        >
                          <span>{column.label}</span>
                          {sort?.id === column.id ? (
                            <span className={`table-sort-glyph table-sort-glyph-${sort.direction}`} aria-hidden="true">
                              <span />
                              <span />
                              <span />
                            </span>
                          ) : null}
                        </button>
                      ) : (
                        <span>{column.label}</span>
                      )}
                      <span
                        className="dispatch-column-resizer user-table-column-resizer"
                        role="separator"
                        aria-orientation="vertical"
                        aria-label={`Resize ${column.label} column`}
                        title={`Drag to resize ${column.label} column`}
                        onPointerDown={(event) => startResize(column, event)}
                      >
                        |
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={shownColumns.length} className="module-table-empty">
                    {rows.length > 0 && filtersOn ? "No items match your filters." : emptyText}
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => (
                  <tr
                    key={rowKey(row)}
                    className={onRowClick ? "clickable-row" : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={
                      onRowClick
                        ? (event) => {
                            if (event.key === "Enter") onRowClick(row);
                          }
                        : undefined
                    }
                  >
                    {shownColumns.map((column) => (
                      <td key={column.id}>{column.render(row)}</td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
      <p className="field-hint">
        {filtersOn
          ? `${filteredRows.length} of ${rows.length} items (filters on)`
          : `${rows.length} ${rows.length === 1 ? "item" : "items"}`}
      </p>
    </div>
  );
}
