const test = require("node:test");
const assert = require("node:assert/strict");
const { evaluateRights } = require("./rules");

function getEnt(res, id) {
  return res.entitlements.find((e) => e.id === id);
}

test("D1 boundaries: block <=150, 151-300, >300, check-in, and cause", () => {
  const base = {
    status: "delay",
    checkedInOnTime: true,
    scheduledDeparture: "10:00",
    causeStatus: "not_extraordinary",
    offeredVoucher: false
  };

  assert.equal(getEnt(evaluateRights({ ...base, blockMinutes: 150, delayMinutes: 119 }), "D1").status, "NOT_OWED");
  assert.equal(getEnt(evaluateRights({ ...base, blockMinutes: 150, delayMinutes: 120 }), "D1").status, "OWED_ON_FACTS");

  assert.equal(getEnt(evaluateRights({ ...base, blockMinutes: 151, delayMinutes: 179 }), "D1").status, "NOT_OWED");
  assert.equal(getEnt(evaluateRights({ ...base, blockMinutes: 300, delayMinutes: 180 }), "D1").status, "OWED_ON_FACTS");

  assert.equal(getEnt(evaluateRights({ ...base, blockMinutes: 301, delayMinutes: 239 }), "D1").status, "NOT_OWED");
  assert.equal(getEnt(evaluateRights({ ...base, blockMinutes: 301, delayMinutes: 240 }), "D1").status, "OWED_ON_FACTS");

  assert.equal(getEnt(evaluateRights({ ...base, checkedInOnTime: false, blockMinutes: 150, delayMinutes: 120 }), "D1").status, "NOT_OWED");
  assert.equal(getEnt(evaluateRights({ ...base, causeStatus: "supported", blockMinutes: 150, delayMinutes: 120 }), "D1").status, "MAY_NOT_BE_OWED");
  assert.equal(getEnt(evaluateRights({ ...base, causeStatus: "questionable", blockMinutes: 150, delayMinutes: 120 }), "D1").status, "MAY_BE_OWED");
  assert.equal(getEnt(evaluateRights({ ...base, causeStatus: "unknown", blockMinutes: 150, delayMinutes: 120 }), "D1").status, "MAY_BE_OWED");
});

test("D2 boundaries: >360 min regardless of cause", () => {
  const base = {
    status: "delay",
    checkedInOnTime: true,
    blockMinutes: 120,
    scheduledDeparture: "10:00",
    causeStatus: "supported",
    offeredVoucher: false
  };

  assert.equal(getEnt(evaluateRights({ ...base, delayMinutes: 360 }), "D2").status, "NOT_OWED");
  assert.equal(getEnt(evaluateRights({ ...base, delayMinutes: 361 }), "D2").status, "OWED_ON_FACTS");
});

test("D3 boundaries: >1440 min OR >360 min between 20:00 and 03:00 inclusive", () => {
  const base = {
    status: "delay",
    checkedInOnTime: true,
    blockMinutes: 120,
    causeStatus: "not_extraordinary",
    offeredVoucher: false
  };

  assert.equal(getEnt(evaluateRights({ ...base, delayMinutes: 1440, scheduledDeparture: "10:00" }), "D3").status, "NOT_OWED");
  assert.equal(getEnt(evaluateRights({ ...base, delayMinutes: 1441, scheduledDeparture: "10:00" }), "D3").status, "OWED_ON_FACTS");

  assert.equal(getEnt(evaluateRights({ ...base, delayMinutes: 360, scheduledDeparture: "20:00" }), "D3").status, "NOT_OWED");
  assert.equal(getEnt(evaluateRights({ ...base, delayMinutes: 361, scheduledDeparture: "19:59" }), "D3").status, "NOT_OWED");
  assert.equal(getEnt(evaluateRights({ ...base, delayMinutes: 361, scheduledDeparture: "20:00" }), "D3").status, "OWED_ON_FACTS");
  assert.equal(getEnt(evaluateRights({ ...base, delayMinutes: 361, scheduledDeparture: "03:00" }), "D3").status, "OWED_ON_FACTS");
  assert.equal(getEnt(evaluateRights({ ...base, delayMinutes: 361, scheduledDeparture: "03:01" }), "D3").status, "NOT_OWED");

  assert.equal(getEnt(evaluateRights({ ...base, delayMinutes: 361, scheduledDeparture: "22:00", causeStatus: "supported" }), "D3").status, "MAY_NOT_BE_OWED");
  assert.equal(getEnt(evaluateRights({ ...base, delayMinutes: 361, scheduledDeparture: "22:00", causeStatus: "questionable" }), "D3").status, "MAY_BE_OWED");
});

test("C1 and C2 boundaries: >=24h vs <24h or missed connection, with both options", () => {
  const base = {
    status: "cancellation",
    blockMinutes: 90,
    missedConnectionSameTicket: false,
    contactProvidedAtBooking: true,
    atAirportWaiting: false,
    causeStatus: "not_extraordinary",
    offeredVoucher: false
  };

  const r24 = evaluateRights({ ...base, noticeHours: 24 });
  assert.equal(getEnt(r24, "C1").status, "OWED_ON_FACTS");
  assert.equal(getEnt(r24, "C2").status, "NOT_OWED");

  const r23 = evaluateRights({ ...base, noticeHours: 23.9 });
  assert.equal(getEnt(r23, "C1").status, "NOT_OWED");
  const c2 = getEnt(r23, "C2");
  assert.equal(c2.status, "OWED_ON_FACTS");
  assert.equal(c2.options.length, 2);
  assert.equal(c2.options[0].option, "alternate_flight");
  assert.equal(c2.options[1].option, "compensation_and_refund");

  const rConn = evaluateRights({ ...base, noticeHours: 48, missedConnectionSameTicket: true });
  assert.equal(getEnt(rConn, "C2").status, "OWED_ON_FACTS");
  assert.equal(getEnt(rConn, "C2").options.length, 2);
});

test("C3, C5, C6 boundaries: amounts, fare cap, contact check, cause", () => {
  const base = {
    status: "cancellation",
    noticeHours: 12,
    missedConnectionSameTicket: false,
    contactProvidedAtBooking: true,
    atAirportWaiting: false,
    causeStatus: "not_extraordinary",
    offeredVoucher: false
  };

  let c3 = getEnt(evaluateRights({ ...base, blockMinutes: 60 }), "C3");
  assert.equal(c3.status, "OWED_ON_FACTS");
  assert.equal(c3.amountInr, 5000);
  assert.equal(c3.amountText, "up to ₹5000");

  c3 = getEnt(evaluateRights({ ...base, blockMinutes: 61 }), "C3");
  assert.equal(c3.amountInr, 7500);

  c3 = getEnt(evaluateRights({ ...base, blockMinutes: 120 }), "C3");
  assert.equal(c3.amountInr, 7500);

  c3 = getEnt(evaluateRights({ ...base, blockMinutes: 121 }), "C3");
  assert.equal(c3.amountInr, 10000);

  c3 = getEnt(evaluateRights({ ...base, blockMinutes: 121, oneWayBasicPlusFuel: 4200 }), "C3");
  assert.equal(c3.amountInr, 4200);
  assert.equal(c3.amountText, "₹4200");

  assert.equal(getEnt(evaluateRights({ ...base, blockMinutes: 60, contactProvidedAtBooking: false }), "C3").status, "NOT_OWED");
  assert.equal(getEnt(evaluateRights({ ...base, blockMinutes: 60, causeStatus: "supported" }), "C3").status, "MAY_NOT_BE_OWED");
  assert.equal(getEnt(evaluateRights({ ...base, blockMinutes: 60, causeStatus: "questionable" }), "C3").status, "MAY_BE_OWED");
});

test("C4 and V1", () => {
  const base = {
    status: "cancellation",
    noticeHours: 5,
    missedConnectionSameTicket: false,
    blockMinutes: 90,
    contactProvidedAtBooking: true,
    causeStatus: "not_extraordinary"
  };

  const r1 = evaluateRights({ ...base, atAirportWaiting: true, offeredVoucher: true });
  assert.equal(getEnt(r1, "C4").status, "OWED_ON_FACTS");
  assert.equal(getEnt(r1, "V1").status, "OWED_ON_FACTS");

  const r2 = evaluateRights({ ...base, atAirportWaiting: false, offeredVoucher: false });
  assert.equal(getEnt(r2, "C4").status, "NOT_OWED");
  assert.equal(getEnt(r2, "V1").status, "NOT_OWED");
});

test("Missing fields and Cedar error return UNKNOWN", () => {
  const missingRes = evaluateRights({ status: "delay", causeStatus: "unknown" });
  assert.equal(getEnt(missingRes, "D1").status, "UNKNOWN");
  assert.equal(getEnt(missingRes, "D2").status, "UNKNOWN");
  assert.equal(getEnt(missingRes, "D3").status, "UNKNOWN");
  assert.equal(getEnt(missingRes, "V1").status, "UNKNOWN");

  const cedarErrRes = evaluateRights(
    {
      status: "delay",
      checkedInOnTime: true,
      blockMinutes: 120,
      delayMinutes: 150,
      scheduledDeparture: "10:00",
      causeStatus: "not_extraordinary",
      offeredVoucher: false
    },
    { policiesOverride: "invalid cedar syntax {{{" }
  );
  assert.equal(getEnt(cedarErrRes, "D1").status, "UNKNOWN");
});
