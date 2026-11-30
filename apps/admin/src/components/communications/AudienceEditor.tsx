"use client";

import { ACTIVE_STATUS_HINT, MEMBERSHIP_STATUS_OPTIONS, PAYMENT_METHOD_OPTIONS, membershipStatusLabel, paymentMethodLabel, type AudienceMode, type AudienceValidation } from "@/lib/campaignAudience";
import { adminInput, adminSecondaryBtn } from "@/lib/adminSurface";
import type { CampaignRecipient } from "@/lib/api/communications";
import type { MemberListItem } from "@/lib/api/members";

import { FilterMultiSelect } from "./FilterMultiSelect";

export type KnownMember = { name: string; email: string };

const MODES: Array<{ id: AudienceMode; label: string }> = [
  { id: "all", label: "Todos los miembros" },
  { id: "segment", label: "Por segmento" },
  { id: "individual", label: "Selección individual" },
];

export function AudienceEditor({
  mode,
  onMode,
  plans,
  planIds,
  statuses,
  paymentSources,
  onPlanIds,
  onStatuses,
  onPaymentSources,
  onClearFilters,
  search,
  onSearch,
  onSearchSubmit,
  found,
  directory,
  includeUserIds,
  excludeUserIds,
  onToggleInclude,
  onToggleExclude,
  preview,
  previewIsCurrent,
  previewCount,
  suppressedCount,
  searchNotice,
  validation,
  validating,
  audienceError,
  onValidate,
}: {
  mode: AudienceMode;
  onMode: (mode: AudienceMode) => void;
  plans: Array<{ id: string; name: string }>;
  planIds: string[];
  statuses: string[];
  paymentSources: string[];
  onPlanIds: (ids: string[]) => void;
  onStatuses: (ids: string[]) => void;
  onPaymentSources: (ids: string[]) => void;
  onClearFilters: () => void;
  search: string;
  onSearch: (value: string) => void;
  onSearchSubmit: () => void;
  found: MemberListItem[];
  directory: Record<string, KnownMember>;
  includeUserIds: string[];
  excludeUserIds: string[];
  onToggleInclude: (id: string) => void;
  onToggleExclude: (id: string) => void;
  preview: CampaignRecipient[] | null;
  previewIsCurrent: boolean;
  previewCount: number;
  suppressedCount: number;
  searchNotice: string | null;
  validation: AudienceValidation;
  validating: boolean;
  audienceError: string | null;
  onValidate: () => void;
}) {
  const filtersActive = planIds.length + statuses.length + paymentSources.length > 0;
  const planNames = new Map(plans.map((plan) => [plan.id, plan.name]));

  return (
    <section className="border-t border-zinc-200 px-5 py-5 sm:px-6" aria-labelledby="audience-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="audience-heading" className="text-base font-semibold tracking-tight text-zinc-900">Destinatarios</h2>
          <p className="mt-1 text-sm text-zinc-500">El envío usa exactamente esta selección. Hay que revisarla antes de confirmar.</p>
        </div>
      </div>

      <div role="radiogroup" aria-label="Forma de elegir destinatarios" className="mt-4 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-zinc-200 bg-zinc-200 sm:grid-cols-3">
        {MODES.map((item) => {
          const selected = mode === item.id;
          return (
            <label
              key={item.id}
              className={`cursor-pointer px-3 py-2 text-center text-sm focus-within:relative focus-within:z-10 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-zinc-900 ${selected ? "bg-zinc-900 font-medium text-white" : "bg-white text-zinc-600 hover:bg-zinc-50"}`}
            >
              <input
                type="radio"
                name="audience-mode"
                value={item.id}
                checked={selected}
                onChange={() => onMode(item.id)}
                className="sr-only"
              />
              {item.label}
            </label>
          );
        })}
      </div>

      {mode === "all" ? (
        <div className="mt-4">
          <p className="text-sm text-zinc-800">Todos los miembros, sin filtrar por plan, estado o método de pago.</p>
          {filtersActive ? (
            <p className="mt-2 text-sm text-zinc-500">
              Hay filtros de segmento guardados. No reducen esta audiencia mientras «Todos los miembros» sigue activo.
            </p>
          ) : null}
        </div>
      ) : null}

      {mode === "segment" ? (
        <div className="mt-4 space-y-4">
          <div className="grid gap-2">
            <FilterMultiSelect
              field="Plan"
              searchable={plans.length > 6}
              options={plans.map((plan) => ({ value: plan.id, label: plan.name }))}
              selected={planIds}
              onChange={onPlanIds}
            />
            <FilterMultiSelect
              field="Estado de membresía"
              searchable
              options={MEMBERSHIP_STATUS_OPTIONS}
              selected={statuses}
              onChange={onStatuses}
            />
            <FilterMultiSelect
              field="Método de pago"
              options={PAYMENT_METHOD_OPTIONS}
              selected={paymentSources}
              onChange={onPaymentSources}
            />
          </div>
          <p className="text-sm leading-relaxed text-zinc-500">
            Cada filtro limita al anterior y debe cumplirse en la misma membresía. Dentro de un filtro basta con una opción. Si un filtro queda en Todos, no limita.
          </p>
          {statuses.includes("ACTIVE") ? <p className="text-sm text-zinc-500">{ACTIVE_STATUS_HINT}</p> : null}
          {filtersActive ? (
            <div className="flex flex-wrap items-center gap-2">
              {planIds.map((id) => (
                <FilterChip key={id} label={planNames.get(id) ?? "Plan"} onRemove={() => onPlanIds(planIds.filter((row) => row !== id))} />
              ))}
              {statuses.map((id) => (
                <FilterChip key={id} label={membershipStatusLabel(id)} onRemove={() => onStatuses(statuses.filter((row) => row !== id))} />
              ))}
              {paymentSources.map((id) => (
                <FilterChip key={id} label={paymentMethodLabel(id)} onRemove={() => onPaymentSources(paymentSources.filter((row) => row !== id))} />
              ))}
              <button type="button" onClick={onClearFilters} className="px-1 text-xs text-zinc-500 underline-offset-2 hover:text-zinc-900 hover:underline">
                Limpiar filtros
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {mode === "individual" && filtersActive ? (
        <div className="mt-4">
          <p className="text-sm text-zinc-600">Estos filtros de segmento siguen activos y se combinan con las personas elegidas.</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {planIds.map((id) => (
              <FilterChip key={id} label={planNames.get(id) ?? "Plan"} onRemove={() => onPlanIds(planIds.filter((row) => row !== id))} />
            ))}
            {statuses.map((id) => (
              <FilterChip key={id} label={membershipStatusLabel(id)} onRemove={() => onStatuses(statuses.filter((row) => row !== id))} />
            ))}
            {paymentSources.map((id) => (
              <FilterChip key={id} label={paymentMethodLabel(id)} onRemove={() => onPaymentSources(paymentSources.filter((row) => row !== id))} />
            ))}
            <button type="button" onClick={onClearFilters} className="px-1 text-xs text-zinc-500 underline-offset-2 hover:text-zinc-900 hover:underline">
              Limpiar filtros
            </button>
          </div>
        </div>
      ) : null}

      {mode !== "all" && !filtersActive && includeUserIds.length === 0 && excludeUserIds.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-500">Sin un segmento o personas elegidas, la audiencia queda vacía.</p>
      ) : null}

      <MemberAdjustments
        title={mode === "individual" ? "Buscar miembros" : "Ajustar personas"}
        description={mode === "all"
          ? "Una exclusión saca a esa persona aunque el envío sea para todos."
          : "Se suman al segmento. Si una persona está incluida y excluida, la exclusión gana."}
        search={search}
        onSearch={onSearch}
        onSearchSubmit={onSearchSubmit}
        found={found}
        directory={directory}
        includeUserIds={includeUserIds}
        excludeUserIds={excludeUserIds}
        onToggleInclude={onToggleInclude}
        onToggleExclude={onToggleExclude}
        searchNotice={searchNotice}
      />

      <AudienceSummary
        mode={mode}
        includeCount={includeUserIds.length}
        excludeCount={excludeUserIds.length}
        validation={validation}
        validating={validating}
        audienceError={audienceError}
        preview={previewIsCurrent ? preview : null}
        previewCount={previewIsCurrent ? previewCount : null}
        suppressedCount={previewIsCurrent ? suppressedCount : 0}
        onValidate={onValidate}
      />
    </section>
  );
}

function AudienceSummary({
  mode,
  includeCount,
  excludeCount,
  validation,
  validating,
  audienceError,
  preview,
  previewCount,
  suppressedCount,
  onValidate,
}: {
  mode: AudienceMode;
  includeCount: number;
  excludeCount: number;
  validation: AudienceValidation;
  validating: boolean;
  audienceError: string | null;
  preview: CampaignRecipient[] | null;
  previewCount: number | null;
  suppressedCount: number;
  onValidate: () => void;
}) {
  const countLabel = validation === "loading"
    ? "Calculando…"
    : validation === "ready"
      ? previewCount === 1 ? "1 destinatario" : `${previewCount} destinatarios`
      : validation === "empty"
        ? "0 destinatarios"
        : validation === "stale"
          ? "Sin validar"
          : validation === "error"
            ? "No se pudo calcular"
            : "Sin validar";

  return (
    <div className="mt-5 border-t border-zinc-200 pt-4" aria-live="polite">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-sm font-medium text-zinc-900">Resumen de audiencia</h3>
          <p className="mt-1 text-sm text-zinc-600">
            {mode === "all" ? "Modo: todos los miembros." : mode === "segment" ? "Modo: segmento." : "Modo: selección individual."}
            {" "}Los incluidos y excluidos son la selección. El conteo sale solo de la validación.
          </p>
        </div>
        <button
          type="button"
          className={`${adminSecondaryBtn} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900`}
          disabled={validating}
          onClick={onValidate}
        >
          {validating ? "Calculando…" : "Ver destinatarios"}
        </button>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-md border border-zinc-200 bg-zinc-200 sm:grid-cols-3">
        <SummaryStat label="Incluidos a mano" value={String(includeCount)} />
        <SummaryStat label="Excluidos" value={String(excludeCount)} />
        <SummaryStat label="Conteo validado" value={countLabel} wide />
      </dl>
      {validation === "stale" ? (
        <p className="mt-3 text-sm text-amber-800">La selección cambió. Este conteo ya no autoriza el envío.</p>
      ) : null}
      {validation === "unvalidated" ? (
        <p className="mt-3 text-sm text-zinc-600">Todavía no hay un conteo. Ver destinatarios consulta la audiencia sin enviar nada.</p>
      ) : null}
      {validation === "empty" ? (
        <p className="mt-3 text-sm text-zinc-600">La validación no encontró destinatarios.</p>
      ) : null}
      {validation === "error" && audienceError ? <p className="mt-3 text-sm text-red-700">{audienceError}</p> : null}
      {validation === "ready" && suppressedCount > 0 ? (
        <p className="mt-3 text-sm text-zinc-600">
          {suppressedCount === 1
            ? "1 persona no entra porque canceló estos correos o no es contactable."
            : `${suppressedCount} personas no entran porque cancelaron estos correos o no son contactables.`}
        </p>
      ) : null}
      {validation === "ready" && preview && preview.length > 0 ? (
        <ul className="mt-3 max-h-64 divide-y divide-zinc-100 overflow-y-auto border-t border-zinc-100 text-sm">
          {preview.map((recipient) => (
            <li key={recipient.userId} className="grid gap-0.5 py-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] sm:gap-3">
              <span className="min-w-0">
                <span className="block truncate text-zinc-900">{recipient.name || "Sin nombre"}</span>
                <span className="block truncate text-zinc-600">{recipient.email}</span>
              </span>
              <span className="text-zinc-600 sm:text-right">
                {recipient.planName ?? "Sin plan"} · {membershipStatusLabel(recipient.lifecycleStatus)} · {paymentMethodLabel(recipient.paymentSource)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function SummaryStat({ label, value, wide = false }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={`bg-white px-3 py-2 ${wide ? "col-span-2 sm:col-span-1" : ""}`}>
      <dt className="text-xs text-zinc-600">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium tabular-nums text-zinc-900">{value}</dd>
    </div>
  );
}

function MemberAdjustments({
  title,
  description,
  search,
  onSearch,
  onSearchSubmit,
  found,
  directory,
  includeUserIds,
  excludeUserIds,
  onToggleInclude,
  onToggleExclude,
  searchNotice,
}: {
  title: string;
  description: string;
  search: string;
  onSearch: (value: string) => void;
  onSearchSubmit: () => void;
  found: MemberListItem[];
  directory: Record<string, KnownMember>;
  includeUserIds: string[];
  excludeUserIds: string[];
  onToggleInclude: (id: string) => void;
  onToggleExclude: (id: string) => void;
  searchNotice: string | null;
}) {
  const overlap = includeUserIds.filter((id) => excludeUserIds.includes(id));
  return (
    <div className="mt-5 border-t border-zinc-100 pt-4">
      <h3 className="text-sm font-medium text-zinc-900">{title}</h3>
      <p className="mt-1 text-sm text-zinc-500">{description}</p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          onSearchSubmit();
        }}
      >
        <label className="sr-only" htmlFor="member-audience-search">Buscar miembro</label>
        <input
          id="member-audience-search"
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="Nombre o correo"
          autoComplete="off"
          className={adminInput}
        />
        <button type="submit" className={adminSecondaryBtn}>Buscar</button>
      </form>
      {searchNotice ? <p className="mt-2 text-sm text-zinc-500">{searchNotice}</p> : null}
      {found.length > 0 ? (
        <ul className="mt-3 divide-y divide-zinc-100 border-y border-zinc-100">
          {found.map((member) => {
            const id = member.user.id;
            const included = includeUserIds.includes(id);
            const excluded = excludeUserIds.includes(id);
            return (
              <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate text-sm text-zinc-900">{member.user.firstName} {member.user.lastName}</span>
                  <span className="block truncate text-xs text-zinc-500">{member.user.email}</span>
                </span>
                <span className="flex gap-1">
                  <ToggleButton pressed={included} onClick={() => onToggleInclude(id)}>Incluir</ToggleButton>
                  <ToggleButton pressed={excluded} onClick={() => onToggleExclude(id)}>Excluir</ToggleButton>
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
      <PeopleRow
        label="Incluidos"
        ids={includeUserIds}
        directory={directory}
        onRemove={onToggleInclude}
      />
      <PeopleRow
        label="Excluidos"
        ids={excludeUserIds}
        directory={directory}
        onRemove={onToggleExclude}
      />
      {overlap.length > 0 ? (
        <p className="mt-2 text-sm text-zinc-500">Hay personas en las dos listas. La exclusión tiene prioridad y no recibirán el correo.</p>
      ) : null}
    </div>
  );
}

function PeopleRow({
  label,
  ids,
  directory,
  onRemove,
}: {
  label: string;
  ids: string[];
  directory: Record<string, KnownMember>;
  onRemove: (id: string) => void;
}) {
  if (ids.length === 0) return null;
  return (
    <div className="mt-3">
      <p className="text-xs text-zinc-500">{label} · {ids.length}</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {ids.map((id) => {
          const person = directory[id];
          const name = person?.name || "Miembro";
          return <FilterChip key={id} label={name} title={person?.email} onRemove={() => onRemove(id)} />;
        })}
      </div>
    </div>
  );
}

function FilterChip({ label, title, onRemove }: { label: string; title?: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onRemove}
      className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs text-zinc-800 hover:border-zinc-300 hover:bg-white"
    >
      {label}
      <span aria-hidden className="text-zinc-400">×</span>
      <span className="sr-only">Quitar {label}</span>
    </button>
  );
}

function ToggleButton({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`rounded-md px-2.5 py-1 text-xs font-medium ${
        pressed ? "bg-zinc-900 text-white" : "text-zinc-600 ring-1 ring-zinc-200 hover:bg-zinc-50"
      }`}
    >
      {children}
    </button>
  );
}
