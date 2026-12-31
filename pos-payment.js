// POS PAYMENT — simpanan POS Apps. Invoice makan/bungkus menggunakan pos_lock_invoice.
let posSaving=false;
let posLastReceipt=null;

async function posSaveSale(){
 if(posSaving||!posCart.length)return;
 const isApps=posMode==="APPS_DELIVERY";
 const payment=isApps?"Transfer":document.getElementById("posPayment")?.value;
 if(!payment){alert("Pilih kaedah bayaran.");return;}
 posSaving=true;
 const button=document.getElementById("posSave");
 if(button){button.disabled=true;button.textContent="Menyimpan...";}
 const items=isApps?posPrepareAppsRecord():posCart.map(x=>({...x,addons:x.addons.map(a=>({...a}))}));
 try{
  const {data,error}=await db.rpc("pos_rekod_jualan",{
   p_sale_source:posMode,
   p_table_no:null,
   p_items:items,
   p_total_amount:Number(posCartTotal().toFixed(2)),
   p_payment_method:payment,
   p_rider_foc_qty:isApps?1:0
  });
  if(error)throw error;
  const sale=Array.isArray(data)?data[0]:data;
  if(!sale)throw new Error("Supabase tidak memulangkan nombor jualan.");
  posLastReceipt={
   sale_no:sale.sale_no,sale_source:sale.sale_source,items,
   total_amount:Number(sale.total_amount),kos_diketahui:Number(sale.kos_diketahui||0),
   kos_lengkap:sale.kos_lengkap===true,payment_method:payment,
   created_at:sale.created_at,table_no:null
  };
  posCart=[];posRender();
  if(typeof posShowReceiptActions==="function")posShowReceiptActions(posLastReceipt);
  alert("Order Apps #"+sale.sale_no+" berjaya direkod.\nJumlah: "+posHarga(sale.total_amount));
 }catch(error){
  alert("Gagal simpan jualan: "+(error.message||String(error)));
 }finally{
  posSaving=false;
  if(button&&button.isConnected){button.disabled=!posCart.length;button.textContent="Simpan Jualan Apps";}
 }
}
