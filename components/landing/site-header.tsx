"use client";

import { ArrowUpRightIcon, MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useState } from "react";
import { BrandMark } from "@/components/brand/brand-mark";
import { ThemeToggle } from "@/components/landing/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

// The one header for every public page. Shared through the (site) layout, so it stays in
// place as the visitor moves between pages.

const navLinkClass =
  "rounded-full px-3 py-2 text-sm text-secondary-foreground transition-colors duration-150 hover:text-foreground";

function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  const closeMenu = useCallback(() => {
    setOpen(false);
  }, []);
  const linkClass = (href: string) =>
    `${navLinkClass}${isCurrent(pathname, href) ? " text-foreground" : ""}`;

  return (
    <header className="sticky top-0 z-40 px-4 pt-3 md:px-8">
      <div className="yed-header-bar mx-auto flex max-w-5xl items-center justify-between gap-3 rounded-full border border-border/60 bg-card/90 py-2 pr-2 pl-4 backdrop-blur-md">
        <Link
          aria-label="Yed home"
          className="flex items-center gap-2.5"
          href="/"
        >
          <BrandMark className="text-foreground" size={26} />
          <span className="yed-wordmark">Yed</span>
        </Link>
        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-1 sm:flex"
        >
          <Link
            aria-current={isCurrent(pathname, "/product") ? "page" : undefined}
            className={linkClass("/product")}
            href="/product"
          >
            Product
          </Link>
          <Link
            aria-current={
              isCurrent(pathname, "/use-cases") ? "page" : undefined
            }
            className={linkClass("/use-cases")}
            href="/use-cases"
          >
            Use cases
          </Link>
          <Link
            aria-current={isCurrent(pathname, "/pricing") ? "page" : undefined}
            className={linkClass("/pricing")}
            href="/pricing"
          >
            Pricing
          </Link>
          <Link
            aria-current={isCurrent(pathname, "/contact") ? "page" : undefined}
            className={linkClass("/contact")}
            href="/contact"
          >
            Contact
          </Link>
          <Link className={navLinkClass} href="/login">
            Sign in
          </Link>
          <ThemeToggle />
          <Link
            className="yed-btn yed-btn-primary !min-h-9 gap-1.5 px-4 py-2 text-sm"
            href="/register"
          >
            Get started <ArrowUpRightIcon aria-hidden="true" size={14} />
          </Link>
        </nav>
        <div className="flex items-center gap-1 sm:hidden">
          <ThemeToggle />
          <Sheet onOpenChange={setOpen} open={open}>
            <SheetTrigger asChild>
              <button
                aria-label="Open menu"
                className="inline-flex size-9 items-center justify-center rounded-full text-foreground"
                type="button"
              >
                <MenuIcon aria-hidden="true" className="size-4" />
              </button>
            </SheetTrigger>
            <SheetContent className="w-[85%] sm:max-w-sm" side="right">
              <SheetHeader>
                <SheetTitle>Menu</SheetTitle>
              </SheetHeader>
              <nav
                aria-label="Mobile navigation"
                className="flex flex-col gap-1 px-6 pb-6"
              >
                {[
                  { href: "/product", label: "Product" },
                  { href: "/use-cases", label: "Use cases" },
                  { href: "/pricing", label: "Pricing" },
                  { href: "/contact", label: "Contact" },
                  { href: "/login", label: "Sign in" },
                ].map((item) => (
                  <Link
                    className="rounded-lg px-3 py-2.5 text-sm transition-colors duration-150 hover:bg-muted"
                    href={item.href}
                    key={item.href}
                    onClick={closeMenu}
                  >
                    {item.label}
                  </Link>
                ))}
                <Button asChild className="mt-2 w-full">
                  <Link href="/register" onClick={closeMenu}>
                    Get started
                  </Link>
                </Button>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
