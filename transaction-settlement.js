// TRANSACTION SETTLEMENT — Qalbi, delivery apps, online dan direct sale
const TS_SOURCES=[
 {key:"qalbi",title:"Qalbi",desc:"Cash + transfer · semak sewa dan potongan"},
 {key:"delivery_apps",title:"Grab / ShopeeFood / foodpanda",desc:"Transfer · gabungan jualan apps"},
 {key:"online_sale",title:"Online Sale",desc:"Transfer · rekod jualan online"},
 {key:"direct_sale",title:"Direct Sale",desc:"Cash + transfer · auto daripada POS"}
];
function tsMoney(v){return "RM"+Number(v||0).toFixed(2);}
function tsDateRange(date){
 const from=new Date(date+"T00:00:00+08:00"),to=new Date(from);to.setUTCDate(to.getUTCDate()+1);
 return {from:from.toISOString(),to:to.toISOString()};
}
async function tsAutoSales(date){
 const r=tsDateRange(date);
 const [p,s]=await Promise.all([
  db.from("pos_sales").select("sale_source,total_amount,payment_method").gte("created_at",r.from).lt("created_at",r.to),
  db.from("sales").select("payment_method,orders(total_amount)").gte("sale_at",r.from).lt("sale_at",r.to)
 ]);
 if(p.error)throw p.error;if(s.error)throw s.error;
 const pos=p.data||[],online=s.data||[];
 const direct=pos.filter(x=>["POS_MAKAN","POS_BUNGKUS"].includes(x.sale_source));
 const apps=pos.filter(x=>x.sale_source==="APPS_DELIVERY");
 const onlineSum=rows=>rows.reduce((n,x)=>{const o=Array.isArray(x.orders)?x.orders[0]:x.orders;return n+Number(o?.total_amount||0);},0);
 const onlineTotal=onlineSum(online);
 const total=rows=>rows.reduce((n,x)=>n+Number(x.total_amount||0),0);
 const method=(rows,name)=>total(rows.filter(x=>String(x.payment_method||"").toLowerCase()===name));
 return {
  direct:{pos:total(direct),cash:method(direct,"tunai"),transfer:direct.filter(x=>["transfer","qr"].includes(String(x.payment_method||"").toLowerCase())).reduce((n,x)=>n+Number(x.total_amount||0),0)},
  apps:{pos:total(apps)},
  online:{pos:onlineTotal,cash:onlineSum(online.filter(x=>String(x.payment_method||"").toLowerCase()==="tunai")),transfer:onlineSum(online.filter(x=>String(x.payment_method||"").toLowerCase()==="transfer"))}
 };
}
function transactionSettlementPage(){
 const today=new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Kuala_Lumpur"});
 app.innerHTML=`
 <h2>💳 Settlement & Transaksi</h2>
 <p>Padankan jualan, potongan dan duit yang betul-betul diterima.</p>
 <section class="menu" style="padding:13px;margin:10px 0">
  <label>Tarikh jualan</label><input id="tsDate" type="date" value="${today}" style="width:100%;padding:12px;margin:7px 0">
  <button id="tsReload" style="width:100%;padding:12px">↻ Ambil Semula Jualan</button>
 </section>
 <div id="tsCards"></div>
 <button id="tsSave" style="width:100%;padding:15px;margin:12px 0">💾 Simpan Semua Transaksi</button>
 <p id="tsStatus"></p><h3>Rekod Terdahulu</h3><div id="tsHistory">Memuatkan...</div>
 <button id="tsBack" style="width:100%;padding:12px">⬅ Kembali</button>`;
 const el=id=>document.getElementById(id);
 let auto={direct:{},apps:{},online:{}},saved=[];
 const num=(key,field)=>Math.max(0,Number(el("ts_"+key+"_"+field)?.value||0));
 const field=(key,name,label,value,readOnly=false)=>'<label>'+label+'</label><input id="ts_'+key+'_'+name+'" type="number" min="0" step="0.01" value="'+Number(value||0).toFixed(2)+'" '+(readOnly?'readonly':'')+' style="width:100%;padding:11px;margin:5px 0 10px;'+(readOnly?'background:#eee;':'')+'">';
 function renderCards(){
  const old=Object.fromEntries(saved.map(x=>[x.sale_source,x]));
  const q=old.qalbi||{},a=old.delivery_apps||{},o=old.online_sale||{},d=old.direct_sale||{};
  const defs=[
   {key:"qalbi",title:"🏦 Qalbi",desc:"Isi angka daripada penyata Qalbi.",body:
    field("qalbi","reported","Jumlah jualan Qalbi (RM)",q.reported_sales_amount)+
    field("qalbi","cash","Cash diterima (RM)",q.cash_amount)+
    field("qalbi","rentExpected","Sewa sepatutnya (RM)",q.rent_expected??20)+
    field("qalbi","rentTaken","Sewa dipotong (RM)",q.rent_deducted)+
    field("qalbi","deductions","Potongan lain (RM)",q.deductions_amount)+
    field("qalbi","received","Transfer masuk bank (RM)",q.transfer_received)},
   {key:"delivery_apps",title:"🛵 Grab / ShopeeFood / foodpanda",desc:"POS auto isi jumlah. Ubah ikut penyata platform.",body:
    field("delivery_apps","pos","Jualan dalam POS (RM)",auto.apps.pos,true)+
    field("delivery_apps","reported","Jualan dalam penyata apps (RM)",a.reported_sales_amount??auto.apps.pos)+
    field("delivery_apps","deductions","Caj / potongan apps (RM)",a.deductions_amount)+
    field("delivery_apps","received","Transfer masuk bank (RM)",a.transfer_received)},
   {key:"online_sale",title:"🌐 Online Sale",desc:"Jumlah online ditarik daripada rekod Jualan.",body:
    field("online_sale","pos","Jualan direkod (RM)",auto.online.pos,true)+
    field("online_sale","cash","Cash dalam rekod lama (RM)",auto.online.cash,true)+
    field("online_sale","reported","Jualan dalam penyata (RM)",o.reported_sales_amount??auto.online.pos)+
    field("online_sale","deductions","Potongan lain (RM)",o.deductions_amount)+
    field("online_sale","received","Transfer masuk bank (RM)",o.transfer_received)},
   {key:"direct_sale",title:"🧾 Direct Sale",desc:"Auto daripada POS Makan + Bungkus.",body:
    field("direct_sale","pos","Jumlah jualan (RM)",auto.direct.pos,true)+
    field("direct_sale","cash","Cash diterima (RM)",auto.direct.cash)+
    field("direct_sale","expected","Transfer / QR (RM)",auto.direct.transfer,true)}
  ];
  el("tsCards").innerHTML=defs.map(x=>'<section class="menu" style="padding:13px;margin:12px 0"><h3>'+x.title+'</h3><p>'+x.desc+'</p>'+x.body+'<div id="ts_preview_'+x.key+'" style="padding:10px;background:#f5f5f5;border-radius:8px"></div></section>').join("");
  ["qalbi","delivery_apps","online_sale"].forEach(k=>["reported","cash","rentExpected","rentTaken","deductions","received"].forEach(f=>el("ts_"+k+"_"+f)?.addEventListener("input",preview)));\n  el("ts_direct_sale_cash")?.addEventListener("input",preview);
  preview();
 }
 function values(key){
  if(key==="qalbi"){
   const sales=num(key,"reported"),cash=num(key,"cash"),rent=num(key,"rentTaken"),ded=num(key,"deductions");
   return {sales,cash,ded,rent,expected:Math.max(0,sales-cash-rent-ded),received:num(key,"received"),rentExpected:num(key,"rentExpected")};
  }
  if(key==="delivery_apps"||key==="online_sale"){
   const sales=num(key,"reported"),ded=num(key,"deductions"),cash=key==="online_sale"?(auto.online.cash||0):0;
   return {sales,cash,ded,rent:0,expected:Math.max(0,sales-cash-ded),received:num(key,"received"),rentExpected:0};
  }
  const sales=auto.direct.pos||0,cash=num("direct_sale","cash");\n  const transfer=Math.max(0,sales-cash);\n  return {sales,cash,ded:0,rent:0,expected:transfer,received:transfer,rentExpected:0};
 }
 function preview(){
  ["qalbi","delivery_apps","online_sale","direct_sale"].forEach(k=>{
   const v=values(k),pos=k==="qalbi"?0:k==="delivery_apps"?auto.apps.pos:k==="online_sale"?auto.online.pos:auto.direct.pos;
   const diff=v.received-v.expected;
   const box=el("ts_preview_"+k);if(!box)return;
   box.innerHTML=(k!=="qalbi"?'<p>Beza POS / rekod: <b>'+tsMoney(pos-v.sales)+'</b></p>':"")+
    '<p>Cash: '+tsMoney(v.cash)+' · Transfer sepatutnya: <b>'+tsMoney(v.expected)+'</b></p>'+
    (k==="qalbi"?'<p>Sewa: '+tsMoney(v.rentExpected)+' sepatutnya · '+tsMoney(v.rent)+' dipotong</p>':"")+
    (k==="direct_sale"?'<p>Transfer/QR POS direkod: '+tsMoney(v.received)+'</p>':'<p>Transfer diterima: '+tsMoney(v.received)+' · Beza: <b>'+tsMoney(diff)+'</b> '+(Math.abs(diff)<0.005?'✓ Tally':diff<0?'(Kurang)':'(Lebih)')+'</p>');
  });
 }
 async function loadHistory(){
  const {data,error}=await db.from("daily_transaction_settlements").select("*").order("settlement_date",{ascending:false}).limit(40);
  if(error){el("tsHistory").textContent="Gagal baca rekod: "+error.message;return;}
  if(!data?.length){el("tsHistory").textContent="Belum ada rekod settlement.";return;}
  const labels={qalbi:"Qalbi",delivery_apps:"Grab/Shopee/Panda",online_sale:"Online Sale",direct_sale:"Direct Sale"};
  el("tsHistory").innerHTML=data.map(x=>'<section class="menu" style="padding:10px;margin:7px 0"><b>'+x.settlement_date+' · '+labels[x.sale_source]+'</b><p>Jualan: '+tsMoney(x.reported_sales_amount)+' · Cash: '+tsMoney(x.cash_amount)+'</p><p>Transfer dijangka: '+tsMoney(x.transfer_expected)+' · Diterima: '+tsMoney(x.transfer_received)+'</p><p>Potongan: '+tsMoney(x.deductions_amount)+(x.sale_source==="qalbi"?' · Sewa: '+tsMoney(x.rent_deducted):"")+'</p></section>').join("");
 }
 async function loadDate(){
  const date=el("tsDate").value;if(!date)return;
  el("tsStatus").textContent="Mengambil rekod POS dan online...";
  try{
   auto=await tsAutoSales(date);
   const {data,error}=await db.from("daily_transaction_settlements").select("*").eq("settlement_date",date);
   if(error)throw error;saved=data||[];
   renderCards();el("tsStatus").textContent="Data jualan berjaya dimuatkan.";
  }catch(e){el("tsStatus").textContent="Gagal mengambil data: "+(e.message||String(e));}
 }
 async function saveAll(){
  const date=el("tsDate").value;if(!date){el("tsStatus").textContent="Pilih tarikh.";return;}
  const payload=["qalbi","delivery_apps","online_sale","direct_sale"].map(key=>{
   const v=values(key);
   return {settlement_date:date,sale_source:key,pos_sales_amount:key==="qalbi"?0:key==="delivery_apps"?auto.apps.pos:key==="online_sale"?auto.online.pos:auto.direct.pos,
    reported_sales_amount:v.sales,cash_amount:v.cash,deductions_amount:v.ded,rent_expected:v.rentExpected,rent_deducted:v.rent,
    transfer_expected:v.expected,transfer_received:v.received,updated_at:new Date().toISOString(),
    notes:saved.find(x=>x.sale_source===key)?.notes||null};
  });
  el("tsSave").disabled=true;el("tsStatus").textContent="Menyimpan...";
  try{
   const {error}=await db.from("daily_transaction_settlements").upsert(payload,{onConflict:"settlement_date,sale_source"});
   if(error)throw error;el("tsStatus").textContent="✓ Semua 4 sumber transaksi berjaya disimpan.";
   await loadDate();await loadHistory();
  }catch(e){el("tsStatus").textContent="Gagal simpan: "+(e.message||String(e));}
  finally{el("tsSave").disabled=false;}
 }
 el("tsReload").onclick=loadDate;el("tsDate").onchange=loadDate;el("tsSave").onclick=saveAll;el("tsBack").onclick=dashboard;
 loadDate();loadHistory();
}
