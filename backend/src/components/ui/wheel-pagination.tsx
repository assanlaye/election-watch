import { useCallback, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type WheelPaginationProps = {
  totalPages: number;
  /** 1-based current page */
  page: number;
  onPageChange: (page: number) => void;
  className?: string;
  /** Page bubbles shown at once (odd numbers work best) */
  visibleCount?: number;
};

/**
 * Scroll the page strip with the mouse wheel, or use arrows / numbered circles.
 * Implemented without framer-motion (CSS transitions only) for Vite/esbuild compatibility.
 */
export default function WheelPagination({
  totalPages,
  page,
  onPageChange,
  className,
  visibleCount = 5,
}: WheelPaginationProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const safeTotal = Math.max(1, totalPages);
  const active = Math.min(Math.max(page, 1), safeTotal) - 1;

  const handleWheel = useCallback(
    (e: WheelEvent) => {
      e.preventDefault();
      if (safeTotal <= 1) return;
      if (e.deltaY < 0) {
        onPageChange(Math.max(page - 1, 1));
      } else if (e.deltaY > 0) {
        onPageChange(Math.min(page + 1, safeTotal));
      }
    },
    [page, onPageChange, safeTotal],
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [handleWheel]);

  const getVisiblePages = (): number[] => {
    const pages: number[] = [];
    const half = Math.floor(visibleCount / 2);
    let start = active - half;
    let end = active + half;

    if (start < 0) {
      end += -start;
      start = 0;
    }
    if (end > safeTotal - 1) {
      start -= end - (safeTotal - 1);
      end = safeTotal - 1;
      if (start < 0) start = 0;
    }

    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  };

  const visiblePages = getVisiblePages();

  const prevPage = () => onPageChange(Math.max(page - 1, 1));
  const nextPage = () => onPageChange(Math.min(page + 1, safeTotal));

  return (
    <div
      ref={containerRef}
      role="navigation"
      aria-label="Pagination"
      className={cn(
        "flex cursor-default select-none items-center gap-2 p-2",
        className,
      )}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={prevPage}
        disabled={page <= 1}
        className="h-8 w-8 text-muted-foreground transition-colors hover:text-primary disabled:opacity-40"
        aria-label="Previous page"
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>

      <div className="flex gap-1.5">
        {visiblePages.map((p) => {
          const pageNum = p + 1;
          const isActive = page === pageNum;
          return (
            <button
              type="button"
              key={p}
              onClick={() => onPageChange(pageNum)}
              className={cn(
                "flex h-7 min-h-[28px] w-7 items-center justify-center rounded-full text-xs font-medium transition-transform duration-200 ease-out",
                isActive
                  ? "scale-105 border border-primary bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted text-foreground hover:bg-muted/80",
              )}
              aria-label={`Page ${pageNum}`}
              aria-current={isActive ? "page" : undefined}
            >
              {pageNum}
            </button>
          );
        })}
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={nextPage}
        disabled={page >= safeTotal}
        className="h-8 w-8 text-muted-foreground transition-colors hover:text-primary disabled:opacity-40"
        aria-label="Next page"
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
