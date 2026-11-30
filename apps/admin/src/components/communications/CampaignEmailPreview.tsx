"use client";

import { useEffect, useState } from "react";

import { fetchCampaignEmailPreview } from "@/lib/api/communications";
import { ApiError } from "@/lib/api/errors";
import { EMAIL_PREVIEW_VIEWPORTS, emailPreviewRequest, type EmailPreviewViewport } from "@/lib/campaignEmailPreview";

const DEBOUNCE_MS = 400;

type Rendered = { studioId: string; subject: string; bodyText: string; html: string };

/**
 * The campaign email exactly as the API renders it for delivery. The HTML is shown in a fully
 * sandboxed iframe: no scripts, an opaque origin, and links that cannot open anything.
 */
export function CampaignEmailPreview({
  studioId,
  subject,
  bodyText,
  loadHtml,
}: {
  studioId: string | null;
  subject: string;
  bodyText: string;
  /** Development preview only. The live page leaves this unset and uses the API. */
  loadHtml?: (input: { subject: string; bodyText: string }) => Promise<{ html: string }>;
}) {
  const [viewport, setViewport] = useState<EmailPreviewViewport>("desktop");
  const [rendered, setRendered] = useState<Rendered | null>(null);
  const [error, setError] = useState<string | null>(null);

  const request = emailPreviewRequest(subject, bodyText);
  const subjectToRender = request?.subject ?? null;
  const bodyToRender = request?.bodyText ?? null;

  useEffect(() => {
    if ((!studioId && !loadHtml) || subjectToRender === null || bodyToRender === null) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      const requestHtml = loadHtml
        ? loadHtml({ subject: subjectToRender, bodyText: bodyToRender })
        : fetchCampaignEmailPreview(studioId ?? "", { subject: subjectToRender, bodyText: bodyToRender });
      requestHtml
        .then((result) => {
          if (cancelled) return;
          setRendered({ studioId: studioId ?? "preview", subject: subjectToRender, bodyText: bodyToRender, html: result.html });
          setError(null);
        })
        .catch((e: unknown) => {
          if (cancelled) return;
          setError(e instanceof ApiError ? e.message : "No se pudo generar la vista del correo.");
        });
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [studioId, subjectToRender, bodyToRender, loadHtml]);

  const shown = rendered && rendered.studioId === (studioId ?? "preview") ? rendered : null;
  const upToDate = shown !== null && shown.subject === subjectToRender && shown.bodyText === bodyToRender;
  const width = EMAIL_PREVIEW_VIEWPORTS.find((option) => option.id === viewport)?.width ?? null;

  return (
    <section className="space-y-3" aria-label="Vista previa del correo">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-zinc-900">Correo</h2>
          <p className="mt-1 max-w-sm text-sm text-zinc-600">
            {request === null
              ? "El mensaje con la plantilla del estudio. No es la lista de destinatarios."
              : upToDate
                ? "Así sale el correo. El asunto es el título."
                : "Actualizando el correo…"}
          </p>
        </div>
        <div role="group" aria-label="Tamaño de la vista previa" className="flex gap-3 border-b border-zinc-200">
          {EMAIL_PREVIEW_VIEWPORTS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={viewport === option.id}
              onClick={() => setViewport(option.id)}
              className={`-mb-px border-b px-0.5 pb-1.5 text-xs font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 ${
                viewport === option.id ? "border-zinc-900 text-zinc-900" : "border-transparent text-zinc-600 hover:text-zinc-900"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <div className={`overflow-hidden bg-[#ececee] ${width ? "rounded-[1.25rem] border border-zinc-300 p-2" : "rounded-lg border border-zinc-200"}`}>
        {width ? <p className="pb-2 text-center text-[11px] text-zinc-600">Vista móvil · {width} px</p> : null}
        {request !== null && shown ? (
          <iframe
            title="Vista previa del correo"
            sandbox=""
            srcDoc={shown.html}
            className={`mx-auto block h-[520px] max-w-full border-0 bg-white transition-opacity ${upToDate ? "" : "opacity-60"} ${
              width ? "rounded-xl shadow-sm" : ""
            }`}
            style={{ width: width ? `min(${width}px, 100%)` : "100%" }}
          />
        ) : (
          <div className="flex h-[320px] flex-col items-center justify-center px-6 text-center">
            <p className="text-sm font-medium text-zinc-800">
              {request === null ? "Nada que previsualizar" : "Generando el correo…"}
            </p>
            <p className="mt-1 max-w-xs text-sm text-zinc-600">
              {request === null
                ? "Escribe un asunto y un mensaje para ver la plantilla."
                : "La plantilla del estudio aparece en unos segundos."}
            </p>
          </div>
        )}
      </div>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <p className="text-xs leading-relaxed text-zinc-600">
        Los enlaces están desactivados en la vista previa. El enlace para cancelar la suscripción se genera para cada destinatario al enviar.
      </p>
    </section>
  );
}
