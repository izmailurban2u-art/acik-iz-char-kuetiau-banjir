// MODUL KOD DISKAUN
async function promoCodePage(){
  app.innerHTML=`<h2>🎟️ Kod Diskaun</h2><p>Sedang mengambil senarai menu dan promosi...</p><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const [menuResult,promoResult,redemptionResult]=await Promise.all([
    db.from("menu_controls").select("item_name,item_type").eq("item_type","menu").order("item_name"),
    db.from("promo_codes").select("*").order("created_at",{ascending:false}),
    db.from("promo_redemptions").select("promo_code_id")
  ]);
  if(menuResult.error||promoResult.error||redemptionResult.error){
    const error=menuResult.error||promoResult.error||redemptionResult.error;
    app.innerHTML=`<h2>🎟️ Kod Diskaun</h2><p>Gagal mengambil data: ${error.message}</p><p>Jika mesej menyebut permission atau RLS, tetapan akses Supabase perlu diperiksa.</p><button id="kembali">⬅ Kembali</button>`;
    document.getElementById("kembali").onclick=dashboard;
    return;
  }
  const menuList=menuResult.data||[],promos=promoResult.data||[],redemptions=redemptionResult.data||[],bilanganGuna={};
  redemptions.forEach(r=>{bilanganGuna[r.promo_code_id]=(bilanganGuna[r.promo_code_id]||0)+1;});
  let editId=null;
  app.innerHTML=`
    <h2>🎟️ Kod Diskaun</h2><p>Cipta kod promosi untuk pelanggan ORDER.</p>
    <div class="menu" style="padding:14px;margin-bottom:18px;">
      <h3 id="tajukPromoForm">➕ Cipta Kod Baharu</h3><label>Kod promosi</label>
      <input id="promoCode" type="text" placeholder="Contoh: JIMAT2" style="width:100%;padding:12px;margin:7px 0 12px;text-transform:uppercase;">
      <label>Jenis diskaun</label><select id="promoType" style="width:100%;padding:12px;margin:7px 0 12px;"><option value="fixed">Potongan RM</option><option value="percent">Potongan peratus (%)</option></select>
      <label>Nilai diskaun</label><input id="promoValue" type="number" min="0.01" step="0.01" placeholder="Contoh: 2" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label>Kuantiti minimum item yang sama</label><input id="promoQty" type="number" min="2" step="1" value="2" style="width:100%;padding:12px;margin:7px 0 12px;">
      <h3>Menu yang layak</h3><p>Pelanggan perlu beli kuantiti minimum bagi salah satu menu yang dipilih.</p><div id="promoMenuList"></div>
      <label>Tarikh mula</label><input id="promoStart" type="date" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label>Tarikh tamat</label><input id="promoEnd" type="date" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label style="display:flex;gap:10px;align-items:center;padding:10px 0;"><input id="promoActive" type="checkbox" checked style="width:22px;height:22px;"><strong>Aktifkan kod promosi</strong></label>
      <button id="simpanPromo" style="width:100%;padding:14px;margin-top:10px;">💾 Simpan Kod Diskaun</button>
      <button id="batalEditPromo" style="width:100%;padding:12px;display:none;">Batal Kemaskini</button><p id="promoStatus"></p>
    </div><h3>📋 Senarai Kod Promosi</h3><div id="senaraiPromo"></div><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const menuContainer=document.getElementById("promoMenuList");
  if(!menuList.length)menuContainer.textContent="Tiada menu utama ditemui dalam Menu ON/OFF.";
  menuList.forEach(item=>{
    const label=document.createElement("label");
    label.style.cssText="display:flex;gap:10px;align-items:center;padding:9px;border-bottom:1px solid #ddd;";
    const checkbox=document.createElement("input");
    checkbox.type="checkbox";checkbox.className="promoMenuCheck";checkbox.value=item.item_name;checkbox.style.cssText="width:20px;height:20px;";
    const teks=document.createElement("span");
    teks.textContent=item.item_name;
    label.append(checkbox,teks);
    menuContainer.appendChild(label);
  });
  function tarikhInput(value){
    if(!value)return "";
    const d=new Date(value);
    if(isNaN(d.getTime()))return "";
    return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kuala_Lumpur",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
  }
  function resetPromoForm(){
    editId=null;
    document.getElementById("tajukPromoForm").textContent="➕ Cipta Kod Baharu";
    document.getElementById("promoCode").value="";
    document.getElementById("promoType").value="fixed";
    document.getElementById("promoValue").value="";
    document.getElementById("promoQty").value=2;
    document.getElementById("promoStart").value="";
    document.getElementById("promoEnd").value="";
    document.getElementById("promoActive").checked=true;
    document.querySelectorAll(".promoMenuCheck").forEach(c=>c.checked=false);
    document.getElementById("simpanPromo").textContent="💾 Simpan Kod Diskaun";
    document.getElementById("batalEditPromo").style.display="none";
    document.getElementById("promoStatus").textContent="";
  }
  function pilihPromo(promo){
    editId=promo.id;
    document.getElementById("tajukPromoForm").textContent="✏️ Kemaskini Kod";
    document.getElementById("promoCode").value=promo.code||"";
    document.getElementById("promoType").value=promo.discount_type||"fixed";
    document.getElementById("promoValue").value=promo.discount_value;
    document.getElementById("promoQty").value=promo.min_same_item_qty||2;
    document.getElementById("promoStart").value=tarikhInput(promo.starts_at);
    document.getElementById("promoEnd").value=tarikhInput(promo.ends_at);
    document.getElementById("promoActive").checked=Boolean(promo.is_active);
    const layak=Array.isArray(promo.eligible_items)?promo.eligible_items:[];
    document.querySelectorAll(".promoMenuCheck").forEach(c=>{c.checked=layak.includes(c.value);});
    document.getElementById("simpanPromo").textContent="💾 Kemaskini Kod";
    document.getElementById("batalEditPromo").style.display="block";
    document.getElementById("promoStatus").textContent="";
    window.scrollTo({top:0,behavior:"smooth"});
  }
  function paparSenaraiPromo(){
    const senarai=document.getElementById("senaraiPromo");
    senarai.innerHTML="";
    if(!promos.length){senarai.textContent="Belum ada kod promosi.";return;}
    promos.forEach(promo=>{
      const kad=document.createElement("div");
      kad.className="menu";kad.style.cssText="padding:14px;margin-bottom:12px;";
      const tajuk=document.createElement("h3");
      tajuk.textContent=promo.code;
      const butiran=document.createElement("p");
      butiran.style.whiteSpace="pre-wrap";
      const jenisDiskaun=promo.discount_type==="percent"?duit(promo.discount_value)+"%":"RM"+duit(promo.discount_value);
      const menuLayak=Array.isArray(promo.eligible_items)?promo.eligible_items.join(", "):"-";
      butiran.textContent="Diskaun: "+jenisDiskaun+"\nMinimum item sama: "+promo.min_same_item_qty+"\nMenu layak: "+menuLayak+
        "\nMula: "+(promo.starts_at?formatTarikh(promo.starts_at):"Tiada had")+
        "\nTamat: "+(promo.ends_at?formatTarikh(promo.ends_at):"Tiada had")+
        "\nPenggunaan: "+(bilanganGuna[promo.id]||0)+"\nStatus: "+(promo.is_active?"ON":"OFF");
      const edit=document.createElement("button");
      edit.textContent="✏️ Edit";
      edit.style.cssText="width:48%;padding:11px;margin:4px 1%;";
      edit.onclick=()=>pilihPromo(promo);
      const toggle=document.createElement("button");
      toggle.textContent=promo.is_active?"OFF":"ON";
      toggle.style.cssText="width:48%;padding:11px;margin:4px 1%;";
      toggle.style.background=promo.is_active?"#b42318":"#16803c";
      toggle.style.color="white";
      toggle.onclick=async()=>{
        toggle.disabled=true;toggle.textContent="...";
        const statusBaru=!promo.is_active;
        const {error}=await db.from("promo_codes").update({is_active:statusBaru}).eq("id",promo.id);
        if(error){alert("Gagal mengubah status: "+error.message);toggle.disabled=false;toggle.textContent=promo.is_active?"OFF":"ON";return;}
        promo.is_active=statusBaru;
        paparSenaraiPromo();
      };
      kad.append(tajuk,butiran,edit,toggle);
      senarai.appendChild(kad);
    });
  }
  document.getElementById("batalEditPromo").onclick=resetPromoForm;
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
    const payload={
      code,discount_type:type,discount_value:value,eligible_items:eligible,min_same_item_qty:qty,
      starts_at:start?new Date(start+"T00:00:00+08:00").toISOString():null,
      ends_at:end?new Date(end+"T23:59:59+08:00").toISOString():null,is_active:active
    };
    butang.disabled=true;
    butang.textContent="Sedang menyimpan...";
    status.textContent="";
    let result;
    if(editId)result=await db.from("promo_codes").update(payload).eq("id",editId);
    else result=await db.from("promo_codes").insert(payload);
    if(result.error){
      status.textContent="Gagal menyimpan: "+result.error.message;
      butang.disabled=false;
      butang.textContent=editId?"💾 Kemaskini Kod":"💾 Simpan Kod Diskaun";
      return;
    }
    status.textContent="✓ Kod promosi berjaya disimpan.";
    butang.disabled=false;
    resetPromoForm();
    const {data:promoBaru,error:refreshError}=await db.from("promo_codes").select("*").order("created_at",{ascending:false});
    if(!refreshError){promos.splice(0,promos.length,...(promoBaru||[]));paparSenaraiPromo();}
  };
  paparSenaraiPromo();
}
