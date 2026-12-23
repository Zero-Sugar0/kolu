import { ArrowUpIcon, ArrowUpRightIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

const footerColumns = [
  {
    links: [
      { href: "/#capabilities", label: "Capabilities" },
      { href: "/product", label: "How Yed works" },
      { href: "/pricing", label: "Pricing" },
      { href: "/#faq", label: "FAQ" },
    ],
    title: "Product",
  },
  {
    links: [
      { href: "/contact", label: "Contact" },
      { href: "/terms", label: "Terms" },
      { href: "/privacy", label: "Privacy" },
    ],
    title: "Company",
  },
  {
    links: [
      { href: "/login", label: "Sign in" },
      { href: "/register", label: "Create account" },
    ],
    title: "Account",
  },
];

// Shared by every public page through the (site) layout.
export function SiteFooter() {
  return (
    <footer className="yed-footer">
      <div className="yed-footer-inner">
        <div className="yed-footer-panel yed-invert yed-reveal">
          <div className="yed-footer-top">
            <div className="yed-footer-brand">
              <Link aria-label="Yed home" className="yed-footer-logo" href="/">
                <Image
                  alt=""
                  className="yed-logo-mono"
                  height={30}
                  src="/brand/yed-mono.svg"
                  width={30}
                />
                <span className="yed-wordmark">Yed</span>
              </Link>
              <p className="yed-footer-tagline">
                The teammate your business has been missing. It answers your
                phone, joins your meetings, and keeps the work moving.
              </p>
              <Link
                className="yed-btn yed-btn-primary yed-footer-cta"
                href="/register"
              >
                Create account <ArrowUpRightIcon aria-hidden="true" size={15} />
              </Link>
            </div>

            <div className="yed-footer-columns">
              {footerColumns.map((column) => (
                <nav
                  aria-labelledby={`footer-${column.title.toLowerCase()}`}
                  className="yed-footer-column"
                  key={column.title}
                >
                  <h2
                    className="yed-footer-heading"
                    id={`footer-${column.title.toLowerCase()}`}
                  >
                    {column.title}
                  </h2>
                  <ul className="yed-footer-nav">
                    {column.links.map((link) => (
                      <li key={link.href}>
                        <Link href={link.href}>
                          <span>{link.label}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          </div>

          <div aria-hidden="true" className="yed-footer-wordmark yed-display">
            Yed
            <span className="yed-footer-wordmark-dot" />
          </div>

          <div className="yed-footer-meta">
            <span>© 2026 Yed. All rights reserved.</span>
            <Link className="yed-footer-top-link" href="#top">
              Back to top
              <span aria-hidden="true" className="yed-footer-top-icon">
                <ArrowUpIcon size={13} />
              </span>
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
