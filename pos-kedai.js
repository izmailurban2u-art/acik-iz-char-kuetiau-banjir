// POS FLOW — aliran POS Kedai. Invoice makan/bungkus disimpan terbuka sehingga dikunci.
let posMode="POS_MAKAN",posCategory=0,posTableNo="";
async function posKedaiPage(){posCart=[];posDiscountAmount=0;posCategory=0;posTableNo="";posLastReceipt=null;posInvoiceId=null;posInvoiceNo=null;posStartPage();}
function posStartPage(){
 app.innerHTML='<style id="posDisplayStyle">.pos-choice{display:block;width:100%;padding:24px 16px;margin:12px 0;border:2px solid #222;border-radius:14px;background:#fff;color:#171717;text-align:left}.pos-choice h3{font-size:24px;margin:0 0 7px}.pos-choice p{margin:0;color:#333;font-size:16px}.pos-table-frame{height:min(58vh,520px);min-height:300px;overflow-y:auto;overscroll-behavior:contain;border:2px solid #333;border-radius:14px;background:#f3f3f3;padding:10px;margin:14px 0}.pos-table-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.pos-table{width:100%;min-height:300px;border:3px solid #222;border-radius:18px;background:#fff;color:#111;padding:12px;font-weight:900;font-size:72px;touch-action:manipulation}.pos-table.free{background:#fff;color:#111;border-color:#333}.pos-table-slot{min-height:300px;visibility:hidden}.pos-choice{padding:28px}</style><h2>🧾 POS Kedai Acik Iz</h2><p>Pilih jenis pesanan.</p><button class="pos-choice" id="posMakan"><h3>🍽️ DINE IN</h3><p>Pilih meja 1–23 · tekan nombor meja</p></button><button class="pos-choice" id="posBungkus"><h3>🥡 TAKE AWAY</h3><p>Terus buka pesanan bungkus</p></button><button class="pos-choice" id="posApps"><h3>🛵 ORDER APPS</h3><p>Masukkan menu delivery</p></button><section class="menu" style="padding:14px;margin-top:12px"><h3>📂 Invoice Terbuka</h3><div id="posOpenInvoices">Memuatkan...</div></section><button id="posReprint" style="width:100%;padding:12px;margin-top:8px">🧾 Reprint Bill</button><button id="posStockOpen" style="width:100%;padding:12px;margin-top:8px">📦 Stok & Low Stock</button><button id="posPrinterSetup" style="width:100%;margin:8px 0">🖨️ Setup / Uji Printer Thermal</button><button id="posBack">⬅ Kembali</button>';
 document.getElementById("posMakan").onclick=posTablePage;
 document.getElementById("posBungkus").onclick=()=>posCreateAndBegin("POS_BUNGKUS");
 document.getElementById("posApps").onclick=()=>posBegin("APPS_DELIVERY");
 document.getElementById("posStockOpen").onclick=posStockPage;
 document.getElementById("posPrinterSetup").onclick=posPrinterPage;
 document.getElementById("posReprint").onclick=posReprintPage;
 document.getElementById("posBack").onclick=dashboard;
 posLoadOpenInvoices();
}
async function posTablePage(){
 app.innerHTML='<h2>🍽️ DINE IN</h2><p>Pilih nombor meja.</p><div class="pos-table-frame"><div id="posTableGrid" class="pos-table-grid">Memuatkan meja...</div></div><button id="posBack" style="width:100%;padding:13px">⬅ Kembali</button>';
 document.getElementById("posBack").onclick=posStartPage;
 const grid=document.getElementById("posTableGrid");
 const {data,error}=await db.from("pos_invoices").select("id,invoice_no,table_no,items,total_amount,discount_amount,updated_at").eq("status","open").eq("sale_source","POS_MAKAN");
 if(error){grid.textContent="Gagal semak status meja: "+error.message;return;}
 const openByTable={};
 (data||[]).forEach(invoice=>{const n=String(invoice.table_no||"");if(n&&!openByTable[n])openByTable[n]=invoice;});
 grid.innerHTML=Array.from({length:23},(_,i)=>{
  const n=String(i+1),busy=!!openByTable[n];
  return busy?'<div class="pos-table-slot" aria-hidden="true"></div>':'<button class="pos-table free" data-pos-table="'+n+'" aria-label="Meja '+n+'">'+n+'</button>';
 }).join("");
 grid.querySelectorAll("[data-pos-table]").forEach(button=>button.onclick=()=>{
  const n=button.dataset.posTable,invoice=openByTable[n];
  posTableNo=n;
  if(invoice)posBegin("POS_MAKAN",invoice);
  else posCreateAndBegin("POS_MAKAN",n);
 });
}
async function posBegin(mode,invoice=null){
 posMode=mode;posCategory=0;posActiveItem=null;
 posInvoiceId=invoice?.id||null;posInvoiceNo=invoice?.invoice_no||null;posDraftSaveError=null;
 posTableNo=mode==="POS_MAKAN"?(invoice?.table_no||posTableNo):"";
 posCart=invoice?.items?JSON.parse(JSON.stringify(invoice.items)):[];
 app.innerHTML="<h2>Memuatkan menu...</h2>";
 const {data,error}=await db.from("menu_controls").select("item_key,is_available");
 if(error){app.innerHTML='<h2>Gagal memuatkan menu</h2><p>'+String(error.message)+'</p><button id="posBack">Kembali</button>';document.getElementById("posBack").onclick=posBackToInvoiceList;return;}
 posControls={};(data||[]).forEach(x=>posControls[x.item_key]=x.is_available===true);
 await posLoadCostMap();posRender();
}
function posRender(){
 const isApps=posMode==="APPS_DELIVERY";
 const title=posMode==="POS_MAKAN"?"Makan · Meja "+posTableNo:posMode==="POS_BUNGKUS"?"Bungkus":"Order Apps";
 const invoiceLabel=!isApps&&posInvoiceNo?" · Invoice #"+posInvoiceNo:"";
 const tabs=POS_MENU_DATA.map((g,i)=>'<button data-poscat="'+i+'" style="padding:10px;white-space:nowrap;background:'+(i===posCategory?'#b42318':'#eee')+';color:'+(i===posCategory?'white':'#222')+'">'+g.group+'</button>').join("");
 const items=POS_MENU_DATA[posCategory].items.filter(x=>posControlOn(x.key)).map(x=>'<button data-positem="'+POS_MENU_DATA[posCategory].items.indexOf(x)+'" style="padding:13px;text-align:left;background:white;border:1px solid #ddd;border-radius:9px"><b>'+x.name+'</b><p style="margin:7px 0 0;color:#b42318;font-weight:bold">'+posHarga(x.price)+'</p><small style="display:block;margin-top:5px;color:#555">'+posKosPaparan(x)+'</small></button>').join("");
 const cart=posCart.map((x,i)=>'<div style="padding:9px 0;border-bottom:1px solid #ddd"><b>'+x.name+'</b><div style="font-size:12px">'+(x.choice||"")+(x.addons.length?" · "+x.addons.map(a=>a.name).join(", "):"")+'</div><div>'+posHarga(posItemTotal(x))+' <button data-posminus="'+i+'">−</button> '+x.qty+' <button data-posplus="'+i+'">+</button> <button data-posremove="'+i+'">×</button></div></div>').join("");
 const paymentUI=isApps?'<p style="padding:10px;background:#fff3cd;border-radius:8px">💳 Bayaran Order Apps: <b>Transfer (automatik)</b></p><button id="posSave" style="width:100%;padding:14px;margin-top:10px" '+(!posCart.length?'disabled':'')+'>Simpan Jualan Apps</button>':'<p id="posDraftStatus" style="font-size:13px">Menyimpan invoice...</p><label>Kaedah bayaran (pilih sebelum lock)</label><select id="posPayment" style="width:100%;padding:12px"><option value="">Pilih bila pelanggan selesai</option><option value="Tunai">Tunai</option><option value="Transfer">Transfer</option><option value="QR">QR</option></select><button id="posLockInvoice" style="width:100%;padding:14px;margin-top:10px" '+(!posCart.length?'disabled':'')+'>🔒 Lock Invoice</button><button id="posSubmitOrder" style="width:100%;padding:14px;margin-top:10px;background:#fff3cd;color:#222;border:2px solid #8a5a00;border-radius:9px" '+(!posCart.length?'disabled':'')+'>📄 Submit Order · Cetak Bil Sementara</button>';
 app.innerHTML='<h2>🧾 '+title+invoiceLabel+'</h2><p>Harga menu sama dengan senarai harga Git Order. Cili jeruk termasuk automatik.</p><div style="display:flex;gap:7px;overflow:auto;margin:10px 0">'+tabs+'</div><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">'+items+'</div><section id="posCustom" class="menu" style="display:none;padding:13px;margin-top:12px"></section><section class="menu" style="padding:13px;margin-top:14px"><h3>🛒 Pesanan</h3>'+(cart||"<p>Belum ada menu.</p>")+(isApps?"":'<div style="margin-top:10px"><label>Diskaun</label><select id="posDiscountType" style="width:100%;padding:9px"><option value="rm">RM</option><option value="percent">%</option></select><input id="posDiscountValue" type="number" min="0" step="0.01" placeholder="Masukkan diskaun" style="width:100%;padding:10px;margin-top:5px" value="'+(posDiscountAmount||0)+'"><p>Subtotal: '+posHarga(posCartTotal())+'</p><p>Diskaun: -'+posHarga(posDiscountAmount)+'</p></div>')+'<h2 style="text-align:right">Jumlah: '+posHarga(isApps?posCartTotal():posNetTotal())+'</h2>'+paymentUI+'</section><button id="posBack" style="width:100%;padding:12px;margin-top:12px">⬅ Kembali ke POS</button>';
 document.querySelectorAll("[data-poscat]").forEach(b=>b.onclick=()=>{posCategory=Number(b.dataset.poscat);posActiveItem=null;posRender();});
 document.querySelectorAll("[data-positem]").forEach(b=>b.onclick=()=>posChooseItem(POS_MENU_DATA[posCategory].items[Number(b.dataset.positem)]));
 document.querySelectorAll("[data-posminus]").forEach(b=>b.onclick=()=>posChangeQty(Number(b.dataset.posminus),-1));
 document.querySelectorAll("[data-posplus]").forEach(b=>b.onclick=()=>posChangeQty(Number(b.dataset.posplus),1));
 document.querySelectorAll("[data-posremove]").forEach(b=>b.onclick=()=>posRemoveItem(Number(b.dataset.posremove)));
 if(isApps)document.getElementById("posSave").onclick=posSaveSale;
 else {document.getElementById("posLockInvoice").onclick=posLockCurrentInvoice;document.getElementById("posSubmitOrder").onclick=posSubmitOrderDraft;document.getElementById("posDiscountValue").onchange=()=>posSetDiscount(document.getElementById("posDiscountValue").value,document.getElementById("posDiscountType").value);document.getElementById("posDiscountType").onchange=()=>{document.getElementById("posDiscountValue").value=0;posSetDiscount(0,document.getElementById("posDiscountType").value);};posPersistDraft();}
 document.getElementById("posBack").onclick=isApps?posStartPage:posBackToInvoiceList;
}
function posChooseItem(item){
 posActiveItem=item;const box=document.getElementById("posCustom");
 const choices=item.choice?.length?'<label>Pilihan menu</label><select id="posChoice" style="width:100%;padding:10px"><option value="">Pilih...</option>'+item.choice.map((c,i)=>'<option value="'+c+'" '+(item.choiceKeys?.[i]&&!posControlOn(item.choiceKeys[i])?'disabled':'')+'>'+c+'</option>').join("")+'</select>':"";
 const addons=(item.addons||[]).map(name=>{const a=POS_ADDON_DATA.find(x=>x.name===name);return a&&posControlOn(a.key)?'<label style="display:block;padding:7px 0"><input type="checkbox" id="posAddon_'+a.key+'"> '+a.name+' (+ '+posHarga(a.price)+')</label>':""}).join("");
 box.innerHTML='<h3>'+item.name+'</h3>'+choices+'<p id="posCostPreview" style="font-weight:bold;color:#18794e">'+posKosPaparan(item)+'</p>'+(addons?'<p>Add-on pilihan</p>'+addons:"")+'<label>Kuantiti</label><input id="posQty" type="number" min="1" value="1" style="width:100%;padding:10px"><button id="posAdd" style="width:100%;padding:12px;margin-top:10px">Tambah ke pesanan</button><button id="posCancel" style="width:100%;padding:10px;margin-top:6px">Batal</button>';
 box.style.display="block";
 const choiceInput=document.getElementById("posChoice");if(choiceInput)choiceInput.onchange=()=>{document.getElementById("posCostPreview").textContent=posKosPaparan(item,choiceInput.value);};
 document.getElementById("posAdd").onclick=posAddSelectedItem;document.getElementById("posCancel").onclick=()=>{posActiveItem=null;box.style.display="none";};box.scrollIntoView({behavior:"smooth",block:"nearest"});
}
