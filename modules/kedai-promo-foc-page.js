/* Separate FOC manager UI. Not wired into dashboard until integration. */
(function(root){
 "use strict";
 async function render({app,db,dashboard}={}){
  if(!app||!db||typeof dashboard!=="function")throw new Error("FOC page perlukan app, db dan dashboard.");
  app.innerHTML="<h2>🎁 Kod FOC</h2><p>Sedang mengambil data...</p>";
  const [menus,promos]=await Promise.all([
   db.from("menu_controls").select("item_name,item_type").in("item_type",["menu","addon"]).order("item_name"),
   db.from("promo_codes").select("*").eq("promo_kind","free_item").order("created_at",{ascending:false})
  ]);
  if(menus.error||promos.error){app.textContent="Gagal mengambil data FOC: "+(menus.error||promos.error).message;return;}
  const list=menus.data||[],rows=promos.data||[];
  app.innerHTML='<h2>🎁 Kod FOC</h2><section class="menu" style="padding:14px"><label>Kod</label><input id="focCode" maxlength="30" style="width:100%;padding:10px"><label>Subtotal minimum (RM)</label><input id="focMin" type="number" min="0.01" step="0.01" style="width:100%;padding:10px"><label>Item ganjaran</label><select id="focItem" style="width:100%;padding:10px"></select><label>Pilihan (jika perlu)</label><input id="focChoice" style="width:100%;padding:10px"><label>Kuantiti</label><input id="focQty" type="number" min="1" max="10" value="1" style="width:100%;padding:10px"><label>Mula</label><input id="focStart" type="date"><label>Tamat</label><input id="focEnd" type="date"><p><label><input id="focActive" type="checkbox" checked> Aktif</label></p><button id="focSave">Simpan FOC</button><button id="focCancel" hidden>Batal edit</button><p id="focStatus"></p></section><h3>Senarai FOC</h3><div id="focList"></div><button id="focBack">Kembali</button>';
  const $=id=>app.querySelector("#"+id),select=$("focItem");
  select.add(new Option("Pilih item",""));
  list.filter(x=>x.item_name).forEach(x=>select.add(new Option(x.item_name,x.item_name)));
  let editId=null;
  const dateInput=v=>{if(!v)return"";const d=new Date(v);return Number.isNaN(d.getTime())?"":new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kuala_Lumpur",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);};
  function reset(){editId=null;$("focCode").value="";$("focMin").value="";$("focItem").value="";$("focChoice").value="";$("focQty").value="1";$("focStart").value="";$("focEnd").value="";$("focActive").checked=true;$("focSave").textContent="Simpan FOC";$("focCancel").hidden=true;$("focStatus").textContent="";}
  function draw(){
   const box=$("focList");box.replaceChildren();
   if(!rows.length){box.textContent="Belum ada kod FOC.";return;}
   rows.forEach(p=>{
    const card=document.createElement("section");card.className="menu";card.style.padding="12px";
    const info=document.createElement("p");info.textContent=p.code+" | RM"+Number(p.min_eligible_subtotal||0).toFixed(2)+" | "+(p.reward_item_name||"-")+" × "+(p.reward_quantity||1)+" | "+(p.is_active?"ON":"OFF");
    const edit=document.createElement("button");edit.textContent="Edit";edit.onclick=()=>{editId=p.id;$("focCode").value=p.code;$("focMin").value=p.min_eligible_subtotal;$("focItem").value=p.reward_item_name||"";$("focChoice").value=p.reward_choice||"";$("focQty").value=p.reward_quantity||1;$("focStart").value=dateInput(p.starts_at);$("focEnd").value=dateInput(p.ends_at);$("focActive").checked=!!p.is_active;$("focSave").textContent="Kemaskini FOC";$("focCancel").hidden=false;};
    const toggle=document.createElement("button");toggle.textContent=p.is_active?"OFF":"ON";toggle.onclick=async()=>{toggle.disabled=true;const {error}=await db.from("promo_codes").update({is_active:!p.is_active}).eq("id",p.id);if(error){alert(error.message);toggle.disabled=false;return;}p.is_active=!p.is_active;draw();};
    card.append(info,edit,toggle);box.append(card);
   });
  }
  $("focSave").onclick=async()=>{
   const status=$("focStatus"),builder=root.AcikIzPromoFOC;
   try{
    if(!builder)throw new Error("Muatkan kedai-promo-foc.js dahulu.");
    const payload=builder.buildPayload({code:$("focCode").value,minEligibleSubtotal:$("focMin").value,rewardItemName:$("focItem").value,rewardChoice:$("focChoice").value,rewardQuantity:$("focQty").value,startsAt:$("focStart").value,endsAt:$("focEnd").value,isActive:$("focActive").checked});
    const result=editId?await db.from("promo_codes").update(payload).eq("id",editId):await db.from("promo_codes").insert(payload);
    if(result.error)throw new Error(result.error.message);
    status.textContent="Kod FOC berjaya disimpan.";
    const refreshed=await db.from("promo_codes").select("*").eq("promo_kind","free_item").order("created_at",{ascending:false});
    if(refreshed.error)throw new Error(refreshed.error.message);
    rows.splice(0,rows.length,...(refreshed.data||[]));reset();draw();
   }catch(e){status.textContent="Gagal: "+e.message;}
  };
  $("focCancel").onclick=reset;$("focBack").onclick=dashboard;draw();
 }
 root.AcikIzPromoFOCPage=Object.freeze({render});
})(typeof window!=="undefined"?window:globalThis);
