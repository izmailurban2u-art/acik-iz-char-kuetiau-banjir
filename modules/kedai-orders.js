// STATUS ORDER
function statusOrder(order){
  return String(order.status||"BARU").trim().toUpperCase();
}
function jenisDelivery(order){
  return String(order.order_type||"").toLowerCase().includes("delivery");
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

// PAPARAN PESANAN
async function pesananMasuk(){
  app.innerHTML=`<h2>📥 Pesanan Masuk</h2><p>Sedang mengambil pesanan...</p><button id="kembali">⬅ Kembali</button>`;
  const {data,error}=await db.from("orders").select("*").order("created_at",{ascending:false});
  if(error){
    app.innerHTML=`<h2>📥 Pesanan Masuk</h2><p>Gagal mengambil pesanan: ${error.message}</p><button id="kembali">⬅ Kembali</button>`;
    document.getElementById("kembali").onclick=dashboard;
    return;
  }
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
      "\nJenis: "+(order.order_type||"-")+
      "\nAlamat: "+(order.delivery_address||"-")+
      "\nPesanan:\n"+formatPesanan(order.order_items)+
      "\nJumlah: RM"+duit(order.total_amount)+
      "\nNota: "+(order.notes||"-")+
      "\nStatus: "+statusOrder(order);
    const tindakan=tindakanSeterusnya(order);
    item.append(tajuk,butiran);
    if(tindakan){
      const butang=document.createElement("button");
      butang.textContent=tindakan.label;
      butang.style.cssText="width:100%;padding:12px;margin-top:8px;";
      butang.onclick=()=>kemasKiniStatusOrder(order,tindakan.next,butang);
      item.appendChild(butang);
    }
    senarai.appendChild(item);
  });
}
