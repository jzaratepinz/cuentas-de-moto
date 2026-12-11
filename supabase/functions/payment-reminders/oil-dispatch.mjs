import "../../../js/oil-mileage.js";
import { createHash } from "node:crypto";
import { appleSubscription } from "./rules.mjs";

export async function dispatchOil({ rpc, rest, send, today }) {
  const oil = globalThis.MotoOilMileage;
  const counts = {submitted:0,expired:0,failed:0};
  let cursor = null;
  do {
    const accounts = await rpc("moto_oil_targets", {p_after:cursor});
    for (const row of accounts) {
      if (!appleSubscription(row.subscription) || !Array.isArray(row.garage)) continue;
      const endpoint = row.subscription.endpoint;
      for (const garage of row.garage) {
        if (typeof garage?.id !== "string" || !garage.id || garage.id.length > 128) continue;
        const item = oil.progress(garage,row.journeys,row.garage.length,today);
        if (!item?.stage) continue;
        const cycle = createHash("sha256").update(JSON.stringify([item.last.id??null,item.last.f,item.last.km])).digest("hex");
        const stage = item.stage;
        if (!await rpc("moto_oil_claim", {p_user:row.user_id,p_version:row.version,p_endpoint:endpoint,
          p_vehicle:garage.id,p_cycle:cycle,p_stage:stage})) continue;
        let outcome = "submitted";
        try {
          await send(row.subscription,{kind:"oil",body:stage==="near"?"Se acerca el cambio de aceite de tu moto.":"Ya toca el cambio de aceite de tu moto."});
        } catch (error) {
          outcome = [404,410].includes(error?.statusCode) ? "expired" : "failed";
        }
        counts[outcome]++;
        const vehicle = encodeURIComponent(JSON.stringify(garage.id));
        await rest("moto_oil_push_runs?user_id=eq."+row.user_id+"&vehicle_id=eq."+vehicle+"&cycle=eq."+cycle+"&stage=eq."+stage,"PATCH",{outcome});
        if (outcome === "expired") {
          await rest("moto_payment_push?user_id=eq."+row.user_id+"&subscription->>endpoint=eq."+encodeURIComponent(endpoint),"DELETE");
          break;
        }
      }
    }
    cursor = accounts.length===100 ? accounts.at(-1).user_id : null;
  } while (cursor);
  return counts;
}
