@id("D1")
permit (
  principal,
  action == Action::"D1",
  resource
)
when {
  resource.status == "delay" &&
  resource.checkedInOnTime &&
  (
    (resource.blockMinutes <= 150 && resource.delayMinutes >= 120) ||
    (resource.blockMinutes > 150 && resource.blockMinutes <= 300 && resource.delayMinutes >= 180) ||
    (resource.blockMinutes > 300 && resource.delayMinutes >= 240)
  )
};

@id("D2")
permit (
  principal,
  action == Action::"D2",
  resource
)
when {
  resource.status == "delay" &&
  resource.delayMinutes > 360
};

@id("D3")
permit (
  principal,
  action == Action::"D3",
  resource
)
when {
  resource.status == "delay" &&
  (
    resource.delayMinutes > 1440 ||
    (
      resource.delayMinutes > 360 &&
      (resource.scheduledDepartureMinutes >= 1200 || resource.scheduledDepartureMinutes <= 180)
    )
  )
};

@id("D4")
forbid (
  principal,
  action,
  resource
)
when {
  (action == Action::"D1" || action == Action::"D3") &&
  resource.causeStatus == "supported"
};

@id("C1")
permit (
  principal,
  action == Action::"C1",
  resource
)
when {
  resource.status == "cancellation" &&
  resource.noticeMinutes >= 1440
};

@id("C2")
permit (
  principal,
  action == Action::"C2",
  resource
)
when {
  resource.status == "cancellation" &&
  (resource.noticeMinutes < 1440 || resource.missedConnectionSameTicket)
};

@id("C3")
permit (
  principal,
  action == Action::"C3",
  resource
)
when {
  resource.status == "cancellation" &&
  (resource.noticeMinutes < 1440 || resource.missedConnectionSameTicket)
};

@id("C4")
permit (
  principal,
  action == Action::"C4",
  resource
)
when {
  resource.status == "cancellation" &&
  (resource.noticeMinutes < 1440 || resource.missedConnectionSameTicket) &&
  resource.atAirportWaiting
};

@id("C5")
forbid (
  principal,
  action == Action::"C3",
  resource
)
when {
  !resource.contactProvidedAtBooking
};

@id("C6")
forbid (
  principal,
  action == Action::"C3",
  resource
)
when {
  resource.causeStatus == "supported"
};

@id("V1")
permit (
  principal,
  action == Action::"V1",
  resource
)
when {
  resource.offeredVoucher
};
