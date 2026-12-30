// Modul Kedai Acik Iz — promo
// Fungsi asal dipindahkan sepenuhnya; globals kekal dalam app.js.

async function promoCodePage(){
  app.innerHTML=`<h2>🎟️ Kod Promosi</h2><p>Sedang mengambil senarai menu dan promosi...</p><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const [menuResult,promoResult,redemptionResult]=await Promise.all([
    db.from("menu_controls").select("item_name,item_type").eq("item_type","menu").order("item_name"),
    db.from("promo_codes").select("*").order("created_at",{ascending:false}),
    db.from("promo_redemptions").select("promo_code_id")
  ]);
  if(menuResult.error||promoResult.error||redemptionResult.error){
    const error=menuResult.error||promoResult.error||redemptionResult.error;
    app.innerHTML=`<h2>🎟️ Kod Promosi</h2><p>Gagal mengambil data: ${error.message}</p><button id="kembali">⬅ Kembali</button>`;
    document.getElementById("kembali").onclick=dashboard;return;
  }
  const menuList=menuResult.data||[],promos=promoResult.data||[],redemptions=redemptionResult.data||[],bilanganGuna={};
  redemptions.forEach(r=>{bilanganGuna[r.promo_code_id]=(bilanganGuna[r.promo_code_id]||0)+1;});
  let editId=null,focEditId=null;
  app.innerHTML=`
    <h2>🎟️ Kod Promosi</h2>
    <div class="menu" style="padding:14px;margin-bottom:16px;">
      <h3 id="tajukPromoForm">➕ Kod Diskaun</h3>
      <label>Kod diskaun</label><input id="promoCode" type="text" placeholder="Contoh: JIMAT2" style="width:100%;padding:12px;margin:7px 0 12px;text-transform:uppercase;">
      <label>Jenis diskaun</label><select id="promoType" style="width:100%;padding:12px;margin:7px 0 12px;"><option value="fixed">Potongan RM</option><option value="percent">Potongan peratus (%)</option></select>
      <label>Nilai diskaun</label><input id="promoValue" type="number" min="0.01" step="0.01" placeholder="Contoh: 2" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label>Kuantiti minimum item sama</label><input id="promoQty" type="number" min="2" step="1" value="2" style="width:100%;padding:12px;margin:7px 0 12px;">
      <h4>Menu yang layak</h4><p>Pelanggan perlu beli kuantiti minimum bagi salah satu menu dipilih.</p><div id="promoMenuList"></div>
      <label>Tarikh mula</label><input id="promoStart" type="date" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label>Tarikh tamat</label><input id="promoEnd" type="date" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label style="display:flex;gap:10px;align-items:center;padding:10px 0;"><input id="promoActive" type="checkbox" checked style="width:22px;height:22px;"><strong>Aktifkan kod diskaun</strong></label>
      <button id="simpanPromo" style="width:100%;padding:14px;margin-top:10px;">💾 Simpan Kod Diskaun</button>
      <button id="batalEditPromo" style="width:100%;padding:12px;display:none;">Batal Kemaskini</button><p id="promoStatus"></p>
    </div>
    <div class="menu" style="padding:14px;margin-bottom:16px;border:2px solid #ffd43b;">
      <h3 id="tajukFocForm">🎁 Cipta Kod FOC</h3>
      <p>Ganjaran item percuma. Pelanggan mesti belanja sekurang-kurangnya RM50 sebelum diskaun.</p>
      <label>Kod FOC</label><input id="focCode" type="text" placeholder="Contoh: FREEITEM" style="width:100%;padding:12px;margin:7px 0 12px;text-transform:uppercase;">
      <label>Item ganjaran</label><select id="focRewardItem" style="width:100%;padding:12px;margin:7px 0 12px;"></select>
      <label>Pilihan item (jika menu ada pilihan)</label><input id="focRewardChoice" type="text" placeholder="Contoh: Kerang (ikut pilihan menu)" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label>Kuantiti percuma</label><input id="focRewardQty" type="number" min="1" max="10" step="1" value="1" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label>Minimum belanja</label><input type="text" value="RM50 (sebelum diskaun)" readonly style="width:100%;padding:12px;margin:7px 0 12px;background:#eee;">
      <label>Tarikh mula</label><input id="focStart" type="date" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label>Tarikh tamat</label><input id="focEnd" type="date" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label style="display:flex;gap:10px;align-items:center;padding:10px 0;"><input id="focActive" type="checkbox" checked style="width:22px;height:22px;"><strong>Aktifkan kod FOC</strong></label>
      <button id="simpanFoc" style="width:100%;padding:14px;margin-top:10px;">🎁 Simpan Kod FOC</button>
      <button id="batalEditFoc" style="width:100%;padding:12px;display:none;">Batal Kemaskini FOC</button><p id="focStatus"></p>
    </div>
    <h3>📋 Senarai Kod Promosi</h3><div id="senaraiPromo"></div><button id="kembaliBawah">⬅ Kembali</button>`;
  document.getElementById("kembaliBawah").onclick=dashboard;
  const menuContainer=document.getElementById("promoMenuList");
  const rewardSelect=document.getElementById("focRewardItem");
  menuContainer.innerHTML="";
  rewardSelect.innerHTML="";
  menuContainer.style.cssText="display:block;color:#222;background:#fff;visibility:visible;opacity:1;";
  rewardSelect.style.cssText="display:block;width:100%;min-height:46px;padding:12px;margin:7px 0 12px;color:#222;background:#fff;border:1px solid #777;visibility:visible;opacity:1;";
  const rewardPlaceholder=document.createElement("option");
  rewardPlaceholder.value="";
  rewardPlaceholder.textContent=menuList.length?"— Pilih item ganjaran —":"Tiada menu tersedia";
  rewardPlaceholder.disabled=true;
  rewardPlaceholder.selected=true;
  rewardSelect.appendChild(rewardPlaceholder);
  if(!menuList.length){
    menuContainer.textContent="Tiada menu utama diterima daripada menu_controls. Semak sambungan dan kebenaran baca.";
    rewardSelect.disabled=true;
  }else{
    rewardSelect.disabled=false;
    const kiraMenu=document.createElement("p");
    kiraMenu.textContent=menuList.length+" menu tersedia untuk promosi:";
    kiraMenu.style.cssText="font-weight:bold;color:#222;margin:8px 0;";
    menuContainer.appendChild(kiraMenu);
    menuList.forEach(item=>{
      if(!item.item_name)return;
      const label=document.createElement("label");
      label.style.cssText="display:flex;gap:10px;align-items:center;padding:10px 8px;border-bottom:1px solid #ddd;color:#222;background:#fff;min-height:40px;";
      const checkbox=document.createElement("input");
      checkbox.type="checkbox";checkbox.className="promoMenuCheck";checkbox.value=item.item_name;
      checkbox.style.cssText="width:22px;height:22px;flex:0 0 22px;accent-color:#16803c;";
      const teks=document.createElement("span");
      teks.textContent=item.item_name;
      teks.style.cssText="display:block;color:#222;background:#fff;font-size:15px;";
      label.append(checkbox,teks);menuContainer.appendChild(label);
      const option=document.createElement("option");
      option.value=item.item_name;option.textContent=item.item_name;
      option.style.cssText="color:#222;background:#fff;";
      rewardSelect.appendChild(option);
    });
  }
  function tarikhInput(value){
    if(!value)return "";
    const d=new Date(value);if(isNaN(d.getTime()))return "";
    return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kuala_Lumpur",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
  }
  async function refreshPromos(){
    const {data,error}=await db.from("promo_codes").select("*").order("created_at",{ascending:false});
    if(error)throw error;promos.splice(0,promos.length,...(data||[]));
    const {data:uses,error:usesError}=await db.from("promo_redemptions").select("promo_code_id");
    if(usesError)throw usesError;Object.keys(bilanganGuna).forEach(k=>delete bilanganGuna[k]);
    (uses||[]).forEach(r=>{bilanganGuna[r.promo_code_id]=(bilanganGuna[r.promo_code_id]||0)+1;});
    paparSenaraiPromo();
  }
  function resetPromoForm(){
    editId=null;document.getElementById("tajukPromoForm").textContent="➕ Kod Diskaun";
    document.getElementById("promoCode").value="";document.getElementById("promoType").value="fixed";
    document.getElementById("promoValue").value="";document.getElementById("promoQty").value=2;
    document.getElementById("promoStart").value="";document.getElementById("promoEnd").value="";
    document.getElementById("promoActive").checked=true;document.querySelectorAll(".promoMenuCheck").forEach(c=>c.checked=false);
    document.getElementById("simpanPromo").textContent="💾 Simpan Kod Diskaun";document.getElementById("batalEditPromo").style.display="none";
    document.getElementById("promoStatus").textContent="";
  }
  function pilihPromo(promo){
    if(promo.promo_kind==="free_item"){pilihFocPromo(promo);return;}
    editId=promo.id;document.getElementById("tajukPromoForm").textContent="✏️ Kemaskini Kod Diskaun";
    document.getElementById("promoCode").value=promo.code||"";document.getElementById("promoType").value=promo.discount_type||"fixed";
    document.getElementById("promoValue").value=promo.discount_value;document.getElementById("promoQty").value=promo.min_same_item_qty||2;
    document.getElementById("promoStart").value=tarikhInput(promo.starts_at);document.getElementById("promoEnd").value=tarikhInput(promo.ends_at);
    document.getElementById("promoActive").checked=Boolean(promo.is_active);
    const layak=Array.isArray(promo.eligible_items)?promo.eligible_items:[];
    document.querySelectorAll(".promoMenuCheck").forEach(c=>{c.checked=layak.includes(c.value);});
    document.getElementById("simpanPromo").textContent="💾 Kemaskini Kod Diskaun";
    document.getElementById("batalEditPromo").style.display="block";document.getElementById("promoStatus").textContent="";
    window.scrollTo({top:0,behavior:"smooth"});
  }
  function resetFocForm(){
    focEditId=null;document.getElementById("tajukFocForm").textContent="🎁 Cipta Kod FOC";
    document.getElementById("focCode").value="";document.getElementById("focRewardItem").selectedIndex=0;
    document.getElementById("focRewardChoice").value="";document.getElementById("focRewardQty").value=1;
    document.getElementById("focStart").value="";document.getElementById("focEnd").value="";
    document.getElementById("focActive").checked=true;document.getElementById("simpanFoc").textContent="🎁 Simpan Kod FOC";
    document.getElementById("batalEditFoc").style.display="none";document.getElementById("focStatus").textContent="";
  }
  function pilihFocPromo(promo){
    focEditId=promo.id;document.getElementById("tajukFocForm").textContent="✏️ Kemaskini Kod FOC";
    document.getElementById("focCode").value=promo.code||"";document.getElementById("focRewardItem").value=promo.reward_item_name||"";
    document.getElementById("focRewardChoice").value=promo.reward_choice||"";document.getElementById("focRewardQty").value=promo.reward_quantity||1;
    document.getElementById("focStart").value=tarikhInput(promo.starts_at);document.getElementById("focEnd").value=tarikhInput(promo.ends_at);
    document.getElementById("focActive").checked=Boolean(promo.is_active);
    document.getElementById("simpanFoc").textContent="💾 Kemaskini Kod FOC";document.getElementById("batalEditFoc").style.display="block";
    document.getElementById("focStatus").textContent="";window.scrollTo({top:0,behavior:"smooth"});
  }
  function paparSenaraiPromo(){
    const senarai=document.getElementById("senaraiPromo");senarai.innerHTML="";
    if(!promos.length){senarai.textContent="Belum ada kod promosi.";return;}
    promos.forEach(promo=>{
      const kad=document.createElement("div");kad.className="menu";kad.style.cssText="padding:14px;margin-bottom:12px;";
      const tajuk=document.createElement("h3");tajuk.textContent=promo.code;
      const butiran=document.createElement("p");butiran.style.whiteSpace="pre-wrap";
      if(promo.promo_kind==="free_item"){
        butiran.textContent="Jenis: FOC (ITEM PERCUMA)\nGanjaran: "+promo.reward_item_name+(promo.reward_choice?" ("+promo.reward_choice+")":"")+" × "+promo.reward_quantity+
          "\nMinimum belanja: RM"+duit(promo.min_eligible_subtotal||50)+" sebelum diskaun"+
          "\nMula: "+(promo.starts_at?formatTarikh(promo.starts_at):"Tiada had")+
          "\nTamat: "+(promo.ends_at?formatTarikh(promo.ends_at):"Tiada had")+
          "\nPenggunaan: "+(bilanganGuna[promo.id]||0)+"\nStatus: "+(promo.is_active?"ON":"OFF");
      }else{
        const jenis=promo.discount_type==="percent"?duit(promo.discount_value)+"%":"RM"+duit(promo.discount_value);
        const layak=Array.isArray(promo.eligible_items)?promo.eligible_items.join(", "):"-";
        butiran.textContent="Jenis: Diskaun "+jenis+"\nMinimum item sama: "+promo.min_same_item_qty+"\nMenu layak: "+layak+
          "\nMula: "+(promo.starts_at?formatTarikh(promo.starts_at):"Tiada had")+
          "\nTamat: "+(promo.ends_at?formatTarikh(promo.ends_at):"Tiada had")+
          "\nPenggunaan: "+(bilanganGuna[promo.id]||0)+"\nStatus: "+(promo.is_active?"ON":"OFF");
      }
      const edit=document.createElement("button");edit.textContent="✏️ Edit";edit.style.cssText="width:48%;padding:11px;margin:4px 1%;";edit.onclick=()=>pilihPromo(promo);
      const toggle=document.createElement("button");toggle.textContent=promo.is_active?"OFF":"ON";toggle.style.cssText="width:48%;padding:11px;margin:4px 1%;";
      toggle.style.background=promo.is_active?"#b42318":"#16803c";toggle.style.color="white";
      toggle.onclick=async()=>{
        toggle.disabled=true;toggle.textContent="...";
        const statusBaru=!promo.is_active;
        const {data,error}=await db.from("promo_codes").update({is_active:statusBaru}).eq("id",promo.id).select("id,is_active");
        if(error||!data?.length){alert("Gagal mengubah status: "+(error?.message||"Tiada rekod dikemas kini."));toggle.disabled=false;toggle.textContent=promo.is_active?"OFF":"ON";return;}
        promo.is_active=statusBaru;paparSenaraiPromo();
      };
      kad.append(tajuk,butiran,edit,toggle);senarai.appendChild(kad);
    });
  }
  document.getElementById("batalEditPromo").onclick=resetPromoForm;
  document.getElementById("batalEditFoc").onclick=resetFocForm;
  document.getElementById("simpanPromo").onclick=async()=>{
    const status=document.getElementById("promoStatus"),butang=document.getElementById("simpanPromo");
    const code=document.getElementById("promoCode").value.trim().toUpperCase(),type=document.getElementById("promoType").value;
    const value=Number(document.getElementById("promoValue").value),qty=Number(document.getElementById("promoQty").value);
    const start=document.getElementById("promoStart").value,end=document.getElementById("promoEnd").value,active=document.getElementById("promoActive").checked;
    const eligible=Array.from(document.querySelectorAll(".promoMenuCheck:checked")).map(c=>c.value);
    if(!/^[A-Z0-9_-]{3,30}$/.test(code)){status.textContent="Kod mesti 3–30 aksara. Guna huruf, nombor, - atau _ sahaja.";return;}
    if(!Number.isFinite(value)||value<=0){status.textContent="Masukkan nilai diskaun yang sah.";return;}
    if(type==="percent"&&value>100){status.textContent="Diskaun peratus tidak boleh melebihi 100%.";return;}
    if(!Number.isInteger(qty)||qty<2){status.textContent="Kuantiti minimum mesti 2 atau lebih.";return;}
    if(!eligible.length){status.textContent="Pilih sekurang-kurangnya satu menu yang layak.";return;}
    if(start&&end&&start>end){status.textContent="Tarikh tamat tidak boleh lebih awal daripada tarikh mula.";return;}
    const payload={code,discount_type:type,discount_value:value,eligible_items:eligible,min_same_item_qty:qty,
      starts_at:start?new Date(start+"T00:00:00+08:00").toISOString():null,
      ends_at:end?new Date(end+"T23:59:59+08:00").toISOString():null,is_active:active,promo_kind:"discount",min_eligible_subtotal:null,
      reward_item_name:null,reward_choice:null,reward_quantity:1};
    butang.disabled=true;butang.textContent="Sedang menyimpan...";status.textContent="";
    const result=editId?await db.from("promo_codes").update(payload).eq("id",editId):await db.from("promo_codes").insert(payload);
    if(result.error){status.textContent="Gagal menyimpan: "+result.error.message;butang.disabled=false;butang.textContent=editId?"💾 Kemaskini Kod Diskaun":"💾 Simpan Kod Diskaun";return;}
    butang.disabled=false;resetPromoForm();status.textContent="✓ Kod diskaun berjaya disimpan.";
    try{await refreshPromos();}catch(error){status.textContent="Kod disimpan, tetapi senarai gagal dikemas kini: "+error.message;}
  };
  document.getElementById("simpanFoc").onclick=async()=>{
    const status=document.getElementById("focStatus"),butang=document.getElementById("simpanFoc");
    const code=document.getElementById("focCode").value.trim().toUpperCase(),reward=document.getElementById("focRewardItem").value;
    const choice=document.getElementById("focRewardChoice").value.trim(),qty=Number(document.getElementById("focRewardQty").value);
    const start=document.getElementById("focStart").value,end=document.getElementById("focEnd").value,active=document.getElementById("focActive").checked;
    if(!/^[A-Z0-9_-]{3,30}$/.test(code)){status.textContent="Kod FOC mesti 3–30 aksara.";return;}
    if(!reward){status.textContent="Pilih item ganjaran.";return;}
    if(!Number.isInteger(qty)||qty<1||qty>10){status.textContent="Kuantiti ganjaran mesti antara 1 hingga 10.";return;}
    if(start&&end&&start>end){status.textContent="Tarikh tamat tidak boleh lebih awal daripada tarikh mula.";return;}
    const payload={code,promo_kind:"free_item",discount_type:"fixed",discount_value:0,eligible_items:[],min_same_item_qty:2,
      min_eligible_subtotal:50,reward_item_name:reward,reward_choice:choice||null,reward_quantity:qty,
      starts_at:start?new Date(start+"T00:00:00+08:00").toISOString():null,
      ends_at:end?new Date(end+"T23:59:59+08:00").toISOString():null,is_active:active};
    butang.disabled=true;butang.textContent="Sedang menyimpan...";status.textContent="";
    const result=focEditId?await db.from("promo_codes").update(payload).eq("id",focEditId):await db.from("promo_codes").insert(payload);
    if(result.error){status.textContent="Gagal menyimpan FOC: "+result.error.message;butang.disabled=false;butang.textContent=focEditId?"💾 Kemaskini Kod FOC":"🎁 Simpan Kod FOC";return;}
    butang.disabled=false;resetFocForm();status.textContent="✓ Kod FOC berjaya disimpan.";
    try{await refreshPromos();}catch(error){status.textContent="FOC disimpan, tetapi senarai gagal dikemas kini: "+error.message;}
  };
  paparSenaraiPromo();
}
