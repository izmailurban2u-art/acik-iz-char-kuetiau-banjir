// AMBIL MAKLUMAT PROMO UNTUK RESIT
async function dapatkanMaklumatPromo(order){
  const kosong={code:null,discount:0};
  if(order.order_no==null)return kosong;

  const {data:tebusan,error:ralatTebusan}=await db.from("promo_redemptions")
    .select("promo_code_id,discount_amount")
    .eq("order_no",order.order_no)
    .maybeSingle();

  if(ralatTebusan)throw new Error("Gagal membaca rekod promo: "+ralatTebusan.message);
  if(!tebusan)return kosong;

  const {data:promo,error:ralatPromo}=await db.from("promo_codes")
    .select("code")
    .eq("id",tebusan.promo_code_id)
    .maybeSingle();

  if(ralatPromo)throw new Error("Gagal membaca kod promo: "+ralatPromo.message);
  return {code:promo?.code||"Kod promosi",discount:Number(tebusan.discount_amount||0)};
}

// FORMAT RESIT WHATSAPP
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
      return `${i+1}. ${nama}${pilihan} × ${qty}${addon}${harga}`;
    }).join("\n\n");
  }else senaraiItem=formatPesanan(order.order_items);

  const jenis=String(order.order_type||"-");
  const alamat=order.delivery_address?`\nAlamat: ${order.delivery_address}`:"";
  const nota=order.notes?`\nNota: ${order.notes}`:"";

  const subtotal=Array.isArray(items)
    ?items.reduce((jumlah,p)=>jumlah+(typeof p==="object"&&p?Number(p.item_total||0):0),0)
    :Number(order.total_amount||0);

  const promo=await dapatkanMaklumatPromo(order);
  const pecahanPromo=promo.code
    ?"\nKod promo: "+promo.code+"\nPotongan: -RM"+duit(promo.discount)
    :"";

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
