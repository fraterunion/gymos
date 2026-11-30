import assert from "node:assert/strict";
import test from "node:test";

import {
  ACTIVE_STATUS_HINT,
  MEMBERSHIP_STATUS_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  audienceSignature,
  audienceValidation,
  filterTriggerLabel,
  formatCampaignWhen,
  membershipStatusLabel,
  modeExpandsAudience,
  paymentMethodLabel,
  recipientErrorLabel,
  recipientStatusLabel,
} from "./campaignAudience.ts";

test("status and payment labels stay in Spanish while values stay enums", () => {
  assert.equal(membershipStatusLabel("ACTIVE"), "Activa");
  assert.equal(membershipStatusLabel("TRIALING"), "En periodo de prueba");
  assert.equal(membershipStatusLabel("ENDING"), "Próxima a finalizar");
  assert.equal(membershipStatusLabel("NONE"), "Sin membresía");
  assert.equal(paymentMethodLabel("STRIPE"), "Stripe");
  assert.equal(paymentMethodLabel("CASH"), "Efectivo");
  assert.equal(paymentMethodLabel("NONE"), "Sin método de pago");
  assert.equal(paymentMethodLabel(null), "—");
  assert.deepEqual(MEMBERSHIP_STATUS_OPTIONS.map((option) => option.value), [
    "ACTIVE", "TRIALING", "ENDING", "PAST_DUE", "PAUSED", "CANCELED", "REPLACED", "SCHEDULED", "EXPIRED", "NONE",
  ]);
  assert.deepEqual(PAYMENT_METHOD_OPTIONS.map((option) => option.value), ["STRIPE", "CASH", "MANUAL", "NONE"]);
});

test("an empty filter reads as Todos and a single choice uses its label", () => {
  assert.equal(filterTriggerLabel("Plan", []), "Plan: Todos");
  assert.equal(filterTriggerLabel("Estado de membresía", ["Activa"]), "Estado de membresía: Activa");
  assert.equal(filterTriggerLabel("Plan", ["Full Access", "Open Gym"]), "Plan: 2 seleccionados");
});

test("audience signature ignores order and changes when the selection changes", () => {
  const one = audienceSignature({
    studioId: "studio",
    allMembers: false,
    planIds: ["b", "a"],
    statuses: ["ACTIVE"],
    paymentSources: [],
    includeUserIds: ["u2", "u1"],
    excludeUserIds: ["u3"],
  });
  const same = audienceSignature({
    studioId: "studio",
    allMembers: false,
    planIds: ["a", "b"],
    statuses: ["ACTIVE"],
    paymentSources: [],
    includeUserIds: ["u1", "u2"],
    excludeUserIds: ["u3"],
  });
  assert.equal(same, one);
  const everyone = audienceSignature({
    studioId: "studio",
    allMembers: true,
    planIds: ["b", "a"],
    statuses: ["ACTIVE"],
    paymentSources: [],
    includeUserIds: ["u2", "u1"],
    excludeUserIds: ["u3"],
  });
  assert.notEqual(everyone, one);
});

test("recipient history uses Spanish status and a known delivery error", () => {
  assert.equal(recipientStatusLabel("SUPPRESSED"), "No contactable");
  assert.equal(recipientStatusLabel("SENT"), "Enviado");
  assert.equal(recipientErrorLabel("provider_did_not_deliver"), "El proveedor no entregó el correo");
  assert.equal(recipientErrorLabel(null), null);
  assert.match(ACTIVE_STATUS_HINT, /próximas a finalizar/);
});

test("audience validation never treats a stale or missing preview as a count", () => {
  assert.equal(audienceValidation({ loading: true, error: false, hasPreview: true, current: true, count: 4 }), "loading");
  assert.equal(audienceValidation({ loading: false, error: true, hasPreview: false, current: false, count: 0 }), "error");
  assert.equal(audienceValidation({ loading: false, error: false, hasPreview: false, current: false, count: 0 }), "unvalidated");
  assert.equal(audienceValidation({ loading: false, error: false, hasPreview: true, current: false, count: 4 }), "stale");
  assert.equal(audienceValidation({ loading: false, error: false, hasPreview: true, current: true, count: 0 }), "empty");
  assert.equal(audienceValidation({ loading: false, error: false, hasPreview: true, current: true, count: 3 }), "ready");
});

test("only switching to all members expands the audience", () => {
  assert.equal(modeExpandsAudience("segment", "all"), true);
  assert.equal(modeExpandsAudience("individual", "all"), true);
  assert.equal(modeExpandsAudience("all", "segment"), false);
  assert.equal(modeExpandsAudience("segment", "individual"), false);
  assert.equal(modeExpandsAudience("all", "all"), false);
});

test("campaign timestamps render in the studio timezone", () => {
  assert.equal(formatCampaignWhen(null), "—");
  assert.match(formatCampaignWhen("2026-11-30T18:06:00.000Z"), /30 nov 2026/);
  assert.match(formatCampaignWhen("2026-11-30T18:06:00.000Z"), /12:06/);
});
