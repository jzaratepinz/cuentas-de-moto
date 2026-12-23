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
  // The latest actual oil service is the anchor for both the card and its editor.
  // Never move the service's odometer/date or create a replacement expense.
  function schedule(garage, today) {
    const records = Array.isArray(garage.m) ? garage.m : [];
    const last = records.filter(r => r?.c === component && validDate(r.f) && r.f <= today && number(r.km))
      .reduce((a,b) => !a || b.f > a.f || (b.f === a.f && b.km >= a.km) ? b : a, null);
    if (!last) return null;
    const preference = garage.iv?.[component] || {};
    const interval = last.int > 0 ? last.int : preference.km || 2000;
    const months = last.mes > 0 ? last.mes : preference.mes || 0;
    return {last, interval, months};
  }
  function scheduleKey(garage, service) {
    const marker = garage.iv?.[component]?.oilSchedule;
    const last = service.last;
    return marker && marker.id === (last.id ?? null) && marker.date === last.f &&
      marker.km === last.km && number(marker.originalKm) && marker.originalKm > 0 ? marker : null;
  }
  // Calculate a replacement before changing any state. Keep the existing service
  // and linked expense IDs, and update only the active vehicle's interval defaults.
  function updateInterval(garage, today, km, months) {
    const current = schedule(garage,today);
    if (!current || !Number.isSafeInteger(km) || km <= 0 || km > Number.MAX_SAFE_INTEGER-current.last.km ||
      !Number.isSafeInteger(months) || months < 0 || months > 1200) return null;
    const {last,interval}=current;
    const settings = {...garage.iv?.[component],km,mes:months};
    const previous = scheduleKey(garage,current);
    // A new km schedule may rearm a previously delivered push. Retain the
    // original interval so returning to it keeps the legacy deduplication key.
    if (previous || (km !== interval && number(interval) && interval > 0)) {
      settings.oilSchedule=previous || {id:last.id??null,date:last.f,km:last.km,originalKm:interval};
    } else delete settings.oilSchedule;
    return {last,record:{...last,int:km,mes:months},settings};
  }
  function notificationCycleParts(garage, service) {
    const parts = [service.last.id??null,service.last.f,service.last.km];
    const marker = scheduleKey(garage,service);
    if (marker && service.interval !== marker.originalKm) parts.push(service.interval);
    return parts;
  }
  function progress(garage, journeys, vehicleCount, today) {
    const service = schedule(garage,today);
    if (!service) return null;
    const {last,interval,months}=service;
    const records = garage.m;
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
    return { last, interval, months, from, distance, current, next, left, stage: left <= 0 ? "due" : left <= Math.min(lead, interval / 2) ? "near" : null };
  }
  globalThis.MotoOilMileage = Object.freeze({ progress, schedule, updateInterval, notificationCycleParts, component, validDate });
})();
