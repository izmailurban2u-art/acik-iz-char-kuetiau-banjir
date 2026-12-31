// POS PAYMENT — simpanan berasingan daripada jadual orders/sales online
let posSaving=false;
async function posSaveSale(){
 if(posSaving||!posCart.length)return;
 const payment=document.getElementById("posPayment")?.value;
 if(!payment){alert("Pilih kaedah bayaran.");return;}
 posSaving=true;const button=document.getElementById("posSave");if(button){button.disabled=true;button.textContent="Menyimpan...";}
 const isApps=posMode==="APPS_DELIVERY";
 const payload={
  sale_source:posMode,
  table_no:posMode==="POS_MAKAN"?posTableNo:null,
  items:isApps?posPrepareAppsRecord():posCart.map(x=>({...x,addons:x.addons.map(a=>({...a}))})),
  total_amount:Number(posCartTotal().toFixed(2)),
  payment_method:payment,
  rider_foc_qty:isApps?1:0
 };
 try{
  const {data,error}=await db.from("pos_sales").insert(payload).select("sale_no,sale_source,total_amount,created_at").single();
  if(error)throw error;
  const orderNo=String(data.sale_no);
  alert((posMode==="POS_MAKAN"?"Order Makan #":isApps?"Order Apps #":"Bungkus #")+orderNo+" berjaya direkod.\nJumlah: "+posHarga(data.total_amount)+(isApps?"\nKuetiau FOC rider direkod automatik.":""));
  posCart=[];posRender();
 }catch(error){alert("Gagal simpan jualan: "+(error.message||String(error)));}
 finally{posSaving=false;if(button&&button.isConnected){button.disabled=!posCart.length;button.textContent="Simpan Jualan";}}
}
