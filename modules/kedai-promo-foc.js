/* FOC promo payload builder. Validation only; caller owns DB writes. */
(function(root){
 "use strict";
 function buildPayload(input){
  const d=input||{},code=String(d.code||"").trim().toUpperCase();
  const minimum=Number(d.minEligibleSubtotal),quantity=Number(d.rewardQuantity);
  const item=String(d.rewardItemName||"").trim(),choice=String(d.rewardChoice||"").trim();
  const start=String(d.startsAt||""),end=String(d.endsAt||"");
  if(!/^[A-Z0-9_-]{3,30}$/.test(code))throw new Error("Kod mesti 3–30 aksara.");
  if(!Number.isFinite(minimum)||minimum<=0)throw new Error("Subtotal minimum mesti lebih daripada RM0.");
  if(!item)throw new Error("Pilih item ganjaran.");
  if(!Number.isInteger(quantity)||quantity<1||quantity>10)throw new Error("Kuantiti FOC mesti 1 hingga 10.");
  if(start&&end&&start>end)throw new Error("Tarikh tamat tidak boleh lebih awal daripada tarikh mula.");
  const date=(v,endDay)=>v?new Date(v+(endDay?"T23:59:59+08:00":"T00:00:00+08:00")).toISOString():null;
  return {code,promo_kind:"free_item",discount_type:"fixed",discount_value:0,eligible_items:[],min_same_item_qty:2,min_eligible_subtotal:minimum,reward_item_name:item,reward_choice:choice||null,reward_quantity:quantity,starts_at:date(start,false),ends_at:date(end,true),is_active:d.isActive!==false};
 }
 root.AcikIzPromoFOC=Object.freeze({buildPayload});
})(typeof window!=="undefined"?window:globalThis);
