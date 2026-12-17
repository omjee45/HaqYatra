const RULE_META = {
  D1: { title: "Meals & refreshments (delay)", para: "DGCA CAR 3.4.1, 3.8.1a" },
  D2: { title: "Alternate flight within 6h or full refund", para: "DGCA CAR 3.4.2" },
  D3: { title: "Hotel & transfers", para: "DGCA CAR 3.4.3, 3.8.1b" },
  C1: { title: "Alternate flight or refund (>=24h notice)", para: "DGCA CAR 3.3.1" },
  C2: { title: "Acceptable alternate OR compensation + refund", para: "DGCA CAR 3.3.2" },
  C3: { title: "Cancellation compensation", para: "DGCA CAR 3.3.2 a-c" },
  C4: { title: "Meals while waiting at airport", para: "DGCA CAR 3.3.2" },
  V1: { title: "Voucher requires signed agreement", para: "DGCA CAR 3.7.1" }
};

const DEMOS = {
  "night-delay": {
    status: "delay",
    delayMinutes: "420",
    delayBlockMinutes: "130",
    scheduledDeparture: "22:30",
    checkedInOnTime: "true",
    causeStatus: "unknown",
    offeredVoucher: "false"
  },
  "tech-delay": {
    status: "delay",
    delayMinutes: "200",
    delayBlockMinutes: "180",
    scheduledDeparture: "14:00",
    checkedInOnTime: "true",
    causeStatus: "not_extraordinary",
    offeredVoucher: "false"
  },
  "last-min-cancel": {
    status: "cancellation",
    noticeHours: "6",
    missedConnectionSameTicket: "false",
    cancelBlockMinutes: "95",
    oneWayBasicPlusFuel: "",
    contactProvidedAtBooking: "true",
    atAirportWaiting: "true",
    causeStatus: "not_extraordinary",
    offeredVoucher: "true"
  }
};

const el = (id) => document.getElementById(id);
const statusEl = el("status");
const delayFields = el("delay-fields");
const cancelFields = el("cancel-fields");

function toggleCaseFields() {
  const isDelay = statusEl.value === "delay";
  delayFields.hidden = !isDelay;
  cancelFields.hidden = isDelay;
}

statusEl.addEventListener("change", toggleCaseFields);

document.querySelectorAll("[data-demo]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const d = DEMOS[btn.dataset.demo];
    if (!d) return;
    statusEl.value = d.status;
    toggleCaseFields();
    if (d.status === "delay") {
      el("delayMinutes").value = d.delayMinutes;
      el("delayBlockMinutes").value = d.delayBlockMinutes;
      el("scheduledDeparture").value = d.scheduledDeparture;
      el("checkedInOnTime").value = d.checkedInOnTime;
    } else {
      el("noticeHours").value = d.noticeHours;
      el("missedConnectionSameTicket").value = d.missedConnectionSameTicket;
      el("cancelBlockMinutes").value = d.cancelBlockMinutes;
      el("oneWayBasicPlusFuel").value = d.oneWayBasicPlusFuel;
      el("contactProvidedAtBooking").value = d.contactProvidedAtBooking;
      el("atAirportWaiting").value = d.atAirportWaiting;
    }
    el("causeStatus").value = d.causeStatus;
    el("offeredVoucher").value = d.offeredVoucher;
    el("form-error").hidden = true;
  });
});

function parseNum(id) {
  const raw = el(id).value.trim();
  if (raw === "") return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

function parseBoolSelect(id) {
  const v = el(id).value;
  if (v === "true") return true;
  if (v === "false") return false;
  return undefined;
}

function buildPayload() {
  const payload = {
    status: statusEl.value,
    causeStatus: el("causeStatus").value
  };
  const voucher = parseBoolSelect("offeredVoucher");
  if (voucher !== undefined) payload.offeredVoucher = voucher;

  if (payload.status === "delay") {
    const delayMinutes = parseNum("delayMinutes");
    const blockMinutes = parseNum("delayBlockMinutes");
    const dep = el("scheduledDeparture").value.trim();
    const checkedIn = parseBoolSelect("checkedInOnTime");
    if (delayMinutes !== undefined) payload.delayMinutes = delayMinutes;
    if (blockMinutes !== undefined) payload.blockMinutes = blockMinutes;
    if (dep !== "") payload.scheduledDeparture = dep;
    if (checkedIn !== undefined) payload.checkedInOnTime = checkedIn;
  } else {
    const noticeHours = parseNum("noticeHours");
    const blockMinutes = parseNum("cancelBlockMinutes");
    const fare = parseNum("oneWayBasicPlusFuel");
    const missed = parseBoolSelect("missedConnectionSameTicket");
    const contact = parseBoolSelect("contactProvidedAtBooking");
    const waiting = parseBoolSelect("atAirportWaiting");
    if (noticeHours !== undefined) payload.noticeHours = noticeHours;
    if (blockMinutes !== undefined) payload.blockMinutes = blockMinutes;
    if (fare !== undefined) payload.oneWayBasicPlusFuel = fare;
    if (missed !== undefined) payload.missedConnectionSameTicket = missed;
    if (contact !== undefined) payload.contactProvidedAtBooking = contact;
    if (waiting !== undefined) payload.atAirportWaiting = waiting;
  }
  return payload;
}

function describeFacts(payload) {
  const list = [`Status: ${payload.status}`];
  if (payload.delayMinutes !== undefined) list.push(`Delay: ${payload.delayMinutes} min`);
  if (payload.blockMinutes !== undefined) list.push(`Block time: ${payload.blockMinutes} min`);
  if (payload.scheduledDeparture !== undefined) list.push(`Scheduled departure: ${payload.scheduledDeparture}`);
  if (payload.checkedInOnTime !== undefined) list.push(`Checked in on time: ${payload.checkedInOnTime ? "Yes" : "No"}`);
  if (payload.noticeHours !== undefined) list.push(`Notice: ${payload.noticeHours} h`);
  if (payload.missedConnectionSameTicket === true) list.push("Missed connection on same ticket: Yes");
  if (payload.contactProvidedAtBooking !== undefined) list.push(`Contact at booking: ${payload.contactProvidedAtBooking ? "Yes" : "No"}`);
  if (payload.atAirportWaiting !== undefined) list.push(`Waiting at airport: ${payload.atAirportWaiting ? "Yes" : "No"}`);
  if (payload.oneWayBasicPlusFuel !== undefined) list.push(`Basic fare + fuel: ₹${payload.oneWayBasicPlusFuel}`);
  list.push(`Cause status: ${payload.causeStatus}`);
  if (payload.offeredVoucher !== undefined) list.push(`Offered voucher: ${payload.offeredVoucher ? "Yes" : "No"}`);
  return list;
}

function buildEmail(payload, entitlements) {
  const facts = describeFacts(payload).map((f) => `- ${f}`).join("\n");
  const lines = entitlements.map((e) => {
    const meta = RULE_META[e.id] || { title: e.id, para: "" };
    const amt = e.amountText ? ` (${e.amountText})` : "";
    return `- ${e.id} (${meta.para}): ${meta.title}${amt} — Status: ${e.status}`;
  }).join("\n");

  return [
    "Subject: Request for written cause and DGCA CAR entitlements — Flight [Flight Number / Date]",
    "",
    "Dear Airline Customer Relations,",
    "",
    "My domestic flight was affected under the following confirmed details:",
    facts,
    "",
    "Based on DGCA CAR Section 3, Series M, Part IV (Rev. 4, 15 Feb 2023), please review the following:",
    lines,
    "",
    "Please provide the specific cause of this disruption in writing, and confirm the applicable entitlements before I accept any option or voucher.",
    "",
    "Sincerely,",
    "[Your Name]",
    "[PNR / Booking Reference]"
  ].join("\n");
}

function renderResults(payload, data) {
  const resultsSec = el("results-section");
  resultsSec.hidden = false;

  const c2 = data.entitlements.find((e) => e.id === "C2");
  const c3 = data.entitlements.find((e) => e.id === "C3");
  const cancelBox = el("cancel-options");
  if (payload.status === "cancellation" && c2 && c2.status === "OWED_ON_FACTS") {
    cancelBox.hidden = false;
    el("opt-alt-text").textContent = "Acceptable alternate flight offered by the airline (no C3 cash compensation if you accept).";
    const amt = c3?.amountText ? ` (${c3.amountText})` : "";
    el("opt-comp-text").textContent = `Full refund plus C3 compensation${amt} — status: ${c3 ? c3.status : "UNKNOWN"}.`;
  } else {
    cancelBox.hidden = true;
  }

  const v1 = data.entitlements.find((e) => e.id === "V1");
  const vBox = el("voucher-note");
  if (v1 && v1.status === "OWED_ON_FACTS") {
    vBox.hidden = false;
    el("voucher-note-text").textContent = "Compensation as a travel voucher requires your signed agreement.";
  } else {
    vBox.hidden = true;
  }

  const cards = el("cards");
  cards.textContent = "";
  const factsText = describeFacts(payload).join("; ");

  for (const ent of data.entitlements) {
    const meta = RULE_META[ent.id] || { title: ent.id, para: "" };
    const card = document.createElement("article");
    card.className = "result-card";

    const top = document.createElement("div");
    top.className = "card-top";

    const title = document.createElement("strong");
    title.textContent = `${ent.id}: ${meta.title}`;

    const badge = document.createElement("span");
    badge.className = `badge status-${ent.status}`;
    badge.textContent = ent.status;

    top.append(title, badge);
    card.appendChild(top);

    const para = document.createElement("p");
    para.className = "meta";
    para.textContent = `Rule: ${meta.para}${ent.amountText ? ` | Amount: ${ent.amountText}` : ""}`;
    card.appendChild(para);

    const factsP = document.createElement("p");
    factsP.className = "meta";
    factsP.textContent = `Facts used: ${factsText}`;
    card.appendChild(factsP);

    const unknowns = [...(ent.missingFacts || [])];
    if ((ent.id === "D1" || ent.id === "D3" || ent.id === "C3") && (payload.causeStatus === "unknown" || payload.causeStatus === "questionable")) {
      unknowns.push(`causeStatus (${payload.causeStatus})`);
    }
    if (ent.id === "C3" && payload.oneWayBasicPlusFuel === undefined && ent.amountText) {
      unknowns.push("oneWayBasicPlusFuel (exact fare cap)");
    }

    const unkP = document.createElement("p");
    unkP.className = "meta";
    unkP.textContent = `Still unknown: ${unknowns.length ? unknowns.join(", ") : "None"}`;
    card.appendChild(unkP);

    cards.appendChild(card);
  }

  el("claim-email").textContent = buildEmail(payload, data.entitlements);
  el("copy-status").textContent = "";
}

el("check-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errEl = el("form-error");
  errEl.hidden = true;
  const payload = buildPayload();

  try {
    const res = await fetch(`${window.HAQYATRA_CONFIG.API_URL}/check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      errEl.textContent = data.error || "Request failed.";
      errEl.hidden = false;
      return;
    }
    renderResults(payload, data);
  } catch {
    errEl.textContent = "Could not reach the API. Check your connection.";
    errEl.hidden = false;
  }
});

el("copy-email").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(el("claim-email").textContent);
    el("copy-status").textContent = "Copied to clipboard.";
  } catch {
    el("copy-status").textContent = "Copy failed — please select and copy manually.";
  }
});
