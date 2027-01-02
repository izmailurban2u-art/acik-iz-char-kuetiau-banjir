// POS PRINT — ESC/POS 58mm melalui Bluetooth Classic (Web Serial, Chrome Android 138+)
let posSerialPort=null;
function posPrinterPage(){
 app.innerHTML='<h2>🖨️ Setup Printer Thermal</h2><section class="menu"><b>Printer: MPT-II · 58mm · Bluetooth</b><ol><li>Pastikan MPT-II sudah dipasangkan dalam tetapan Bluetooth Android.</li><li>Buka POS menggunakan Google Chrome terkini (Chrome 138 atau lebih baharu).</li><li>Tekan Sambung Printer dan pilih MPT-II dalam senarai.</li><li>Selepas bersambung, tekan Uji Cetak.</li></ol><p id="posPrinterStatus">Belum disambungkan. Printer tidak perlu di-reset atau diubah setting.</p></section><button id="posConnectPrinter" style="width:100%;padding:14px">🔗 Sambung Printer Bluetooth</button><button id="posTestPrint" style="width:100%;padding:14px;margin-top:8px">🧾 Uji Cetak Direct</button><button id="posPrinterBack" style="width:100%;margin-top:8px">Kembali ke POS</button>';
 document.getElementById("posConnectPrinter").onclick=posConnectPrinter;
 document.getElementById("posTestPrint").onclick=posPrintTest;
 document.getElementById("posPrinterBack").onclick=posStartPage;
}
async function posOpenSerialPort(requestIfNeeded=true){
 if(!("serial" in navigator))throw new Error("Direct Bluetooth tidak disokong oleh browser ini. Gunakan Google Chrome 138 atau lebih baharu.");
 if(posSerialPort && posSerialPort.writable)return posSerialPort;
 const granted=await navigator.serial.getPorts();
 if(granted.length===1)posSerialPort=granted[0];
 else if(requestIfNeeded)posSerialPort=await navigator.serial.requestPort();
 else throw new Error("Printer belum dipilih. Tekan Sambung Printer dahulu.");
 if(!posSerialPort.writable)await posSerialPort.open({baudRate:9600});
 return posSerialPort;
}
async function posConnectPrinter(){
 const status=document.getElementById("posPrinterStatus");
 try{
  if(!("serial" in navigator))throw new Error("Browser belum menyokong direct Bluetooth. Sila guna Google Chrome 138 atau lebih baharu.");
  posSerialPort=await navigator.serial.requestPort();
  if(!posSerialPort.writable)await posSerialPort.open({baudRate:9600});
  if(status)status.textContent="Printer sudah disambungkan. Boleh tekan Uji Cetak.";
  alert("Printer berjaya disambungkan. Tekan Uji Cetak.");
 }catch(error){
  if(status)status.textContent=error.message||String(error);
  if(error.name!=="NotFoundError")alert("Tak dapat sambung printer: "+(error.message||String(error)));
 }
}
async function posSendRawbt(text){
 try{
  const port=await posOpenSerialPort(true);
  const body=new TextEncoder().encode(text);
  const payload=new Uint8Array(body.length+7);
  payload.set([0x1b,0x40],0);
  payload.set(body,2);
  payload.set([0x0a,0x0a,0x1b,0x64,0x03],body.length+2);
  const writer=port.writable.getWriter();
  try{await writer.write(payload);}finally{writer.releaseLock();}
 }catch(error){
  if(error.name!=="NotFoundError")alert("Cetakan gagal: "+(error.message||String(error)));
  return false;
 }
 return true;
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


function posBuildDraftBill(invoice){
 const d=new Date(invoice.created_at||Date.now());
 const date=d.toLocaleString("ms-MY",{timeZone:"Asia/Kuala_Lumpur",hour12:false});
 const type=invoice.sale_source==="POS_MAKAN"?"MAKAN":invoice.sale_source==="POS_BUNGKUS"?"BUNGKUS":"ORDER APPS";
 const lines=["ACIK IZ","CHAR KUETIAU BANJIR","--------------------------------","BIL SEMENTARA",type+" · INVOICE #"+invoice.invoice_no];
 if(invoice.table_no)lines.push("MEJA: "+invoice.table_no);
 lines.push(date,"--------------------------------");
 (invoice.items||[]).forEach(item=>{
  lines.push(String(item.name||"ITEM").toUpperCase());
  if(item.choice)lines.push("  "+String(item.choice));
  (item.addons||[]).forEach(a=>lines.push("  + "+a.name));
  const unit=Number(item.price||0)+((item.addons||[]).reduce((s,a)=>s+Number(a.price||0),0));
  lines.push(posReceiptLine("  "+item.qty+" x RM"+unit.toFixed(2),"RM"+(unit*Number(item.qty||1)).toFixed(2)));
 });
 lines.push("--------------------------------");
 if(Number(invoice.discount_amount||0)>0)lines.push(posReceiptLine("DISKAUN","-RM"+Number(invoice.discount_amount).toFixed(2)));
 lines.push(posReceiptLine("JUMLAH","RM"+Number(invoice.total_amount||0).toFixed(2)),"STATUS: BELUM BAYAR","STATUS: BELUM LOCK","--------------------------------","BIL SEMENTARA SAHAJA","Terima kasih, Boss!","Dari kuali turun ke hati","","","","");
 return lines.join("\n");
}
async function posPrintDraftBill(invoice){return await posSendRawbt(posBuildDraftBill(invoice));}
