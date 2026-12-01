"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, ButtonLink } from "@/components/ui/button";
import { LogoFull } from "@/components/brand/logo";
import { LayoutDashboard, LogOut, Menu, Settings, ShoppingBag, UtensilsCrossed } from "lucide-react";
import { useCart } from "@/store/cart";
import { useCartDrawer } from "@/components/providers/root-providers";
import { logout } from "@/app/actions/auth";
import { clearNavUser, getNavUser } from "@/lib/auth/nav-session";
import { hidesCustomerOrdering, homePathForRole, isOperationalStaff } from "@/lib/auth/roles";
import { useEffect, useState } from "react";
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
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const links = [
  { label: "Menu", href: "/menu" },
  { label: "Plans", href: "/#plans" },
  { label: "Corporate", href: "/corporate" },
  { label: "Home Chefs", href: "/#chefs" },
  { label: "FAQ", href: "/#faq" }
];

function initials(name: string | null) {
  if (!name) return "GS";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "GS";
}

/**
 * Public site header. Signed-in chef and rider accounts don't use the customer
 * site: they are sent back to their portal (ordering routes also redirect them
 * on the server), and staff never see cart, plan or ordering controls.
 *
 * The account menu (DropdownMenu) and the mobile menu (Sheet) share the
 * navbar overlay state with the cart drawer, so only one is open at a time.
 */
export function MarketingNav() {
  const router = useRouter();
  const { state } = useCart();
  const { openCart, activeOverlay, setActiveOverlay, closeOverlay } = useCartDrawer();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [account, setAccount] = useState<{ name: string } | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const itemCount = state.items.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    let isMounted = true;

    getNavUser()
      .then((user) => {
        if (isMounted) {
          setIsAuthenticated(Boolean(user));
          setRole(user?.role ?? null);
          setAccount(user ? { name: user.fullName } : null);
          if (user && isOperationalStaff(user.role)) router.replace(homePathForRole(user.role));
        }
      })
      .catch(() => {
        if (isMounted) setIsAuthenticated(false);
      });

    return () => {
      isMounted = false;
    };
  }, [router]);

  const accountLinks = role === "ADMIN"
    ? [{ label: "Admin", href: "/admin", Icon: LayoutDashboard }, { label: "Orders", href: "/admin/orders", Icon: ShoppingBag }]
    : role === "HOME_CHEF"
      ? [{ label: "Kitchen", href: "/chef", Icon: LayoutDashboard }, { label: "Orders", href: "/chef/orders", Icon: ShoppingBag }]
      : role === "RIDER"
        ? [{ label: "Deliveries", href: "/rider", Icon: LayoutDashboard }]
        : [
          { label: "Dashboard", href: "/dashboard/customer", Icon: LayoutDashboard },
          { label: "Orders", href: "/dashboard/customer/orders", Icon: ShoppingBag },
          { label: "Subscriptions", href: "/dashboard/customer/subscriptions", Icon: UtensilsCrossed },
          { label: "Settings", href: "/dashboard/customer/settings", Icon: Settings }
        ];

  const staff = isOperationalStaff(role);
  const showOrdering = !hidesCustomerOrdering(role);
  const navLinks = staff ? [] : links;

  const overlayHandler = (overlay: "profile" | "mobile-menu") => (open: boolean) => {
    if (open) setActiveOverlay(overlay);
    else if (activeOverlay === overlay) closeOverlay();
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;

    setIsLoggingOut(true);
    const result = await logout();

    if (result.success) {
      clearNavUser();
      setIsAuthenticated(false);
      setRole(null);
      setAccount(null);
      closeOverlay();
      router.refresh();
    }

    setIsLoggingOut(false);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/45 bg-[#f6f0e4]/86 backdrop-blur-xl">
      <nav className="container-gsd flex h-20 items-center justify-between">
        <Link href={staff && role ? homePathForRole(role) : "/"} className="group">
          <LogoFull size="sm" />
        </Link>

        <div className={`hidden items-center gap-7 rounded-full border border-border/80 bg-white/55 px-6 py-3 shadow-sm ${navLinks.length ? "md:flex" : ""}`}>
          {navLinks.map((link) => (
            <Link key={link.href} href={link.href} className="nav-link text-sm font-bold text-primary/75">
              <span>{link.label}</span>
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {showOrdering ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={openCart}
                  className="focus-ring nav-icon-button relative grid size-11 place-items-center rounded-full border border-border bg-white/70 hover:border-primary/20 hover:bg-white"
                  aria-label={itemCount > 0 ? `Open cart, ${itemCount} item${itemCount === 1 ? "" : "s"}` : "Open cart"}
                >
                  <ShoppingBag className="size-5 text-primary" />
                  {itemCount > 0 && (
                    <span className="absolute right-0 top-0 inline-flex size-5 items-center justify-center rounded-full bg-primary text-xs font-bold text-white">
                      {itemCount}
                    </span>
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent>Your cart</TooltipContent>
            </Tooltip>
          ) : null}

          {isAuthenticated ? (
            <div className="hidden md:block">
              <DropdownMenu modal={false} open={activeOverlay === "profile"} onOpenChange={overlayHandler("profile")}>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="focus-ring nav-icon-button grid size-11 place-items-center rounded-full border border-border bg-white/70 p-0.5 hover:border-primary/20 hover:bg-white data-[state=open]:border-primary/30"
                    aria-label="Open account menu"
                  >
                    <Avatar className="size-full">
                      <AvatarFallback className="bg-primary/10 text-xs">{initials(account?.name ?? null)}</AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  {account ? (
                    <>
                      <DropdownMenuLabel className="normal-case tracking-normal">
                        <span className="block truncate text-sm font-bold text-foreground">{account.name}</span>
                        <span className="block truncate text-xs font-medium text-muted-foreground">Signed in</span>
                      </DropdownMenuLabel>
                      <DropdownMenuSeparator />
                    </>
                  ) : null}
                  <DropdownMenuGroup>
                    {accountLinks.map(({ label, href, Icon }) => (
                      <DropdownMenuItem key={href} asChild>
                        <Link href={href}>
                          <Icon aria-hidden="true" />
                          {label}
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={isLoggingOut}
                    onSelect={(event) => {
                      event.preventDefault();
                      void handleLogout();
                    }}
                  >
                    <LogOut aria-hidden="true" />
                    {isLoggingOut ? "Logging out..." : "Logout"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : isAuthenticated === false ? (
            <ButtonLink href="/login" variant="secondary" className="hidden md:inline-flex">Login</ButtonLink>
          ) : null}
          {showOrdering ? <ButtonLink href="/subscribe" className="hidden md:inline-flex">Start Plan</ButtonLink> : null}

          <Sheet open={activeOverlay === "mobile-menu"} onOpenChange={overlayHandler("mobile-menu")}>
            <button
              type="button"
              className="focus-ring grid size-11 place-items-center rounded-full bg-primary text-white md:hidden"
              onClick={() => setActiveOverlay("mobile-menu")}
              aria-label="Open menu"
              aria-expanded={activeOverlay === "mobile-menu"}
            >
              <Menu className="size-5" />
            </button>
            <SheetContent side="right" className="gap-0 p-0 md:hidden">
              <SheetHeader className="p-5 pr-16">
                <SheetTitle className="sr-only">Menu</SheetTitle>
                <SheetDescription className="sr-only">Site navigation and account links</SheetDescription>
                <LogoFull size="sm" />
              </SheetHeader>
              <Separator />
              <div className="flex-1 overflow-y-auto px-4 py-4">
                <nav aria-label="Mobile" className="grid gap-1">
                  {navLinks.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={closeOverlay}
                      className="nav-mobile-link rounded-2xl px-4 py-3 text-base font-bold text-primary hover:bg-primary/10"
                    >
                      {link.label}
                    </Link>
                  ))}
                </nav>
                {isAuthenticated && (
                  <>
                    <Separator className="my-3" />
                    {account ? (
                      <div className="flex items-center gap-3 px-4 pb-2">
                        <Avatar className="size-9">
                          <AvatarFallback className="text-xs">{initials(account.name)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold">{account.name}</p>
                          <p className="truncate text-xs text-muted">Signed in</p>
                        </div>
                      </div>
                    ) : null}
                    <div className="grid gap-1">
                      {accountLinks.map(({ label, href, Icon }) => (
                        <Link key={href} href={href} onClick={closeOverlay} className="nav-mobile-link flex items-center gap-3 rounded-2xl px-4 py-3 font-bold text-primary hover:bg-primary/10">
                          <Icon className="size-4" />
                          {label}
                        </Link>
                      ))}
                    </div>
                  </>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3 border-t border-border p-4">
                {isAuthenticated ? (
                  <Button type="button" variant="secondary" className="gap-2" onClick={handleLogout} disabled={isLoggingOut}>
                    <LogOut className="size-4" />
                    {isLoggingOut ? "Logging out..." : "Logout"}
                  </Button>
                ) : isAuthenticated === false ? (
                  <ButtonLink href="/login" variant="secondary" onClick={closeOverlay}>Login</ButtonLink>
                ) : null}
                {showOrdering ? <ButtonLink href="/subscribe" onClick={closeOverlay}>Start Plan</ButtonLink> : null}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  );
}
