// POS Kedai Acik Iz — mod ujian setempat (belum disambung ke jadual sales Supabase)
const POS_TEST_KEY = "acikiz-pos-kedai-test-v1";
const POS_MENU = [
  ["Char Kuetiau Banjir",[
    ["Char Kosong-Kosong",6.5],
    ["Char Budget",7.5,null,["Udang","Kerang"]],
    ["Char Banjir",9],
    ["Char Banjir Kilat",10],
    ["Char Budget Cunn",13.5],
    ["Char Gempa",17]
  ]],
  ["Char Kuetiau Goreng",[
    ["Char Kemarau",11],
    ["Char Konflik",10.5],
    ["Char KeBenaran",10.5]
  ]],
  ["Menu Santai",[
    ["Tora-Tora Single Set",10,null,["Ayam","Daging"]],
    ["Tora-Tora Double Set",15,null,["Ayam","Daging"]],
    ["Manpuku Set",8,null,["Daging Black Pepper","Ayam Cayenne"]],
    ["Pipi Zola Chicken Roll (Mesra Kanak2)",6],
    ["Papa Zola Spicy Sardine Roll",7],
    ["Nachos",5.5]
  ]],
  ["Add Onn",[
    ["Udang Spicy",8.5],["Telur Mata",1.8],["Telur Dadar",2.2],
    ["Udang Extra",6],["Kerang Extra",2.5],["Kuetiau Extra",1]
  ]],
  ["Special Edition Menu",[
    ["Kiwami Saigo",22,null,["Kiwami Banjir","Kiwami Goreng"]]
  ]]
];
const POS_ADDONS = [["Extra Kuetiau",1],["Extra Udang",6],["Extra Kerang",2.5],["Telur Mata",1.8],["Telur Dadar",2.2],["Cili Jeruk",0]];
let posCart=[];
let posCategory=0;
let posPayment="Tunai";
function posMoney(n){return Number(n||0).toFixed(2);}
function posReadHistory(){try{return JSON.parse(localStorage.getItem(POS_TEST_KEY)||"[]");}catch{return [];}}
function posWriteHistory(rows){localStorage.setItem(POS_TEST_KEY,JSON.stringify(rows));}
function posBack(){dashboard();}
function posRender(){
  const groups=POS_MENU.map((g,i)=>'<button class="pos-tab" data-cat="'+i+'" style="padding:10px;border:0;border-radius:8px;background:'+(i===posCategory?'#d92332':'#eee')+';color:'+(i===posCategory?'white':'#222')+';font-weight:bold;">'+g[0]+'</button>').join("");
  const items=POS_MENU[posCategory][1].map((item,i)=>'<button class="pos-item" data-item="'+i+'" style="text-align:left;padding:13px;border:1px solid #ddd;border-radius:10px;background:white;min-height:76px;"><strong>'+item[0]+'</strong><div style="color:#b42318;font-weight:bold;margin-top:8px;">RM'+posMoney(item[1])+'</div></button>').join("");
  const total=posCart.reduce((s,x)=>s+x.price*x.qty,0);
  const cart=posCart.length?posCart.map((x,i)=>'<div style="display:flex;justify-content:space-between;gap:8px;padding:9px 0;border-bottom:1px solid #eee;"><div style="flex:1"><strong>'+x.name+'</strong><div style="font-size:12px;color:#666;">'+(x.choice||"")+(x.addons.length?" · "+x.addons.map(a=>a.name).join(", "):"")+'</div><small>RM'+posMoney(x.price)+' × '+x.qty+'</small></div><div style="display:flex;align-items:center;gap:5px;"><button data-minus="'+i+'" style="padding:6px 10px;">−</button><b>'+x.qty+'</b><button data-plus="'+i+'" style="padding:6px 10px;">+</button><button data-remove="'+i+'" style="padding:6px 9px;">×</button></div></div>').join(""):'<p>Belum ada item. Tekan menu untuk mula.</p>';
  app.innerHTML='<h2>🧾 POS Kedai</h2><p style="background:#fff4d6;padding:10px;border-radius:8px;color:#765400;">MOD UJIAN — rekod disimpan pada telefon ini sahaja. Belum masuk Jualan Online / laporan Supabase.</p><div style="display:flex;gap:7px;overflow:auto;padding:4px 0 12px;">'+groups+'</div><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;">'+items+'</div><section class="menu" style="padding:14px;margin-top:16px;"><h3>🛒 Bakul</h3>'+cart+'<h2 style="text-align:right;">Jumlah: RM'+posMoney(total)+'</h2><label>Bayaran</label><select id="posPayment" style="width:100%;padding:12px;margin:8px 0 12px;"><option>Tunai</option><option>Transfer</option></select><button id="posSave" style="width:100%;padding:14px;" '+(!posCart.length?'disabled':'')+'>💾 Simpan Jualan Ujian</button><button id="posClear" style="width:100%;padding:11px;margin-top:8px;background:#777;">Kosongkan Bakul</button></section><section class="menu" style="padding:14px;margin-top:14px;"><h3>📋 Rekod Ujian POS</h3><div id="posHistory"></div><button id="posClearHistory" style="width:100%;padding:10px;background:#9b2525;">Padam Rekod Ujian</button></section><button id="posBack" style="width:100%;padding:12px;margin-top:14px;">⬅ Kembali ke Dashboard</button>';
  document.querySelectorAll("[data-cat]").forEach(b=>b.onclick=()=>{posCategory=Number(b.dataset.cat);posRender();});
  document.querySelectorAll("[data-item]").forEach(b=>b.onclick=()=>posAdd(POS_MENU[posCategory][1][Number(b.dataset.item)]));
  document.querySelectorAll("[data-minus]").forEach(b=>b.onclick=()=>{const i=Number(b.dataset.minus);if(posCart[i].qty>1)posCart[i].qty--;else posCart.splice(i,1);posRender();});
  document.querySelectorAll("[data-plus]").forEach(b=>b.onclick=()=>{posCart[Number(b.dataset.plus)].qty++;posRender();});
  document.querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{posCart.splice(Number(b.dataset.remove),1);posRender();});
  document.getElementById("posPayment").value=posPayment;
  document.getElementById("posPayment").onchange=e=>posPayment=e.target.value;
  document.getElementById("posSave").onclick=posSave;
  document.getElementById("posClear").onclick=()=>{posCart=[];posRender();};
  document.getElementById("posBack").onclick=posBack;
  document.getElementById("posClearHistory").onclick=()=>{if(confirm("Padam semua rekod ujian POS dalam telefon ini?")){posWriteHistory([]);posRender();}};
  const history=posReadHistory();
  document.getElementById("posHistory").innerHTML=history.length?history.slice().reverse().map(s=>'<div style="padding:9px 0;border-bottom:1px solid #eee;"><strong>'+s.receipt+'</strong> · '+formatTarikh(s.at)+'<br>RM'+posMoney(s.total)+' · '+s.payment+'<br><small>'+s.items.map(x=>x.name+' × '+x.qty).join(", ")+'</small></div>').join(""):"<p>Belum ada jualan ujian.</p>";
}
function posAdd(item){
  let choice="";
  if(item[3]&&item[3].length){choice=window.prompt("Pilih untuk "+item[0]+":\n"+item[3].map((x,i)=>(i+1)+". "+x).join("\n"),"1");if(choice===null)return;const n=Number(choice);if(!Number.isInteger(n)||n<1||n>item[3].length){alert("Pilihan tidak sah.");return;}choice=item[3][n-1];}
  const addons=[];
  if(item[0]!=="Cili Jeruk"&&confirm("Tambah pilihan tambahan untuk item ini?")){const picked=window.prompt("Masukkan nombor tambahan dipisahkan koma:\n"+POS_ADDONS.map((x,i)=>(i+1)+". "+x[0]+" (RM"+posMoney(x[1])+")").join("\n")+"\nKosongkan jika tiada.","");if(picked===null)return;picked.split(",").map(x=>Number(x.trim())-1).filter(i=>Number.isInteger(i)&&i>=0&&i<POS_ADDONS.length).forEach(i=>addons.push({name:POS_ADDONS[i][0],price:POS_ADDONS[i][1]}));}
  const qty=Number(window.prompt("Kuantiti "+item[0]+":","1"));if(!Number.isInteger(qty)||qty<1){alert("Kuantiti tidak sah.");return;}
  const addTotal=addons.reduce((s,x)=>s+x.price,0);
  posCart.push({name:item[0],choice,price:Number(item[1])+addTotal,qty,addons});
  posRender();
}
function posSave(){
  if(!posCart.length)return;
  const history=posReadHistory(),total=posCart.reduce((s,x)=>s+x.price*x.qty,0);
  const number=history.length+1;
  history.push({receipt:"UJIAN-"+String(number).padStart(3,"0"),at:new Date().toISOString(),payment:posPayment,total,items:posCart.map(x=>({...x,addons:x.addons.map(a=>({...a}))}))});
  posWriteHistory(history);posCart=[];alert("Rekod ujian disimpan pada telefon ini sahaja.");posRender();
}
async function posKedaiPage(){
  posCart=[];posCategory=0;posPayment="Tunai";
  posRender();
}
