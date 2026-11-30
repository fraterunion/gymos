"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { adminPrimaryBtn, adminSecondaryBtn } from "@/lib/adminSurface";

export function ConfirmActionDialog({
  open,
  title,
  body,
  confirmLabel,
  busy,
  onConfirm,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="communications-confirm-title"
      className="w-[min(32rem,calc(100%-2rem))] rounded-lg border border-zinc-200 bg-white p-0 text-zinc-900 shadow-xl backdrop:bg-zinc-950/40"
      onCancel={(event) => { if (busy) event.preventDefault(); }}
      onClose={onClose}
    >
      <form method="dialog" className="p-5">
        <h2 id="communications-confirm-title" className="text-base font-semibold tracking-tight">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-zinc-700">{body}</p>
        {children}
        <div className="mt-5 flex justify-end gap-2">
          <button type="submit" className={adminSecondaryBtn} disabled={busy}>Cancelar</button>
          <button type="button" className={adminPrimaryBtn} disabled={busy} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </form>
    </dialog>
  );
}
