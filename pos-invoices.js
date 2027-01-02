// POS INVOICES — invoice terbuka disimpan di Supabase sehingga boleh disambung semula.
let posInvoiceId = null;
let posInvoiceNo = null;
let posDraftSaveQueue = Promise.resolve();
let posDraftSaveError = null;

async function posCreateAndBegin(mode, tableNo = null) {
  try {
    const { data, error } = await db.rpc("pos_simpan_invoice", {
      p_invoice_id: null, p_sale_source: mode,
      p_table_no: mode === "POS_MAKAN" ? String(tableNo) : null,
      p_items: [], p_total_amount: 0
    });
    if (error) throw error;
    const invoice = Array.isArray(data) ? data[0] : data;
    if (!invoice?.id) throw new Error("Invoice tidak berjaya diwujudkan.");
    await posBegin(mode, invoice);
  } catch (error) {
    alert("Gagal buka invoice: " + (error.message || String(error)));
  }
}

async function posLoadOpenInvoices() {
  const target = document.getElementById("posOpenInvoices");
  if (!target) return;
  target.textContent = "Memuatkan invoice terbuka...";
  const { data, error } = await db.from("pos_invoices")
    .select("id,invoice_no,sale_source,table_no,total_amount,discount_amount,items,updated_at")
    .eq("status", "open").order("updated_at", { ascending: false });
  if (error) { target.textContent = "Gagal mengambil invoice: " + error.message; return; }
  if (!data?.length) { target.innerHTML = "<p>Tiada invoice terbuka.</p>"; return; }
  target.innerHTML = data.map(x => {
    const label = x.sale_source === "POS_MAKAN" ? "Makan · Meja " + x.table_no : "Bungkus";
    const count = (x.items || []).reduce((sum, item) => sum + Number(item.qty || 1), 0);
    return '<button data-pos-resume="' + x.id + '" style="width:100%;text-align:left;padding:12px;margin:5px 0">' +
      '<b>Invoice #' + x.invoice_no + ' · ' + label + '</b><br>' + count + ' item · ' +
      posHarga(x.total_amount) + (Number(x.discount_amount||0)>0?' · Diskaun '+posHarga(x.discount_amount):'') + '<br><small>Kemaskini: ' +
      new Date(x.updated_at).toLocaleString("ms-MY", { timeZone: "Asia/Kuala_Lumpur" }) +
      '</small></button><button data-pos-delete-open="' + x.id + '" style="width:100%;padding:9px;background:#fee2e2;color:#991b1b">🗑️ Padam Invoice Terbuka</button>';
  }).join("");
  target.querySelectorAll("[data-pos-delete-open]").forEach(button => { button.onclick=async()=>{ if(!confirm("Padam invoice terbuka ini?"))return; button.disabled=true; const {error}=await db.rpc("pos_delete_open_invoice",{p_invoice_id:button.dataset.posDeleteOpen}); if(error){alert("Gagal padam: "+error.message);button.disabled=false;return;} await posLoadOpenInvoices(); }; });
  target.querySelectorAll("[data-pos-resume]").forEach(button => {
    button.onclick = () => {
      const invoice = data.find(x => x.id === button.dataset.posResume);
      if (invoice) posBegin(invoice.sale_source, invoice);
    };
  });
}

async function posBackToInvoiceList() {
  await posDraftSaveQueue;
  if (posInvoiceId && posDraftSaveError) {
    alert("Invoice belum berjaya disimpan ke cloud. Cuba semula sebelum keluar.");
    return;
  }
  posStartPage();
}

function posPersistDraft() {
  if (!posInvoiceId || !["POS_MAKAN", "POS_BUNGKUS"].includes(posMode)) return posDraftSaveQueue;
  const invoiceId = posInvoiceId;
  const source = posMode;
  const tableNo = source === "POS_MAKAN" ? posTableNo : null;
  const items = JSON.parse(JSON.stringify(posCart));
  const total = posNetTotal();
  const status = document.getElementById("posDraftStatus");
  if (status) status.textContent = "Menyimpan ke cloud...";
  posDraftSaveQueue = posDraftSaveQueue.then(async () => {
    const { error } = await db.rpc("pos_simpan_invoice", {
      p_invoice_id: invoiceId, p_sale_source: source,
      p_table_no: tableNo, p_items: items, p_total_amount: total
    });
    if (error) throw error;
    const {error:discountError}=await db.rpc("pos_set_invoice_discount",{p_invoice_id:invoiceId,p_discount_amount:posDiscountAmount});
    if(discountError)throw discountError;
    if (posInvoiceId === invoiceId) {
      posDraftSaveError = null;
      const el = document.getElementById("posDraftStatus");
      if (el) el.textContent = "✓ Invoice tersimpan di cloud";
    }
  }).catch(error => {
    if (posInvoiceId === invoiceId) {
      posDraftSaveError = error;
      const el = document.getElementById("posDraftStatus");
      if (el) el.textContent = "⚠ Gagal simpan: " + (error.message || String(error));
    }
  });
  return posDraftSaveQueue;
}

async function posLockCurrentInvoice() {
  if (!posInvoiceId) return;
  if (!posCart.length) { alert("Invoice masih kosong."); return; }
  const payment = document.getElementById("posPayment")?.value;
  if (!payment) { alert("Pilih kaedah bayaran sebelum lock invoice."); return; }
  const button = document.getElementById("posLockInvoice");
  if (button) { button.disabled = true; button.textContent = "Menyimpan dan lock..."; }
  const invoiceId = posInvoiceId;
  const receiptItems = JSON.parse(JSON.stringify(posCart));
  const receiptTable = posMode === "POS_MAKAN" ? posTableNo : null;
  try {
    await posPersistDraft();
    if (posDraftSaveError) throw posDraftSaveError;
    const { data, error } = await db.rpc("pos_lock_invoice", {
      p_invoice_id: invoiceId, p_payment_method: payment
    });
    if (error) throw error;
    const sale = Array.isArray(data) ? data[0] : data;
    if (!sale?.sale_id) throw new Error("Lock tidak memulangkan rekod jualan.");
    posLastReceipt = {
      sale_no: sale.sale_no, sale_source: sale.sale_source, items: receiptItems,
      total_amount: Number(sale.total_amount), discount_amount:posDiscountAmount, kos_diketahui: 0, kos_lengkap: false,
      payment_method: sale.payment_method, created_at: sale.created_at, table_no: receiptTable
    };
    posInvoiceId = null; posInvoiceNo = null; posCart = []; posDiscountAmount=0;
    posStartPage();
    if (typeof posShowReceiptActions === "function") posShowReceiptActions(posLastReceipt);
    alert("Invoice berjaya dikunci. Jualan #" + sale.sale_no + " direkod.");
  } catch (error) {
    alert("Gagal lock invoice: " + (error.message || String(error)));
    if (button) { button.disabled = false; button.textContent = "🔒 Lock Invoice"; }
  }
}


async function posSubmitOrderDraft(){
  if(!posInvoiceId)return;
  if(!posCart.length){alert("Invoice masih kosong.");return;}
  const button=document.getElementById("posSubmitOrder");
  if(button){button.disabled=true;button.textContent="Menyimpan dan mencetak...";}
  try{
    await posPersistDraft();
    if(posDraftSaveError)throw posDraftSaveError;
    const bill={invoice_no:posInvoiceNo,sale_source:posMode,table_no:posMode==="POS_MAKAN"?posTableNo:null,items:JSON.parse(JSON.stringify(posCart)),total_amount:posNetTotal(),discount_amount:Number(posDiscountAmount||0),created_at:new Date().toISOString()};
    if(typeof posPrintDraftBill!=="function")throw new Error("Fungsi cetak bil sementara belum tersedia.");
    const printed=await posPrintDraftBill(bill);
    if(!printed)throw new Error("Cetakan tidak berjaya. Invoice masih OPEN.");
    posStartPage();
    alert("Bil sementara berjaya dicetak. Invoice kekal OPEN; belum lock dan stok belum ditolak.");
  }catch(error){
    alert("Submit Order gagal: "+(error.message||String(error)));
    if(button){button.disabled=false;button.textContent="📄 Submit Order · Cetak Bil Sementara";}
  }
}
