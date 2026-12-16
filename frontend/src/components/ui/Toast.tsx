"use client";

import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";

export interface ToastOptions {
  title: string;
  description?: string;
  /** Milliseconds before auto-dismiss. 0 keeps it until dismissed. Default 6000. */
  duration?: number;
}

interface ToastItem extends ToastOptions {
  id: number;
}

interface ToastApi {
  toast: (options: ToastOptions) => number;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

/** Show toasts from anywhere under <ToastProvider>. */
export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

const DEFAULT_DURATION = 6000;

function ToastCard({ item, onDismiss }: { item: ToastItem; onDismiss: (id: number) => void }) {
  const reduced = useReducedMotion();
  useEffect(() => {
    const ms = item.duration ?? DEFAULT_DURATION;
    if (ms <= 0) return;
    const id = window.setTimeout(() => onDismiss(item.id), ms);
    return () => window.clearTimeout(id);
  }, [item, onDismiss]);

  return (
    <motion.div
      layout={!reduced}
      initial={reduced ? { opacity: 0 } : { opacity: 0, x: 48 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, x: 48 }}
      transition={{ duration: reduced ? 0.2 : 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-auto relative flex w-full max-w-sm items-start gap-4 overflow-hidden rounded-sm border border-hairline bg-paper-50 py-4 pr-4 pl-5 text-ink-900 shadow-[0_10px_30px_-12px_rgb(140_109_31/0.28)]"
    >
      <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-gold-500" />
      <div className="min-w-0 flex-1">
        <p className="font-sans text-sm font-semibold">{item.title}</p>
        {item.description ? <p className="mt-1 text-sm text-ink-500">{item.description}</p> : null}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label="Dismiss notification"
        className="-m-2 inline-flex size-11 shrink-0 items-center justify-center rounded-sm text-ink-500 transition-colors duration-hover hover:text-gold-700"
      >
        <X aria-hidden="true" className="size-4" strokeWidth={1.5} />
      </button>
    </motion.div>
  );
}

/** Toast system: slides in bottom-right with a gold left bar, announced politely, auto-dismisses. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setItems((list) => list.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((options: ToastOptions) => {
    const id = ++counter.current;
    setItems((list) => [...list, { ...options, id }]);
    return id;
  }, []);

  const api = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="false"
        aria-label="Notifications"
        className="pointer-events-none fixed right-4 bottom-24 z-80 flex w-[calc(100%-2rem)] max-w-sm flex-col items-end gap-3 sm:right-6 sm:bottom-28"
      >
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <ToastCard key={item.id} item={item} onDismiss={dismiss} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}
