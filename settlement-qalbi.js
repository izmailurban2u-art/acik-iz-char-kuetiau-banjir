// SETTLEMENT QALBI — padanan jualan POS, potongan dan pindahan bank
function qalbiMoney(v){return "RM"+Number(v||0).toFixed(2);}
function qalbiDateRange(date){
 const start=new Date(date+"T00:00:00+08:00");
 const end=new Date(start);end.setUTCDate(end.getUTCDate()+1);
 return {from:start.toISOString(),to:end.toISOString()};
}
async function qalbiGetPosSales(date){
 const range=qalbiDateRange(date);
 const {data,error}=await db.from("pos_sales").select("total_amount,sale_source")
  .gte("created_at",range.from).lt("created_at",range.to).in("sale_source",["POS_MAKAN","POS_BUNGKUS"]);
 if(error)throw error;
 return (data||[]).reduce((sum,row)=>sum+Number(row.total_amount||0),0);
}
function qalbiSettlementPage(){
 const today=new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Kuala_Lumpur"});
 app.innerHTML=`
 <h2>🏦 Settlement Qalbi</h2>
 <p>Padankan jualan POS dengan penyata dan transfer Qalbi.</p>
 <section class="menu" style="padding:14px;margin:12px 0">
  <label>Tarikh jualan</label><input id="qalbiDate" type="date" value="${today}" style="width:100%;padding:11px;margin:6px 0 10px">
  <button id="qalbiLoad" style="width:100%;padding:11px">Ambil Jualan POS</button>
  <p>Jumlah POS: <b id="qalbiPosTotal">RM0.00</b></p>
  <label>Jumlah jualan dalam penyata Qalbi (RM)</label><input id="qalbiSales" type="number" min="0" step="0.01" value="0" style="width:100%;padding:11px;margin:6px 0 10px">
  <label>Sewa sepatutnya (RM)</label><input id="qalbiRentExpected" type="number" min="0" step="0.01" value="20" style="width:100%;padding:11px;margin:6px 0 10px">
  <label>Sewa dipotong Qalbi (RM)</label><input id="qalbiRentTaken" type="number" min="0" step="0.01" value="0" style="width:100%;padding:11px;margin:6px 0 10px">
  <label>Potongan lain (RM)</label><input id="qalbiOther" type="number" min="0" step="0.01" value="0" style="width:100%;padding:11px;margin:6px 0 10px">
  <label>Jumlah transfer diterima (RM)</label><input id="qalbiTransfer" type="number" min="0" step="0.01" value="0" style="width:100%;padding:11px;margin:6px 0 10px">
  <label>Catatan / butiran potongan lain</label><textarea id="qalbiNotes" rows="2" style="width:100%;padding:11px;margin:6px 0 10px"></textarea>
  <div id="qalbiPreview" class="menu" style="padding:12px;margin:10px 0"></div>
  <button id="qalbiSave" style="width:100%;padding:13px">Simpan Settlement</button>
  <p id="qalbiStatus"></p>
 </section>
 <h3>Rekod Settlement Terdahulu</h3><div id="qalbiHistory">Memuatkan...</div>
 <button id="qalbiBack" style="width:100%;padding:12px">⬅ Kembali</button>`;
 const el=id=>document.getElementById(id);
 let posTotal=0;
 const n=id=>Math.max(0,Number(el(id).value||0));
 function preview(){
  const sales=n("qalbiSales"),rent=n("qalbiRentTaken"),other=n("qalbiOther"),transfer=n("qalbiTransfer");
  const expected=sales-rent-other,delta=transfer-expected;
  el("qalbiPreview").innerHTML="<b>Semakan automatik</b><p>Beza POS vs penyata Qalbi: <b>"+qalbiMoney(posTotal-sales)+"</b></p><p>Sewa: "+qalbiMoney(n("qalbiRentExpected"))+" sepatutnya · "+qalbiMoney(rent)+" dipotong · beza "+qalbiMoney(rent-n("qalbiRentExpected"))+"</p><p>Transfer sepatutnya: <b>"+qalbiMoney(expected)+"</b></p><p>Beza transfer sebenar: <b>"+qalbiMoney(delta)+"</b> "+(Math.abs(delta)<0.005?"✓ Tally":delta<0?"(Kurang)":"(Lebih)")+"</p>";
 }
 ["qalbiSales","qalbiRentExpected","qalbiRentTaken","qalbiOther","qalbiTransfer"].forEach(id=>el(id).addEventListener("input",preview));
 el("qalbiLoad").onclick=async()=>{
  const date=el("qalbiDate").value;if(!date){el("qalbiStatus").textContent="Pilih tarikh dahulu.";return;}
  el("qalbiStatus").textContent="Mengambil jumlah POS...";
  try{posTotal=await qalbiGetPosSales(date);el("qalbiPosTotal").textContent=qalbiMoney(posTotal);preview();el("qalbiStatus").textContent="Jualan POS berjaya diambil.";}
  catch(e){el("qalbiStatus").textContent="Gagal ambil POS: "+e.message;}
 };
 el("qalbiSave").onclick=async()=>{
  const date=el("qalbiDate").value;if(!date){el("qalbiStatus").textContent="Pilih tarikh dahulu.";return;}
  const payload={settlement_date:date,pos_sales_amount:posTotal,qalbi_sales_amount:n("qalbiSales"),rent_expected:n("qalbiRentExpected"),rent_deducted:n("qalbiRentTaken"),other_deductions:n("qalbiOther"),transfer_amount:n("qalbiTransfer"),notes:el("qalbiNotes").value.trim()||null};
  el("qalbiSave").disabled=true;el("qalbiStatus").textContent="Menyimpan...";
  try{
   const {error}=await db.from("qalbi_settlements").upsert(payload,{onConflict:"settlement_date"});
   if(error)throw error;
   el("qalbiStatus").textContent="✓ Settlement berjaya disimpan.";
   await qalbiLoadHistory();
  }catch(e){el("qalbiStatus").textContent="Gagal simpan: "+e.message;}
  finally{el("qalbiSave").disabled=false;}
 };
 async function qalbiLoadHistory(){
  const box=el("qalbiHistory");box.textContent="Memuatkan...";
  const {data,error}=await db.from("qalbi_settlements").select("settlement_date,pos_sales_amount,qalbi_sales_amount,rent_expected,rent_deducted,other_deductions,transfer_amount,notes").order("settlement_date",{ascending:false}).limit(30);
  if(error){box.textContent="Gagal membaca rekod: "+error.message;return;}
  if(!data?.length){box.textContent="Belum ada settlement direkodkan.";return;}
  box.innerHTML=data.map(x=>{
   const net=Number(x.qalbi_sales_amount)-Number(x.rent_deducted)-Number(x.other_deductions);
   const diff=Number(x.transfer_amount)-net;
   return '<section class="menu" style="padding:12px;margin:8px 0"><b>'+x.settlement_date+'</b><p>POS: '+qalbiMoney(x.pos_sales_amount)+' · Penyata Qalbi: '+qalbiMoney(x.qalbi_sales_amount)+'</p><p>Sewa: '+qalbiMoney(x.rent_deducted)+' / sepatutnya '+qalbiMoney(x.rent_expected)+' · Potongan lain: '+qalbiMoney(x.other_deductions)+'</p><p>Transfer: '+qalbiMoney(x.transfer_amount)+' · Beza: <b>'+qalbiMoney(diff)+'</b></p>'+(x.notes?'<small>'+String(x.notes).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))+'</small>':'')+'</section>';
  }).join("");
 }
 async function qalbiLoadSelectedDate(){
  const date=el("qalbiDate").value;
  if(!date)return;
  const {data,error}=await db.from("qalbi_settlements").select("*").eq("settlement_date",date).maybeSingle();
  if(error){el("qalbiStatus").textContent="Gagal membaca settlement tarikh ini: "+error.message;return;}
  if(data){
   el("qalbiSales").value=data.qalbi_sales_amount;
   el("qalbiRentExpected").value=data.rent_expected;
   el("qalbiRentTaken").value=data.rent_deducted;
   el("qalbiOther").value=data.other_deductions;
   el("qalbiTransfer").value=data.transfer_amount;
   el("qalbiNotes").value=data.notes||"";
  }else{
   el("qalbiSales").value=0;el("qalbiRentExpected").value=20;
   el("qalbiRentTaken").value=0;el("qalbiOther").value=0;
   el("qalbiTransfer").value=0;el("qalbiNotes").value="";
  }
  preview();
  await el("qalbiLoad").onclick();
  if(!data){el("qalbiSales").value=posTotal;preview();}
 }
 el("qalbiDate").addEventListener("change",qalbiLoadSelectedDate);
 el("qalbiBack").onclick=dashboard;
 qalbiLoadHistory();
 qalbiLoadSelectedDate();
}
