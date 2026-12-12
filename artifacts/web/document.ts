// Turns the text of a web artifact into the document shown in its preview frame.
// Pure string handling, so it is tested directly.

// Pinned to versions released well before use. Babel compiles JSX in the browser.
export const REACT_SCRIPTS = [
  '<script crossorigin src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js"></script>',
  '<script crossorigin src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js"></script>',
  '<script src="https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.25.6/babel.min.js"></script>',
];

const BASE_STYLE =
  "<style>html,body{margin:0;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;}</style>";

// A complete page starts with a doctype or an <html> tag. Anything else is a fragment.
export const isWebDocument = (source: string) =>
  /^\s*(<!doctype\s+html|<html[\s>])/i.test(source);

const injectIntoHead = (html: string, tags: string) => {
  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `${tags}</head>`);
  }
  if (/<html[\s>]/i.test(html)) {
    return html.replace(
      /<html[^>]*>/i,
      (match) => `${match}<head>${tags}</head>`
    );
  }
  return `<head>${tags}</head>${html}`;
};

export const buildWebDocument = (source: string) => {
  const page = isWebDocument(source)
    ? source
    : `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${BASE_STYLE}</head><body>${source}</body></html>`;

  // JSX written as <script type="text/babel"> needs React and Babel. If the writer
  // left them out, add them, so the page still runs.
  const needsBabel =
    /type=["']text\/babel["']/i.test(page) &&
    !/babel(\.min)?\.js|babel-standalone/i.test(page);
  if (!needsBabel) {
    return page;
  }
  const hasReact = /react(\.production|\.development)?(\.min)?\.js/i.test(page);
  const tags = hasReact ? REACT_SCRIPTS[2] : REACT_SCRIPTS.join("");
  return injectIntoHead(page, tags);
};
