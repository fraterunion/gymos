"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { AudienceEditor, type KnownMember } from "@/components/communications/AudienceEditor";
import { CampaignEmailPreview } from "@/components/communications/CampaignEmailPreview";
import { CampaignHistory, HistoryDetailDialog } from "@/components/communications/CampaignHistory";
import { ConfirmActionDialog } from "@/components/communications/ConfirmActionDialog";
import { AdminPageShell } from "@/components/shell/AdminPageShell";
import { PageHeader } from "@/components/shell/PageHeader";
import { useDeskStudio } from "@/contexts/DeskStudioContext";
import { adminInput, adminPrimaryBtn } from "@/lib/adminSurface";
import {
  confirmCampaign,
  createCampaign,
  fetchCampaign,
  fetchCampaigns,
  fetchCommunicationsStatus,
  previewCampaign,
  retryCampaign,
  type CampaignDetail,
  type CampaignRecipient,
  type CampaignSummary,
  type CommunicationsStatus,
} from "@/lib/api/communications";
import { audienceSignature, audienceValidation, membershipStatusLabel, modeExpandsAudience, paymentMethodLabel, type AudienceMode, type AudienceValidation } from "@/lib/campaignAudience";
import { useCommunicationsPreview } from "@/dev/communicationsPreview";
import { campaignAction, formatSender } from "@/lib/campaignDelivery";
import { ApiError } from "@/lib/api/errors";
import { fetchMembers, type MemberListItem } from "@/lib/api/members";
import { fetchMembershipPlans, type MembershipPlanDto } from "@/lib/api/memberships";

const SUBJECT_MAX = 200;
const BODY_MAX = 10_000;

type PendingConfirm = {
  title: string;
  body: string;
  confirmLabel: string;
  run: () => Promise<void>;
};

export default function CommunicationsPage() {
  const previewAdapter = useCommunicationsPreview();
  const { selectedStudioId: liveStudioId } = useDeskStudio();
  const selectedStudioId = previewAdapter?.studioId ?? liveStudioId;
  const [tab, setTab] = useState<"compose" | "history">("compose");
  const [mode, setMode] = useState<AudienceMode>("segment");
  const [plans, setPlans] = useState<MembershipPlanDto[]>([]);
  const [subject, setSubject] = useState(() => previewAdapter?.initialSubject ?? "");
  const [bodyText, setBodyText] = useState(() => previewAdapter?.initialBody ?? "");
  const [planIds, setPlanIds] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<string[]>([]);
  const [paymentSources, setPaymentSources] = useState<string[]>([]);
  const [allMembers, setAllMembers] = useState(false);
  const [includeUserIds, setIncludeUserIds] = useState<string[]>([]);
  const [excludeUserIds, setExcludeUserIds] = useState<string[]>([]);
  const [directory, setDirectory] = useState<Record<string, KnownMember>>({});
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<MemberListItem[]>([]);
  const [preview, setPreview] = useState<CampaignRecipient[] | null>(null);
  const [previewSignature, setPreviewSignature] = useState<string | null>(null);
  const [previewFingerprint, setPreviewFingerprint] = useState<string | null>(null);
  const [previewCount, setPreviewCount] = useState(0);
  const [suppressedCount, setSuppressedCount] = useState(0);
  const [history, setHistory] = useState<CampaignSummary[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [historyStudioId, setHistoryStudioId] = useState<string | null>(null);
  const [open, setOpen] = useState<CampaignDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [audienceError, setAudienceError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [expandNote, setExpandNote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [status, setStatus] = useState<CommunicationsStatus | null>(null);
  const [statusStudioId, setStatusStudioId] = useState<string | null>(null);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<PendingConfirm | null>(null);
  const detailTicket = useRef(0);

  const loadHistory = useCallback(async () => {
    if (previewAdapter) {
      setHistoryError(null);
      return;
    }
    if (!selectedStudioId) return;
    try {
      const [rows, nextStatus] = await Promise.all([
        fetchCampaigns(selectedStudioId),
        fetchCommunicationsStatus(selectedStudioId).catch(() => null),
      ]);
      setHistory(rows);
      setHistoryLoaded(true);
      setHistoryStudioId(selectedStudioId);
      setStatus(nextStatus);
      setStatusStudioId(selectedStudioId);
    } catch (e) {
      setHistoryLoaded(true);
      setHistoryStudioId(selectedStudioId);
      setStatusStudioId(selectedStudioId);
      setHistoryError(e instanceof ApiError ? e.message : "No se pudo cargar el historial.");
    }
  }, [previewAdapter, selectedStudioId]);

  useEffect(() => {
    if (!selectedStudioId || previewAdapter) return;
    let cancelled = false;
    const studioId = selectedStudioId;
    void fetchMembershipPlans(studioId, true)
      .then((rows) => { if (!cancelled) setPlans(rows); })
      .catch(() => { if (!cancelled) setPlans([]); });
    void fetchCampaigns(studioId)
      .then((rows) => { if (!cancelled) { setHistory(rows); setHistoryLoaded(true); setHistoryStudioId(studioId); } })
      .catch((e: unknown) => {
        if (cancelled) return;
        setHistory([]);
        setHistoryLoaded(true);
        setHistoryStudioId(studioId);
        setHistoryError(e instanceof ApiError ? e.message : "No se pudo cargar el historial.");
      });
    void fetchCommunicationsStatus(studioId)
      .then((next) => { if (!cancelled) { setStatus(next); setStatusStudioId(studioId); } })
      .catch(() => { if (!cancelled) { setStatus(null); setStatusStudioId(studioId); } });
    return () => { cancelled = true; };
  }, [previewAdapter, selectedStudioId]);

  function audience() {
    return {
      allMembers,
      filters: { planIds, statuses, paymentSources },
      includeUserIds,
      excludeUserIds,
    };
  }

  // When the audience changes after a preview, the old snapshot no longer
  // grants permission to send. Re-preview even if the displayed count happens
  // to be equal: the actual recipients might be different.
  const signature = audienceSignature({
    studioId: selectedStudioId,
    allMembers,
    planIds,
    statuses,
    paymentSources,
    includeUserIds,
    excludeUserIds,
  });
  const previewIsCurrent = preview !== null && previewSignature === signature && previewFingerprint !== null;

  function chooseMode(next: AudienceMode) {
    setExpandNote(modeExpandsAudience(mode, next));
    setMode(next);
    setAllMembers(next === "all");
  }

  function remember(member: MemberListItem) {
    setDirectory((current) => ({
      ...current,
      [member.user.id]: {
        name: `${member.user.firstName} ${member.user.lastName}`.trim(),
        email: member.user.email,
      },
    }));
  }

  function toggle(list: string[], id: string, setList: (ids: string[]) => void) {
    setList(list.includes(id) ? list.filter((row) => row !== id) : [...list, id]);
  }

  async function onPreview() {
    if (!selectedStudioId || previewBusy) return;
    setPreviewBusy(true);
    setAudienceError(null);
    const requestedSignature = signature;
    try {
      const result = previewAdapter
        ? previewAdapter.resolveAudience(audience())
        : await previewCampaign(selectedStudioId, audience());
      setPreview(result.recipients);
      setPreviewCount(result.recipientCount);
      setSuppressedCount(result.suppressedCount);
      setPreviewSignature(requestedSignature);
      setPreviewFingerprint(result.previewFingerprint);
      setExpandNote(false);
    } catch (e) {
      setAudienceError(e instanceof ApiError ? e.message : "No se pudo calcular la audiencia.");
    } finally {
      setPreviewBusy(false);
    }
  }

  function onSend() {
    if (busy || confirm) return;
    if (!selectedStudioId || !previewIsCurrent || !previewFingerprint) {
      setError("La audiencia cambió. Actualiza la vista previa antes de confirmar.");
      return;
    }
    const fingerprint = previewFingerprint;
    setConfirm({
      title: "Enviar comunicación",
      body: `Se enviará un correo real a ${previewCount} ${previewCount === 1 ? "persona" : "personas"}. Esta acción despacha la campaña.`,
      confirmLabel: "Enviar ahora",
      run: async () => {
        if (!selectedStudioId) return;
        if (previewAdapter) {
          setError("Esta vista no envía correos. La confirmación se detuvo antes de crear la campaña.");
          return;
        }
        setBusy(true);
        setError(null);
        try {
          const created = await createCampaign(selectedStudioId, {
            subject,
            bodyText,
            idempotencyKey,
            previewFingerprint: fingerprint,
            ...audience(),
          });
          await confirmCampaign(selectedStudioId, created.id);
          setSubject("");
          setBodyText("");
          setPreview(null);
          setPreviewSignature(null);
          setPreviewFingerprint(null);
          setSuppressedCount(0);
          setIdempotencyKey(crypto.randomUUID());
          await loadHistory();
        } catch (e) {
          setError(e instanceof ApiError ? e.message : "No se pudo enviar la campaña.");
        } finally {
          setBusy(false);
        }
      },
    });
  }

  const statusReady = previewAdapter ? true : statusStudioId === selectedStudioId;
  const visibleStatus = previewAdapter?.status ?? (statusReady ? status : null);
  const deliveryActive = visibleStatus?.delivery.active === true;
  const canSend = deliveryActive && visibleStatus?.sender.source !== "INVALID" && visibleStatus?.unsubscribeConfigured === true;

  function onCampaignAction(campaign: CampaignSummary) {
    if (!selectedStudioId) return;
    const action = campaignAction(campaign, deliveryActive);
    if (!action) return;
    const pending = campaign.pendingCount ?? 0;
    const prompt = action === "CONFIRM"
      ? `¿Enviar "${campaign.subject}" a ${campaign.recipientCount} personas?`
      : action === "RESUME"
        ? `¿Reanudar el envío de "${campaign.subject}"? Se enviará a ${pending} personas pendientes.`
        : `¿Reintentar los ${campaign.failedCount} envíos fallidos de "${campaign.subject}"?`;
    const studioId = selectedStudioId;
    setConfirm({
      title: action === "CONFIRM" ? "Confirmar envío" : action === "RESUME" ? "Reanudar envío" : "Reintentar fallidos",
      body: prompt,
      confirmLabel: action === "CONFIRM" ? "Confirmar envío" : action === "RESUME" ? "Reanudar envío" : "Reintentar fallidos",
      run: async () => {
        if (previewAdapter) {
          setHistoryError("Esta vista no reanuda ni reintenta envíos.");
          return;
        }
        setBusy(true);
        setError(null);
        try {
          const updated = action === "CONFIRM"
            ? await confirmCampaign(studioId, campaign.id)
            : await retryCampaign(studioId, campaign.id);
          setOpen(updated);
          await loadHistory();
        } catch (e) {
          setHistoryError(e instanceof ApiError ? e.message : "No se pudo actualizar la campaña.");
        } finally {
          setBusy(false);
        }
      },
    });
  }

  async function searchMembers() {
    if (!selectedStudioId) return;
    if (search.trim().length < 2) {
      setSearchNotice("Escribe al menos 2 caracteres.");
      return;
    }
    setError(null);
    setSearchNotice(null);
    if (previewAdapter) {
      const needle = search.trim().toLocaleLowerCase("es");
      const rows = previewAdapter.members.filter((member) => {
        const haystack = `${member.user.firstName} ${member.user.lastName} ${member.user.email}`.toLocaleLowerCase("es");
        return haystack.includes(needle);
      });
      setFound(rows);
      for (const member of rows) remember(member);
      setSearchNotice(rows.length === 0 ? "Ningún miembro coincide con la búsqueda." : null);
      return;
    }
    try {
      const res = await fetchMembers(selectedStudioId, { search: search.trim(), role: "MEMBER", limit: 20 });
      setFound(res.data);
      for (const member of res.data) remember(member);
      setSearchNotice(res.data.length === 0 ? "Ningún miembro coincide con la búsqueda." : null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "No se pudo buscar miembros.");
    }
  }

  async function openDetail(id: string) {
    if (!selectedStudioId) return;
    if (previewAdapter) {
      setDetailId(id);
      setDetailLoading(false);
      setOpen(previewAdapter.campaignDetails[id] ?? null);
      if (!previewAdapter.campaignDetails[id]) setHistoryError("No hay detalle de ejemplo para ese envío.");
      return;
    }
    const ticket = detailTicket.current + 1;
    detailTicket.current = ticket;
    setDetailId(id);
    setOpen(null);
    setDetailLoading(true);
    setHistoryError(null);
    try {
      const detail = await fetchCampaign(selectedStudioId, id);
      if (detailTicket.current !== ticket) return;
      setOpen(detail);
    } catch (e) {
      if (detailTicket.current !== ticket) return;
      setDetailId(null);
      setHistoryError(e instanceof ApiError ? e.message : "No se pudo abrir el envío.");
    } finally {
      if (detailTicket.current === ticket) setDetailLoading(false);
    }
  }

  function closeDetail() {
    detailTicket.current += 1;
    setDetailId(null);
    setOpen(null);
    setDetailLoading(false);
  }

  function toggleMember(list: string[], id: string, setList: (ids: string[]) => void) {
    const member = found.find((row) => row.user.id === id);
    if (member) remember(member);
    toggle(list, id, setList);
  }

  async function runConfirm() {
    const pending = confirm;
    if (!pending || busy) return;
    await pending.run();
    setConfirm(null);
  }

  const validation = audienceValidation({
    loading: previewBusy,
    error: audienceError !== null && !previewIsCurrent,
    hasPreview: preview !== null,
    current: previewIsCurrent,
    count: previewCount,
  });
  const audienceAuthorized = validation === "ready" || validation === "empty";
  const sendDisabled = busy || previewBusy || confirm !== null || !canSend || !audienceAuthorized || !subject.trim() || !bodyText.trim();
  const historyReady = previewAdapter ? true : historyStudioId === selectedStudioId && historyLoaded;
  const historyForUi = previewAdapter?.campaigns ?? history;
  const plansForUi = previewAdapter?.plans ?? plans;
  const problems = statusProblems(visibleStatus, canSend);

  return (
    <AdminPageShell>
      <PageHeader
        title="Comunicaciones"
        subtitle="Crea y envía comunicaciones a los miembros de ARES Training Club."
      />
      <div className="mt-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <DeliveryStatus status={visibleStatus} checked={statusReady} canSend={canSend} />
        {visibleStatus ? <SenderDetails status={visibleStatus} /> : null}
      </div>
      {problems.length > 0 ? (
        <ul className="mt-3 space-y-1 text-sm text-amber-800">
          {problems.map((problem) => <li key={problem}>{problem}</li>)}
        </ul>
      ) : null}

      <div
        role="tablist"
        aria-label="Comunicaciones"
        className="mt-6 flex gap-5 border-b border-zinc-200"
        onKeyDown={(event) => {
          if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
          event.preventDefault();
          setTab((current) => current === "compose" ? "history" : "compose");
        }}
      >
        <TabButton id="tab-compose" controls="panel-compose" selected={tab === "compose"} onSelect={() => setTab("compose")}>Redactar</TabButton>
        <TabButton id="tab-history" controls="panel-history" selected={tab === "history"} onSelect={() => setTab("history")}>Historial de envíos</TabButton>
      </div>

      <div id="panel-compose" role="tabpanel" aria-labelledby="tab-compose" hidden={tab !== "compose"}>
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(380px,0.85fr)]">
          <div className="contents lg:block lg:overflow-hidden lg:rounded-lg lg:border lg:border-zinc-200 lg:bg-white">
          <section className="order-1 rounded-lg border border-zinc-200 bg-white px-5 py-5 sm:px-6 lg:rounded-none lg:border-0" aria-labelledby="compose-heading">
              <h2 id="compose-heading" className="text-base font-semibold tracking-tight text-zinc-900">Redactar mensaje</h2>
              <div className="mt-4 space-y-4">
                <div>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <label htmlFor="campaign-subject" className="text-sm text-zinc-700">Asunto</label>
                    <FieldCount value={subject} max={SUBJECT_MAX} />
                  </div>
                  <input
                    id="campaign-subject"
                    value={subject}
                    onChange={(event) => setSubject(event.target.value)}
                    maxLength={SUBJECT_MAX}
                    placeholder="Asunto del correo"
                    autoComplete="off"
                    className={adminInput}
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <label htmlFor="campaign-body" className="text-sm text-zinc-700">Mensaje</label>
                    <FieldCount value={bodyText} max={BODY_MAX} />
                  </div>
                  <textarea
                    id="campaign-body"
                    value={bodyText}
                    onChange={(event) => setBodyText(event.target.value)}
                    rows={10}
                    maxLength={BODY_MAX}
                    placeholder="Escribe el mensaje. Los saltos de línea se conservan."
                    className={`${adminInput} min-h-40 resize-y leading-relaxed sm:min-h-56`}
                  />
                </div>
              </div>
          </section>

          <div className="order-3 overflow-hidden rounded-lg border border-zinc-200 bg-white lg:rounded-none lg:border-0 lg:border-t lg:border-zinc-200">
            <AudienceEditor
              mode={mode}
              onMode={chooseMode}
              plans={plansForUi.map((plan) => ({ id: plan.id, name: plan.name }))}
              planIds={planIds}
              statuses={statuses}
              paymentSources={paymentSources}
              onPlanIds={setPlanIds}
              onStatuses={setStatuses}
              onPaymentSources={setPaymentSources}
              onClearFilters={() => {
                setPlanIds([]);
                setStatuses([]);
                setPaymentSources([]);
              }}
              search={search}
              onSearch={setSearch}
              onSearchSubmit={() => void searchMembers()}
              found={found}
              directory={directory}
              includeUserIds={includeUserIds}
              excludeUserIds={excludeUserIds}
              onToggleInclude={(id) => toggleMember(includeUserIds, id, setIncludeUserIds)}
              onToggleExclude={(id) => toggleMember(excludeUserIds, id, setExcludeUserIds)}
              preview={preview}
              previewIsCurrent={previewIsCurrent}
              previewCount={previewCount}
              suppressedCount={suppressedCount}
              searchNotice={searchNotice}
              validation={validation}
              validating={previewBusy}
              audienceError={audienceError}
              onValidate={() => void onPreview()}
            />
            <SendReview
              subject={subject}
              status={visibleStatus}
              mode={mode}
              plans={plansForUi}
              planIds={planIds}
              statuses={statuses}
              paymentSources={paymentSources}
              includeCount={includeUserIds.length}
              excludeCount={excludeUserIds.length}
              validation={validation}
              previewCount={previewCount}
              expandNote={expandNote}
              canSend={canSend}
              error={error}
              sendDisabled={sendDisabled}
              onSend={onSend}
            />
          </div>
          </div>
          <aside className="order-2 lg:order-none">
            <CampaignEmailPreview studioId={selectedStudioId} subject={subject} bodyText={bodyText} loadHtml={previewAdapter?.renderEmail} />
          </aside>
        </div>
      </div>

      <div id="panel-history" role="tabpanel" aria-labelledby="tab-history" hidden={tab !== "history"}>
        <CampaignHistory
          campaigns={historyForUi}
          loaded={historyReady}
          error={historyError}
          busy={busy}
          deliveryActive={deliveryActive}
          onRefresh={() => void loadHistory()}
          onSelect={(id) => void openDetail(id)}
          onAction={onCampaignAction}
        />
      </div>

      <ConfirmActionDialog
        open={confirm !== null}
        title={confirm?.title ?? ""}
        body={confirm?.body ?? ""}
        confirmLabel={confirm?.confirmLabel ?? "Confirmar"}
        busy={busy}
        onConfirm={() => void runConfirm()}
        onClose={() => { if (!busy) setConfirm(null); }}
      >
        {confirm?.title === "Enviar comunicación" ? (
          <ReviewFacts
            subject={subject}
            status={visibleStatus}
            mode={mode}
            plans={plansForUi}
            planIds={planIds}
            statuses={statuses}
            paymentSources={paymentSources}
            includeCount={includeUserIds.length}
            excludeCount={excludeUserIds.length}
            validatedCount={previewIsCurrent ? previewCount : null}
          />
        ) : null}
      </ConfirmActionDialog>
      <HistoryDetailDialog
        campaign={detailId && open?.id === detailId ? open : null}
        loading={detailLoading}
        busy={busy}
        deliveryActive={deliveryActive}
        onClose={closeDetail}
        onAction={onCampaignAction}
      />
    </AdminPageShell>
  );
}

function SendReview(props: ReviewProps & {
  validation: AudienceValidation;
  previewCount: number;
  expandNote: boolean;
  canSend: boolean;
  error: string | null;
  sendDisabled: boolean;
  onSend: () => void;
}) {
  const validated = props.validation === "ready" ? props.previewCount : null;
  return (
    <div className="border-t border-zinc-200 px-5 py-5 sm:px-6">
      <h2 className="text-base font-semibold tracking-tight text-zinc-900">Revisión del envío</h2>
      <p className="mt-1 text-sm text-zinc-700">Confirmar envía un correo real. Revisa los datos antes de continuar.</p>
      {props.expandNote ? (
        <p className="mt-3 text-sm text-amber-800">Todos los miembros amplía la audiencia. La validación anterior ya no sirve.</p>
      ) : null}
      <ReviewFacts {...props} validatedCount={validated} />
      {props.error ? <p className="mt-3 text-sm text-red-700">{props.error}</p> : null}
      {props.status && !props.canSend ? (
        <p className="mt-3 text-sm text-amber-800">El envío está deshabilitado mientras los envíos estén pausados o el remitente no esté configurado.</p>
      ) : null}
      <div className="mt-4">
        <button
          type="button"
          className={`${adminPrimaryBtn} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900`}
          disabled={props.sendDisabled}
          onClick={props.onSend}
        >
          Confirmar envío
        </button>
      </div>
    </div>
  );
}

function ReviewFacts({
  subject,
  status,
  mode,
  plans,
  planIds,
  statuses,
  paymentSources,
  includeCount,
  excludeCount,
  validatedCount,
}: ReviewProps & { validatedCount: number | null }) {
  const planNames = new Map(plans.map((plan) => [plan.id, plan.name]));
  const filters = [
    ...planIds.map((id) => planNames.get(id) ?? "Plan"),
    ...statuses.map((id) => membershipStatusLabel(id)),
    ...paymentSources.map((id) => paymentMethodLabel(id)),
  ];
  const modeLabel = mode === "all" ? "Todos los miembros" : mode === "segment" ? "Por segmento" : "Selección individual";
  const sender = !status
    ? "—"
    : status.sender.source === "INVALID"
      ? status.sender.error ?? "Remitente inválido"
      : formatSender(status.sender.fromName, status.sender.fromAddress);
  const replyTo = status?.sender.replyTo ?? "—";
  return (
    <dl className="mt-4 space-y-2 text-sm">
      <Fact label="Asunto" value={subject.trim() || "Sin asunto"} />
      <Fact label="De" value={sender} />
      <Fact label="Responder a" value={replyTo} />
      <Fact label="Audiencia" value={modeLabel} />
      <Fact label="Filtros" value={filters.length > 0 ? filters.join(", ") : "Sin filtros"} />
      <Fact label="Incluidos" value={String(includeCount)} />
      <Fact label="Excluidos" value={String(excludeCount)} />
      <Fact label="Destinatarios validados" value={validatedCount === null ? "Sin validar" : String(validatedCount)} />
    </dl>
  );
}

type ReviewProps = {
  subject: string;
  status: CommunicationsStatus | null;
  mode: AudienceMode;
  plans: MembershipPlanDto[];
  planIds: string[];
  statuses: string[];
  paymentSources: string[];
  includeCount: number;
  excludeCount: number;
};

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[9rem_minmax(0,1fr)] gap-3">
      <dt className="text-zinc-600">{label}</dt>
      <dd className="min-w-0 break-words text-zinc-900">{value}</dd>
    </div>
  );
}

function TabButton({
  id,
  controls,
  selected,
  onSelect,
  children,
}: {
  id: string;
  controls: string;
  selected: boolean;
  onSelect: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      id={id}
      role="tab"
      aria-selected={selected}
      aria-controls={controls}
      onClick={onSelect}
      className={`-mb-px border-b-2 pb-2.5 text-sm font-medium ${
        selected ? "border-zinc-900 text-zinc-900" : "border-transparent text-zinc-500 hover:text-zinc-800"
      }`}
    >
      {children}
    </button>
  );
}

function DeliveryStatus({ status, checked, canSend }: { status: CommunicationsStatus | null; checked: boolean; canSend: boolean }) {
  if (!status) {
    return (
      <p className="inline-flex items-center gap-2 text-sm text-zinc-500">
        <span aria-hidden className="size-1.5 rounded-full bg-zinc-300" />
        {checked ? "Estado de envío no disponible" : "Comprobando envíos…"}
      </p>
    );
  }
  const paused = status.delivery.active !== true;
  return (
    <p className="inline-flex items-center gap-2 text-sm text-zinc-800">
      <span aria-hidden className={`size-1.5 rounded-full ${canSend ? "bg-emerald-600" : "bg-amber-500"}`} />
      {canSend ? "Envíos habilitados" : paused ? "Envíos pausados" : "Envíos no disponibles"}
    </p>
  );
}

function SenderDetails({ status }: { status: CommunicationsStatus }) {
  const invalid = status.sender.source === "INVALID";
  return (
    <details className="text-sm">
      <summary className="cursor-pointer list-none text-zinc-500 hover:text-zinc-900 [&::-webkit-details-marker]:hidden">
        Remitente
      </summary>
      <div className="mt-2 space-y-1 text-zinc-700">
        {invalid ? (
          <p className="text-red-700">Remitente de campañas inválido: {status.sender.error}</p>
        ) : (
          <>
            <p>De: {formatSender(status.sender.fromName, status.sender.fromAddress)}</p>
            <p>Responder a: {status.sender.replyTo ?? "—"}</p>
          </>
        )}
      </div>
    </details>
  );
}

function statusProblems(status: CommunicationsStatus | null, canSend: boolean): string[] {
  if (!status) return [];
  const problems: string[] = [];
  if (status.delivery.message) problems.push(status.delivery.message);
  if (!canSend && status.sender.source === "INVALID" && status.sender.error) {
    problems.push(`Remitente de campañas inválido: ${status.sender.error}`);
  }
  if (!canSend && !status.unsubscribeConfigured) {
    problems.push("Falta configurar el enlace público para cancelar correos; no se pueden enviar campañas.");
  }
  return problems;
}

function FieldCount({ value, max }: { value: string; max: number }) {
  if (value.length < Math.ceil(max * 0.8)) return null;
  return <span className="text-xs tabular-nums text-zinc-500">{value.length}/{max}</span>;
}
