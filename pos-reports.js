// POS REPORTS — laporan POS + Order Apps, tidak campur sales online
async function posReportData(from,to){
 const {data,error}=await db.from("pos_sales").select("*").gte("created_at",from).lt("created_at",to).order("created_at",{ascending:false});
 if(error)throw error;return data||[];
}
function posReportSummary(rows){
 const sum=source=>rows.filter(x=>x.sale_source===source).reduce((s,x)=>s+Number(x.total_amount||0),0);
 return {
  makan:sum("POS_MAKAN"),bungkus:sum("POS_BUNGKUS"),apps:sum("APPS_DELIVERY"),
  riderFoc:rows.filter(x=>x.sale_source==="APPS_DELIVERY").reduce((s,x)=>s+Number(x.rider_foc_qty||0),0),
  kosDiketahui:rows.reduce((s,x)=>s+Number(x.kos_diketahui||0),0),
  kosLengkap:rows.filter(x=>x.kos_lengkap===true).length
 };
}

async function posLaporanPage(){
 app.innerHTML='<h2>📊 Laporan POS & Sales Apps Delivery</h2><label>Tarikh mula</label><input id="posFrom" type="date" style="width:100%;padding:10px"><label>Tarikh akhir</label><input id="posTo" type="date" style="width:100%;padding:10px"><button id="posShowReport" style="width:100%;padding:12px">Papar Laporan</button><button id="posShowItemReport" style="width:100%;padding:12px;margin-top:7px">📦 Laporan Jualan Mengikut Item</button><div id="posReportResult"></div><button id="posOnlineReport" style="width:100%;padding:12px">Laporan Jualan Online</button><button id="posReportBack">Kembali</button>';
 const today=new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Kuala_Lumpur"});document.getElementById("posFrom").value=today;document.getElementById("posTo").value=today;
 document.getElementById("posReportBack").onclick=dashboard;document.getElementById("posOnlineReport").onclick=laporanOnlinePage;

 document.getElementById("posShowItemReport").onclick=async()=>{
  const from=document.getElementById("posFrom").value,to=document.getElementById("posTo").value,result=document.getElementById("posReportResult");
  if(!from||!to||to<from){result.textContent="Sila pilih julat tarikh yang sah.";return;}
  result.textContent="Mengira jualan item...";
  const endDate=new Date(to+"T00:00:00+08:00");endDate.setDate(endDate.getDate()+1);
  try{
   const rows=await posReportData(new Date(from+"T00:00:00+08:00").toISOString(),endDate.toISOString());
   const items=posItemReportRows(rows);
   const totalQty=items.filter(x=>!x.name.startsWith("↳ ")).reduce((n,x)=>n+x.qty,0);
   const totalRM=items.reduce((n,x)=>n+x.total,0);
   result.innerHTML='<section class="menu" style="padding:14px;margin-top:12px"><h3>📦 Jualan Mengikut Item</h3><p>Jumlah unit menu: <b>'+totalQty+'</b></p><p>Nilai item & add-on: <b>'+posHarga(totalRM)+'</b></p>'+items.map(x=>'<div style="padding:9px 0;border-bottom:1px solid #ddd"><b>'+posItemReportEsc(x.name)+'</b><br><small>'+posItemReportEsc(x.source)+'</small><br>'+x.qty+' unit · '+posHarga(x.total)+'</div>').join("")+'</section>';
  }catch(e){result.textContent="Laporan item gagal: "+(e.message||String(e));}
 };
 document.getElementById("posShowReport").onclick=async()=>{
  const from=document.getElementById("posFrom").value,to=document.getElementById("posTo").value,result=document.getElementById("posReportResult");
  if(!from||!to||to<from){result.textContent="Sila pilih julat tarikh yang sah.";return;}
  result.textContent="Mengambil laporan...";
  const endDate=new Date(to+"T00:00:00+08:00");endDate.setDate(endDate.getDate()+1);
  try{
   const rows=await posReportData(new Date(from+"T00:00:00+08:00").toISOString(),endDate.toISOString());const s=posReportSummary(rows);
   result.innerHTML='<section class="menu" style="padding:14px;margin-top:12px"><h3>Ringkasan POS</h3><p>POS Makan: '+posHarga(s.makan)+'</p><p>POS Bungkus: '+posHarga(s.bungkus)+'</p><h3>Sales Apps Delivery: '+posHarga(s.apps)+'</h3><p>Kuetiau FOC rider: '+s.riderFoc+' unit</p><p>Jumlah POS + Apps: <b>'+posHarga(s.makan+s.bungkus+s.apps)+'</b></p><p>Kos bahan diketahui (separa): '+posHarga(s.kosDiketahui)+'</p><p>Jualan dengan kos penuh lengkap: '+s.kosLengkap+' / '+rows.length+'</p></section>'+rows.map(x=>'<div class="menu" style="padding:10px;margin-top:8px">#'+x.sale_no+' · '+(x.sale_source==="APPS_DELIVERY"?"Sales Apps Delivery":x.sale_source==="POS_MAKAN"?"Makan":"Bungkus")+'<br>'+new Date(x.created_at).toLocaleString("ms-MY",{timeZone:"Asia/Kuala_Lumpur"})+'<br>'+posHarga(x.total_amount)+' · Bayaran: <b>'+x.payment_method+'</b><br>Kos diketahui: '+posHarga(x.kos_diketahui||0)+' · '+(x.kos_lengkap?"Lengkap":"Separa")+(x.rider_foc_qty?' · FOC rider '+x.rider_foc_qty:'')+'</div>').join("");
  }catch(e){result.textContent="Laporan gagal: "+(e.message||String(e));}
 };
}

function posItemReportEsc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function posItemReportRows(rows){
 const map=new Map();
 const sourceName=s=>s==="APPS_DELIVERY"?"Apps Delivery":s==="POS_MAKAN"?"Makan":"Bungkus";
 rows.forEach(sale=>{
  (Array.isArray(sale.items)?sale.items:[]).forEach(item=>{
   const name=(item.name||"Item")+(item.choice?" · "+item.choice:"");
   const key=sale.sale_source+"|"+name;
   const qty=Number(item.qty||item.quantity||1);
   const line=Number(item.price||0)*qty;
   const old=map.get(key)||{source:sourceName(sale.sale_source),name,qty:0,total:0};
   old.qty+=qty;old.total+=line;map.set(key,old);
   (item.addons||[]).forEach(a=>{
    const addonName="↳ "+(a.name||"Add-on");
    const addonKey=sale.sale_source+"|"+addonName;
    const prev=map.get(addonKey)||{source:sourceName(sale.sale_source),name:addonName,qty:0,total:0};
    prev.qty+=qty;prev.total+=Number(a.price||0)*qty;map.set(addonKey,prev);
   });
  });
 });
 return [...map.values()].sort((a,b)=>a.source.localeCompare(b.source)||b.qty-a.qty||a.name.localeCompare(b.name));
}
async function laporanOnlinePage(){
 app.innerHTML='<h2>📊 Laporan Jualan Online</h2><p>Gunakan laporan online sedia ada.</p><button id="onlineBack">Kembali ke Laporan POS</button>';
 document.getElementById("onlineBack").onclick=posLaporanPage;
 await laporanPage();
}
