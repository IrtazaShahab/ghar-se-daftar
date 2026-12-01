"use client";

import { ReactNode, useState } from "react";
import { Menu } from "lucide-react";
import { DashboardSidebar } from "./sidebar";
import { DashboardTopbar } from "./topbar";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export interface DashboardShellProps {
  children: ReactNode;
  role: string;
  userName: string;
  userEmail?: string;
}

/**
 * Sidebar + scrolling content area. Width rules that keep the page inside the
 * viewport: the sidebar never shrinks, the content column is `min-w-0` so wide
 * children (tables) scroll inside their own containers instead of widening the
 * page, and the shell uses the dynamic viewport height so mobile browser bars
 * don't crop it. On mobile the sidebar opens in a Sheet (focus trap, Escape,
 * scroll lock).
 */
export function DashboardShell({ children, role, userName, userEmail }: DashboardShellProps) {
  // The mobile drawer closes itself when a link in it is clicked (onNavigate).
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background">
      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border bg-white md:block">
        <DashboardSidebar role={role} />
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <div className="shrink-0 border-b border-border bg-white">
          <div className="flex h-16 items-center justify-between gap-3 px-4 md:px-8">
            <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <SheetTrigger asChild>
                    <button
                      type="button"
                      className="focus-ring rounded-full p-2 transition hover:bg-card md:hidden"
                      aria-label="Open menu"
                    >
                      <Menu className="size-5" />
                    </button>
                  </SheetTrigger>
                </TooltipTrigger>
                <TooltipContent side="bottom">Menu</TooltipContent>
              </Tooltip>
              <SheetContent side="left" className="w-64 max-w-[85vw] gap-0 bg-white p-0 md:hidden">
                <SheetTitle className="sr-only">Dashboard navigation</SheetTitle>
                <SheetDescription className="sr-only">Pages in your dashboard</SheetDescription>
                <DashboardSidebar role={role} onNavigate={() => setSidebarOpen(false)} />
              </SheetContent>
            </Sheet>

            <div className="hidden flex-1 md:block" />

            <DashboardTopbar userName={userName} userEmail={userEmail} role={role} />
          </div>
        </div>

        {/* Page content */}
        <main className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
          <div className="container-gsd min-w-0 py-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
