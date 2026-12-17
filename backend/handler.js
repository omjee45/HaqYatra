const { evaluateRights } = require("./rules");

const VALID_STATUSES = new Set(["delay", "cancellation"]);
const VALID_CAUSES = new Set(["not_extraordinary", "supported", "questionable", "unknown"]);
const BOOL_FIELDS = [
  "checkedInOnTime",
  "missedConnectionSameTicket",
  "contactProvidedAtBooking",
  "atAirportWaiting",
  "offeredVoucher"
];

function badRequest(message) {
  return {
    statusCode: 400,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ error: message })
  };
}

function validateFacts(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Request body must be a JSON object.";
  }
  if (!VALID_STATUSES.has(body.status)) {
    return 'Field "status" is required and must be "delay" or "cancellation".';
  }
  if (body.causeStatus != null && !VALID_CAUSES.has(body.causeStatus)) {
    return 'Field "causeStatus" must be one of: not_extraordinary, supported, questionable, unknown.';
  }
  if (body.blockMinutes != null && (typeof body.blockMinutes !== "number" || !Number.isFinite(body.blockMinutes) || body.blockMinutes <= 0)) {
    return 'Field "blockMinutes" must be a positive number.';
  }
  if (body.delayMinutes != null && (typeof body.delayMinutes !== "number" || !Number.isFinite(body.delayMinutes) || body.delayMinutes < 0)) {
    return 'Field "delayMinutes" must be a non-negative number.';
  }
  if (body.noticeHours != null && (typeof body.noticeHours !== "number" || !Number.isFinite(body.noticeHours) || body.noticeHours < 0)) {
    return 'Field "noticeHours" must be a non-negative number.';
  }
  if (body.oneWayBasicPlusFuel != null && (typeof body.oneWayBasicPlusFuel !== "number" || !Number.isFinite(body.oneWayBasicPlusFuel) || body.oneWayBasicPlusFuel < 0)) {
    return 'Field "oneWayBasicPlusFuel" must be a non-negative number.';
  }
  if (body.scheduledDeparture != null) {
    if (typeof body.scheduledDeparture !== "string" || !/(?:T|^)\d{2}:\d{2}/.test(body.scheduledDeparture.trim())) {
      return 'Field "scheduledDeparture" must be an HH:MM time or ISO timestamp.';
    }
    const m = body.scheduledDeparture.trim().match(/(?:T|^)(\d{2}):(\d{2})/);
    if (Number(m[1]) > 23 || Number(m[2]) > 59) {
      return 'Field "scheduledDeparture" has an invalid time.';
    }
  }
  for (const field of BOOL_FIELDS) {
    if (body[field] != null && typeof body[field] !== "boolean") {
      return `Field "${field}" must be a boolean.`;
    }
  }
  return null;
}

exports.handler = async (event) => {
  let body;
  try {
    const raw = event?.isBase64Encoded
      ? Buffer.from(event.body || "", "base64").toString("utf8")
      : event?.body;
    body = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return badRequest("Invalid JSON body.");
  }

  const validationError = validateFacts(body);
  if (validationError) {
    return badRequest(validationError);
  }

  const result = evaluateRights(body);
  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(result)
  };
};
