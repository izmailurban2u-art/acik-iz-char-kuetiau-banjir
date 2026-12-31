// Modul Kedai Acik Iz — orders
// Fungsi asal dipindahkan sepenuhnya; globals kekal dalam app.js.

function statusOrder(order){
  return String(order.status||"BARU").trim().toUpperCase();
}

function jenisDelivery(order){
  return String(order.order_type||"").toLowerCase().includes("delivery");
}

function praTempahanBolehMula(order,tetapan){
  if(!order.is_preorder||!order.pickup_at)return true;
  const pickupDate=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kuala_Lumpur",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(order.pickup_at));
  const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kuala_Lumpur",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  if(pickupDate!==today)return false;
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kuala_Lumpur",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date());
  const values=Object.fromEntries(parts.map(x=>[x.type,x.value]));
  const nowMinutes=Number(values.hour)*60+Number(values.minute);
  const day=new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Kuala_Lumpur",weekday:"long"}).format(new Date()).toLowerCase();
  const slots=tetapan?.operating_hours?.[day]||[];
  const opens=Array.isArray(slots)?slots.map(s=>{
    if(!s.open)return null;
    const p=String(s.open).split(":").map(Number);
    return p.length>=2?p[0]*60+p[1]:null;
  }).filter(v=>v!==null):[];
  return opens.length>0&&nowMinutes>=Math.max(19*60+30,Math.min(...opens));
}

function tindakanSeterusnya(order){
  const status=statusOrder(order);
  if(status==="BARU"||status==="PENDING"||status==="NEW"||status===""){
    return {label:"✓ Terima Order",next:"DITERIMA"};
  }
  if(status==="DITERIMA")return {label:"🍳 Preparing",next:"PREPARING"};
  if(status==="PREPARING")return {label:"🍜 READY",next:"READY"};
  if(status==="READY"){
    return jenisDelivery(order)
      ?{label:"🛵 OTW",next:"OTW"}
      :{label:"✓ Selesai",next:"SELESAI"};
  }
  if(status==="OTW")return {label:"✓ Selesai",next:"SELESAI"};
  if(status==="SELESAI")return null;
  return {label:"Teruskan: "+status,next:"SELESAI"};
}

async function kemasKiniStatusOrder(order,statusBaru,butang){
  if(butang.disabled)return;
  butang.disabled=true;
  butang.textContent="Sedang mengemas kini...";
  const {error}=await db.from("orders").update({status:statusBaru}).eq("id",order.id);
  if(error){
    butang.disabled=false;
    const tindakan=tindakanSeterusnya(order);
    butang.textContent=tindakan?.label||"Selesai";
    alert("Gagal mengemas kini status: "+error.message);
    return;
  }
  order.status=statusBaru;
  if(statusBaru==="DITERIMA"){
    if(!order.customer_phone||nomborWhatsApp(order.customer_phone).length<10){
      alert("Order telah diterima, tetapi nombor telefon pelanggan tidak lengkap. WhatsApp tidak dapat dibuka.");
      await pesananMasuk();
      return;
    }
    try{
      const resit=await formatResit(order);
      const mesej="Assalamualaikum "+(order.customer_name||"pelanggan")+".\n\n"+
        "Pesanan Acik Iz anda telah DITERIMA. Kami akan mula menyediakannya tidak lama lagi. 🍜\n\n"+resit;
      const url="https://wa.me/"+nomborWhatsApp(order.customer_phone)+"?text="+encodeURIComponent(mesej);
      window.location.assign(url);
    }catch(error){
      alert("Order telah diterima, tetapi mesej WhatsApp tidak dapat disediakan: "+error.message);
    }
  }
  await pesananMasuk();
}

async function pesananMasuk(){
  app.innerHTML=`<h2>📥 Pesanan Masuk</h2><p>Sedang mengambil pesanan...</p><button id="kembali">⬅ Kembali</button>`;
  const {data,error}=await db.from("orders").select("*,is_preorder,pickup_at").order("created_at",{ascending:false});
  if(error){
    app.innerHTML=`<h2>📥 Pesanan Masuk</h2><p>Gagal mengambil pesanan: ${error.message}</p><button id="kembali">⬅ Kembali</button>`;
    document.getElementById("kembali").onclick=dashboard;
    return;
  }
  const {data:tetapanWaktu}=await db.from("store_settings").select("operating_hours").eq("id",1).maybeSingle();
  const aktif=(data||[]).filter(order=>statusOrder(order)!=="SELESAI");
  app.innerHTML=`<h2>📥 Pesanan Masuk (${aktif.length})</h2><div id="senaraiPesanan"></div><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const senarai=document.getElementById("senaraiPesanan");
  if(!aktif.length){
    senarai.textContent="Tiada pesanan aktif. Semua pesanan telah selesai.";
    return;
  }
  aktif.forEach(order=>{
    const item=document.createElement("div");
    item.className="menu";
    item.style.cssText="padding:14px;margin-bottom:12px;";
    const tajuk=document.createElement("h3");
    tajuk.textContent=nomborPesanan(order)+" - "+(order.customer_name||"Pelanggan");
    const butiran=document.createElement("p");
    butiran.style.whiteSpace="pre-wrap";
    butiran.textContent=
      "Tarikh: "+formatTarikh(order.created_at)+
      "\nTelefon: "+(order.customer_phone||"-")+
      "\nJenis: "+(order.is_preorder?"🗓️ PRA-TEMPAHAN (Pickup)":"Pesanan biasa ("+(order.order_type||"-")+")")+(order.is_preorder?"\nMasa pickup: "+formatTarikh(order.pickup_at):"")+
      "\nAlamat: "+(order.delivery_address||"-")+
      "\nPesanan:\n"+formatPesanan(order.order_items)+
      "\nJumlah: RM"+duit(order.total_amount)+
      "\nNota: "+(order.notes||"-")+
      "\nStatus: "+statusOrder(order);
    const tindakan=tindakanSeterusnya(order);
    const bolehMula=!order.is_preorder||praTempahanBolehMula(order,tetapanWaktu);
    item.append(tajuk,butiran);
    if(tindakan){
      const butang=document.createElement("button");
      butang.textContent=order.is_preorder&&!bolehMula?"⏳ Tunggu waktu operasi":tindakan.label;
      butang.style.cssText="width:100%;padding:12px;margin-top:8px;";
      butang.disabled=order.is_preorder&&!bolehMula;
      if(butang.disabled)butang.style.opacity="0.65";
      butang.onclick=()=>kemasKiniStatusOrder(order,tindakan.next,butang);
      item.appendChild(butang);
    }
    senarai.appendChild(item);
  });
}


// Paparan semua rekod yang datang daripada sistem Order.
async function jualanOnlinePage(){
  app.innerHTML=`<h2>🌐 Jualan Online</h2><p>Sedang mengambil semua rekod Order...</p><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const {data,error}=await db.from("orders").select("*,sales(id,sale_at,payment_method)").order("created_at",{ascending:false});
  if(error){
    app.innerHTML=`<h2>🌐 Jualan Online</h2><p>Gagal mengambil rekod: ${error.message}</p><button id="kembali">⬅ Kembali</button>`;
    document.getElementById("kembali").onclick=dashboard;return;
  }
  app.innerHTML=`<h2>🌐 Jualan Online (${(data||[]).length})</h2><div id="senaraiJualanOnline"></div><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const list=document.getElementById("senaraiJualanOnline");
  if(!data?.length){list.textContent="Belum ada pesanan daripada Order.";return;}
  data.forEach(order=>{
    const sale=Array.isArray(order.sales)?order.sales[0]:order.sales;
    const card=document.createElement("div");card.className="menu";card.style.cssText="padding:14px;margin-bottom:12px;";
    const title=document.createElement("h3");title.textContent=nomborPesanan(order)+" - "+(order.customer_name||"Pelanggan");
    const detail=document.createElement("p");detail.style.whiteSpace="pre-wrap";
    detail.textContent="Tarikh: "+formatTarikh(order.created_at)+"\nStatus: "+statusOrder(order)+"\nJenis: "+(order.is_preorder?"Pra-tempahan (Pickup)":(order.order_type||"-"))+"\nPesanan:\n"+formatPesanan(order.order_items)+"\nJumlah: RM"+duit(order.total_amount)+"\nBayaran: "+(sale?.payment_method||"Belum direkodkan");
    card.append(title,detail);list.appendChild(card);
  });
}
