// Marketing, legal, and auth pages that anyone may open, including crawlers
// and link-preview fetchers. Chat and member pages are not in this list.
const PUBLIC_PAGE_PREFIXES = [
  "/product",
  "/use-cases",
  "/pricing",
  "/contact",
  "/terms",
  "/privacy",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/invite",
] as const;

export function isPublicPage(routePath: string): boolean {
  if (routePath === "/") {
    return true;
  }
  return PUBLIC_PAGE_PREFIXES.some(
    (prefix) => routePath === prefix || routePath.startsWith(`${prefix}/`)
  );
}
