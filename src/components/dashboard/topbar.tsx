"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ChevronDown, Globe, LayoutDashboard, Loader2, LogOut, Settings, ShoppingBag, User } from "lucide-react";
import { logout } from "@/app/actions/auth";
import { clearNavUser } from "@/lib/auth/nav-session";
import { isOperationalStaff } from "@/lib/auth/roles";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";

interface DashboardTopbarProps { userName: string; userEmail?: string; role: string; }

const ROLE_LABELS: Record<string, string> = { CUSTOMER: "Customer", ADMIN: "Administrator", CORPORATE_ADMIN: "Corporate Admin", HOME_CHEF: "Chef", RIDER: "Rider" };

const MENU_LINKS: Record<string, { label: string; href: string; icon: typeof User }[]> = {
  CUSTOMER: [
    { label: "Profile", href: "/dashboard/customer/profile", icon: User },
    { label: "My orders", href: "/dashboard/customer/orders", icon: ShoppingBag },
    { label: "Settings", href: "/dashboard/customer/settings", icon: Settings }
  ],
  ADMIN: [
    { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
    { label: "Orders", href: "/admin/orders", icon: ShoppingBag }
  ],
  CORPORATE_ADMIN: [{ label: "Dashboard", href: "/dashboard/corporate", icon: LayoutDashboard }],
  HOME_CHEF: [
    { label: "Kitchen", href: "/chef", icon: LayoutDashboard },
    { label: "Orders", href: "/chef/orders", icon: ShoppingBag }
  ],
  RIDER: [
    { label: "Today", href: "/rider", icon: LayoutDashboard },
    { label: "Deliveries", href: "/rider/deliveries", icon: ShoppingBag }
  ]
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "U";
}

/** Account menu in the panel top bar (all roles). */
export function DashboardTopbar({ userName, userEmail, role }: DashboardTopbarProps) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const roleDisplay = ROLE_LABELS[role] || role;
  const links = MENU_LINKS[role] ?? [];

  const signOut = async () => {
    setLoggingOut(true);
    try {
      await logout();
      clearNavUser();
      router.replace("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" className="focus-ring group flex min-w-0 items-center gap-3 rounded-2xl px-2 py-1.5 transition hover:bg-card data-[state=open]:bg-card" aria-label={`Account menu for ${userName}`}>
          <span className="hidden min-w-0 flex-col items-end sm:flex">
            <span className="max-w-[16rem] truncate text-sm font-bold text-foreground">{userName}</span>
            <span className="text-xs text-muted">{roleDisplay}</span>
          </span>
          <Avatar className="size-10">
            <AvatarFallback>{initials(userName)}</AvatarFallback>
          </Avatar>
          <ChevronDown className="hidden size-4 text-primary/60 transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none sm:block" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="normal-case tracking-normal">
          <span className="block truncate text-sm font-bold text-foreground">{userName}</span>
          <span className="block truncate text-xs font-medium text-muted-foreground">{userEmail || roleDisplay}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {links.map(({ label, href, icon: Icon }) => (
            <DropdownMenuItem key={href} asChild>
              <Link href={href}>
                <Icon aria-hidden="true" />
                {label}
              </Link>
            </DropdownMenuItem>
          ))}
          {!isOperationalStaff(role) ? (
            <DropdownMenuItem asChild>
              <Link href="/">
                <Globe aria-hidden="true" />
                Back to website
              </Link>
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={loggingOut}
          onSelect={(event) => {
            event.preventDefault();
            void signOut();
          }}
        >
          {loggingOut ? <Loader2 className="animate-spin" aria-hidden="true" /> : <LogOut aria-hidden="true" />}
          {loggingOut ? "Logging out…" : "Logout"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
