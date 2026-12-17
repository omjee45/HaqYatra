const test = require("node:test");
const assert = require("node:assert/strict");
const { handler } = require("./handler");

test("returns 400 on invalid JSON or invalid fields", async () => {
  const badJson = await handler({ body: "{bad" });
  assert.equal(badJson.statusCode, 400);

  const missingStatus = await handler({ body: JSON.stringify({}) });
  assert.equal(missingStatus.statusCode, 400);

  const badCause = await handler({
    body: JSON.stringify({ status: "delay", causeStatus: "fog" })
  });
  assert.equal(badCause.statusCode, 400);

  const badBlock = await handler({
    body: JSON.stringify({ status: "delay", blockMinutes: -10 })
  });
  assert.equal(badBlock.statusCode, 400);
});

test("returns 200 with evaluated entitlements on valid request", async () => {
  const res = await handler({
    body: JSON.stringify({
      status: "delay",
      checkedInOnTime: true,
      blockMinutes: 120,
      delayMinutes: 150,
      scheduledDeparture: "10:00",
      causeStatus: "not_extraordinary",
      offeredVoucher: false
    })
  });
  assert.equal(res.statusCode, 200);
  const data = JSON.parse(res.body);
  assert.equal(data.status, "OK");
  assert.equal(data.entitlements.find((e) => e.id === "D1").status, "OWED_ON_FACTS");
});
