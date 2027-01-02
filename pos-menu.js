// POS MENU — sumber menu dan harga rujukan Acik Iz (selaras Git Order core.js)
const POS_MENU_DATA = [
 {group:"Char Kuetiau Banjir",items:[
  {name:"Char Kosong-Kosong",price:6.5,key:"menu-char-kosong",addons:["Extra Kuetiau","Telur Mata","Telur Dadar"]},
  {name:"Char Budget",price:7.5,key:"menu-char-budget",choice:["Udang","Kerang"],choiceKeys:["choice-budget-udang","choice-budget-kerang"],addons:["Extra Kuetiau","Extra Udang","Extra Kerang","Telur Mata","Telur Dadar"]},
  {name:"Char Banjir",price:9,key:"menu-char-banjir",choice:["Udang Sahaja","Campur","Kerang Sahaja"],addons:["Extra Kuetiau","Extra Udang","Extra Kerang","Telur Mata","Telur Dadar"]},
  {name:"Char Banjir Kilat",price:10,key:"menu-char-kilat",choice:["Udang Sahaja","Campur","Kerang Sahaja"],addons:["Extra Kuetiau","Extra Udang","Extra Kerang"]},
  {name:"Char Budget Cunn",price:13.5,key:"menu-char-cunn",addons:["Udang Spicy"]},
  {name:"Char Gempa",price:17,key:"menu-char-gempa",choice:["Udang Sahaja","Campur","Kerang Sahaja"],addons:["Udang Spicy"]}
 ]},
 {group:"Char Kuetiau Goreng",items:[
  {name:"Char Kemarau",price:11,key:"menu-kemarau",choice:["Udang Sahaja","Campur","Kerang Sahaja"],addons:["Extra Kuetiau","Extra Udang","Extra Kerang"]},
  {name:"Char Konflik",price:10.5,key:"menu-konflik",choice:["Udang Sahaja","Campur","Kerang Sahaja"],addons:["Extra Kuetiau","Extra Udang","Extra Kerang"]},
  {name:"Char KeBenaran",price:10.5,key:"menu-kebenaran",addons:["Extra Kuetiau"]}
 ]},
 {group:"Menu Santai",items:[
  {name:"Tora-Tora Single Set",price:10,key:"menu-tora-single",choice:["Ayam","Daging"],choiceKeys:["choice-tora-single-ayam","choice-tora-single-daging"]},
  {name:"Tora-Tora Double Set",price:15,key:"menu-tora-double",choice:["Ayam","Daging"],choiceKeys:["choice-tora-double-ayam","choice-tora-double-daging"]},
  {name:"Manpuku Set",price:8,key:"menu-manpuku",choice:["Daging Black Pepper","Ayam Cayenne"],choiceKeys:["choice-manpuku-daging","choice-manpuku-ayam"]},
  {name:"Pipi Zola Chicken Roll (Mesra Kanak2)",price:6,key:"menu-pipi-zola"},
  {name:"Papa Zola Spicy Sardine Roll",price:7,key:"menu-papa-zola"},
  {name:"Nachos",price:5.5,key:"menu-nachos"}
 ]},
 {group:"Special Edition Menu",items:[
  {name:"Kiwami Saigo",price:22,key:"menu-kiwami-saigo",choice:["Kiwami Banjir","Kiwami Goreng"],choiceKeys:["choice-kiwami-banjir","choice-kiwami-goreng"],addons:["Extra Kuetiau"]}
 ]},
 {group:"Add Onn",items:[
  {name:"Kerang Extra",price:2.5,key:"menu-kerang-extra"},
  {name:"Kuetiau Extra",price:1,key:"menu-kuetiau-extra"},
  {name:"Telur Dadar",price:2.2,key:"menu-telur-dadar"},
  {name:"Telur Mata",price:1.8,key:"menu-telur-mata"},
  {name:"Udang Extra",price:6,key:"menu-udang-extra"},
  {name:"Udang Spicy",price:8.5,key:"menu-udang-spicy"}
 ]},
];

let POS_COST_MAP = Object.create(null);
let POS_COST_STATUS = "idle";
const POS_COST_LOCKED = {
 "Kuetiau Extra":0.46,
 "Telur Mata":0.60,
 "Telur Dadar":0.70,
 "Udang Extra":5.00
};
const POS_COST_KNOWN = {"Udang Spicy":6.00};

async function posLoadCostMap(){
 POS_COST_STATUS="loading";
 try{
  const {data:recipes,error:recipeError}=await db.from("niaga_resipi").select("menu_name,barang_id,kuantiti");
  if(recipeError)throw recipeError;
  const ids=[...new Set((recipes||[]).map(x=>x.barang_id).filter(Boolean))];
  if(!ids.length){POS_COST_MAP=Object.create(null);POS_COST_STATUS="ready";return;}
  const {data:goods,error:goodsError}=await db.from("niaga_barang").select("id,nama,harga_terakhir,faktor_default").in("id",ids);
  if(goodsError)throw goodsError;
  const byId=new Map((goods||[]).map(x=>[x.id,x]));
  const costs=Object.create(null);
  (recipes||[]).forEach(r=>{
   const b=byId.get(r.barang_id);if(!b)return;
   const row=costs[r.menu_name]||(costs[r.menu_name]={cost:0,rows:0,costByItem:Object.create(null)});
   row.rows++;
   const price=Number(b.harga_terakhir),factor=Number(b.faktor_default),qty=Number(r.kuantiti);
   if(Number.isFinite(price)&&Number.isFinite(factor)&&factor>0&&Number.isFinite(qty)){
    const lineCost=(price/factor)*qty;row.cost+=lineCost;
    row.costByItem[b.nama]=(row.costByItem[b.nama]||0)+lineCost;
   }else row.missingRows=(row.missingRows||0)+1;
  });
  POS_COST_MAP=costs;POS_COST_STATUS="ready";
 }catch(error){POS_COST_MAP=Object.create(null);POS_COST_STATUS="error";console.warn("POS cost map:",error);}
}
function posKosNama(item,choice=""){
 if(item.name==="Char Budget"&&choice==="Udang")return "Char Budget|Udang";
 if(item.name==="Kiwami Saigo")return choice||"";
 if(item.name==="Manpuku Set"&&choice)return "Manpuku Set"+(typeof posMode!=="undefined"&&posMode==="POS_BUNGKUS"?"|BUNGKUS":"")+"|"+(choice==="Ayam Cayenne"?"AYAM":"DAGING");
 if((item.name==="Tora-Tora Single Set"||item.name==="Tora-Tora Double Set")&&choice)return item.name+(typeof posMode!=="undefined"&&posMode==="POS_BUNGKUS"?"|BUNGKUS":"")+"|"+choice.toUpperCase();
 return item.name;
}
function posKosPaparan(item,choice=""){
 if(item.choice?.length&&!choice)return "Pilih varian untuk lihat kos";
 if(["Char Banjir Kilat","Char Gempa","Char Kemarau","Char Konflik"].includes(item.name)&&choice)return "Kos protein pilihan belum disahkan";
 const costName=posKosNama(item,choice);
 if(item.name==="Char Banjir"){
  const baseRow=POS_COST_MAP["Char Banjir"];
  if(POS_COST_STATUS==="error"||POS_COST_STATUS==="loading")return "Kos belum dimuat";
  if(!baseRow||!baseRow.rows)return "Kos belum direkod";
  if(baseRow.missingRows)return "Kos belum lengkap";
  const udangCampur=Number(baseRow.costByItem["Udang (kos anggaran per serving)"]||0);
  const kerangCampur=Number(baseRow.costByItem["Kos Kerang (per serving)"]||0);
  const kosAsas=baseRow.cost-udangCampur-kerangCampur;
  let kosProtein=0;
  if(choice==="Campur")kosProtein=udangCampur+kerangCampur;
  else{
   const variant=POS_COST_MAP["Char Banjir|"+choice];
   if(!variant||!variant.rows)return "Kos belum direkod";
   if(variant.missingRows)return "Kos belum lengkap";
   kosProtein=variant.cost;
  }
  return "Kos/serving: RM"+(kosAsas+kosProtein).toFixed(2);
 }
 if(Object.prototype.hasOwnProperty.call(POS_COST_LOCKED,costName))return "Kos/serving: RM"+POS_COST_LOCKED[costName].toFixed(2)+" · locked";
 if(Object.prototype.hasOwnProperty.call(POS_COST_KNOWN,costName))return "Kos/serving: RM"+POS_COST_KNOWN[costName].toFixed(2);
 if(POS_COST_STATUS==="error"||POS_COST_STATUS==="loading")return "Kos belum dimuat";
 const row=POS_COST_MAP[costName];
 if(!row||!row.rows)return "Kos belum direkod";
 if(row.missingRows)return "Kos belum lengkap";
 return "Kos/serving: RM"+row.cost.toFixed(2);
}
const POS_ADDON_DATA=[
 {name:"Extra Kuetiau",price:1,key:"addon-extra-kuetiau"},
 {name:"Extra Udang",price:6,key:"addon-extra-udang"},
 {name:"Extra Kerang",price:2.5,key:"addon-extra-kerang"},
 {name:"Telur Mata",price:1.8,key:"addon-telur-mata"},
 {name:"Telur Dadar",price:2.2,key:"addon-telur-dadar"},
 {name:"Udang Spicy",price:8.5,key:"menu-udang-spicy"}
];
// Cili Jeruk memang termasuk automatik — tidak disenaraikan sebagai add-on POS.
function posHarga(n){return "RM"+Number(n||0).toFixed(2);}
