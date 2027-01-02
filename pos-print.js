// POS PRINT — ESC/POS 58mm melalui RawBT Android
const POS_RAWBT_PLAY_URL="https://play.google.com/store/apps/details?id=ru.a402d.rawbtprinter";
function posPrinterPage(){
 app.innerHTML='<h2>🖨️ Setup Printer Thermal</h2><section class="menu"><b>Printer sasaran: MPT-II · 58mm · Bluetooth</b><ol><li>Pasangkan MPT-II dengan telefon melalui tetapan Bluetooth Android.</li><li>Buka RawBT dan pilih Connection: Bluetooth.</li><li>Pilih nama printer MPT-II / MPT-ll.</li><li>Pilih driver ESC/POS General dan saiz kertas 58mm.</li><li>Simpan tetapan, kemudian tekan Uji Cetak di bawah.</li></ol><p>RawBT diperlukan sebagai jambatan cetakan Android.</p><a href="'+POS_RAWBT_PLAY_URL+'" target="_blank" rel="noopener">Pasang / buka RawBT di Google Play</a></section><button id="posTestPrint" style="width:100%;padding:14px">🧾 Uji Cetak</button><button id="posPrinterBack" style="width:100%;margin-top:8px">Kembali ke POS</button>';
 document.getElementById("posTestPrint").onclick=posPrintTest;
 document.getElementById("posPrinterBack").onclick=posStartPage;
}
function posEscposBase64(text){
 const encoder=new TextEncoder();
 const body=encoder.encode(text);
 const bytes=new Uint8Array(2+body.length+5);
 bytes[0]=0x1b;bytes[1]=0x40;bytes.set(body,2);
 bytes.set([0x0a,0x0a,0x1b,0x64,0x03],2+body.length);
 let binary="";
 for(let i=0;i<bytes.length;i++)binary+=String.fromCharCode(bytes[i]);
 return btoa(binary);
}
window.posNativePrintResult=function(ok,message){
 alert(message);
};
function posSendRawbt(text){
 const payload=posEscposBase64(text);
 if(window.AcikIzPrinter && typeof window.AcikIzPrinter.printBase64==="function"){
  window.AcikIzPrinter.printBase64(payload);
  return;
 }
 window.location.href="rawbt:base64,"+payload;
}
function posPrintTest(){
 const lines=["ACIK IZ","CHAR KUETIAU BANJIR","--------------------------------","UJIAN PRINTER BERJAYA?","MPT-II / BLUETOOTH / 58MM","--------------------------------","DARI KUALI TURUN KE HATI","","","",""];
 posSendRawbt(lines.join("\n"));
}
function posReceiptLine(left,right,width=32){
 left=String(left||"");right=String(right||"");
 const maxLeft=Math.max(1,width-right.length-1);
 if(left.length>maxLeft)left=left.slice(0,maxLeft);
 return left+" ".repeat(Math.max(1,width-left.length-right.length))+right;
}
function posBuildReceipt(sale){
 const d=new Date(sale.created_at||Date.now());
 const date=d.toLocaleString("ms-MY",{timeZone:"Asia/Kuala_Lumpur",hour12:false});
 const type=sale.sale_source==="POS_MAKAN"?"MAKAN":sale.sale_source==="POS_BUNGKUS"?"BUNGKUS":"ORDER APPS";
 const lines=["ACIK IZ","CHAR KUETIAU BANJIR","--------------------------------",type+" #"+sale.sale_no];
 if(sale.table_no)lines.push("MEJA: "+sale.table_no);
 lines.push(date,"--------------------------------");
 (sale.items||[]).forEach(item=>{
  lines.push(String(item.name||"ITEM").toUpperCase());
  if(item.choice)lines.push("  "+String(item.choice));
  (item.addons||[]).forEach(a=>lines.push("  + "+a.name));
  const unit=Number(item.price||0)+((item.addons||[]).reduce((s,a)=>s+Number(a.price||0),0));
  lines.push(posReceiptLine("  "+item.qty+" x RM"+unit.toFixed(2),"RM"+(unit*Number(item.qty||1)).toFixed(2)));
 });
 lines.push("--------------------------------");
 if(Number(sale.discount_amount||0)>0)lines.push(posReceiptLine("DISKAUN","-RM"+Number(sale.discount_amount).toFixed(2)));
 lines.push(posReceiptLine("JUMLAH","RM"+Number(sale.total_amount||0).toFixed(2)),"BAYAR: "+sale.payment_method,"--------------------------------","Terima kasih, Boss!","Dari kuali turun ke hati","","","","");
 return lines.join("\n");
}
function posShowReceiptActions(sale){
 const panel=document.createElement("section");
 panel.className="menu";panel.style.padding="14px";
 panel.innerHTML='<h3>✅ Jualan #'+sale.sale_no+' disimpan</h3><p>Kos bahan diketahui: '+posHarga(sale.kos_diketahui)+' · Kos penuh belum lengkap.</p><button id="posPrintReceipt" style="width:100%;padding:13px">🖨️ Cetak Resit</button><button id="posNewSale" style="width:100%;padding:12px;margin-top:8px">Jualan Baharu</button>';
 app.insertBefore(panel,app.firstChild);
 document.getElementById("posPrintReceipt").onclick=()=>posSendRawbt(posBuildReceipt(sale));
 document.getElementById("posNewSale").onclick=posStartPage;
}


async function posReprintPage(){
 app.innerHTML='<h2>🧾 Reprint Bill</h2><p id="posReprintStatus">Mengambil rekod jualan...</p><div id="posReprintList"></div><button id="posReprintBack" style="width:100%;padding:12px;margin-top:10px">⬅ Kembali ke POS</button>';
 document.getElementById("posReprintBack").onclick=posStartPage;
 const status=document.getElementById("posReprintStatus"),list=document.getElementById("posReprintList");
 try{
  const {data,error}=await db.from("pos_sales").select("id,sale_no,sale_source,table_no,items,total_amount,discount_amount,payment_method,created_at").order("created_at",{ascending:false}).limit(100);
  if(error)throw error;
  status.textContent=data?.length?"Pilih bill untuk cetak semula.":"Belum ada rekod jualan.";
  list.innerHTML=(data||[]).map((sale,i)=>{
   const type=sale.sale_source==="POS_MAKAN"?"Makan":sale.sale_source==="POS_BUNGKUS"?"Bungkus":"Order Apps";
   const date=new Date(sale.created_at).toLocaleString("ms-MY",{timeZone:"Asia/Kuala_Lumpur"});
   return '<section class="menu" style="padding:12px;margin:8px 0"><b>#'+posItemReportEsc(String(sale.sale_no))+' · '+type+'</b><br>'+date+'<br>'+posHarga(sale.total_amount)+' · '+posItemReportEsc(sale.payment_method||"")+'<button data-reprint="'+i+'" style="width:100%;padding:12px;margin-top:8px">🖨️ Reprint Bill</button><button data-delete-sale="'+i+'" style="width:100%;padding:10px;margin-top:6px;background:#fee2e2;color:#991b1b">🗑️ Delete Bill (Wastage)</button></section>';
  }).join("");
  list.querySelectorAll("[data-delete-sale]").forEach(button=>{button.onclick=async()=>{const sale=data[Number(button.dataset.deleteSale)];if(!confirm("Padam jualan #"+sale.sale_no+"? Stok kekal keluar sebagai wastage."))return;button.disabled=true;const {error}=await db.rpc("pos_delete_sale",{p_sale_id:sale.id});if(error){alert("Gagal delete: "+error.message);button.disabled=false;return;}alert("Bill dipadam. Rekod stok kekal sebagai wastage.");await posReprintPage();};});
  list.querySelectorAll("[data-reprint]").forEach(button=>{
   button.onclick=()=>posSendRawbt(posBuildReceipt(data[Number(button.dataset.reprint)]));
  });
 }catch(error){status.textContent="Gagal mengambil rekod: "+(error.message||String(error));}
}
