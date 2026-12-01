import Link from "next/link";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Table, TableCell, TableHead } from "@/components/ui/table";
import { Pagination as PaginationRoot, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink } from "@/components/ui/pagination";

/** Small building blocks shared by the admin and kitchen areas. */

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-muted">{description}</p> : null}
      </div>
      {actions}
    </header>
  );
}

export function MetricCard({
  label,
  value,
  hint,
  icon: Icon,
  href,
  tone = "primary"
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  href?: string;
  tone?: "primary" | "warn" | "good" | "bad";
}) {
  const toneClass = {
    primary: "bg-primary/10 text-primary",
    warn: "bg-orange-100 text-orange-700",
    good: "bg-success/15 text-success",
    bad: "bg-danger/10 text-danger"
  }[tone];

  const body = (
    <>
      <span className={cn("grid size-10 place-items-center rounded-[12px]", toneClass)}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <p className="mt-4 text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tracking-tight">{value}</p>
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </>
  );

  const className = "glass-card block rounded-[22px] p-5 transition";
  return href ? (
    <Link href={href} className={cn(className, "focus-ring hover:border-primary/30 hover:bg-white")}>{body}</Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

export function EmptyRow({ colSpan, children }: { colSpan: number; children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-12 text-center text-sm text-muted">{children}</td>
    </tr>
  );
}

/** Horizontally scrollable table container (mobile friendly), built on shadcn Table. */
export function TableShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="glass-card overflow-hidden rounded-[22px]">
      <Table className="min-w-[760px] text-left [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-white/60">{children}</Table>
    </div>
  );
}

export function Th({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <TableHead scope="col" className={cn("h-auto whitespace-normal bg-card px-4 py-3 text-xs font-bold uppercase tracking-[0.12em] text-muted", className)}>{children}</TableHead>;
}

export function Td({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <TableCell className={cn("whitespace-normal border-t border-border px-4 py-3 align-top", className)}>{children}</TableCell>;
}

export const fieldClass =
  "focus-ring h-11 w-full min-w-0 rounded-[14px] border border-border bg-white/85 px-3 text-sm transition hover:border-primary/30 focus:border-primary";

export function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("grid min-w-0 gap-1.5 text-sm font-semibold", className)}>
      {label}
      {children}
    </label>
  );
}

/** Pages to show: first, last, and a window around the current page; null = ellipsis. */
function pageWindow(page: number, pageCount: number): (number | null)[] {
  const pages = new Set([1, pageCount, page - 1, page, page + 1].filter((value) => value >= 1 && value <= pageCount));
  const sorted = [...pages].sort((a, b) => a - b);
  return sorted.flatMap((value, index) => (index > 0 && value - sorted[index - 1] > 1 ? [null, value] : [value]));
}

/** shadcn Pagination for list pages (previous / numbered pages / next); keeps the current filters. */
export function Pagination({ page, pageCount, params, basePath }: { page: number; pageCount: number; params: Record<string, string | undefined>; basePath: string }) {
  if (pageCount <= 1) return null;
  const href = (target: number) => {
    const search = new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => Boolean(entry[1])));
    search.set("page", String(target));
    return `${basePath}?${search.toString()}`;
  };
  const stepClass = "h-10 w-auto gap-1 border border-border bg-white px-4 text-sm";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-muted">Page {page} of {pageCount}</p>
      <PaginationRoot className="mx-0 w-auto justify-end" aria-label="Pagination">
        <PaginationContent className="flex-wrap">
          {page > 1 ? (
            <PaginationItem>
              <PaginationLink asChild size="default" className={stepClass} aria-label="Go to previous page">
                <Link href={href(page - 1)}><ChevronLeft aria-hidden="true" /><span className="hidden sm:inline">Previous</span></Link>
              </PaginationLink>
            </PaginationItem>
          ) : null}
          {pageWindow(page, pageCount).map((value, index) =>
            value === null ? (
              <PaginationItem key={`gap-${index}`} className="hidden sm:block"><PaginationEllipsis /></PaginationItem>
            ) : (
              <PaginationItem key={value} className={cn(value !== page && "hidden sm:block")}>
                <PaginationLink asChild isActive={value === page}>
                  <Link href={href(value)} aria-label={`Page ${value}`}>{value}</Link>
                </PaginationLink>
              </PaginationItem>
            )
          )}
          {page < pageCount ? (
            <PaginationItem>
              <PaginationLink asChild size="default" className={stepClass} aria-label="Go to next page">
                <Link href={href(page + 1)}><span className="hidden sm:inline">Next</span><ChevronRight aria-hidden="true" /></Link>
              </PaginationLink>
            </PaginationItem>
          ) : null}
        </PaginationContent>
      </PaginationRoot>
    </div>
  );
}
