"use client";

import { ArrowUpRightIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

// The one header for every public page. Shared through the (site) layout, so it stays in
// place as the visitor moves between pages.

const navLinkClass =
  "rounded-full px-3 py-2 text-sm text-secondary-foreground transition-colors duration-300 hover:text-foreground";

function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname() ?? "/";
  const linkClass = (href: string) =>
    `${navLinkClass}${isCurrent(pathname, href) ? " text-foreground" : ""}`;

  return (
    <header className="sticky top-0 z-40 px-4 pt-3 md:px-8">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 yed-header-bar rounded-full border border-border/60 bg-card/90 py-2 pr-2 pl-4 backdrop-blur-md">
        <Link
          aria-label="Yed home"
          className="flex items-center gap-2.5"
          href="/"
        >
          <Image
            alt=""
            className="yed-logo-mono"
            height={26}
            src="/brand/yed-mono.svg"
            width={26}
          />
          <span className="yed-wordmark">Yed</span>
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
            className="yed-btn yed-btn-primary !min-h-9 gap-1.5 px-4 py-2 text-sm"
            href="/register"
          >
            Get started <ArrowUpRightIcon aria-hidden="true" size={14} />
          </Link>
        </nav>
      </div>
    </header>
  );
}
