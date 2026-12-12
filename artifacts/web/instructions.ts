// A web artifact is one self-contained page that the panel runs in a sandboxed frame.
export const WEB_INSTRUCTIONS = [
  "Write one complete, self-contained web page for the request. Output only the page, with no Markdown code fence and no explanation before or after it.",
  "Start with <!DOCTYPE html> and put styles in a <style> block and scripts in a <script> block. Do not load anything from a site other than cdnjs.cloudflare.com, and do not call external APIs. Keep the data the page needs in JavaScript arrays and objects.",
  "Do not use localStorage, sessionStorage or cookies: the page runs in an isolated frame where they are unavailable.",
  'For React, load these exact scripts in the <head>, then write JSX inside <script type="text/babel">: https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js, https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js and https://cdnjs.cloudflare.com/ajax/libs/babel-standalone/7.25.6/babel.min.js.',
  "Make it look professional and clean: system fonts, generous but even spacing, clear hierarchy, and one accent colour. Use a 16px side gutter, make the layout work at 390px wide with no horizontal scrolling, and support dark mode with prefers-color-scheme.",
  "For graphics, use inline SVG or a canvas. For animation, use CSS transitions or requestAnimationFrame. For charts, draw them with SVG. For business tools such as kanban boards, dashboards, forms, calculators and pricing pages, make them fully working with the interaction the request implies.",
].join("\n");
