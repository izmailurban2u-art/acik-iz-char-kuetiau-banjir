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
