import type { ReactNode } from "react";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";

import "./yed-site.css";

// The public pages: the home page, product, pricing, contact and the legal pages. Each
// gets the same header and footer from here, so they never drift apart. The yed-site
// class scopes the brand palette, Fraunces/Inter type and motion to these pages.
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="yed-site flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader />
      <div className="flex flex-1 flex-col">{children}</div>
      <SiteFooter />
    </div>
  );
}
