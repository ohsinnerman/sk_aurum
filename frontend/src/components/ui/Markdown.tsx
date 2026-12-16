import Link from "next/link";
import type { ReactNode } from "react";
import { parseInline, parseMarkdown, type InlineNode } from "@/lib/markdown";
import { cn } from "@/lib/utils";

function Inline({ nodes }: { nodes: InlineNode[] }): ReactNode {
  return nodes.map((n, i) => {
    switch (n.type) {
      case "strong":
        return (
          <strong key={i} className="font-semibold text-ink-900">
            {n.value}
          </strong>
        );
      case "em":
        return <em key={i}>{n.value}</em>;
      case "code":
        return (
          <code key={i} className="rounded-sm bg-paper-100 px-1.5 py-0.5 text-[0.9em]">
            {n.value}
          </code>
        );
      case "link": {
        const cls =
          "text-gold-700 underline underline-offset-4 decoration-gold-500 hover:decoration-gold-700";
        return n.href.startsWith("/") ? (
          <Link key={i} href={n.href} className={cls}>
            {n.value}
          </Link>
        ) : (
          <a
            key={i}
            href={n.href}
            className={cls}
            {...(n.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {n.value}
          </a>
        );
      }
      default:
        return n.value;
    }
  });
}

/**
 * Safe renderer for CMS Markdown: headings (with ids for the table of contents), paragraphs, lists, quotes and inline
 * emphasis, code and links. Raw HTML is never interpreted. Server component. Headings start at h2 (the page owns the h1).
 */
export function Markdown({ source, className }: { source: string; className?: string }) {
  const blocks = parseMarkdown(source);
  return (
    <div className={cn("max-w-[70ch] text-body-lg text-ink-900", className)}>
      {blocks.map((b, i) => {
        switch (b.type) {
          case "heading":
            return b.level === 2 ? (
              <h2
                key={i}
                id={b.id}
                className="mt-16 scroll-mt-28 border-t border-hairline pt-8 font-display text-display-md first:mt-0 first:border-t-0 first:pt-0"
              >
                {b.text}
              </h2>
            ) : (
              <h3 key={i} id={b.id} className="mt-10 scroll-mt-28 font-display text-2xl">
                {b.text}
              </h3>
            );
          case "list": {
            const List = b.ordered ? "ol" : "ul";
            return (
              <List
                key={i}
                className={cn(
                  "mt-5 space-y-3 pl-6 marker:text-gold-700",
                  b.ordered ? "list-decimal" : "list-disc",
                )}
              >
                {b.items.map((item, j) => (
                  <li key={j}>
                    <Inline nodes={parseInline(item)} />
                  </li>
                ))}
              </List>
            );
          }
          case "quote":
            return (
              <blockquote key={i} className="mt-6 border-l-2 border-gold-500 pl-5 text-ink-500">
                <Inline nodes={parseInline(b.text)} />
              </blockquote>
            );
          default:
            return (
              <p key={i} className="mt-5 first:mt-0">
                <Inline nodes={parseInline(b.text)} />
              </p>
            );
        }
      })}
    </div>
  );
}
