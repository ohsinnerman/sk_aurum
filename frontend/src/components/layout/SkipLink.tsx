/** First focusable element on every page. Jumps to <main id="main">. */
export function SkipLink() {
  return (
    <a
      href="#main"
      className="fixed top-3 left-3 z-[110] -translate-y-24 rounded-sm bg-gold-500 px-5 py-3 font-sans text-button font-semibold tracking-button text-ink-900 uppercase transition-transform duration-hover focus:translate-y-0"
    >
      Skip to content
    </a>
  );
}
