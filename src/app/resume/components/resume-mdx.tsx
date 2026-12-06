import React from "react";
import { evaluate } from "@mdx-js/mdx";
import * as runtime from "react/jsx-runtime";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { remarkTemplates } from "@/lib/remark-templates";

/**
 * Remark plugin that strips all MDX-only constructs (imports/exports,
 * expressions, custom JSX tags) and normalizes headings into plain paragraphs
 * so resumes only render clean text, links, and bullet lists.
 */
function remarkResumeStrip() {
  return (tree: any) => {
    const transformNode = (node: any): any[] => {
      if (!node || typeof node !== "object") return [];

      // Drop headings, imports/exports, MDX expressions/comments, images, horizontal rules
      if (
        node.type === "heading" ||
        node.type === "mdxjsEsm" ||
        node.type === "mdxFlowExpression" ||
        node.type === "mdxTextExpression" ||
        node.type === "image" ||
        node.type === "thematicBreak"
      ) {
        return [];
      }

      // Recursively transform children first
      const nextChildren = Array.isArray(node.children)
        ? node.children.flatMap(transformNode)
        : undefined;

      // Unwrap JSX / HTML elements; preserve <Link href="..."> / <a href="..."> as markdown links
      if (
        node.type === "mdxJsxFlowElement" ||
        node.type === "mdxJsxTextElement"
      ) {
        const tagName = String(node.name || "").toLowerCase();
        if ((tagName === "link" || tagName === "a") && Array.isArray(node.attributes)) {
          const hrefAttr = node.attributes.find(
            (attr: any) =>
              attr?.type === "mdxJsxAttribute" &&
              attr?.name === "href" &&
              typeof attr?.value === "string",
          );
          if (hrefAttr?.value) {
            return [
              {
                type: "link",
                url: hrefAttr.value,
                children: nextChildren?.length
                  ? nextChildren
                  : [{ type: "text", value: hrefAttr.value }],
              },
            ];
          }
        }
        return nextChildren ?? [];
      }

      if (nextChildren !== undefined) {
        return [{ ...node, children: nextChildren }];
      }

      return [node];
    };

    if (Array.isArray(tree.children)) {
      tree.children = tree.children.flatMap(transformNode);
    }
  };
}

function stripMdxFallback(mdx: string): string {
  return mdx
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
    .replace(/^\s*(import|export)\s+[^\n]+$/gm, "")
    .replace(/^\s*#{1,6}\s+[^\n]*$/gm, "")
    .replace(/<\/?[A-Za-z][A-Za-z0-9.-]*(?:\s+[^>]*)?>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const PlainParagraph = ({ children }: { children?: React.ReactNode }) => (
  <p style={{ fontSize: "14px", margin: "4px 0" }}>{children}</p>
);

const resumeHtmlComponents: Record<string, React.ComponentType<any>> = {
  p: PlainParagraph,
  h1: PlainParagraph,
  h2: PlainParagraph,
  h3: PlainParagraph,
  h4: PlainParagraph,
  h5: PlainParagraph,
  h6: PlainParagraph,
  ul: ({ children }) => (
    <ul style={{ margin: "5px 0 0 0", paddingLeft: "20px" }}>{children}</ul>
  ),
  ol: ({ children }) => (
    <ol style={{ margin: "5px 0 0 0", paddingLeft: "20px" }}>{children}</ol>
  ),
  li: ({ children }) => (
    <li style={{ fontSize: "14px", marginBottom: "4px" }}>{children}</li>
  ),
  strong: ({ children }) => (
    <span style={{ fontWeight: "bold" }}>{children}</span>
  ),
  em: ({ children }) => <span style={{ fontStyle: "italic" }}>{children}</span>,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{ color: "#000", textDecoration: "underline" }}
    >
      {children}
    </a>
  ),
  code: ({ children }) => (
    <code style={{ fontFamily: "monospace", fontSize: "13px" }}>
      {children}
    </code>
  ),
  blockquote: ({ children }) => (
    <blockquote
      style={{
        borderLeft: "2px solid #000",
        paddingLeft: "10px",
        margin: "6px 0",
        fontStyle: "italic",
      }}
    >
      {children}
    </blockquote>
  ),
};

export async function ResumeMdx({ source }: { source: string }) {
  const trimmed = source.trim();
  if (!trimmed) return null;

  try {
    const { default: Content } = await evaluate(trimmed, {
      ...(runtime as any),
      remarkPlugins: [
        remarkGfm,
        remarkBreaks,
        remarkTemplates,
        remarkResumeStrip,
      ],
    });
    return <Content components={resumeHtmlComponents} />;
  } catch {
    return (
      <p style={{ fontSize: "14px", margin: "4px 0", whiteSpace: "pre-line" }}>
        {stripMdxFallback(trimmed)}
      </p>
    );
  }
}
