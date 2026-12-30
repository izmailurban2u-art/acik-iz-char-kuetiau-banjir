// Modul Kedai Acik Iz — sales-reports
// Fungsi asal dipindahkan sepenuhnya; globals kekal dalam app.js.

async function jualanPage(){
  app.innerHTML=`<h2>💰 Jualan</h2><p>Sedang mengambil rekod jualan...</p><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const {data,error}=await db.from("sales").select(`
    id,order_id,sale_at,payment_method,created_at,
    orders (customer_name,order_no,total_amount,status)
  `).order("sale_at",{ascending:false});
  if(error){
    app.innerHTML=`<h2>💰 Jualan</h2><p>Gagal mengambil rekod jualan: ${error.message}</p><button id="kembali">⬅ Kembali</button>`;
    document.getElementById("kembali").onclick=dashboard;
    return;
  }
  const belumBayar=(data||[]).filter(rekod=>{
    const order=Array.isArray(rekod.orders)?rekod.orders[0]:rekod.orders;
    return order&&statusOrder(order)==="SELESAI"&&!rekod.payment_method;
  });
  app.innerHTML=`<h2>💰 Jualan (${belumBayar.length})</h2><div id="senaraiJualan"></div><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const senarai=document.getElementById("senaraiJualan");
  if(!belumBayar.length){
    senarai.textContent="Tiada jualan selesai yang belum dibayar.";
    return;
  }
  belumBayar.forEach(rekod=>{
    const order=Array.isArray(rekod.orders)?rekod.orders[0]:rekod.orders;
    const kad=document.createElement("div");
    kad.className="menu";
    kad.style.cssText="padding:14px;margin-bottom:12px;";
    const tajuk=document.createElement("h3");
    tajuk.textContent=nomborPesanan(order)+" - "+(order.customer_name||"Pelanggan");
    const butiran=document.createElement("p");
    butiran.style.whiteSpace="pre-wrap";
    butiran.textContent="Tarikh jualan: "+formatTarikh(rekod.sale_at)+"\nJumlah: RM"+duit(order.total_amount);
    const label=document.createElement("p");
    label.textContent="Kaedah bayaran:";
    const pilihan=document.createElement("select");
    pilihan.style.cssText="width:100%;padding:12px;margin-bottom:10px;";
    const kosong=document.createElement("option");
    kosong.value="";
    kosong.textContent="Pilih bayaran";
    pilihan.appendChild(kosong);
    ["Tunai","Transfer"].forEach(kaedah=>{
      const option=document.createElement("option");
      option.value=kaedah;
      option.textContent=kaedah;
      pilihan.appendChild(option);
    });
    const simpan=document.createElement("button");
    simpan.textContent="Simpan Bayaran";
    simpan.style.cssText="width:100%;padding:12px;margin-top:4px;";
    const status=document.createElement("p");
    simpan.onclick=async()=>{
      const kaedah=pilihan.value;
      if(!kaedah){
        alert("Pilih Tunai atau Transfer dahulu.");
        return;
      }
      simpan.disabled=true;
      simpan.textContent="Menyimpan...";
      try{
        const {data:updateData,error:updateError}=await db.from("sales")
          .update({payment_method:kaedah})
          .eq("id",rekod.id)
          .is("payment_method",null)
          .select("id")
          .maybeSingle();
        if(updateError)throw new Error(updateError.message);
        if(!updateData){
          status.textContent="Bayaran belum disimpan. Rekod mungkin telah dikemas kini di tempat lain. Muat semula halaman.";
          return;
        }
        status.textContent="✓ Bayaran "+kaedah+" disimpan.";
        kad.remove();
        const baki=senarai.querySelectorAll(".menu").length;
        const tajukJualan=app.querySelector("h2");
        if(tajukJualan)tajukJualan.textContent="💰 Jualan ("+baki+")";
        if(!baki)senarai.textContent="Tiada jualan selesai yang belum dibayar.";
      }catch(error){
        status.textContent="Gagal menyimpan: "+(error?.message||String(error));
      }finally{
        if(kad.isConnected){
          simpan.disabled=false;
          simpan.textContent="Simpan Bayaran";
        }
      }
    };
    kad.append(tajuk,butiran,label,pilihan,simpan,status);
    senarai.appendChild(kad);
  });
}

async function laporanPage(){
  app.innerHTML=`
    <h2>📊 Laporan Jualan</h2>
    <label for="jenisLaporan">Jenis laporan</label>
    <select id="jenisLaporan" style="width:100%;padding:12px;margin:8px 0;">
      <option value="bulanan">Bulanan</option>
      <option value="harian">Harian</option>
      <option value="tahunan">Tahunan</option>
    </select>
    <div id="pilihanTarikh"></div>
    <button id="paparLaporan" style="width:100%;padding:13px;margin-top:10px;">🔍 Papar Laporan</button>
    <p id="statusLaporan"></p>
    <div id="hasilLaporan"></div>
    <button id="kembali">⬅ Kembali</button>`;

  document.getElementById("kembali").onclick=dashboard;

  const jenis=document.getElementById("jenisLaporan");
  const pilihanTarikh=document.getElementById("pilihanTarikh");
  const sekarang=new Date();
  const tahun=sekarang.toLocaleDateString("en-CA",{timeZone:"Asia/Kuala_Lumpur"}).slice(0,4);
  const bulan=sekarang.toLocaleDateString("en-CA",{timeZone:"Asia/Kuala_Lumpur"}).slice(0,7);
  const hari=sekarang.toLocaleDateString("en-CA",{timeZone:"Asia/Kuala_Lumpur"});

  function paparPilihanTarikh(){
    if(jenis.value==="bulanan"){
      pilihanTarikh.innerHTML=`
        <label for="tarikhLaporan">Pilih bulan</label>
        <input id="tarikhLaporan" type="month" value="${bulan}" style="width:100%;padding:12px;margin-top:8px;">`;
    }else if(jenis.value==="harian"){
      pilihanTarikh.innerHTML=`
        <label for="tarikhLaporan">Pilih tarikh</label>
        <input id="tarikhLaporan" type="date" value="${hari}" style="width:100%;padding:12px;margin-top:8px;">`;
    }else{
      pilihanTarikh.innerHTML=`
        <label for="tarikhLaporan">Pilih tahun</label>
        <input id="tarikhLaporan" type="number" min="2000" max="2100" value="${tahun}" style="width:100%;padding:12px;margin-top:8px;">`;
    }
  }

  jenis.onchange=paparPilihanTarikh;
  paparPilihanTarikh();

  document.getElementById("paparLaporan").onclick=async()=>{
    const nilai=document.getElementById("tarikhLaporan").value;
    const status=document.getElementById("statusLaporan");
    const hasil=document.getElementById("hasilLaporan");
    const butang=document.getElementById("paparLaporan");

    if(!nilai){
      status.textContent="Sila pilih tempoh laporan dahulu.";
      return;
    }

    let mula="",akhir="",tajukTempoh="";

    if(jenis.value==="bulanan"){
      const [y,m]=nilai.split("-").map(Number);
      if(!y||!m){status.textContent="Bulan tidak sah.";return;}
      mula=`${y}-${String(m).padStart(2,"0")}-01T00:00:00+08:00`;
      const bulanSeterusnya=m===12?1:m+1;
      const tahunSeterusnya=m===12?y+1:y;
      akhir=`${tahunSeterusnya}-${String(bulanSeterusnya).padStart(2,"0")}-01T00:00:00+08:00`;
      tajukTempoh=new Date(y,m-1,1).toLocaleDateString("ms-MY",{month:"long",year:"numeric"});
    }else if(jenis.value==="harian"){
      mula=nilai+"T00:00:00+08:00";
      const [tahunDipilih,bulanDipilih,hariDipilih]=nilai.split("-").map(Number);
      const tarikhEsok=new Date(Date.UTC(tahunDipilih,bulanDipilih-1,hariDipilih+1));
      akhir=tarikhEsok.getUTCFullYear()+"-"+
        String(tarikhEsok.getUTCMonth()+1).padStart(2,"0")+"-"+
        String(tarikhEsok.getUTCDate()).padStart(2,"0")+"T00:00:00+08:00";
      tajukTempoh=new Date(nilai+"T00:00:00+08:00").toLocaleDateString("ms-MY",{day:"2-digit",month:"long",year:"numeric"});
    }else{
      const y=Number(nilai);
      if(!Number.isInteger(y)||y<2000||y>2100){status.textContent="Tahun tidak sah.";return;}
      mula=`${y}-01-01T00:00:00+08:00`;
      akhir=`${y+1}-01-01T00:00:00+08:00`;
      tajukTempoh=String(y);
    }

    butang.disabled=true;
    butang.textContent="Sedang mengambil laporan...";
    status.textContent="";
    hasil.innerHTML="";

    const {data,error}=await db.from("sales").select(`
      id,order_id,sale_at,payment_method,
      orders (customer_name,order_no,total_amount)
    `).gte("sale_at",new Date(mula).toISOString())
      .lt("sale_at",new Date(akhir).toISOString())
      .order("sale_at",{ascending:true});

    butang.disabled=false;
    butang.textContent="🔍 Papar Laporan";

    if(error){
      status.textContent="Gagal mengambil laporan: "+error.message;
      return;
    }

    const rekod=(data||[]).map(item=>{
      const order=Array.isArray(item.orders)?item.orders[0]:item.orders;
      return {...item,order};
    }).filter(item=>item.order);

    const jumlahResit=rekod.length;
    const jumlahJualan=rekod.reduce((jumlah,item)=>jumlah+Number(item.order.total_amount||0),0);

    const tunai=rekod.filter(item=>String(item.payment_method||"").toLowerCase()==="tunai");
    const transfer=rekod.filter(item=>String(item.payment_method||"").toLowerCase()==="transfer");
    const belumPilih=rekod.filter(item=>!item.payment_method);

    const jumlahTunai=tunai.reduce((jumlah,item)=>jumlah+Number(item.order.total_amount||0),0);
    const jumlahTransfer=transfer.reduce((jumlah,item)=>jumlah+Number(item.order.total_amount||0),0);
    const jumlahBelumPilih=belumPilih.reduce((jumlah,item)=>jumlah+Number(item.order.total_amount||0),0);

    status.textContent="✓ Laporan berjaya dipaparkan.";

    const kad=document.createElement("div");
    kad.className="menu";
    kad.style.cssText="padding:15px;margin-top:12px;";

    const tajuk=document.createElement("h3");
    tajuk.textContent=(jenis.value==="bulanan"?"Laporan Bulanan: ":jenis.value==="harian"?"Laporan Harian: ":"Laporan Tahunan: ")+tajukTempoh;

    const ringkasan=document.createElement("div");
    ringkasan.style.cssText="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:15px 0;";

    function kotakRingkasan(label,nilai){
      const kotak=document.createElement("div");
      kotak.style.cssText="background:#f2f2f2;padding:13px;border-radius:9px;";
      const nama=document.createElement("div");
      nama.style.cssText="font-size:13px;margin-bottom:7px;";
      nama.textContent=label;
      const angka=document.createElement("strong");
      angka.style.cssText="font-size:20px;";
      angka.textContent=nilai;
      kotak.append(nama,angka);
      return kotak;
    }

    ringkasan.append(
      kotakRingkasan("Jumlah Resit",String(jumlahResit)),
      kotakRingkasan("Jumlah Jualan","RM"+duit(jumlahJualan))
    );

    const pecahan=document.createElement("h3");
    pecahan.textContent="💵 Pecahan Bayaran";

    const senaraiBayaran=document.createElement("div");
    senaraiBayaran.style.cssText="line-height:1.8;";

    const barisTunai=document.createElement("p");
    barisTunai.textContent=`🟢 Tunai (${tunai.length} resit): RM${duit(jumlahTunai)}`;

    const barisTransfer=document.createElement("p");
    barisTransfer.textContent=`🔵 Transfer (${transfer.length} resit): RM${duit(jumlahTransfer)}`;

    const barisBelum=document.createElement("p");
    barisBelum.textContent=`🟠 Belum pilih bayaran (${belumPilih.length} resit): RM${duit(jumlahBelumPilih)}`;

    senaraiBayaran.append(barisTunai,barisTransfer,barisBelum);

    const nota=document.createElement("p");
    nota.style.cssText="font-size:12px;color:#666;margin-top:12px;";
    nota.textContent="Laporan merangkumi semua rekod jualan dalam tempoh dipilih, termasuk rekod yang belum ditetapkan kaedah bayaran.";

    kad.append(tajuk,ringkasan,pecahan,senaraiBayaran,nota);
    hasil.appendChild(kad);

    const tajukSenarai=document.createElement("h3");
    tajukSenarai.textContent="📋 Senarai Resit";
    hasil.appendChild(tajukSenarai);

    if(!rekod.length){
      const kosong=document.createElement("p");
      kosong.textContent="Tiada rekod jualan untuk tempoh ini.";
      hasil.appendChild(kosong);
      return;
    }

    rekod.forEach(item=>{
      const order=item.order;
      const kadResit=document.createElement("div");
      kadResit.className="menu";
      kadResit.style.cssText="padding:12px;margin-bottom:9px;";

      const nama=document.createElement("strong");
      nama.textContent=nomborPesanan(order)+" - "+(order.customer_name||"Pelanggan");

      const butiran=document.createElement("p");
      butiran.style.cssText="white-space:pre-wrap;margin-bottom:0;";
      butiran.textContent=
        "Tarikh: "+formatTarikh(item.sale_at)+
        "\nJumlah: RM"+duit(order.total_amount)+
        "\nBayaran: "+(item.payment_method||"Belum dipilih");

      kadResit.append(nama,butiran);
      hasil.appendChild(kadResit);
    });
  };
}
