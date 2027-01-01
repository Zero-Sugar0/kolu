import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

export type MarkdownNode = {
  alt?: string;
  children?: MarkdownNode[];
  depth?: number;
  ordered?: boolean;
  start?: number;
  type: string;
  url?: string;
  value?: string;
};

export type MarkdownRoot = MarkdownNode & {
  children: MarkdownNode[];
  type: "root";
};

// Same remark/mdast stack Chat SDK uses: remark-parse plus GFM tables,
// strikethrough, and task lists.
export function parseMarkdown(markdown: string): MarkdownRoot {
  const processor = unified().use(remarkParse).use(remarkGfm);
  return processor.parse(markdown) as MarkdownRoot;
}
