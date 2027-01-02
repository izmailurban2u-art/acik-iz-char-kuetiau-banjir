// Modul Kedai Acik Iz — menu-navigation
// Fungsi asal dipindahkan sepenuhnya; globals kekal dalam app.js.

async function menuControlPage(){
  app.innerHTML=`<h2>🍜 Kawalan Menu</h2><p>Sedang mengambil senarai menu...</p><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const {data,error}=await db.from("menu_controls").select("*").order("group_name",{ascending:true}).order("item_name",{ascending:true});
  if(error){
    app.innerHTML=`<h2>🍜 Kawalan Menu</h2><p>Gagal mengambil senarai: ${error.message}</p><button id="kembali">⬅ Kembali</button>`;
    document.getElementById("kembali").onclick=dashboard;
    return;
  }
  paparKawalanMenu(data||[]);
}

function paparKawalanMenu(data){
  app.innerHTML=`<h2>🍜 Kawalan Menu</h2><p>ON = tersedia. OFF = tidak boleh dipilih dalam ORDER.</p><div id="senaraiKawalanMenu"></div><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const senarai=document.getElementById("senaraiKawalanMenu");
  if(!data.length){senarai.textContent="Tiada item menu dijumpai.";return;}
  const kumpulan={};
  data.forEach(item=>{
    const namaKumpulan=item.group_name||"Lain-lain";
    if(!kumpulan[namaKumpulan])kumpulan[namaKumpulan]=[];
    kumpulan[namaKumpulan].push(item);
  });
  Object.keys(kumpulan).forEach(namaKumpulan=>{
    const bahagian=document.createElement("section");
    bahagian.style.cssText="margin-bottom:22px;";
    const tajuk=document.createElement("h3");
    tajuk.textContent=namaKumpulan;
    bahagian.appendChild(tajuk);
    kumpulan[namaKumpulan].forEach(item=>{
      const kad=document.createElement("div");
      kad.className="menu";
      kad.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px;margin-bottom:8px;";
      const info=document.createElement("div");
      const nama=document.createElement("strong");
      nama.textContent=item.item_name;
      const jenis=document.createElement("p");
      jenis.style.cssText="margin:5px 0 0;font-size:13px;";
      jenis.textContent=item.item_type==="menu"?"Menu utama":item.item_type==="addon"?"Pilihan tambahan":"Pilihan wajib";
      info.append(nama,jenis);
      const butang=document.createElement("button");
      butang.textContent=item.is_available?"ON":"OFF";
      butang.style.cssText="min-width:70px;padding:10px;color:white;";
      butang.style.background=item.is_available?"#16803c":"#b42318";
      butang.onclick=async e=>{
        e.stopPropagation();
        butang.disabled=true;
        butang.textContent="...";
        const statusBaru=!item.is_available;
        const {data:disimpan,error:updateError}=await db.from("menu_controls")
          .update({is_available:statusBaru,updated_at:new Date().toISOString()})
          .eq("id",item.id).select("id");
        if(updateError||!disimpan?.length){
          alert("Gagal mengubah status: "+
            (updateError?.message||"Tiada rekod dikemas kini. Semak akaun login."));
          butang.disabled=false;
          butang.textContent=item.is_available?"ON":"OFF";
          return;
        }
        item.is_available=statusBaru;
        butang.textContent=statusBaru?"ON":"OFF";
        butang.style.background=statusBaru?"#16803c":"#b42318";
        butang.disabled=false;
      };
      kad.append(info,butang);
      bahagian.appendChild(kad);
    });
    senarai.appendChild(bahagian);
  });
}

function bukaHalaman(nama){
  if(nama==="Pesanan Masuk"){pesananMasuk();return;}
  if(nama==="Jualan Online"){pesananMasuk();return;}
  if(nama==="POS Kedai"){posKedaiPage();return;}
  if(nama==="Jualan"){jualanPage();return;}
  if(nama==="Settlement Qalbi"){transactionSettlementPage();return;}
  if(nama==="Menu ON/OFF"){menuControlPage();return;}
  if(nama==="Waktu Operasi"){waktuOperasiPage();return;}
  if(nama==="Kod Diskaun"){promoCodePage();return;}
  if(nama==="Laporan"){posLaporanPage();return;}
  app.innerHTML=`<h2>${nama}</h2><p>Fungsi modul ini akan kita bina seterusnya.</p><button id="kembali">⬅ Kembali ke Dashboard</button>`;
  document.getElementById("kembali").onclick=dashboard;
}
