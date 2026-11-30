/**
 * Presentation for the communications audience. Values sent to the API stay the
 * backend enums; only the labels change. Empty filter lists mean "no narrowing
 * on that dimension", matching resolveCampaignRecipients.
 */

export const MEMBERSHIP_STATUS_OPTIONS = [
  { value: "ACTIVE", label: "Activa" },
  { value: "TRIALING", label: "En periodo de prueba" },
  { value: "ENDING", label: "Próxima a finalizar" },
  { value: "PAST_DUE", label: "Pago pendiente" },
  { value: "PAUSED", label: "Pausada" },
  { value: "CANCELED", label: "Cancelada" },
  { value: "REPLACED", label: "Reemplazada" },
  { value: "SCHEDULED", label: "Programada" },
  { value: "EXPIRED", label: "Vencida" },
  { value: "NONE", label: "Sin membresía" },
] as const;

export const PAYMENT_METHOD_OPTIONS = [
  { value: "STRIPE", label: "Stripe" },
  { value: "CASH", label: "Efectivo" },
  { value: "MANUAL", label: "Manual" },
  { value: "NONE", label: "Sin método de pago" },
] as const;

const STATUS_LABELS: Record<string, string> = Object.fromEntries(
  MEMBERSHIP_STATUS_OPTIONS.map((option) => [option.value, option.label]),
);

const PAYMENT_LABELS: Record<string, string> = Object.fromEntries(
  PAYMENT_METHOD_OPTIONS.map((option) => [option.value, option.label]),
);

/** ACTIVE also matches ENDING on the server. The UI has to say so. */
export const ACTIVE_STATUS_HINT = "Activa también incluye membresías próximas a finalizar.";

export type AudienceMode = "all" | "segment" | "individual";

export type AudienceValidation = "unvalidated" | "loading" | "error" | "stale" | "empty" | "ready";

/** Only "Todos los miembros" widens the audience. The other modes turn that option off. */
export function modeExpandsAudience(from: AudienceMode, to: AudienceMode): boolean {
  return to === "all" && from !== "all";
}

export function audienceValidation(input: {
  loading: boolean;
  error: boolean;
  hasPreview: boolean;
  current: boolean;
  count: number;
}): AudienceValidation {
  if (input.loading) return "loading";
  if (input.error) return "error";
  if (!input.hasPreview) return "unvalidated";
  if (!input.current) return "stale";
  if (input.count === 0) return "empty";
  return "ready";
}

export function membershipStatusLabel(value: string | null | undefined): string {
  if (!value) return "—";
  return STATUS_LABELS[value] ?? value;
}

export function paymentMethodLabel(value: string | null | undefined): string {
  if (!value) return "—";
  return PAYMENT_LABELS[value] ?? value;
}

export function filterTriggerLabel(field: string, selectedLabels: readonly string[]): string {
  if (selectedLabels.length === 0) return `${field}: Todos`;
  if (selectedLabels.length === 1) return `${field}: ${selectedLabels[0]}`;
  return `${field}: ${selectedLabels.length} seleccionados`;
}

export function audienceSignature(input: {
  studioId: string | null;
  allMembers: boolean;
  planIds: readonly string[];
  statuses: readonly string[];
  paymentSources: readonly string[];
  includeUserIds: readonly string[];
  excludeUserIds: readonly string[];
}): string {
  return JSON.stringify({
    studioId: input.studioId,
    allMembers: input.allMembers,
    plans: [...input.planIds].sort(),
    statuses: [...input.statuses].sort(),
    paymentSources: [...input.paymentSources].sort(),
    includeUserIds: [...input.includeUserIds].sort(),
    excludeUserIds: [...input.excludeUserIds].sort(),
  });
}

const RECIPIENT_STATUS_LABELS: Record<string, string> = {
  PENDING: "Pendiente",
  SENDING: "Enviando",
  SENT: "Enviado",
  FAILED: "Fallido",
  SKIPPED: "Omitido",
  SUPPRESSED: "No contactable",
};

export function recipientStatusLabel(status: string): string {
  return RECIPIENT_STATUS_LABELS[status] ?? status;
}

export function recipientErrorLabel(error: string | null | undefined): string | null {
  if (!error) return null;
  if (error === "provider_did_not_deliver") return "El proveedor no entregó el correo";
  return error;
}

const STUDIO_TIME_ZONE = "America/Mexico_City";

export function formatCampaignWhen(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("es-MX", {
    timeZone: STUDIO_TIME_ZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso)).replace(".", "");
}
