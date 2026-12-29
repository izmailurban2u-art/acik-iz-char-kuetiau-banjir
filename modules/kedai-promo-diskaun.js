/* Discount promo payload builder. Validation only; caller owns DB writes. */
(function(root){
 "use strict";
 function buildPayload(input){
  const d=input||{},code=String(d.code||"").trim().toUpperCase();
  const type=d.discountType==="percent"?"percent":"fixed";
  const value=Number(d.discountValue),qty=Number(d.minSameItemQty);
  const eligible=Array.isArray(d.eligibleItems)?d.eligibleItems.map(x=>String(x).trim()).filter(Boolean):[];
  const start=String(d.startsAt||""),end=String(d.endsAt||"");
  if(!/^[A-Z0-9_-]{3,30}$/.test(code))throw new Error("Kod mesti 3–30 aksara.");
  if(!Number.isFinite(value)||value<=0||(type==="percent"&&value>100))throw new Error("Nilai diskaun tidak sah.");
  if(!Number.isInteger(qty)||qty<2)throw new Error("Kuantiti minimum mesti 2 atau lebih.");
  if(!eligible.length)throw new Error("Pilih sekurang-kurangnya satu menu layak.");
  if(start&&end&&start>end)throw new Error("Tarikh tamat tidak boleh lebih awal daripada tarikh mula.");
  const date=(v,endDay)=>v?new Date(v+(endDay?"T23:59:59+08:00":"T00:00:00+08:00")).toISOString():null;
  return {code,promo_kind:"discount",discount_type:type,discount_value:value,eligible_items:eligible,min_same_item_qty:qty,min_eligible_subtotal:null,reward_item_name:null,reward_choice:null,reward_quantity:1,starts_at:date(start,false),ends_at:date(end,true),is_active:d.isActive!==false};
 }
 root.AcikIzPromoDiskaun=Object.freeze({buildPayload});
})(typeof window!=="undefined"?window:globalThis);
