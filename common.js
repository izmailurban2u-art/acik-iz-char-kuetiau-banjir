// Modul Kedai Acik Iz — common
// Fungsi asal dipindahkan sepenuhnya; globals kekal dalam app.js.

function duit(value){return Number(value||0).toFixed(2);}

function nomborPesanan(order){
  if(order.order_no==null)return "Menunggu nombor";
  return "#"+String(order.order_no).padStart(3,"0");
}

function bacaJSON(value){
  if(value==null||value==="")return null;
  if(typeof value==="string"){try{return JSON.parse(value);}catch{return value;}}
  return value;
}

function formatPesanan(items){
  items=bacaJSON(items);
  if(!items)return "-";
  if(!Array.isArray(items))return String(items);
  if(!items.length)return "-";
  return items.map((p,i)=>{
    if(typeof p==="string")return `${i+1}. ${p}`;
    const nama=p.name||p.nama||"Item",qty=Number(p.quantity||p.qty||1);
    const pilihan=p.choice?` (${p.choice})`:"";
    const addon=Array.isArray(p.addons)&&p.addons.length?"\n   Tambahan: "+p.addons.join(", "):"";
    const harga=p.item_total!=null?"\n   Harga: RM"+duit(p.item_total):"";
    return `${i+1}. ${nama} × ${qty}${pilihan}${addon}${harga}`;
  }).join("\n\n");
}

async function dapatkanMaklumatPromo(order){
  const kosong={discountCode:null,focCode:null,discount:0};
  if(order.order_no==null)return kosong;
  const {data:tebusan,error:ralatTebusan}=await db.from("promo_redemptions")
    .select("promo_code_id,discount_amount")
    .eq("order_no",String(order.order_no));
  if(ralatTebusan)throw new Error("Gagal membaca rekod promo: "+ralatTebusan.message);
  if(!tebusan||!tebusan.length)return kosong;
  const ids=tebusan.map(x=>x.promo_code_id);
  const {data:promos,error:ralatPromo}=await db.from("promo_codes")
    .select("id,code,promo_kind").in("id",ids);
  if(ralatPromo)throw new Error("Gagal membaca kod promo: "+ralatPromo.message);
  const diskaun=promos.find(x=>x.promo_kind==="discount");
  const foc=promos.find(x=>x.promo_kind==="free_item");
  const rekodDiskaun=diskaun?tebusan.find(x=>x.promo_code_id===diskaun.id):null;
  return {
    discountCode:diskaun?.code||null,
    focCode:foc?.code||null,
    discount:Number(rekodDiskaun?.discount_amount||0)
  };
}

async function formatResit(order){
  const items=bacaJSON(order.order_items);
  let senaraiItem="";
  if(Array.isArray(items)&&items.length){
    senaraiItem=items.map((p,i)=>{
      if(typeof p==="string")return `${i+1}. ${p}`;
      const nama=p.name||p.nama||"Item",qty=Number(p.quantity||p.qty||1);
      const pilihan=p.choice?` (${p.choice})`:"";
      const addon=Array.isArray(p.addons)&&p.addons.length?`\n   Tambahan: ${p.addons.join(", ")}`:"";
      const harga=p.item_total!=null?`\n   RM${duit(p.item_total)}`:"";
      const tandaGanjaran=p.is_promo_reward?" 🎁 (FOC)":"";
      return `${i+1}. ${nama}${pilihan} × ${qty}${tandaGanjaran}${addon}${harga}`;
    }).join("\n\n");
  }else senaraiItem=formatPesanan(order.order_items);

  const jenis=String(order.order_type||"-");
  const alamat=order.delivery_address?`\nAlamat: ${order.delivery_address}`:"";
  const nota=order.notes?`\nNota: ${order.notes}`:"";

  const subtotal=Array.isArray(items)
    ?items.reduce((jumlah,p)=>jumlah+(typeof p==="object"&&p?Number(p.item_total||0):0),0)
    :Number(order.total_amount||0);

  const promo=await dapatkanMaklumatPromo(order);
  const pecahanPromo=(promo.discountCode?"\nKod diskaun: "+promo.discountCode+"\nPotongan: -RM"+duit(promo.discount):"")+(promo.focCode?"\nKod FOC: "+promo.focCode+"\nItem ganjaran percuma: RM0.00":"");

  return (
    "🧾 RESIT ACIK IZ\n"+
    "Char Kuetiau Banjir\n"+
    "------------------------\n"+
    "No. Pesanan: "+nomborPesanan(order)+"\n"+
    "Tarikh: "+formatTarikh(order.created_at)+"\n"+
    "Pelanggan: "+(order.customer_name||"Pelanggan")+"\n"+
    "Telefon: "+(order.customer_phone||"-")+"\n"+
    "Jenis: "+jenis+alamat+nota+"\n"+
    "------------------------\n"+
    "SENARAI PESANAN\n"+
    senaraiItem+"\n"+
    "------------------------\n"+
    "JUMLAH ASAL: RM"+duit(subtotal)+
    pecahanPromo+"\n"+
    "JUMLAH AKHIR: RM"+duit(order.total_amount)+"\n"+
    "STATUS: PESANAN DITERIMA ✓\n"+
    "------------------------\n"+
    "Pesanan anda telah diterima oleh Acik Iz. Kami akan mula menyediakannya tidak lama lagi. 🍜\n"+
    "Terima kasih kerana memilih Acik Iz.\n"+
    "Dari kuali turun ke hati ❤️"
  );
}

function nomborWhatsApp(fon){
  let nombor=String(fon||"").replace(/\D/g,"");
  if(nombor.startsWith("0"))nombor="60"+nombor.substring(1);
  else if(!nombor.startsWith("60"))nombor="60"+nombor;
  return nombor;
}

function formatTarikh(value){
  if(!value)return "-";
  const tarikh=new Date(value);
  if(isNaN(tarikh.getTime()))return "-";
  return tarikh.toLocaleString("ms-MY",{
    day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",
    hour12:true,timeZone:"Asia/Kuala_Lumpur"
  });
}
