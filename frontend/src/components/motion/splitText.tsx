import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

/** Plain-text content of a React node (used for accessible names). Elements contribute their text children. */
export function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children);
  return "";
}

const MASK =
  "inline-block overflow-hidden align-bottom pb-[0.15em] -mb-[0.15em] px-[0.04em] -mx-[0.04em]";

/**
 * Turn a node tree into masked word (or character) units. Each unit's inner span carries `data-split`
 * and is what GSAP animates. React elements (for example an emphasised <GoldGradientText>) are kept whole
 * as a single unit so their own styling (background-clip, italics) is untouched.
 */
export function tokenize(node: ReactNode, by: "word" | "char", keyPrefix = "t"): ReactNode[] {
  const out: ReactNode[] = [];
  Children.forEach(node, (child, i) => {
    const key = `${keyPrefix}-${i}`;
    if (typeof child === "string" || typeof child === "number") {
      String(child)
        .split(/(\s+)/)
        .forEach((part, j) => {
          if (part === "") return;
          if (/^\s+$/.test(part)) {
            out.push(" ");
            return;
          }
          if (by === "word") {
            out.push(
              <span key={`${key}-${j}`} className={MASK}>
                <span data-split="" className="inline-block">
                  {part}
                </span>
              </span>,
            );
          } else {
            out.push(
              <span key={`${key}-${j}`} className="inline-block whitespace-nowrap">
                {Array.from(part).map((ch, k) => (
                  <span key={k} className={MASK}>
                    <span data-split="" className="inline-block">
                      {ch}
                    </span>
                  </span>
                ))}
              </span>,
            );
          }
        });
    } else if (isValidElement(child)) {
      out.push(
        <span key={key} className={MASK}>
          <span data-split="" className="inline-block">
            {cloneElement(child as ReactElement)}
          </span>
        </span>,
      );
    }
  });
  return out;
}
