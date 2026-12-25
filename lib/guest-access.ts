// Pages a guest cannot open. Guests can chat, see their documents and check the
// weather; everything else needs an account.
const MEMBER_PAGES = [
  "/apps",
  "/billing",
  "/calls",
  "/meetings",
  "/missions",
  "/operations",
  "/settings",
  "/usage",
  "/workbook",
];

export function isMemberOnlyPage(routePath: string) {
  return MEMBER_PAGES.some(
    (page) => routePath === page || routePath.startsWith(`${page}/`)
  );
}
