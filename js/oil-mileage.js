/* The same calculation runs in the browser and in the reminder function. */
(() => {
  const component = "Aceite de motor";
  const lead = 300;
  const number = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER;
  function validDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const ms = Date.parse(value + "T00:00:00Z");
    return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value;
  }
  function progress(garage, journeys, vehicleCount, today) {
    const records = Array.isArray(garage.m) ? garage.m : [];
    const last = records.filter(r => r?.c === component && validDate(r.f) && r.f <= today && number(r.km))
      .reduce((a,b) => !a || b.f > a.f || (b.f === a.f && b.km >= a.km) ? b : a, null);
    if (!last) return null;
    const interval = last.int > 0 ? last.int : garage.iv?.[component]?.km || 2000;
    if (!number(interval) || !interval || last.km + interval > Number.MAX_SAFE_INTEGER) return null;
    let from = last.f, base = last.km;
    const reading = garage.mo?.oilOdometer;
    if (validDate(reading?.date) && reading.date >= from && reading.date <= today && number(reading.km) && reading.km >= base) {
      from = reading.date;
      base = reading.km;
    }
    // Later services are also real odometer readings. Do not add trips already included in them.
    for (const r of records) {
      if (!validDate(r?.f) || r.f < from || r.f > today || !number(r.km) || r.km < base) continue;
      from = r.f;
      base = r.km;
    }
    let distance = 0;
    for (const [date, row] of Object.entries(journeys || {})) {
      if (!validDate(date) || date <= from || date > today || !number(row?.km)) continue;
      if (row.vehicleId ? row.vehicleId !== garage.id : vehicleCount !== 1) continue;
      distance += row.km;
    }
    const current = Math.max(base + distance, number(garage.mo?.km) ? garage.mo.km : 0);
    if (!number(current)) return null;
    const next = last.km + interval;
    const left = Math.round((next - current) * 100) / 100;
    return { last, from, distance, current, next, left, stage: left <= 0 ? "due" : left <= Math.min(lead, interval / 2) ? "near" : null };
  }
  globalThis.MotoOilMileage = Object.freeze({ progress, component, validDate });
})();
