"use client";

import { ArrowUpRightIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

// The one header for every public page. Shared through the (site) layout, so it stays in
// place as the visitor moves between pages.

const navLinkClass =
  "rounded-full px-3 py-2 text-sm text-secondary-foreground transition-colors hover:text-foreground";

function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname() ?? "/";
  const linkClass = (href: string) =>
    `${navLinkClass}${isCurrent(pathname, href) ? " text-foreground" : ""}`;

  return (
    <header className="sticky top-0 z-40 px-4 pt-3 md:px-8">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 rounded-full border border-border/60 bg-card/90 py-2 pr-2 pl-4 shadow-float backdrop-blur-md">
        <Link
          aria-label="Yed home"
          className="flex items-center gap-2.5 font-semibold"
          href="/"
        >
          <Image alt="" height={28} src="/yed-logo.png" width={28} />
          <span>Yed</span>
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-1">
          <Link
            aria-current={isCurrent(pathname, "/product") ? "page" : undefined}
            className={`${linkClass("/product")} hidden sm:inline-flex`}
            href="/product"
          >
            Product
          </Link>
          <Link
            aria-current={isCurrent(pathname, "/pricing") ? "page" : undefined}
            className={linkClass("/pricing")}
            href="/pricing"
          >
            Pricing
          </Link>
          <Link
            className={`${navLinkClass} hidden sm:inline-flex`}
            href="/login"
          >
            Sign in
          </Link>
          <Link
            className="inline-flex items-center gap-1.5 rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background transition-opacity hover:opacity-90"
            href="/register"
          >
            Get started <ArrowUpRightIcon aria-hidden="true" size={14} />
          </Link>
        </nav>
      </div>
    </header>
  );
}
