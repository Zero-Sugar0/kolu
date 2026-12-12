"use client";

import { useMemo } from "react";
import { buildWebDocument } from "@/artifacts/web/document";

// Runs a web page in a sandboxed frame. Scripts run, but the frame has its own opaque
// origin (no allow-same-origin), so the page cannot read the app's cookies, storage or
// DOM. The frame fills the panel's height and never grows the page.
export const WebPreview = ({
  source,
  title,
}: {
  source: string;
  title: string;
}) => {
  const srcDoc = useMemo(() => buildWebDocument(source), [source]);

  return (
    <iframe
      className="block h-full min-h-[70dvh] w-full border-0 bg-white"
      referrerPolicy="no-referrer"
      sandbox="allow-scripts allow-forms allow-modals allow-popups"
      srcDoc={srcDoc}
      title={title}
    />
  );
};
