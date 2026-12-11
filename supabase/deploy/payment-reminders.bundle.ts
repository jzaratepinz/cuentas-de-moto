// supabase/functions/payment-reminders/dispatch.ts
import webPush from "npm:web-push@3.6.7";
import { timingSafeEqual } from "node:crypto";

// js/oil-mileage.js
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
    const last = records.filter((r) => r?.c === component && validDate(r.f) && r.f <= today && number(r.km)).reduce((a, b) => !a || b.f > a.f || b.f === a.f && b.km >= a.km ? b : a, null);
    if (!last) return null;
    const interval = last.int > 0 ? last.int : garage.iv?.[component]?.km || 2e3;
    if (!number(interval) || !interval || last.km + interval > Number.MAX_SAFE_INTEGER) return null;
    let from = last.f, base = last.km;
    const reading = garage.mo?.oilOdometer;
    if (validDate(reading?.date) && reading.date >= from && reading.date <= today && number(reading.km) && reading.km >= base) {
      from = reading.date;
      base = reading.km;
    }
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

// supabase/functions/payment-reminders/oil-dispatch.mjs
import { createHash } from "node:crypto";

// supabase/functions/payment-reminders/rules.mjs
var zone = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Bogota",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23"
});
function bogotaClock(now) {
  const fields = Object.fromEntries(zone.formatToParts(now).map(({ type, value }) => [type, value]));
  return { today: fields.year + "-" + fields.month + "-" + fields.day, hour: Number(fields.hour) };
}
var day = (ms) => new Date(ms).toISOString().slice(0, 10);
var plus = (date, n) => day(Date.parse(date + "T00:00:00Z") + n * 864e5);
var list = (value) => Array.isArray(value) ? value.filter((item) => item && typeof item === "object") : [];
var obj = (value) => value && typeof value === "object" && !Array.isArray(value) ? value : {};
var entry = (map, key) => Object.hasOwn(map, key) ? map[key] : void 0;
function dueInTwoDays(raw, today) {
  const b = obj(raw), due = plus(today, 2), month = due.slice(0, 7);
  const [year, mon] = month.split("-").map(Number), last = new Date(Date.UTC(year, mon, 0)).getUTCDate();
  const days = obj(b.payDays), starts = obj(b.payStarts), categories = obj(b.cat);
  const history = list(b.payRuleHistory), paid = list(b.paidOutside), expenses = list(b.e);
  const marks = /* @__PURE__ */ new Map(), links = /* @__PURE__ */ new Map(), historyByName = /* @__PURE__ */ new Map();
  for (const row of paid) {
    if (row.month === month && !marks.has(row.name)) marks.set(row.name, row);
    if (row.expenseId != null) links.set(Number(row.expenseId), { name: row.name, month: row.month });
  }
  for (const rule of history)
    if (rule.from <= month && month < rule.until && !historyByName.has(rule.name)) historyByName.set(rule.name, rule);
  const expenseByName = /* @__PURE__ */ new Map();
  for (const row of expenses) {
    if (typeof row.f !== "string" || row.f > today) continue;
    const link = links.get(Number(row.id));
    if ((row.paymentMonth || (link?.name === row.c ? link.month : null) || row.f.slice(0, 7)) !== month) continue;
    const state = expenseByName.get(row.c) || { spent: 0, linked: false };
    state.spent += Number(row.v) || 0;
    const paidRecord = marks.get(row.c);
    if (paidRecord?.expenseId != null && Number(paidRecord.expenseId) === Number(row.id)) state.linked = true;
    expenseByName.set(row.c, state);
  }
  const result = [];
  for (const name of /* @__PURE__ */ new Set([...Object.keys(days), ...historyByName.keys(), ...marks.keys()])) {
    if (typeof name !== "string" || !name.trim()) continue;
    const rule = historyByName.get(name) || (month >= (entry(starts, name) || today.slice(0, 7)) ? { day: entry(days, name), budget: entry(categories, name) } : null);
    const mark = marks.get(name), date = mark?.dueDate;
    if (date ? date !== due : rule?.day ? !Number.isInteger(Number(rule.day)) || Number(rule.day) < 1 || Number(rule.day) > 31 || Math.min(Number(rule.day), last) !== Number(due.slice(-2)) : !mark || due !== month + "-01") continue;
    const budget = Number(mark?.budget ?? rule?.budget ?? entry(categories, name)) || 0;
    const state = expenseByName.get(name) || { spent: 0, linked: false };
    if (mark && (mark.expenseId == null || state.linked && state.spent >= budget)) continue;
    if (budget > 0 && state.spent >= budget) continue;
    const amount = Math.max(0, budget - state.spent);
    result.push({ name, due, amount: Number.isFinite(amount) ? amount : 0 });
  }
  return result;
}
var pesos = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
function alertText(payments, showAmount) {
  const count = payments.length;
  const base = count === 1 ? "Tienes un pago que vence en dos d\xEDas." : `Tienes ${count} pagos que vencen en dos d\xEDas.`;
  const total = payments.reduce((sum, row) => sum + row.amount, 0);
  return showAmount && Number.isFinite(total) && total > 0 ? `${base} Saldo pendiente: ${pesos.format(total)} COP.` : base;
}
function appleSubscription(sub) {
  try {
    if (typeof sub?.endpoint !== "string" || sub.endpoint.length > 2048) return false;
    const url = new URL(sub.endpoint);
    return url.protocol === "https:" && /^[a-z0-9-]+\.push\.apple\.com$/.test(url.hostname) && !url.port && !url.username && !url.password && !url.hash && url.pathname !== "/" && /^B[A-Za-z0-9_-]{86}$/.test(sub.keys?.p256dh || "") && /^[A-Za-z0-9_-]{22}$/.test(sub.keys?.auth || "");
  } catch {
    return false;
  }
}

// supabase/functions/payment-reminders/oil-dispatch.mjs
async function dispatchOil({ rpc, rest, send, today }) {
  const oil = globalThis.MotoOilMileage;
  const counts = { submitted: 0, expired: 0, failed: 0 };
  let cursor = null;
  do {
    const accounts = await rpc("moto_oil_targets", { p_after: cursor });
    for (const row of accounts) {
      if (!appleSubscription(row.subscription) || !Array.isArray(row.garage)) continue;
      const endpoint = row.subscription.endpoint;
      for (const garage of row.garage) {
        if (typeof garage?.id !== "string" || !garage.id || garage.id.length > 128) continue;
        const item = oil.progress(garage, row.journeys, row.garage.length, today);
        if (!item?.stage) continue;
        const cycle = createHash("sha256").update(JSON.stringify([item.last.id ?? null, item.last.f, item.last.km])).digest("hex");
        const stage = item.stage;
        if (!await rpc("moto_oil_claim", {
          p_user: row.user_id,
          p_version: row.version,
          p_endpoint: endpoint,
          p_vehicle: garage.id,
          p_cycle: cycle,
          p_stage: stage
        })) continue;
        let outcome = "submitted";
        try {
          await send(row.subscription, { kind: "oil", body: stage === "near" ? "Se acerca el cambio de aceite de tu moto." : "Ya toca el cambio de aceite de tu moto." });
        } catch (error) {
          outcome = [404, 410].includes(error?.statusCode) ? "expired" : "failed";
        }
        counts[outcome]++;
        const vehicle = encodeURIComponent(JSON.stringify(garage.id));
        await rest("moto_oil_push_runs?user_id=eq." + row.user_id + "&vehicle_id=eq." + vehicle + "&cycle=eq." + cycle + "&stage=eq." + stage, "PATCH", { outcome });
        if (outcome === "expired") {
          await rest("moto_payment_push?user_id=eq." + row.user_id + "&subscription->>endpoint=eq." + encodeURIComponent(endpoint), "DELETE");
          break;
        }
      }
    }
    cursor = accounts.length === 100 ? accounts.at(-1).user_id : null;
  } while (cursor);
  return counts;
}

// supabase/functions/payment-reminders/dispatch.ts
var env = (key) => Deno.env.get(key) || "";
var json = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
var same = (left, right) => {
  const enc = new TextEncoder(), a = enc.encode(left), b = enc.encode(right);
  return a.length === b.length && timingSafeEqual(a, b);
};
async function handle(req) {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const secret = env("MOTO_CRON_SECRET");
  if (secret.length < 32 || !same(req.headers.get("x-moto-cron") || "", secret)) return json({ error: "unauthorized" }, 401);
  const { today, hour } = bogotaClock(/* @__PURE__ */ new Date());
  const probe = new URL(req.url).searchParams.get("check") === "config";
  if (!probe && (hour < 8 || hour >= 12)) return json({ skipped: "outside-reminder-window" });
  const base = env("SUPABASE_URL"), backendKey = env("SUPABASE_SERVICE_ROLE_KEY");
  const subject = env("MOTO_VAPID_SUBJECT"), publicKey = env("MOTO_VAPID_PUBLIC"), privateKey = env("MOTO_VAPID_PRIVATE");
  if (!base || !backendKey || !subject || !publicKey || !privateKey) return json({ error: "config" }, 503);
  try {
    webPush.setVapidDetails(subject, publicKey, privateKey);
  } catch {
    return json({ error: "config" }, 503);
  }
  const rest = async (path, method, body) => {
    const response = await fetch(base + "/rest/v1/" + path, {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(8e3),
      headers: { apikey: backendKey, Authorization: "Bearer " + backendKey, "Content-Type": "application/json" },
      body: body === void 0 ? void 0 : JSON.stringify(body)
    });
    if (!response.ok) throw new Error("db");
    return response;
  };
  const rpc = async (name, args) => (await rest("rpc/" + name, "POST", args)).json();
  if (probe) {
    try {
      await rest("moto_payment_push?select=user_id,oil_enabled&limit=0", "GET");
      await rest("moto_oil_push_runs?select=user_id&limit=0", "GET");
      const apple = await fetch("https://web.push.apple.com/", { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(6e3) });
      return json({ configured: true, schema: true, appleStatus: apple.status });
    } catch {
      return json({ error: "configuration-check-failed" }, 503);
    }
  }
  const counts = { submitted: 0, expired: 0, failed: 0 };
  let cursor = null;
  try {
    do {
      const rows = await rpc("moto_payment_targets", { p_date: today, p_after: cursor });
      if (!rows.length) break;
      for (const row of rows) {
        if (!appleSubscription(row.subscription)) continue;
        const payments = dueInTwoDays(row.budget, today);
        if (!payments.length) continue;
        const endpoint = row.subscription.endpoint;
        const claimed = await rpc("moto_payment_claim", {
          p_user: row.user_id,
          p_date: today,
          p_version: row.version,
          p_endpoint: endpoint,
          p_show_amount: row.show_amount
        });
        if (!claimed) continue;
        let outcome = "submitted";
        try {
          await webPush.sendNotification(
            row.subscription,
            JSON.stringify({ kind: "payments", body: alertText(payments, row.show_amount) }),
            { vapidDetails: { subject, publicKey, privateKey }, TTL: 3600, timeout: 7e3, topic: "moto-" + today }
          );
        } catch (e) {
          const code = e?.statusCode;
          outcome = code === 404 || code === 410 ? "expired" : "failed";
        }
        counts[outcome]++;
        await rest("moto_payment_push_runs?user_id=eq." + row.user_id + "&reminder_on=eq." + today, "PATCH", { outcome });
        if (outcome === "expired")
          await rest("moto_payment_push?user_id=eq." + row.user_id + "&subscription->>endpoint=eq." + encodeURIComponent(endpoint), "DELETE");
      }
      cursor = rows.length === 100 ? rows.at(-1).user_id : null;
    } while (cursor);
    const oil = await dispatchOil({ rpc, rest, today, send: (subscription, payload) => webPush.sendNotification(subscription, JSON.stringify(payload), { TTL: 3600, timeout: 7e3 }) });
    return json({ ...counts, oil });
  } catch {
    return json({ error: "dispatch-incomplete", ...counts }, 503);
  }
}

// supabase/functions/payment-reminders/index.ts
Deno.serve(handle);
