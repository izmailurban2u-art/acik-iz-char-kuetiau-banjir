// Modul Kedai Acik Iz — store-hours
// Fungsi asal dipindahkan sepenuhnya; globals kekal dalam app.js.

async function waktuOperasiPage(){
  app.innerHTML=`<h2>🕒 Waktu Operasi</h2><p>Sedang mengambil tetapan...</p><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const {data,error}=await db.from("store_settings").select("*").eq("id",1).maybeSingle();
  if(error||!data){
    app.innerHTML=`<h2>🕒 Waktu Operasi</h2><p>Gagal mengambil tetapan waktu operasi.</p><p>${error?error.message:"Rekod tetapan tidak dijumpai."}</p><button id="kembali">⬅ Kembali</button>`;
    document.getElementById("kembali").onclick=dashboard;return;
  }
  paparTetapanWaktu(data);
}

function paparTetapanWaktu(data){
  const simpanan=data.operating_hours||{},hours={};
  namaHari.forEach(([key])=>{
    const asal=jadualAsal[key];
    if(Array.isArray(simpanan[key]))hours[key]=simpanan[key];
    else if(simpanan[key]&&simpanan[key].open)hours[key]=[{open:simpanan[key].open,close:simpanan[key].close},{open:"",close:""}];
    else hours[key]=asal.map(slot=>({...slot}));
  });
  app.innerHTML=`
    <h2>🕒 Waktu Operasi</h2><p>Jadual ini mengikut waktu operasi Grab.</p>
    <p>Setiap hari boleh mempunyai dua slot operasi.</p><div id="senaraiWaktu"></div><hr>
    <h3>🚫 Special Close</h3><p>Gunakan apabila kedai bercuti atau berlaku kecemasan.</p>
    <label style="display:flex;align-items:center;gap:10px;padding:12px;background:#f2f2f2;border-radius:10px;">
      <input id="specialClose" type="checkbox" style="width:22px;height:22px;"><strong>AKTIFKAN SPECIAL CLOSE</strong>
    </label>
    <p id="specialStatus"></p><label for="specialMessage">Mesej kepada pelanggan (pilihan)</label>
    <textarea id="specialMessage" rows="3" placeholder="Contoh: Kedai bercuti. Kami akan beroperasi semula seperti biasa." style="width:100%;padding:12px;margin-top:8px;border-radius:8px;"></textarea>
    <button id="simpanWaktu" style="width:100%;padding:14px;margin-top:18px;">💾 Simpan Tetapan</button>
    <p id="statusSimpan"></p><button id="kembali">⬅ Kembali</button>`;
  const senarai=document.getElementById("senaraiWaktu");
  namaHari.forEach(([key,nama])=>{
    const kad=document.createElement("div");kad.className="menu";kad.style.cssText="padding:12px;margin-bottom:10px;";
    const tajuk=document.createElement("strong");tajuk.textContent=nama;kad.appendChild(tajuk);
    for(let i=0;i<2;i++){
      const slot=hours[key][i]||{open:"",close:""};
      const label=document.createElement("p");label.textContent="Slot "+(i+1);label.style.margin="10px 0 5px";
      const baris=document.createElement("div");baris.style.cssText="display:flex;align-items:center;gap:8px;";
      const buka=document.createElement("input");buka.type="time";buka.value=slot.open||"";buka.id=`buka_${key}_${i}`;buka.style.cssText="width:45%;padding:10px;";
      const hingga=document.createElement("span");hingga.textContent="hingga";
      const tutup=document.createElement("input");tutup.type="time";tutup.value=slot.close||"";tutup.id=`tutup_${key}_${i}`;tutup.style.cssText="width:45%;padding:10px;";
      baris.append(buka,hingga,tutup);kad.append(label,baris);
    }
    senarai.appendChild(kad);
  });
  const special=document.getElementById("specialClose"),message=document.getElementById("specialMessage");
  special.checked=Boolean(data.special_close);message.value=data.special_close_message||"";
  kemasSpecialStatus();special.onchange=kemasSpecialStatus;
  function kemasSpecialStatus(){
    document.getElementById("specialStatus").textContent=special.checked
      ?"⚠️ Special Close AKTIF. ORDER akan ditutup."
      :"✓ Special Close tidak aktif. ORDER ikut jadual automatik.";
  }
  document.getElementById("simpanWaktu").onclick=async()=>{
    const butang=document.getElementById("simpanWaktu"),status=document.getElementById("statusSimpan"),waktuBaru={};
    for(const [key,nama] of namaHari){
      const slotHari=[];
      for(let i=0;i<2;i++){
        const buka=document.getElementById(`buka_${key}_${i}`).value,tutup=document.getElementById(`tutup_${key}_${i}`).value;
        if(!buka&&!tutup)continue;
        if(!buka||!tutup||buka===tutup){alert("Sila semak Slot "+(i+1)+" bagi "+nama+".");return;}
        slotHari.push({open:buka,close:tutup});
      }
      if(!slotHari.length){alert("Sila masukkan sekurang-kurangnya satu slot untuk "+nama+".");return;}
      waktuBaru[key]=slotHari;
    }
    butang.disabled=true;butang.textContent="Sedang menyimpan...";status.textContent="";
    const {data:disimpan,error}=await db.from("store_settings").update({
      operating_hours:waktuBaru,special_close:special.checked,
      special_close_message:message.value.trim()||null,
      updated_at:new Date().toISOString()
    }).eq("id",1).select("id");
    const gagal=error?error.message
      :(!disimpan?.length?"Tiada rekod dikemas kini. Semak akaun login.":"");
    status.textContent=gagal?"Gagal menyimpan: "+gagal
      :"✓ Tetapan berjaya disimpan.";
    butang.disabled=false;butang.textContent="💾 Simpan Tetapan";
  };
  document.getElementById("kembali").onclick=dashboard;
}
