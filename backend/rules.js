const fs = require("node:fs");
const path = require("node:path");
const cedar = require("@cedar-policy/cedar-wasm/nodejs");

const SCHEMA = fs.readFileSync(path.join(__dirname, "schema.cedarschema"), "utf8");
const POLICIES_TEXT = fs.readFileSync(path.join(__dirname, "policies.cedar"), "utf8");

function parsePoliciesById(text) {
  const map = {};
  const blocks = text.split(/(?=@id\(")/).map((b) => b.trim()).filter(Boolean);
  for (const block of blocks) {
    const m = block.match(/^@id\("([^"]+)"\)/);
    if (m) map[m[1]] = block;
  }
  return map;
}

const POLICIES_MAP = parsePoliciesById(POLICIES_TEXT);

const VALID_CAUSES = new Set([
  "not_extraordinary",
  "supported",
  "questionable",
  "unknown"
]);

function isNum(v) {
  return typeof v === "number" && Number.isFinite(v);
}

function isBool(v) {
  return typeof v === "boolean";
}

function parseDepartureMinutes(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const match = value.trim().match(/(?:T|^)(\d{2}):(\d{2})/);
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (hours < 0 || hours > 23 || mins < 0 || mins > 59) return null;
  return hours * 60 + mins;
}

function authorize(actionId, attrs, policiesOverride) {
  try {
    const res = cedar.isAuthorized({
      principal: { type: "Passenger", id: "p1" },
      action: { type: "Action", id: actionId },
      resource: { type: "Flight", id: "f1" },
      context: {},
      policies: { staticPolicies: policiesOverride ?? POLICIES_MAP },
      schema: SCHEMA,
      entities: [
        { uid: { type: "Passenger", id: "p1" }, attrs: {}, parents: [] },
        { uid: { type: "Flight", id: "f1" }, attrs, parents: [] }
      ]
    });
    if (res.type !== "success" || res.response?.diagnostics?.errors?.length) {
      return { error: true };
    }
    return {
      error: false,
      decision: res.response.decision,
      reasons: res.response.diagnostics?.reason || []
    };
  } catch {
    return { error: true };
  }
}

function mapCauseStatus(causeStatus) {
  if (causeStatus === "not_extraordinary") return "OWED_ON_FACTS";
  if (causeStatus === "supported") return "MAY_NOT_BE_OWED";
  return "MAY_BE_OWED";
}

function computeCompensation(blockMinutes, oneWayBasicPlusFuel) {
  const cap = blockMinutes <= 60 ? 5000 : blockMinutes <= 120 ? 7500 : 10000;
  if (isNum(oneWayBasicPlusFuel) && oneWayBasicPlusFuel >= 0) {
    const amountInr = Math.min(cap, oneWayBasicPlusFuel);
    return { amountInr, amountText: `₹${amountInr}` };
  }
  return { amountInr: cap, amountText: `up to ₹${cap}` };
}

function buildAttrs(facts, depMinutes) {
  return {
    status: String(facts.status || ""),
    causeStatus: VALID_CAUSES.has(facts.causeStatus) ? facts.causeStatus : "unknown",
    blockMinutes: isNum(facts.blockMinutes) ? Math.round(facts.blockMinutes) : 0,
    delayMinutes: isNum(facts.delayMinutes) ? Math.round(facts.delayMinutes) : 0,
    scheduledDepartureMinutes: depMinutes ?? 600,
    checkedInOnTime: isBool(facts.checkedInOnTime) ? facts.checkedInOnTime : false,
    noticeMinutes: isNum(facts.noticeHours) ? Math.round(facts.noticeHours * 60) : 99999,
    missedConnectionSameTicket: isBool(facts.missedConnectionSameTicket)
      ? facts.missedConnectionSameTicket
      : false,
    contactProvidedAtBooking: isBool(facts.contactProvidedAtBooking)
      ? facts.contactProvidedAtBooking
      : false,
    atAirportWaiting: isBool(facts.atAirportWaiting) ? facts.atAirportWaiting : false,
    offeredVoucher: isBool(facts.offeredVoucher) ? facts.offeredVoucher : false
  };
}

function evaluateRule(actionId, missing, attrs, causeDependent, policiesOverride) {
  if (missing.length > 0) {
    return { id: actionId, status: "UNKNOWN", missingFacts: missing };
  }
  const auth = authorize(actionId, attrs, policiesOverride);
  if (auth.error) {
    return { id: actionId, status: "UNKNOWN", error: "Cedar evaluation error" };
  }
  if (!causeDependent) {
    return {
      id: actionId,
      status: auth.decision === "allow" ? "OWED_ON_FACTS" : "NOT_OWED"
    };
  }
  if (auth.decision === "allow") {
    return { id: actionId, status: mapCauseStatus(attrs.causeStatus) };
  }
  if (actionId === "C3" && auth.reasons.includes("C5")) {
    return { id: actionId, status: "NOT_OWED" };
  }
  if (
    (actionId === "C3" && auth.reasons.includes("C6")) ||
    ((actionId === "D1" || actionId === "D3") && auth.reasons.includes("D4"))
  ) {
    return { id: actionId, status: "MAY_NOT_BE_OWED" };
  }
  return { id: actionId, status: "NOT_OWED" };
}

function evaluateRights(facts = {}, options = {}) {
  const policiesOverride = options.policiesOverride;
  if (facts.status !== "delay" && facts.status !== "cancellation") {
    return { status: "UNKNOWN", missingFacts: ["status"], entitlements: [] };
  }

  const depMinutes = parseDepartureMinutes(facts.scheduledDeparture);
  const attrs = buildAttrs(facts, depMinutes);
  const hasCause = VALID_CAUSES.has(facts.causeStatus);
  const entitlements = [];

  if (facts.status === "delay") {
    const d1Missing = [];
    if (!isBool(facts.checkedInOnTime)) d1Missing.push("checkedInOnTime");
    if (!isNum(facts.blockMinutes) || facts.blockMinutes <= 0) d1Missing.push("blockMinutes");
    if (!isNum(facts.delayMinutes) || facts.delayMinutes < 0) d1Missing.push("delayMinutes");
    if (!hasCause) d1Missing.push("causeStatus");
    entitlements.push(evaluateRule("D1", d1Missing, attrs, true, policiesOverride));

    const d2Missing = [];
    if (!isNum(facts.delayMinutes) || facts.delayMinutes < 0) d2Missing.push("delayMinutes");
    entitlements.push(evaluateRule("D2", d2Missing, attrs, false, policiesOverride));

    const d3Missing = [];
    if (!isNum(facts.delayMinutes) || facts.delayMinutes < 0) {
      d3Missing.push("delayMinutes");
    } else if (facts.delayMinutes > 360 && facts.delayMinutes <= 1440 && depMinutes === null) {
      d3Missing.push("scheduledDeparture");
    }
    if (!hasCause) d3Missing.push("causeStatus");
    entitlements.push(evaluateRule("D3", d3Missing, attrs, true, policiesOverride));
  } else {
    const hasC2Trigger = facts.missedConnectionSameTicket === true || isNum(facts.noticeHours);

    const c1Missing = isNum(facts.noticeHours) ? [] : ["noticeHours"];
    entitlements.push(evaluateRule("C1", c1Missing, attrs, false, policiesOverride));

    const c2Missing = hasC2Trigger ? [] : ["noticeHours"];
    const c2 = evaluateRule("C2", c2Missing, attrs, false, policiesOverride);

    const c3Missing = [];
    if (!hasC2Trigger) c3Missing.push("noticeHours");
    if (!isBool(facts.contactProvidedAtBooking)) c3Missing.push("contactProvidedAtBooking");
    if (!isNum(facts.blockMinutes) || facts.blockMinutes <= 0) c3Missing.push("blockMinutes");
    if (!hasCause) c3Missing.push("causeStatus");
    const c3 = evaluateRule("C3", c3Missing, attrs, true, policiesOverride);

    if (
      c3.status === "OWED_ON_FACTS" ||
      c3.status === "MAY_BE_OWED" ||
      c3.status === "MAY_NOT_BE_OWED"
    ) {
      const comp = computeCompensation(facts.blockMinutes, facts.oneWayBasicPlusFuel);
      c3.amountInr = comp.amountInr;
      c3.amountText = comp.amountText;
    }

    if (c2.status === "OWED_ON_FACTS") {
      c2.options = [
        { option: "alternate_flight", label: "Acceptable alternate flight" },
        {
          option: "compensation_and_refund",
          label: "Compensation + full refund",
          compensationStatus: c3.status,
          amountText: c3.amountText ?? null
        }
      ];
    }

    entitlements.push(c2, c3);

    const c4Missing = [];
    if (!hasC2Trigger) c4Missing.push("noticeHours");
    if (!isBool(facts.atAirportWaiting)) c4Missing.push("atAirportWaiting");
    entitlements.push(evaluateRule("C4", c4Missing, attrs, false, policiesOverride));
  }

  const v1Missing = isBool(facts.offeredVoucher) ? [] : ["offeredVoucher"];
  entitlements.push(evaluateRule("V1", v1Missing, attrs, false, policiesOverride));

  return { status: "OK", entitlements };
}

module.exports = { evaluateRights, computeCompensation };
