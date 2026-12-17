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

const STATUS_UI = {
  OWED_ON_FACTS: { label: "Owed", icon: "✓" },
  MAY_BE_OWED: { label: "May be owed", icon: "?" },
  MAY_NOT_BE_OWED: { label: "May not be owed", icon: "!" },
  NOT_OWED: { label: "Not owed", icon: "✕" },
  UNKNOWN: { label: "Need more facts", icon: "…" }
};

const DEMOS = {
  "night-delay": {
    status: "delay",
    delayHours: "7",
    delayMins: "0",
    delayBlockMinutes: "130",
    scheduledDeparture: "22:30",
    checkedInOnTime: "true",
    causeStatus: "unknown",
    offeredVoucher: "false"
  },
  "tech-delay": {
    status: "delay",
    delayHours: "3",
    delayMins: "20",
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

const state = {
  status: "delay",
  checkedInOnTime: "unknown",
  missedConnectionSameTicket: "false",
  contactProvidedAtBooking: "unknown",
  atAirportWaiting: "unknown",
  causeStatus: "unknown",
  offeredVoucher: "unknown"
};

function setTapValue(field, value) {
  state[field] = value;
  const group = document.querySelector(`.tap-group[data-field="${field}"]`);
  if (!group) return;
  group.querySelectorAll(".tap-btn").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.value === value));
  });
  if (field === "status") {
    const isDelay = value === "delay";
    el("delay-fields").hidden = !isDelay;
    el("cancel-fields").hidden = isDelay;
  }
}

document.querySelectorAll(".tap-group").forEach((group) => {
  group.addEventListener("click", (e) => {
    const btn = e.target.closest(".tap-btn");
    if (!btn) return;
    setTapValue(group.dataset.field, btn.dataset.value);
  });
});

document.querySelectorAll("[data-demo]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const d = DEMOS[btn.dataset.demo];
    if (!d) return;
    setTapValue("status", d.status);
    if (d.status === "delay") {
      el("delayHours").value = d.delayHours;
      el("delayMins").value = d.delayMins;
      el("delayBlockMinutes").value = d.delayBlockMinutes;
      el("scheduledDeparture").value = d.scheduledDeparture;
      setTapValue("checkedInOnTime", d.checkedInOnTime);
    } else {
      el("noticeHours").value = d.noticeHours;
      setTapValue("missedConnectionSameTicket", d.missedConnectionSameTicket);
      el("cancelBlockMinutes").value = d.cancelBlockMinutes;
      el("oneWayBasicPlusFuel").value = d.oneWayBasicPlusFuel;
      setTapValue("contactProvidedAtBooking", d.contactProvidedAtBooking);
      setTapValue("atAirportWaiting", d.atAirportWaiting);
    }
    setTapValue("causeStatus", d.causeStatus);
    setTapValue("offeredVoucher", d.offeredVoucher);
    el("form-error").hidden = true;
  });
});

function parseNum(id) {
  const raw = el(id).value.trim();
  if (raw === "") return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

function parseBoolState(field) {
  if (state[field] === "true") return true;
  if (state[field] === "false") return false;
  return undefined;
}

function buildPayload() {
  const payload = {
    status: state.status,
    causeStatus: state.causeStatus
  };
  const voucher = parseBoolState("offeredVoucher");
  if (voucher !== undefined) payload.offeredVoucher = voucher;

  if (payload.status === "delay") {
    const hrs = parseNum("delayHours");
    const mins = parseNum("delayMins");
    if (hrs !== undefined || mins !== undefined) {
      payload.delayMinutes = (hrs ?? 0) * 60 + (mins ?? 0);
    }
    const blockMinutes = parseNum("delayBlockMinutes");
    const dep = el("scheduledDeparture").value.trim();
    const checkedIn = parseBoolState("checkedInOnTime");
    if (blockMinutes !== undefined) payload.blockMinutes = blockMinutes;
    if (dep !== "") payload.scheduledDeparture = dep;
    if (checkedIn !== undefined) payload.checkedInOnTime = checkedIn;
  } else {
    const noticeHours = parseNum("noticeHours");
    const blockMinutes = parseNum("cancelBlockMinutes");
    const fare = parseNum("oneWayBasicPlusFuel");
    const missed = parseBoolState("missedConnectionSameTicket");
    const contact = parseBoolState("contactProvidedAtBooking");
    const waiting = parseBoolState("atAirportWaiting");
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
  if (payload.delayMinutes !== undefined) {
    const h = Math.floor(payload.delayMinutes / 60);
    const m = payload.delayMinutes % 60;
    list.push(`Delay: ${h}h ${m}m (${payload.delayMinutes} min)`);
  }
  if (payload.blockMinutes !== undefined) list.push(`Block time: ${payload.blockMinutes} min`);
  if (payload.scheduledDeparture !== undefined) list.push(`Scheduled departure: ${payload.scheduledDeparture}`);
  if (payload.checkedInOnTime !== undefined) list.push(`Checked in on time: ${payload.checkedInOnTime ? "Yes" : "No"}`);
  if (payload.noticeHours !== undefined) list.push(`Notice: ${payload.noticeHours} h`);
  if (payload.missedConnectionSameTicket === true) list.push("Missed connection (same ticket): Yes");
  if (payload.contactProvidedAtBooking !== undefined) list.push(`Contact at booking: ${payload.contactProvidedAtBooking ? "Yes" : "No"}`);
  if (payload.atAirportWaiting !== undefined) list.push(`Waiting at airport: ${payload.atAirportWaiting ? "Yes" : "No"}`);
  if (payload.oneWayBasicPlusFuel !== undefined) list.push(`Basic fare + fuel: ₹${payload.oneWayBasicPlusFuel}`);
  list.push(`Cause: ${payload.causeStatus}`);
  if (payload.offeredVoucher !== undefined) list.push(`Voucher offered: ${payload.offeredVoucher ? "Yes" : "No"}`);
  return list;
}

function buildEmail(payload, entitlements) {
  const facts = describeFacts(payload).map((f) => `- ${f}`).join("\n");
  const lines = entitlements.map((e) => {
    const meta = RULE_META[e.id] || { title: e.id, para: "" };
    const ui = STATUS_UI[e.status] || { label: e.status };
    const amt = e.amountText ? ` (${e.amountText})` : "";
    return `- ${e.id} (${meta.para}): ${meta.title}${amt} — ${ui.label}`;
  }).join("\n");

  return [
    "Subject: Request for written cause and DGCA CAR entitlements — Flight [Flight Number / Date]",
    "",
    "Dear Airline Customer Relations,",
    "",
    "My domestic flight was affected under the following confirmed details:",
    facts,
    "",
    "Based on DGCA CAR Section 3, Series M, Part IV (Rev. 4, 15 Feb 2023), please review:",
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
  el("pass-mode").textContent = payload.status.toUpperCase();

  const factsWrap = el("facts-used");
  factsWrap.textContent = "";
  for (const fact of describeFacts(payload)) {
    const chip = document.createElement("span");
    chip.className = "fact-chip";
    chip.textContent = fact;
    factsWrap.appendChild(chip);
  }

  const c2 = data.entitlements.find((e) => e.id === "C2");
  const c3 = data.entitlements.find((e) => e.id === "C3");
  const cancelBox = el("cancel-options");
  if (payload.status === "cancellation" && c2 && c2.status === "OWED_ON_FACTS") {
    cancelBox.hidden = false;
    el("opt-alt-text").textContent = "Acceptable alternate flight offered by the airline (no C3 cash compensation if you accept).";
    const amt = c3?.amountText ? ` (${c3.amountText})` : "";
    const c3Label = c3 ? (STATUS_UI[c3.status]?.label || c3.status) : "Need more facts";
    el("opt-comp-text").textContent = `Full refund plus C3 compensation${amt} — ${c3Label}.`;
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

  for (const ent of data.entitlements) {
    const meta = RULE_META[ent.id] || { title: ent.id, para: "" };
    const ui = STATUS_UI[ent.status] || { label: ent.status, icon: "?" };

    const card = document.createElement("article");
    card.className = `stub-card st-${ent.status}`;

    const top = document.createElement("div");
    top.className = "stub-top";

    const title = document.createElement("strong");
    title.textContent = `${ent.id}: ${meta.title}`;

    const pill = document.createElement("span");
    pill.className = "status-pill";
    pill.textContent = `${ui.icon} ${ui.label}`;

    top.append(title, pill);
    card.appendChild(top);

    if (ent.amountText) {
      const amt = document.createElement("p");
      amt.className = "amount-big";
      amt.textContent = ent.amountText;
      card.appendChild(amt);
    }

    const para = document.createElement("p");
    para.className = "meta";
    para.textContent = meta.para;
    card.appendChild(para);

    const unknowns = [...(ent.missingFacts || [])];
    if ((ent.id === "D1" || ent.id === "D3" || ent.id === "C3") && (payload.causeStatus === "unknown" || payload.causeStatus === "questionable")) {
      unknowns.push(`causeStatus (${payload.causeStatus})`);
    }
    if (ent.id === "C3" && payload.oneWayBasicPlusFuel === undefined && ent.amountText) {
      unknowns.push("oneWayBasicPlusFuel");
    }
    if (unknowns.length) {
      const unkP = document.createElement("p");
      unkP.className = "meta";
      unkP.textContent = `Still unknown: ${unknowns.join(", ")}`;
      card.appendChild(unkP);
    }

    cards.appendChild(card);
  }

  const stub = el("pass-stub");
  stub.classList.remove("animate-in");
  void stub.offsetWidth;
  stub.classList.add("animate-in");

  el("claim-email").textContent = buildEmail(payload, data.entitlements);
  el("copy-status").textContent = "";

  if (window.matchMedia("(max-width: 899px)").matches) {
    resultsSec.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }
}

el("check-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errEl = el("form-error");
  const btn = el("submit-btn");
  errEl.hidden = true;
  btn.disabled = true;
  btn.textContent = "Checking...";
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
  } finally {
    btn.disabled = false;
    btn.textContent = "Check my rights";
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
