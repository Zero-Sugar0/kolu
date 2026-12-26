// Streamdown draws Markdown with its own tags: bold is a span, a safe link is a
// button, and a table is wrapped with copy controls. The text editor parses HTML
// into ProseMirror, which only knows ordinary tags, so this rewrites Streamdown's
// markup into strong, links and a bare table before the parse.

function alignOf(element: HTMLElement): "left" | "center" | "right" | null {
  const raw = (
    element.style.textAlign ||
    element.getAttribute("align") ||
    ""
  ).toLowerCase();
  if (raw === "center" || raw === "right" || raw === "left") {
    return raw;
  }
  return null;
}

function replaceWithTag(
  element: Element,
  tag: string,
  attrs: Record<string, string> = {}
) {
  const next = element.ownerDocument.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    next.setAttribute(key, value);
  }
  while (element.firstChild) {
    next.append(element.firstChild);
  }
  element.replaceWith(next);
  return next;
}

// Turns Streamdown's HTML into the tags the editor schema can read.
export function normalizeStreamdownHtml(root: HTMLElement) {
  for (const strong of root.querySelectorAll('[data-streamdown="strong"]')) {
    replaceWithTag(strong, "strong");
  }

  for (const italic of root.querySelectorAll('[data-streamdown="em"]')) {
    replaceWithTag(italic, "em");
  }

  for (const link of root.querySelectorAll('[data-streamdown="link"]')) {
    const href =
      link.getAttribute("href") ??
      link.getAttribute("data-href") ??
      (link instanceof HTMLElement ? link.dataset.href : undefined);
    if (href) {
      replaceWithTag(link, "a", { href });
    } else if (link.tagName === "BUTTON") {
      replaceWithTag(link, "span");
    }
  }

  for (const wrap of root.querySelectorAll(
    '[data-streamdown="table-wrapper"]'
  )) {
    const table = wrap.querySelector("table");
    if (table) {
      wrap.replaceWith(table);
    } else {
      wrap.remove();
    }
  }

  for (const cell of root.querySelectorAll("th, td")) {
    if (!(cell instanceof HTMLElement)) {
      continue;
    }
    const align = alignOf(cell);
    if (align) {
      cell.setAttribute("align", align);
      cell.style.textAlign = align;
    }
  }
}
