import { useState, type ReactNode } from "react";
import {
  flexRender, getCoreRowModel, getFilteredRowModel, getPaginationRowModel, getSortedRowModel, useReactTable,
  type ColumnDef, type SortingState, type VisibilityState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Columns3, Search, Inbox } from "lucide-react";
import { cn } from "@/utils/cn";
import { Button, Input, Skeleton, EmptyState } from "./primitives";
import { Dropdown, DropdownTrigger, DropdownContent, DropdownCheckbox, DropdownLabel } from "./overlay";

export interface DataTableProps<T> {
  data: T[];
  columns: ColumnDef<T, any>[];
  searchPlaceholder?: string;
  toolbar?: ReactNode;
  pageSize?: number;
  loading?: boolean;
  renderMobile?: (row: T) => ReactNode;
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  dense?: boolean;
}

export function DataTable<T>({ data, columns, searchPlaceholder = "Search…", toolbar, pageSize = 10, loading, renderMobile, onRowClick, emptyTitle = "No results", dense }: DataTableProps<T>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const [visibility, setVisibility] = useState<VisibilityState>({});
  const table = useReactTable({
    data, columns,
    state: { sorting, globalFilter, columnVisibility: visibility },
    onSortingChange: setSorting, onGlobalFilterChange: setGlobalFilter, onColumnVisibilityChange: setVisibility,
    getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(), getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
  });
  const rows = table.getRowModel().rows;
  const total = table.getFilteredRowModel().rows.length;
  const { pageIndex } = table.getState().pagination;

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input icon={<Search />} placeholder={searchPlaceholder} value={globalFilter} onChange={(e) => setGlobalFilter(e.target.value)} className="w-full sm:w-64" aria-label="Search table" />
        {toolbar}
        <Dropdown>
          <DropdownTrigger asChild>
            <Button variant="outline" size="md" icon={<Columns3 />} className="ml-auto hidden md:inline-flex">Columns</Button>
          </DropdownTrigger>
          <DropdownContent>
            <DropdownLabel>Toggle columns</DropdownLabel>
            {table.getAllLeafColumns().filter((c) => c.getCanHide()).map((c) => (
              <DropdownCheckbox key={c.id} checked={c.getIsVisible()} onCheckedChange={(v) => c.toggleVisibility(v)}>
                {typeof c.columnDef.header === "string" ? c.columnDef.header : c.id}
              </DropdownCheckbox>
            ))}
          </DropdownContent>
        </Dropdown>
      </div>

      {/* Desktop table */}
      <div className={cn("overflow-hidden rounded-xl border bg-card", renderMobile && "hidden md:block")}>
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id} className="border-b">
                  {hg.headers.map((h) => {
                    const sort = h.column.getIsSorted();
                    return (
                      <th key={h.id} className="h-9 whitespace-nowrap px-3 text-left text-xs font-medium text-muted-foreground">
                        {h.isPlaceholder ? null : h.column.getCanSort() ? (
                          <button className="inline-flex items-center gap-1 hover:text-foreground" onClick={h.column.getToggleSortingHandler()}>
                            {flexRender(h.column.columnDef.header, h.getContext())}
                            {sort === "asc" ? <ArrowUp className="size-3" /> : sort === "desc" ? <ArrowDown className="size-3" /> : <ArrowUpDown className="size-3 opacity-40" />}
                          </button>
                        ) : flexRender(h.column.columnDef.header, h.getContext())}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {loading ? Array.from({ length: 6 }).map((_, i) => (
                <tr key={i} className="border-b last:border-0">
                  {table.getVisibleLeafColumns().map((c) => <td key={c.id} className="px-3 py-3"><Skeleton className="h-3.5 w-full max-w-32" /></td>)}
                </tr>
              )) : rows.map((r) => (
                <tr key={r.id} onClick={onRowClick ? () => onRowClick(r.original) : undefined} className={cn("border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40", onRowClick && "cursor-pointer")}>
                  {r.getVisibleCells().map((c) => (
                    <td key={c.id} className={cn("whitespace-nowrap px-3", dense ? "py-1.5" : "py-2.5")}>{flexRender(c.column.columnDef.cell, c.getContext())}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && rows.length === 0 && <div className="p-4"><EmptyState icon={<Inbox />} title={emptyTitle} description="Try adjusting your search or filters." className="border-0" /></div>}
      </div>

      {/* Mobile cards */}
      {renderMobile && (
        <div className="space-y-2 md:hidden">
          {loading ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20" />) :
            rows.length === 0 ? <EmptyState icon={<Inbox />} title={emptyTitle} /> :
            rows.map((r) => <div key={r.id} onClick={onRowClick ? () => onRowClick(r.original) : undefined}>{renderMobile(r.original)}</div>)}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="tabular-nums">{total === 0 ? "0 results" : `${pageIndex * table.getState().pagination.pageSize + 1}–${Math.min(total, (pageIndex + 1) * table.getState().pagination.pageSize)} of ${total}`}</span>
        <div className="flex items-center gap-1">
          <span className="mr-2 hidden tabular-nums sm:inline">Page {pageIndex + 1} of {Math.max(1, table.getPageCount())}</span>
          <Button variant="outline" size="sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} aria-label="Previous page"><ChevronLeft /></Button>
          <Button variant="outline" size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} aria-label="Next page"><ChevronRight /></Button>
        </div>
      </div>
    </div>
  );
}
