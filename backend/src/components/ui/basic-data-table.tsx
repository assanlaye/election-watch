import * as React from "react";
import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Inbox, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import WheelPagination from "@/components/ui/wheel-pagination";
import { cn } from "@/lib/utils";

export type DataTableColumn<T extends Record<string, unknown>> = {
  key: keyof T;
  header: string;
  sortable?: boolean;
  render?: (value: unknown, row: T) => React.ReactNode;
  width?: string;
  align?: "left" | "right";
};

export type DataTableSelectionScope = "page" | "filtered";

export type DataTablePaginationVariant = "default" | "wheel";

export type DataTableProps<T extends Record<string, unknown>> = {
  data: T[];
  columns: DataTableColumn<T>[];
  className?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  itemsPerPage?: number;
  showPagination?: boolean;
  /** `wheel` uses scroll + circular page controls. */
  paginationVariant?: DataTablePaginationVariant;
  /** Bubble count for wheel pagination (odd numbers work best). */
  wheelVisibleCount?: number;
  striped?: boolean;
  hoverable?: boolean;
  bordered?: boolean;
  compact?: boolean;
  loading?: boolean;
  emptyMessage?: string;
  onRowClick?: (row: T, index: number) => void;
  getRowKey?: (row: T, index: number) => React.Key;
  /** Row checkboxes + bulk header toggle. Requires stable `getRowKey`. */
  selectable?: boolean;
  /** What the header checkbox toggles. Default `filtered` = all rows after search. */
  selectionScope?: DataTableSelectionScope;
  selectedKeys?: Set<string>;
  onSelectionChange?: (keys: Set<string>) => void;
};

export function DataTable<T extends Record<string, unknown>>({
  data,
  columns,
  className,
  searchable = true,
  searchPlaceholder = "Search...",
  itemsPerPage = 10,
  showPagination = true,
  paginationVariant = "default",
  wheelVisibleCount = 5,
  striped = false,
  hoverable = true,
  bordered = true,
  compact = false,
  loading = false,
  emptyMessage = "No data available",
  onRowClick,
  getRowKey,
  selectable = false,
  selectionScope = "filtered",
  selectedKeys: selectedKeysProp,
  onSelectionChange,
}: DataTableProps<T>) {
  const [search, setSearch] = useState("");
  const [sortConfig, setSortConfig] = useState<{
    key: keyof T | null;
    direction: "asc" | "desc";
  }>({ key: null, direction: "asc" });
  const [currentPage, setCurrentPage] = useState(1);
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>(
    {},
  );
  const [internalSelection, setInternalSelection] = useState<Set<string>>(
    () => new Set(),
  );

  const isSelectionControlled = selectedKeysProp !== undefined;
  const selection = isSelectionControlled
    ? selectedKeysProp!
    : internalSelection;

  const commitSelection = (next: Set<string>) => {
    if (!isSelectionControlled) {
      setInternalSelection(next);
    }
    onSelectionChange?.(next);
  };

  const resolveRowId = (row: T, sortedIndex: number) =>
    String(getRowKey?.(row, sortedIndex) ?? sortedIndex);

  const filteredData = useMemo(() => {
    let filtered = [...data];

    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter((row) =>
        columns.some((column) => {
          const value = row[column.key];
          return String(value ?? "")
            .toLowerCase()
            .includes(q);
        }),
      );
    }

    const activeFilters = Object.entries(columnFilters).filter(
      ([, value]) => value.trim().length > 0,
    );
    if (activeFilters.length > 0) {
      filtered = filtered.filter((row) =>
        activeFilters.every(([key, value]) =>
          String(row[key] ?? "")
            .toLowerCase()
            .includes(value.trim().toLowerCase()),
        ),
      );
    }

    return filtered;
  }, [data, search, columns, columnFilters]);

  const sortedData = useMemo(() => {
    if (!sortConfig.key) return filteredData;

    return [...filteredData].sort((a, b) => {
      const aValue = a[sortConfig.key!];
      const bValue = b[sortConfig.key!];

      if (aValue === bValue) return 0;
      if (aValue == null) return 1;
      if (bValue == null) return -1;

      const cmp =
        typeof aValue === "number" && typeof bValue === "number"
          ? aValue - bValue
          : String(aValue).localeCompare(String(bValue));

      return sortConfig.direction === "asc" ? cmp : -cmp;
    });
  }, [filteredData, sortConfig]);

  const paginatedData = useMemo(() => {
    if (!showPagination) return sortedData;

    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedData.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedData, currentPage, itemsPerPage, showPagination]);

  const totalPages = Math.max(1, Math.ceil(sortedData.length / itemsPerPage));

  const selectionTargetIds = useMemo(() => {
    if (selectionScope === "filtered") {
      return sortedData.map((row, i) => resolveRowId(row, i));
    }
    return paginatedData.map((row, i) => {
      const sortedIndex = showPagination
        ? (currentPage - 1) * itemsPerPage + i
        : i;
      return resolveRowId(row, sortedIndex);
    });
  }, [
    selectionScope,
    sortedData,
    paginatedData,
    showPagination,
    currentPage,
    itemsPerPage,
  ]);

  const headerCheckboxState = useMemo(() => {
    if (selectionTargetIds.length === 0) return false;
    const selectedCount = selectionTargetIds.filter((id) =>
      selection.has(id),
    ).length;
    if (selectedCount === 0) return false;
    if (selectedCount === selectionTargetIds.length) return true;
    return "indeterminate" as const;
  }, [selectionTargetIds, selection]);

  const toggleHeaderSelection = (checked: boolean) => {
    const next = new Set(selection);
    if (checked) {
      for (const id of selectionTargetIds) next.add(id);
    } else {
      for (const id of selectionTargetIds) next.delete(id);
    }
    commitSelection(next);
  };

  const toggleRowSelection = (id: string, checked: boolean) => {
    const next = new Set(selection);
    if (checked) next.add(id);
    else next.delete(id);
    commitSelection(next);
  };

  const handleSort = (key: keyof T) => {
    setSortConfig((current) => ({
      key,
      direction:
        current.key === key && current.direction === "asc" ? "desc" : "asc",
    }));
  };

  const handleColumnFilter = (key: string, value: string) => {
    setColumnFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
    setCurrentPage(1);
  };

  const clearColumnFilter = (key: string) => {
    setColumnFilters((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const colCount = columns.length + (selectable ? 1 : 0);

  if (loading) {
    return (
      <div className={cn("w-full rounded-2xl bg-card", className)}>
        <div className="animate-pulse p-6">
          {searchable ? (
            <div className="mb-6 h-11 rounded-2xl bg-muted" />
          ) : null}
          <div className="overflow-hidden border border-border">
            <div className="h-14 bg-muted/30" />
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-14 border-t border-border bg-card"
              />
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between">
            <div className="h-4 w-48 rounded bg-muted" />
            <div className="flex gap-2">
              <div className="h-9 w-20 rounded-2xl bg-muted" />
              <div className="h-9 w-9 rounded-2xl bg-muted" />
              <div className="h-9 w-9 rounded-2xl bg-muted" />
              <div className="h-9 w-16 rounded-2xl bg-muted" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "w-full rounded-2xl bg-card",
        bordered && "border border-border",
        className,
      )}
    >
      {searchable || (selectable && selection.size > 0) ? (
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          {searchable ? (
            <div className="relative w-full sm:max-w-sm sm:flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 transform text-muted-foreground" />
              <input
                type="search"
                placeholder={searchPlaceholder}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full rounded-2xl border border-input bg-background py-2.5 pl-10 pr-4 text-sm transition-all focus:border-transparent focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
          ) : null}
          {selectable && selection.size > 0 ? (
            <div className="flex w-full shrink-0 items-center gap-2 sm:w-auto">
              <span className="text-sm text-muted-foreground">
                {selection.size} selected
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8"
                onClick={() => commitSelection(new Set())}
              >
                Clear
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        className={cn(
          "overflow-hidden bg-muted/30",
          searchable || (selectable && selection.size > 0)
            ? "rounded-b-2xl"
            : "rounded-2xl",
        )}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-full">
            <thead className="bg-muted/30">
              <tr>
                {selectable ? (
                  <th
                    className={cn(
                      "w-12 bg-muted/30 text-left align-middle",
                      compact ? "px-3 py-3" : "px-4 py-4",
                    )}
                    aria-label="Select rows"
                  >
                    {getRowKey ? (
                      <div
                        className="flex justify-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Checkbox
                          checked={headerCheckboxState}
                          onCheckedChange={(value) =>
                            toggleHeaderSelection(value === true)
                          }
                          aria-label={
                            selectionScope === "page"
                              ? "Select all on this page"
                              : "Select all matching rows"
                          }
                        />
                      </div>
                    ) : null}
                  </th>
                ) : null}
                {columns.map((column) => (
                  <th
                    key={String(column.key)}
                    // Default alignment is left; specific tables (like "Actions") can opt into right.
                    className={cn(
                      "bg-muted/30 font-medium text-muted-foreground",
                      column.align === "right" ? "text-right" : "text-left",
                      compact ? "px-4 py-3" : "px-6 py-4",
                      column.sortable &&
                        "cursor-pointer transition-colors hover:bg-muted/50",
                    )}
                    style={column.width ? { width: column.width } : undefined}
                    onClick={() => column.sortable && handleSort(column.key)}
                  >
                    <div
                      className={cn(
                        "flex items-center gap-2",
                        column.align === "right" ? "w-full justify-end" : null,
                      )}
                    >
                      <span className="text-sm font-semibold">
                        {column.header}
                      </span>
                      {column.sortable ? (
                        <div className="flex flex-col">
                          <ChevronUp
                            className={cn(
                              "h-3 w-3",
                              sortConfig.key === column.key &&
                                sortConfig.direction === "asc"
                                ? "text-primary"
                                : "text-muted-foreground/40",
                            )}
                          />
                          <ChevronDown
                            className={cn(
                              "-mt-1 h-3 w-3",
                              sortConfig.key === column.key &&
                                sortConfig.direction === "desc"
                                ? "text-primary"
                                : "text-muted-foreground/40",
                            )}
                          />
                        </div>
                      ) : null}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-card">
              {paginatedData.length === 0 ? (
                <tr>
                  <td
                    colSpan={colCount}
                    className={cn(
                      "bg-card text-center text-muted-foreground",
                      compact ? "px-4 py-12" : "px-6 py-16",
                    )}
                  >
                    <div className="flex flex-col items-center space-y-2">
                      <Inbox className="h-10 w-10 text-muted-foreground/50" />
                      <div className="font-medium">{emptyMessage}</div>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedData.map((row, index) => {
                  const sortedIndex =
                    showPagination
                      ? (currentPage - 1) * itemsPerPage + index
                      : index;
                  const rowId = resolveRowId(row, sortedIndex);
                  const isSelected = selection.has(rowId);

                  return (
                    <tr
                      key={rowId}
                      className={cn(
                        "border-t border-border bg-card transition-colors",
                        striped && index % 2 === 0 && "bg-muted/20",
                        hoverable && "hover:bg-muted/30",
                        onRowClick && "cursor-pointer",
                        selectable && isSelected && "bg-muted/40",
                      )}
                      onClick={() => onRowClick?.(row, index)}
                    >
                      {selectable ? (
                        <td
                          className={cn(
                            "w-12 align-middle",
                            compact ? "px-3 py-3" : "px-4 py-4",
                          )}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {getRowKey ? (
                            <div className="flex justify-center">
                              <Checkbox
                                checked={isSelected}
                                onCheckedChange={(value) =>
                                  toggleRowSelection(rowId, value === true)
                                }
                                aria-label={`Select row ${rowId}`}
                              />
                            </div>
                          ) : null}
                        </td>
                      ) : null}
                      {columns.map((column) => (
                        <td
                          key={String(column.key)}
                          className={cn(
                            "text-sm text-foreground",
                            column.align === "right" ? "text-right" : "text-left",
                            compact ? "px-4 py-3" : "px-6 py-4",
                          )}
                        >
                          {column.render
                            ? column.render(row[column.key], row)
                            : String(row[column.key] ?? "")}
                        </td>
                      ))}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showPagination && sortedData.length > 0 ? (
        <div className="flex flex-col items-center justify-between gap-4 border-t border-border bg-card p-4 sm:flex-row">
          <div className="order-2 text-sm text-muted-foreground sm:order-1">
            Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
            {Math.min(currentPage * itemsPerPage, sortedData.length)} of{" "}
            {sortedData.length} results
          </div>
          <div className="order-1 flex justify-center sm:order-2 sm:justify-end">
            {paginationVariant === "wheel" ? (
              <WheelPagination
                totalPages={totalPages}
                page={currentPage}
                onPageChange={setCurrentPage}
                visibleCount={wheelVisibleCount}
                className="rounded-xl border border-border/60 bg-muted/20"
              />
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage((prev) => Math.max(prev - 1, 1))
                  }
                  disabled={currentPage === 1}
                  className="rounded-2xl border border-input px-3 py-2 text-sm transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>
                <div className="hidden items-center gap-1 sm:flex">
                  {Array.from({
                    length: Math.max(1, Math.min(totalPages, 5)),
                  }).map((_, i) => {
                    const pageNumber =
                      totalPages <= 5
                        ? i + 1
                        : currentPage <= 3
                          ? i + 1
                          : currentPage >= totalPages - 2
                            ? totalPages - 4 + i
                            : currentPage - 2 + i;

                    if (pageNumber < 1 || pageNumber > totalPages)
                      return null;

                    return (
                      <button
                        type="button"
                        key={pageNumber}
                        onClick={() => setCurrentPage(pageNumber)}
                        className={cn(
                          "rounded-2xl border border-input px-3 py-2 text-sm transition-colors hover:bg-muted",
                          currentPage === pageNumber &&
                            "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
                        )}
                      >
                        {pageNumber}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage((prev) =>
                      Math.min(prev + 1, totalPages),
                    )
                  }
                  disabled={currentPage === totalPages}
                  className="rounded-2xl border border-input px-3 py-2 text-sm transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
