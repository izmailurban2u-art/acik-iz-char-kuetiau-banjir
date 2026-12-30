// PAPARAN JUALAN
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

