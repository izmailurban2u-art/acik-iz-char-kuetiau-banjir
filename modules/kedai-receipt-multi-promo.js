/* Multi-promo receipt adapter. Use only after Sidi confirms the final RPC contract. */
(function(root){
 "use strict";
 const money=v=>{const n=Number(v||0);return Number.isFinite(n)?n:0;};
 async function getPromoInfo(db,order){
  const empty={codes:[],discount:0,rewards:[]};
  if(!db||!order||order.order_no==null)return empty;
  const {data:rows,error}=await db.from("promo_redemptions").select("promo_code_id,discount_amount").eq("order_no",String(order.order_no));
  if(error)throw new Error("Gagal membaca rekod promo: "+error.message);
  if(!Array.isArray(rows)||!rows.length)return empty;
  const ids=[...new Set(rows.map(x=>x.promo_code_id).filter(Boolean))];
  if(!ids.length)return empty;
  const {data:promos,error:promoError}=await db.from("promo_codes").select("id,code,promo_kind,reward_item_name,reward_choice,reward_quantity").in("id",ids);
  if(promoError)throw new Error("Gagal membaca kod promo: "+promoError.message);
  const map=new Map((promos||[]).map(x=>[x.id,x])),codes=[],rewards=[];let discount=0;
  for(const row of rows){
   const promo=map.get(row.promo_code_id);if(!promo)continue;
   const amount=money(row.discount_amount),kind=promo.promo_kind||"discount";
   codes.push({code:promo.code||"Kod promosi",kind,discount:kind==="free_item"?0:amount});
   if(kind==="free_item")rewards.push({code:promo.code||"Kod FOC",itemName:promo.reward_item_name||"Item percuma",choice:promo.reward_choice||null,quantity:Math.max(1,Number(promo.reward_quantity)||1)});
   else discount+=amount;
  }
  return {codes,discount:Number(discount.toFixed(2)),rewards};
 }
 root.AcikIzKedaiMultiPromo=Object.freeze({getPromoInfo});
})(typeof window!=="undefined"?window:globalThis);
