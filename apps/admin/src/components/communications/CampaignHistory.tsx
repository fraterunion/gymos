"use client";

import { useEffect, useRef } from "react";

import { CAMPAIGN_ACTION_LABEL, campaignAction, campaignStateLabel, type CampaignTone } from "@/lib/campaignDelivery";
import { formatCampaignWhen, recipientErrorLabel, recipientStatusLabel } from "@/lib/campaignAudience";
import { adminSecondaryBtn } from "@/lib/adminSurface";
import type { CampaignDetail, CampaignSummary } from "@/lib/api/communications";

const TONE_TEXT: Record<CampaignTone, string> = {
  neutral: "text-zinc-600",
  progress: "text-sky-800",
  warning: "text-amber-800",
  success: "text-emerald-800",
  danger: "text-red-800",
};

const TONE_DOT: Record<CampaignTone, string> = {
  neutral: "bg-zinc-400",
  progress: "bg-sky-600",
  warning: "bg-amber-500",
  success: "bg-emerald-600",
  danger: "bg-red-600",
};

const focus =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900";

export function CampaignHistory({
  campaigns,
  loaded,
  error,
  busy,
  deliveryActive,
  onRefresh,
  onSelect,
  onAction,
}: {
  campaigns: CampaignSummary[];
  loaded: boolean;
  error: string | null;
  busy: boolean;
  deliveryActive: boolean;
  onRefresh: () => void;
  onSelect: (id: string) => void;
  onAction: (campaign: CampaignSummary) => void;
}) {
  return (
    <section className="mt-6 overflow-hidden rounded-lg border border-zinc-200 bg-white" aria-labelledby="history-heading">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3">
        <h2 id="history-heading" className="text-sm font-semibold text-zinc-900">Envíos</h2>
        <button type="button" onClick={onRefresh} className={`text-xs text-zinc-600 underline-offset-2 hover:text-zinc-900 hover:underline ${focus}`}>
          Actualizar
        </button>
      </div>
      {error ? <p className="border-b border-red-100 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      {!loaded ? (
        <p className="px-4 py-14 text-sm text-zinc-600">Cargando historial…</p>
      ) : campaigns.length === 0 ? (
        <div className="px-4 py-14">
          <p className="text-sm font-medium text-zinc-900">Todavía no hay envíos</p>
          <p className="mt-1 text-sm text-zinc-600">Los correos confirmados aparecen aquí con su resultado.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead className="border-b border-zinc-200 text-xs text-zinc-600">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">Asunto</th>
                <th scope="col" className="px-3 py-2 font-medium">Fecha de envío</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Destinatarios</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Enviados</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Fallidos</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Omitidos</th>
                <th scope="col" className="px-3 py-2 font-medium">Estado</th>
                <th scope="col" className="px-4 py-2 font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((campaign) => {
                const state = campaignStateLabel(campaign);
                const action = campaignAction(campaign, deliveryActive);
                return (
                  <tr key={campaign.id} className="border-b border-zinc-100 last:border-0">
                    <th scope="row" className="max-w-[16rem] px-4 py-3 font-medium text-zinc-900">
                      <span className="block truncate">{campaign.subject}</span>
                    </th>
                    <td className="whitespace-nowrap px-3 py-3 text-zinc-700">{formatCampaignWhen(campaign.confirmedAt)}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-zinc-800">{campaign.recipientCount}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-zinc-800">{campaign.sentCount}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-zinc-800">{campaign.failedCount}</td>
                    <td className="px-3 py-3 text-right tabular-nums text-zinc-800">{campaign.skippedCount}</td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex items-center gap-1.5 ${TONE_TEXT[state.tone]}`}>
                        <span aria-hidden className={`size-1.5 rounded-full ${TONE_DOT[state.tone]}`} />
                        {state.label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <button type="button" className={`text-xs font-medium text-zinc-800 underline-offset-2 hover:underline ${focus}`} onClick={() => onSelect(campaign.id)}>
                        Ver
                      </button>
                      {action ? (
                        <button type="button" className={`ml-3 text-xs font-medium text-zinc-800 underline-offset-2 hover:underline ${focus}`} disabled={busy} onClick={() => onAction(campaign)}>
                          {CAMPAIGN_ACTION_LABEL[action]}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function HistoryDetailDialog({
  campaign,
  loading,
  busy,
  deliveryActive,
  onClose,
  onAction,
}: {
  campaign: CampaignDetail | null;
  loading: boolean;
  busy: boolean;
  deliveryActive: boolean;
  onClose: () => void;
  onAction: (campaign: CampaignSummary) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const open = campaign !== null || loading;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const state = campaign ? campaignStateLabel(campaign) : null;
  const action = campaign ? campaignAction(campaign, deliveryActive) : null;

  return (
    <dialog
      ref={ref}
      aria-labelledby="history-detail-title"
      className="w-[min(40rem,calc(100%-2rem))] rounded-lg border border-zinc-200 bg-white p-0 text-zinc-900 shadow-xl backdrop:bg-zinc-950/40"
      onClose={onClose}
    >
      <div className="max-h-[min(40rem,calc(100vh-2rem))] overflow-y-auto p-5">
        <div className="flex items-start justify-between gap-4">
          <h2 id="history-detail-title" className="text-base font-semibold tracking-tight">
            {campaign?.subject ?? "Detalle del envío"}
          </h2>
          <form method="dialog">
            <button type="submit" className={`${adminSecondaryBtn} ${focus}`}>Cerrar</button>
          </form>
        </div>
        {loading && !campaign ? <p className="mt-4 text-sm text-zinc-600">Cargando detalle…</p> : null}
        {campaign && state ? (
          <div className="mt-4">
            <p className={`text-sm ${TONE_TEXT[state.tone]}`}>{state.label}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <Stat label="Destinatarios" value={String(campaign.recipientCount)} />
              <Stat label="Enviados" value={String(campaign.sentCount)} />
              <Stat label="Fallidos" value={String(campaign.failedCount)} />
              <Stat label="Omitidos" value={String(campaign.skippedCount)} />
            </dl>
            <dl className="mt-4 space-y-1 text-sm text-zinc-700">
              <div className="flex justify-between gap-4"><dt>Creado</dt><dd>{formatCampaignWhen(campaign.createdAt)}</dd></div>
              <div className="flex justify-between gap-4"><dt>Fecha de envío</dt><dd>{formatCampaignWhen(campaign.confirmedAt)}</dd></div>
              <div className="flex justify-between gap-4"><dt>Terminado</dt><dd>{formatCampaignWhen(campaign.completedAt)}</dd></div>
            </dl>
            {action ? (
              <button type="button" className={`${adminSecondaryBtn} ${focus} mt-4`} disabled={busy} onClick={() => onAction(campaign)}>
                {CAMPAIGN_ACTION_LABEL[action]}
              </button>
            ) : null}
            <h3 className="mt-5 text-sm font-medium text-zinc-900">Mensaje</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-zinc-800">{campaign.bodyText}</p>
            <h3 className="mt-5 text-sm font-medium text-zinc-900">Destinatarios</h3>
            <ul className="mt-2 divide-y divide-zinc-100">
              {campaign.recipients.map((recipient) => {
                const recipientError = recipientErrorLabel(recipient.error);
                return (
                  <li key={recipient.id} className="py-2 text-sm">
                    <span className="block text-zinc-900">{recipient.email}</span>
                    <span className="text-xs text-zinc-600">
                      {recipient.name ? `${recipient.name} · ` : ""}
                      {recipientStatusLabel(recipient.status)}
                      {recipient.sentAt ? ` · ${formatCampaignWhen(recipient.sentAt)}` : ""}
                      {recipientError ? ` · ${recipientError}` : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </dialog>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-zinc-600">{label}</dt>
      <dd className="mt-0.5 font-medium tabular-nums text-zinc-900">{value}</dd>
    </div>
  );
}
