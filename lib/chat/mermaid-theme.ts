// Mermaid colours and sizes that match the app's palette, in light and dark. Pure, so it is
// tested. Mermaid draws its own SVG, so it cannot read the app's CSS variables; these values
// mirror them.

export type MermaidPalette = {
  background: string;
  edgeLabel: string;
  line: string;
  node: string;
  nodeBorder: string;
  text: string;
};

export const LIGHT_PALETTE: MermaidPalette = {
  background: "#ffffff",
  edgeLabel: "#ffffff",
  line: "#71717a",
  node: "#f4f4f5",
  nodeBorder: "#a1a1aa",
  text: "#0a0a0a",
};

export const DARK_PALETTE: MermaidPalette = {
  background: "#0a0a0a",
  edgeLabel: "#0a0a0a",
  line: "#a1a1aa",
  node: "#18181b",
  nodeBorder: "#52525b",
  text: "#fafafa",
};

// The options handed to mermaid. Diagrams keep their natural size, so the frame around them
// can scroll instead of the text shrinking to fit.
export function mermaidConfig(dark: boolean) {
  const palette = dark ? DARK_PALETTE : LIGHT_PALETTE;
  return {
    class: { useMaxWidth: false },
    er: { useMaxWidth: false },
    flowchart: {
      curve: "basis" as const,
      htmlLabels: true,
      nodeSpacing: 48,
      padding: 16,
      rankSpacing: 56,
      useMaxWidth: false,
    },
    fontFamily: "inherit",
    gantt: { useMaxWidth: false },
    securityLevel: "strict" as const,
    sequence: { useMaxWidth: false },
    startOnLoad: false,
    state: { useMaxWidth: false },
    suppressErrorRendering: true,
    theme: "base" as const,
    themeVariables: {
      background: palette.background,
      clusterBkg: palette.node,
      clusterBorder: palette.nodeBorder,
      edgeLabelBackground: palette.edgeLabel,
      fontFamily: "inherit",
      fontSize: "15px",
      lineColor: palette.line,
      mainBkg: palette.node,
      nodeBorder: palette.nodeBorder,
      primaryBorderColor: palette.nodeBorder,
      primaryColor: palette.node,
      primaryTextColor: palette.text,
      secondaryColor: palette.node,
      tertiaryColor: palette.background,
      textColor: palette.text,
      titleColor: palette.text,
    },
  };
}

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 4;
export const ZOOM_STEP = 0.25;

export function clampZoom(value: number): number {
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(value * 100) / 100));
}
