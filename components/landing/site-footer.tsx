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

export function SiteFooter() {
  return (
    <footer className="landing-footer">
      <div className="landing-footer-main">
        <div className="landing-footer-brand">
          <Link aria-label="Yed home" className="landing-brand" href="/">
            <Image
              alt=""
              className="yed-logo-mono"
              height={30}
              src="/brand/yed-mono.svg"
              width={30}
            />
            <span>
              Yed
              <span aria-hidden="true" className="landing-brand-dot" />
            </span>
          </Link>
          <p className="landing-footer-tagline">
            The teammate your business has been missing. It answers your phone,
            joins your meetings, and keeps the work moving.
          </p>
        </div>

        {footerColumns.map((column) => (
          <nav
            aria-labelledby={`footer-${column.title.toLowerCase()}`}
            className="landing-footer-column"
            key={column.title}
          >
            <h2
              className="landing-footer-heading"
              id={`footer-${column.title.toLowerCase()}`}
            >
              {column.title}
            </h2>
            <ul className="landing-footer-nav">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href}>{link.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="landing-footer-meta font-mono">
        <span>© 2026 Yed. All rights reserved.</span>
        <Link href="#top">Back to top</Link>
      </div>
    </footer>
  );
}
