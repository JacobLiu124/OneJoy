"use client";

import { X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef } from "react";

/** Native <dialog> modal. Controlled by `open`. `closeOutside` is for ones with nothing typed to lose. */
export function Dialog({
  open,
  onClose,
  title,
  closeOutside = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeOutside?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={titleId}
      // The contents fill the dialog, so a click on the dialog itself is a click on the backdrop.
      onClick={(e) => closeOutside && e.target === e.currentTarget && onClose()}
      className="border-line bg-surface text-ink m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border p-0 backdrop:bg-black/40"
    >
      <div className="p-5">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-xl font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:bg-surface-2 hover:text-ink rounded-full p-1"
            aria-label="Close"
          >
            <X size={18} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
