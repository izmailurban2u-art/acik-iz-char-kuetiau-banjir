const SUPABASE_URL = "https://sewsfaphyplkmzavbrer.supabase.co";
const SUPABASE_KEY = "sb_publishable_K_LZcqWwQgu_KwSig6k62A_MlGThdBM";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const app = document.getElementById("app");

let notificationTimer = null, knownOrderIds = new Set(), audioContext = null;
let swRegistration = null, notificationStarted = false, sedangSemak = false;

const GOOGLE_REVIEW_LINK = "https://www.google.com/search?sca_esv=f1372467171267ae&hl=en-MY&sxsrf=AKL5yDjx9Pnu-eLnAvHAyKwbpjC8nOjc4A:1797775090832&q=acik+iz+char+kuetiau+banjir+%40+doc+mosso+char+banjir+kuala+ lumpur+reviews&uds=AE2AFgYyt9Ch9J6Ii-PsnLBTkJBuUelCBbhoZlwOit50QfHuXTXfZKwBOOUqB0FL3ZIZwrRoi7jdciOEKR0P4i2gLysD-9WkuivkKkZ9MbJUPw1V8c2bnx-IctIUTEmlz_WJUY4Ogc5652fxQ2vr-GjhpqWTketeshtkJrcjQhQefEcO_q7QwSZqRjSGhkkdMpzsjJSm7AcOBW6HRe3kErX9IaAaQTnH43JbE4QWeepRxTl943AG5JUD40MxcsputjARxtKBTPTtI2NlNS-AnTCoKYN65BMPVUSOAkJGBVXYuCTqHUZSTT9JbcpxEceByyneOoA9UiWCrLjvcaZ5gTFVdrQVI0c0STQqzitUeFrVDSdSYrmvCMQ7lmNGvUtVZ-JywMHTsWpwBEFL-r_sMmZFfRYAN-kbKBKxznxocd6q7TVWv-aqPqBOmKR4_f4r4Kh-rHzbF24qjAn_xgilvSdwAQgCvdATLKspO54GEVNtxdtmdsq15oZFPljWgH0jKmoUV5w9kYY-y5lFAQOiCSXr4VzMQEodDsLbGvlpgcpJShQt-98sEcq5EpYDt91mWltt-GsdpaQ&si=AE1YtOqiKPb2pdLXAi8quZ9vbH4aVq_aX8-3H9iFBLpRNK95c5WtYjpIJjjoyGs0E1syHBoowFYzhv92YVTt0K0B0yUQUY035MmCitazqO0WbByCZuhDwx_YmrACZcizmTZA8pXHkg_-4f4iXDjGzr1iSvblhPswxm6LqugEdPzjU2PX_kTCTqJuuX6mqlyXXjv-fRxk2rDXcJ0vVk2F5E-CDseKzprsxQ%3D%3D&sa=X&ved=2ahUKEwiK8rKNkuKYAxV-RmcHHeeGDLkQk8gLegQIGxAB&ictx=1&stq=1&cs=0&lei=8t4na4qxMv6MnesP542yyAs#ebo=2";

// JADUAL OPERASI IKUT GRAB
const jadualAsal = {
  monday:[{open:"19:30",close:"23:59"},{open:"",close:""}],
  tuesday:[{open:"00:00",close:"00:30"},{open:"19:30",close:"23:59"}],
  wednesday:[{open:"00:00",close:"00:30"},{open:"19:30",close:"23:59"}],
  thursday:[{open:"00:00",close:"00:30"},{open:"19:30",close:"23:59"}],
  friday:[{open:"00:00",close:"00:30"},{open:"19:30",close:"23:59"}],
  saturday:[{open:"00:00",close:"00:30"},{open:"19:30",close:"23:59"}],
  sunday:[{open:"00:00",close:"01:00"},{open:"",close:""}]
};
const namaHari = [
  ["sunday","Ahad"],["monday","Isnin"],["tuesday","Selasa"],
  ["wednesday","Rabu"],["thursday","Khamis"],["friday","Jumaat"],["saturday","Sabtu"]
];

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

// AMBIL MAKLUMAT PROMO UNTUK RESIT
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

// WAKTU OPERASI & SPECIAL CLOSE
async function waktuOperasiPage(){
  app.innerHTML=`<h2>🕒 Waktu Operasi</h2><p>Sedang mengambil tetapan...</p><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const {data,error}=await db.from("store_settings").select("*").eq("id",1).maybeSingle();
  if(error||!data){
    app.innerHTML=`<h2>🕒 Waktu Operasi</h2><p>Gagal mengambil tetapan waktu operasi.</p><p>${error?error.message:"Rekod tetapan tidak dijumpai."}</p><button id="kembali">⬅ Kembali</button>`;
    document.getElementById("kembali").onclick=dashboard;return;
  }
  paparTetapanWaktu(data);
}
function paparTetapanWaktu(data){
  const simpanan=data.operating_hours||{},hours={};
  namaHari.forEach(([key])=>{
    const asal=jadualAsal[key];
    if(Array.isArray(simpanan[key]))hours[key]=simpanan[key];
    else if(simpanan[key]&&simpanan[key].open)hours[key]=[{open:simpanan[key].open,close:simpanan[key].close},{open:"",close:""}];
    else hours[key]=asal.map(slot=>({...slot}));
  });
  app.innerHTML=`
    <h2>🕒 Waktu Operasi</h2><p>Jadual ini mengikut waktu operasi Grab.</p>
    <p>Setiap hari boleh mempunyai dua slot operasi.</p><div id="senaraiWaktu"></div><hr>
    <h3>🚫 Special Close</h3><p>Gunakan apabila kedai bercuti atau berlaku kecemasan.</p>
    <label style="display:flex;align-items:center;gap:10px;padding:12px;background:#f2f2f2;border-radius:10px;">
      <input id="specialClose" type="checkbox" style="width:22px;height:22px;"><strong>AKTIFKAN SPECIAL CLOSE</strong>
    </label>
    <p id="specialStatus"></p><label for="specialMessage">Mesej kepada pelanggan (pilihan)</label>
    <textarea id="specialMessage" rows="3" placeholder="Contoh: Kedai bercuti. Kami akan beroperasi semula seperti biasa." style="width:100%;padding:12px;margin-top:8px;border-radius:8px;"></textarea>
    <button id="simpanWaktu" style="width:100%;padding:14px;margin-top:18px;">💾 Simpan Tetapan</button>
    <p id="statusSimpan"></p><button id="kembali">⬅ Kembali</button>`;
  const senarai=document.getElementById("senaraiWaktu");
  namaHari.forEach(([key,nama])=>{
    const kad=document.createElement("div");kad.className="menu";kad.style.cssText="padding:12px;margin-bottom:10px;";
    const tajuk=document.createElement("strong");tajuk.textContent=nama;kad.appendChild(tajuk);
    for(let i=0;i<2;i++){
      const slot=hours[key][i]||{open:"",close:""};
      const label=document.createElement("p");label.textContent="Slot "+(i+1);label.style.margin="10px 0 5px";
      const baris=document.createElement("div");baris.style.cssText="display:flex;align-items:center;gap:8px;";
      const buka=document.createElement("input");buka.type="time";buka.value=slot.open||"";buka.id=`buka_${key}_${i}`;buka.style.cssText="width:45%;padding:10px;";
      const hingga=document.createElement("span");hingga.textContent="hingga";
      const tutup=document.createElement("input");tutup.type="time";tutup.value=slot.close||"";tutup.id=`tutup_${key}_${i}`;tutup.style.cssText="width:45%;padding:10px;";
      baris.append(buka,hingga,tutup);kad.append(label,baris);
    }
    senarai.appendChild(kad);
  });
  const special=document.getElementById("specialClose"),message=document.getElementById("specialMessage");
  special.checked=Boolean(data.special_close);message.value=data.special_close_message||"";
  kemasSpecialStatus();special.onchange=kemasSpecialStatus;
  function kemasSpecialStatus(){
    document.getElementById("specialStatus").textContent=special.checked
      ?"⚠️ Special Close AKTIF. ORDER akan ditutup."
      :"✓ Special Close tidak aktif. ORDER ikut jadual automatik.";
  }
  document.getElementById("simpanWaktu").onclick=async()=>{
    const butang=document.getElementById("simpanWaktu"),status=document.getElementById("statusSimpan"),waktuBaru={};
    for(const [key,nama] of namaHari){
      const slotHari=[];
      for(let i=0;i<2;i++){
        const buka=document.getElementById(`buka_${key}_${i}`).value,tutup=document.getElementById(`tutup_${key}_${i}`).value;
        if(!buka&&!tutup)continue;
        if(!buka||!tutup||buka===tutup){alert("Sila semak Slot "+(i+1)+" bagi "+nama+".");return;}
        slotHari.push({open:buka,close:tutup});
      }
      if(!slotHari.length){alert("Sila masukkan sekurang-kurangnya satu slot untuk "+nama+".");return;}
      waktuBaru[key]=slotHari;
    }
    butang.disabled=true;butang.textContent="Sedang menyimpan...";status.textContent="";
    const {data:disimpan,error}=await db.from("store_settings").update({
      operating_hours:waktuBaru,special_close:special.checked,
      special_close_message:message.value.trim()||null,
      updated_at:new Date().toISOString()
    }).eq("id",1).select("id");
    const gagal=error?error.message
      :(!disimpan?.length?"Tiada rekod dikemas kini. Semak akaun login.":"");
    status.textContent=gagal?"Gagal menyimpan: "+gagal
      :"✓ Tetapan berjaya disimpan.";
    butang.disabled=false;butang.textContent="💾 Simpan Tetapan";
  };
  document.getElementById("kembali").onclick=dashboard;
}

// LOGIN
function loginPage(){
  app.innerHTML=`<h2>Login Acik Iz</h2><form id="loginForm">
    <input id="username" type="text" placeholder="Username" autocomplete="username" required>
    <input id="pin" type="password" placeholder="PIN 6 digit" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" autocomplete="current-password" required>
    <button type="submit">Login</button></form><p id="loginStatus"></p>`;
  document.getElementById("loginForm").addEventListener("submit",async e=>{
    e.preventDefault();
    const username=document.getElementById("username").value.trim(),pin=document.getElementById("pin").value,status=document.getElementById("loginStatus");
    if(username.toLowerCase()!=="acikiz"){status.textContent="Username tidak betul.";return;}
    if(!/^[0-9]{6}$/.test(pin)){status.textContent="PIN mesti 6 digit.";return;}
    status.textContent="Sedang login...";
    const {error}=await db.auth.signInWithPassword({email:"izmailurban2u@gmail.com",password:pin});
    if(error){status.textContent="Login gagal. Semak PIN.";return;}dashboard();
  });
}

// DASHBOARD
function dashboard(){
  app.innerHTML=`
    <h2>Dashboard Kedai</h2><p>Selamat datang ke System Kedai Acik Iz.</p>
    <div class="menu" data-page="Pesanan Masuk"><h3>📥 Pesanan Masuk</h3><p>Urus pesanan pelanggan dari Order.</p></div>
    <button id="aktifNoti">🔔 Aktifkan Notifikasi</button><button id="ujiSiren">🔊 Uji Bunyi Siren</button><p id="statusNoti"></p>
    <div class="menu" data-page="Jualan"><h3>💰 Jualan</h3><p>Rekod jualan dan kaedah bayaran.</p></div>
    <div class="menu" data-page="Menu ON/OFF"><h3>🍜 Menu ON/OFF</h3><p>Kawal menu, add-on dan pilihan pelanggan.</p></div>
    <div class="menu" data-page="Waktu Operasi"><h3>🕒 Waktu Operasi & Special Close</h3><p>Tetapkan jadual automatik dan tutup kedai secara manual.</p></div>
    <div class="menu" data-page="Kod Diskaun"><h3>🎟️ Kod Diskaun</h3><p>Cipta promosi, tetapkan syarat dan semak penggunaan.</p></div>
    <div class="menu" data-page="Laporan"><h3>📊 Laporan</h3><p>Semak laporan jualan.</p></div><button id="logout">Log Keluar</button>`;
  app.querySelectorAll(".menu[data-page]").forEach(kad=>kad.addEventListener("click",function(){bukaHalaman(this.dataset.page);}));
  document.getElementById("logout").onclick=async()=>{hentikanNotifikasi();await db.auth.signOut();loginPage();};
  document.getElementById("aktifNoti").onclick=aktifkanNotifikasi;
  document.getElementById("ujiSiren").onclick=async()=>{const berjaya=await sediakanAudio();if(berjaya)bunyiNotifikasi();else alert("Audio tidak dapat diaktifkan. Cuba tekan sekali lagi.");};
  kemasStatusNoti();mulaNotifikasi();
}
function kemasStatusNoti(){
  const status=document.getElementById("statusNoti");if(!status)return;
  if(!("Notification" in window))status.textContent="Browser tidak menyokong notifikasi.";
  else if(Notification.permission==="granted")status.textContent="Notifikasi telefon telah dibenarkan.";
  else status.textContent="Notifikasi belum diaktifkan.";
}

// AUDIO
async function sediakanAudio(){
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return false;
  try{if(!audioContext)audioContext=new Audio();if(audioContext.state==="suspended")await audioContext.resume();return audioContext.state==="running";}
  catch(error){console.log("Audio:",error.message);return false;}
}
function bunyiNotifikasi(){
  if(!audioContext||audioContext.state!=="running")return;const masa=audioContext.currentTime;
  for(let i=0;i<2;i++){
    const mula=masa+i*0.9,oscillator=audioContext.createOscillator(),gain=audioContext.createGain();
    oscillator.type="sawtooth";oscillator.connect(gain);gain.connect(audioContext.destination);
    gain.gain.setValueAtTime(0,mula);gain.gain.linearRampToValueAtTime(0.12,mula+0.1);
    gain.gain.setValueAtTime(0.12,mula+0.65);gain.gain.linearRampToValueAtTime(0,mula+0.8);
    oscillator.frequency.setValueAtTime(650,mula);oscillator.frequency.linearRampToValueAtTime(1100,mula+0.4);
    oscillator.frequency.linearRampToValueAtTime(650,mula+0.8);oscillator.start(mula);oscillator.stop(mula+0.8);
  }
}
async function aktifkanNotifikasi(){
  if(!("Notification" in window)){alert("Browser ini tidak menyokong notifikasi.");return;}
  const permission=await Notification.requestPermission();if(permission!=="granted"){alert("Kebenaran notifikasi belum diberikan.");return;}
  await sediakanAudio();const status=document.getElementById("statusNoti");if(status)status.textContent="Notifikasi berjaya diaktifkan.";
  bunyiNotifikasi();await mulaNotifikasi();alert("Notifikasi Acik Iz berjaya diaktifkan.");
}

// TOAST
function paparToast(teks){
  let toast=document.getElementById("notiToast");
  if(!toast){toast=document.createElement("div");toast.id="notiToast";toast.style.cssText="position:fixed;top:15px;left:5%;width:90%;padding:16px;background:#222;color:white;border-radius:12px;z-index:99999;box-sizing:border-box;box-shadow:0 3px 12px #888;white-space:pre-wrap;";document.body.appendChild(toast);}
  toast.textContent=teks;toast.style.display="block";clearTimeout(toast.hideTimer);toast.hideTimer=setTimeout(()=>{toast.style.display="none";},6000);
}

// NOTIFIKASI
async function mulaNotifikasi(){
  if(notificationStarted)return;
  if("serviceWorker" in navigator){try{swRegistration=await navigator.serviceWorker.register("./sw.js?v=32");}catch(error){console.log("Service worker:",error.message);}}
  const {data,error}=await db.from("orders").select("id").order("created_at",{ascending:false}).limit(100);
  if(error){console.log("Gagal memulakan notifikasi:",error.message);return;}
  knownOrderIds=new Set((data||[]).map(o=>o.id));notificationStarted=true;notificationTimer=setInterval(semakPesananBaharu,15000);
}
async function semakPesananBaharu(){
  if(sedangSemak)return;sedangSemak=true;
  try{
    const {data,error}=await db.from("orders").select("*").order("created_at",{ascending:false}).limit(100);
    if(error){console.log("Semakan pesanan gagal:",error.message);return;}
    const baharu=(data||[]).filter(order=>!knownOrderIds.has(order.id)).reverse();
    for(const order of baharu){knownOrderIds.add(order.id);paparAmaranPesanan(order);}
  }finally{sedangSemak=false;}
}
async function paparAmaranPesanan(order){
  const nama=order.customer_name||"Pelanggan",no=nomborPesanan(order),jumlah=duit(order.total_amount);
  paparToast((order.is_preorder?"🗓️ PRA-TEMPAHAN BAHARU!":"📥 PESANAN BAHARU!")+"\n"+no+"\n"+nama+" - RM"+jumlah+(order.is_preorder?"\nPickup: "+formatTarikh(order.pickup_at):""));bunyiNotifikasi();
  if("vibrate" in navigator)navigator.vibrate([300,100,300]);
  if("Notification" in window&&Notification.permission==="granted"){
    try{
      const pilihan={body:no+" | "+nama+" telah membuat pesanan RM"+jumlah,icon:"./icon.svg",tag:"order-"+order.id};
      if(swRegistration)await swRegistration.showNotification("Pesanan Baharu - Acik Iz",pilihan);
      else new Notification("Pesanan Baharu - Acik Iz",pilihan);
    }catch(error){console.log("Notifikasi telefon:",error.message);}
  }
}
function hentikanNotifikasi(){
  if(notificationTimer){clearInterval(notificationTimer);notificationTimer=null;}
  notificationStarted=false;knownOrderIds.clear();
}

// STATUS ORDER
function statusOrder(order){
  return String(order.status||"BARU").trim().toUpperCase();
}
function jenisDelivery(order){
  return String(order.order_type||"").toLowerCase().includes("delivery");
}
function praTempahanBolehMula(order,tetapan){
  if(!order.is_preorder||!order.pickup_at)return true;
  const pickupDate=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kuala_Lumpur",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(order.pickup_at));
  const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kuala_Lumpur",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  if(pickupDate!==today)return false;
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kuala_Lumpur",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date());
  const values=Object.fromEntries(parts.map(x=>[x.type,x.value]));
  const nowMinutes=Number(values.hour)*60+Number(values.minute);
  const day=new Intl.DateTimeFormat("en-US",{timeZone:"Asia/Kuala_Lumpur",weekday:"long"}).format(new Date()).toLowerCase();
  const slots=tetapan?.operating_hours?.[day]||[];
  const opens=Array.isArray(slots)?slots.map(s=>{
    if(!s.open)return null;
    const p=String(s.open).split(":").map(Number);
    return p.length>=2?p[0]*60+p[1]:null;
  }).filter(v=>v!==null):[];
  return opens.length>0&&nowMinutes>=Math.max(19*60+30,Math.min(...opens));
}
function tindakanSeterusnya(order){
  const status=statusOrder(order);
  if(status==="BARU"||status==="PENDING"||status==="NEW"||status===""){
    return {label:"✓ Terima Order",next:"DITERIMA"};
  }
  if(status==="DITERIMA")return {label:"🍳 Preparing",next:"PREPARING"};
  if(status==="PREPARING")return {label:"🍜 READY",next:"READY"};
  if(status==="READY"){
    return jenisDelivery(order)
      ?{label:"🛵 OTW",next:"OTW"}
      :{label:"✓ Selesai",next:"SELESAI"};
  }
  if(status==="OTW")return {label:"✓ Selesai",next:"SELESAI"};
  if(status==="SELESAI")return null;
  return {label:"Teruskan: "+status,next:"SELESAI"};
}
async function kemasKiniStatusOrder(order,statusBaru,butang){
  if(butang.disabled)return;
  butang.disabled=true;
  butang.textContent="Sedang mengemas kini...";
  const {error}=await db.from("orders").update({status:statusBaru}).eq("id",order.id);
  if(error){
    butang.disabled=false;
    const tindakan=tindakanSeterusnya(order);
    butang.textContent=tindakan?.label||"Selesai";
    alert("Gagal mengemas kini status: "+error.message);
    return;
  }
  order.status=statusBaru;
  if(statusBaru==="DITERIMA"){
    if(!order.customer_phone||nomborWhatsApp(order.customer_phone).length<10){
      alert("Order telah diterima, tetapi nombor telefon pelanggan tidak lengkap. WhatsApp tidak dapat dibuka.");
      await pesananMasuk();
      return;
    }
    try{
      const resit=await formatResit(order);
      const mesej="Assalamualaikum "+(order.customer_name||"pelanggan")+".\n\n"+
        "Pesanan Acik Iz anda telah DITERIMA. Kami akan mula menyediakannya tidak lama lagi. 🍜\n\n"+resit;
      const url="https://wa.me/"+nomborWhatsApp(order.customer_phone)+"?text="+encodeURIComponent(mesej);
      window.location.assign(url);
    }catch(error){
      alert("Order telah diterima, tetapi mesej WhatsApp tidak dapat disediakan: "+error.message);
    }
  }
  await pesananMasuk();
}

// PAPARAN PESANAN
async function pesananMasuk(){
  app.innerHTML=`<h2>📥 Pesanan Masuk</h2><p>Sedang mengambil pesanan...</p><button id="kembali">⬅ Kembali</button>`;
  const {data,error}=await db.from("orders").select("*,is_preorder,pickup_at").order("created_at",{ascending:false});
  if(error){
    app.innerHTML=`<h2>📥 Pesanan Masuk</h2><p>Gagal mengambil pesanan: ${error.message}</p><button id="kembali">⬅ Kembali</button>`;
    document.getElementById("kembali").onclick=dashboard;
    return;
  }
  const {data:tetapanWaktu}=await db.from("store_settings").select("operating_hours").eq("id",1).maybeSingle();
  const aktif=(data||[]).filter(order=>statusOrder(order)!=="SELESAI");
  app.innerHTML=`<h2>📥 Pesanan Masuk (${aktif.length})</h2><div id="senaraiPesanan"></div><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const senarai=document.getElementById("senaraiPesanan");
  if(!aktif.length){
    senarai.textContent="Tiada pesanan aktif. Semua pesanan telah selesai.";
    return;
  }
  aktif.forEach(order=>{
    const item=document.createElement("div");
    item.className="menu";
    item.style.cssText="padding:14px;margin-bottom:12px;";
    const tajuk=document.createElement("h3");
    tajuk.textContent=nomborPesanan(order)+" - "+(order.customer_name||"Pelanggan");
    const butiran=document.createElement("p");
    butiran.style.whiteSpace="pre-wrap";
    butiran.textContent=
      "Tarikh: "+formatTarikh(order.created_at)+
      "\nTelefon: "+(order.customer_phone||"-")+
      "\nJenis: "+(order.is_preorder?"🗓️ PRA-TEMPAHAN (Pickup)":"Pesanan biasa ("+(order.order_type||"-")+")")+(order.is_preorder?"\nMasa pickup: "+formatTarikh(order.pickup_at):"")+
      "\nAlamat: "+(order.delivery_address||"-")+
      "\nPesanan:\n"+formatPesanan(order.order_items)+
      "\nJumlah: RM"+duit(order.total_amount)+
      "\nNota: "+(order.notes||"-")+
      "\nStatus: "+statusOrder(order);
    const tindakan=tindakanSeterusnya(order);
    const bolehMula=!order.is_preorder||praTempahanBolehMula(order,tetapanWaktu);
    item.append(tajuk,butiran);
    if(tindakan){
      const butang=document.createElement("button");
      butang.textContent=order.is_preorder&&!bolehMula?"⏳ Tunggu waktu operasi":tindakan.label;
      butang.style.cssText="width:100%;padding:12px;margin-top:8px;";
      butang.disabled=order.is_preorder&&!bolehMula;
      if(butang.disabled)butang.style.opacity="0.65";
      butang.onclick=()=>kemasKiniStatusOrder(order,tindakan.next,butang);
      item.appendChild(butang);
    }
    senarai.appendChild(item);
  });
}

// PAPARAN JUALAN
async function jualanPage(){
  app.innerHTML=`<h2>💰 Jualan</h2><p>Sedang mengambil rekod jualan...</p><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const {data,error}=await db.from("sales").select(`
    id,order_id,sale_at,payment_method,created_at,
    orders (customer_name,order_no,total_amount,status)
  `).order("sale_at",{ascending:false});
  if(error){
    app.innerHTML=`<h2>💰 Jualan</h2><p>Gagal mengambil rekod jualan: ${error.message}</p><button id="kembali">⬅ Kembali</button>`;
    document.getElementById("kembali").onclick=dashboard;
    return;
  }
  const belumBayar=(data||[]).filter(rekod=>{
    const order=Array.isArray(rekod.orders)?rekod.orders[0]:rekod.orders;
    return order&&statusOrder(order)==="SELESAI"&&!rekod.payment_method;
  });
  app.innerHTML=`<h2>💰 Jualan (${belumBayar.length})</h2><div id="senaraiJualan"></div><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const senarai=document.getElementById("senaraiJualan");
  if(!belumBayar.length){
    senarai.textContent="Tiada jualan selesai yang belum dibayar.";
    return;
  }
  belumBayar.forEach(rekod=>{
    const order=Array.isArray(rekod.orders)?rekod.orders[0]:rekod.orders;
    const kad=document.createElement("div");
    kad.className="menu";
    kad.style.cssText="padding:14px;margin-bottom:12px;";
    const tajuk=document.createElement("h3");
    tajuk.textContent=nomborPesanan(order)+" - "+(order.customer_name||"Pelanggan");
    const butiran=document.createElement("p");
    butiran.style.whiteSpace="pre-wrap";
    butiran.textContent="Tarikh jualan: "+formatTarikh(rekod.sale_at)+"\nJumlah: RM"+duit(order.total_amount);
    const label=document.createElement("p");
    label.textContent="Kaedah bayaran:";
    const pilihan=document.createElement("select");
    pilihan.style.cssText="width:100%;padding:12px;margin-bottom:10px;";
    const kosong=document.createElement("option");
    kosong.value="";
    kosong.textContent="Pilih bayaran";
    pilihan.appendChild(kosong);
    ["Tunai","Transfer"].forEach(kaedah=>{
      const option=document.createElement("option");
      option.value=kaedah;
      option.textContent=kaedah;
      pilihan.appendChild(option);
    });
    const simpan=document.createElement("button");
    simpan.textContent="Simpan Bayaran";
    simpan.style.cssText="width:100%;padding:12px;margin-top:4px;";
    const status=document.createElement("p");
    simpan.onclick=async()=>{
      const kaedah=pilihan.value;
      if(!kaedah){
        alert("Pilih Tunai atau Transfer dahulu.");
        return;
      }
      simpan.disabled=true;
      simpan.textContent="Menyimpan...";
      try{
        const {data:updateData,error:updateError}=await db.from("sales")
          .update({payment_method:kaedah})
          .eq("id",rekod.id)
          .is("payment_method",null)
          .select("id")
          .maybeSingle();
        if(updateError)throw new Error(updateError.message);
        if(!updateData){
          status.textContent="Bayaran belum disimpan. Rekod mungkin telah dikemas kini di tempat lain. Muat semula halaman.";
          return;
        }
        status.textContent="✓ Bayaran "+kaedah+" disimpan.";
        kad.remove();
        const baki=senarai.querySelectorAll(".menu").length;
        const tajukJualan=app.querySelector("h2");
        if(tajukJualan)tajukJualan.textContent="💰 Jualan ("+baki+")";
        if(!baki)senarai.textContent="Tiada jualan selesai yang belum dibayar.";
      }catch(error){
        status.textContent="Gagal menyimpan: "+(error?.message||String(error));
      }finally{
        if(kad.isConnected){
          simpan.disabled=false;
          simpan.textContent="Simpan Bayaran";
        }
      }
    };
    kad.append(tajuk,butiran,label,pilihan,simpan,status);
    senarai.appendChild(kad);
  });
}

// LAPORAN JUALAN
async function laporanPage(){
  app.innerHTML=`
    <h2>📊 Laporan Jualan</h2>
    <label for="jenisLaporan">Jenis laporan</label>
    <select id="jenisLaporan" style="width:100%;padding:12px;margin:8px 0;">
      <option value="bulanan">Bulanan</option>
      <option value="harian">Harian</option>
      <option value="tahunan">Tahunan</option>
    </select>
    <div id="pilihanTarikh"></div>
    <button id="paparLaporan" style="width:100%;padding:13px;margin-top:10px;">🔍 Papar Laporan</button>
    <p id="statusLaporan"></p>
    <div id="hasilLaporan"></div>
    <button id="kembali">⬅ Kembali</button>`;

  document.getElementById("kembali").onclick=dashboard;

  const jenis=document.getElementById("jenisLaporan");
  const pilihanTarikh=document.getElementById("pilihanTarikh");
  const sekarang=new Date();
  const tahun=sekarang.toLocaleDateString("en-CA",{timeZone:"Asia/Kuala_Lumpur"}).slice(0,4);
  const bulan=sekarang.toLocaleDateString("en-CA",{timeZone:"Asia/Kuala_Lumpur"}).slice(0,7);
  const hari=sekarang.toLocaleDateString("en-CA",{timeZone:"Asia/Kuala_Lumpur"});

  function paparPilihanTarikh(){
    if(jenis.value==="bulanan"){
      pilihanTarikh.innerHTML=`
        <label for="tarikhLaporan">Pilih bulan</label>
        <input id="tarikhLaporan" type="month" value="${bulan}" style="width:100%;padding:12px;margin-top:8px;">`;
    }else if(jenis.value==="harian"){
      pilihanTarikh.innerHTML=`
        <label for="tarikhLaporan">Pilih tarikh</label>
        <input id="tarikhLaporan" type="date" value="${hari}" style="width:100%;padding:12px;margin-top:8px;">`;
    }else{
      pilihanTarikh.innerHTML=`
        <label for="tarikhLaporan">Pilih tahun</label>
        <input id="tarikhLaporan" type="number" min="2000" max="2100" value="${tahun}" style="width:100%;padding:12px;margin-top:8px;">`;
    }
  }

  jenis.onchange=paparPilihanTarikh;
  paparPilihanTarikh();

  document.getElementById("paparLaporan").onclick=async()=>{
    const nilai=document.getElementById("tarikhLaporan").value;
    const status=document.getElementById("statusLaporan");
    const hasil=document.getElementById("hasilLaporan");
    const butang=document.getElementById("paparLaporan");

    if(!nilai){
      status.textContent="Sila pilih tempoh laporan dahulu.";
      return;
    }

    let mula="",akhir="",tajukTempoh="";

    if(jenis.value==="bulanan"){
      const [y,m]=nilai.split("-").map(Number);
      if(!y||!m){status.textContent="Bulan tidak sah.";return;}
      mula=`${y}-${String(m).padStart(2,"0")}-01T00:00:00+08:00`;
      const bulanSeterusnya=m===12?1:m+1;
      const tahunSeterusnya=m===12?y+1:y;
      akhir=`${tahunSeterusnya}-${String(bulanSeterusnya).padStart(2,"0")}-01T00:00:00+08:00`;
      tajukTempoh=new Date(y,m-1,1).toLocaleDateString("ms-MY",{month:"long",year:"numeric"});
    }else if(jenis.value==="harian"){
      mula=nilai+"T00:00:00+08:00";
      const [tahunDipilih,bulanDipilih,hariDipilih]=nilai.split("-").map(Number);
      const tarikhEsok=new Date(Date.UTC(tahunDipilih,bulanDipilih-1,hariDipilih+1));
      akhir=tarikhEsok.getUTCFullYear()+"-"+
        String(tarikhEsok.getUTCMonth()+1).padStart(2,"0")+"-"+
        String(tarikhEsok.getUTCDate()).padStart(2,"0")+"T00:00:00+08:00";
      tajukTempoh=new Date(nilai+"T00:00:00+08:00").toLocaleDateString("ms-MY",{day:"2-digit",month:"long",year:"numeric"});
    }else{
      const y=Number(nilai);
      if(!Number.isInteger(y)||y<2000||y>2100){status.textContent="Tahun tidak sah.";return;}
      mula=`${y}-01-01T00:00:00+08:00`;
      akhir=`${y+1}-01-01T00:00:00+08:00`;
      tajukTempoh=String(y);
    }

    butang.disabled=true;
    butang.textContent="Sedang mengambil laporan...";
    status.textContent="";
    hasil.innerHTML="";

    const {data,error}=await db.from("sales").select(`
      id,order_id,sale_at,payment_method,
      orders (customer_name,order_no,total_amount)
    `).gte("sale_at",new Date(mula).toISOString())
      .lt("sale_at",new Date(akhir).toISOString())
      .order("sale_at",{ascending:true});

    butang.disabled=false;
    butang.textContent="🔍 Papar Laporan";

    if(error){
      status.textContent="Gagal mengambil laporan: "+error.message;
      return;
    }

    const rekod=(data||[]).map(item=>{
      const order=Array.isArray(item.orders)?item.orders[0]:item.orders;
      return {...item,order};
    }).filter(item=>item.order);

    const jumlahResit=rekod.length;
    const jumlahJualan=rekod.reduce((jumlah,item)=>jumlah+Number(item.order.total_amount||0),0);

    const tunai=rekod.filter(item=>String(item.payment_method||"").toLowerCase()==="tunai");
    const transfer=rekod.filter(item=>String(item.payment_method||"").toLowerCase()==="transfer");
    const belumPilih=rekod.filter(item=>!item.payment_method);

    const jumlahTunai=tunai.reduce((jumlah,item)=>jumlah+Number(item.order.total_amount||0),0);
    const jumlahTransfer=transfer.reduce((jumlah,item)=>jumlah+Number(item.order.total_amount||0),0);
    const jumlahBelumPilih=belumPilih.reduce((jumlah,item)=>jumlah+Number(item.order.total_amount||0),0);

    status.textContent="✓ Laporan berjaya dipaparkan.";

    const kad=document.createElement("div");
    kad.className="menu";
    kad.style.cssText="padding:15px;margin-top:12px;";

    const tajuk=document.createElement("h3");
    tajuk.textContent=(jenis.value==="bulanan"?"Laporan Bulanan: ":jenis.value==="harian"?"Laporan Harian: ":"Laporan Tahunan: ")+tajukTempoh;

    const ringkasan=document.createElement("div");
    ringkasan.style.cssText="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:15px 0;";

    function kotakRingkasan(label,nilai){
      const kotak=document.createElement("div");
      kotak.style.cssText="background:#f2f2f2;padding:13px;border-radius:9px;";
      const nama=document.createElement("div");
      nama.style.cssText="font-size:13px;margin-bottom:7px;";
      nama.textContent=label;
      const angka=document.createElement("strong");
      angka.style.cssText="font-size:20px;";
      angka.textContent=nilai;
      kotak.append(nama,angka);
      return kotak;
    }

    ringkasan.append(
      kotakRingkasan("Jumlah Resit",String(jumlahResit)),
      kotakRingkasan("Jumlah Jualan","RM"+duit(jumlahJualan))
    );

    const pecahan=document.createElement("h3");
    pecahan.textContent="💵 Pecahan Bayaran";

    const senaraiBayaran=document.createElement("div");
    senaraiBayaran.style.cssText="line-height:1.8;";

    const barisTunai=document.createElement("p");
    barisTunai.textContent=`🟢 Tunai (${tunai.length} resit): RM${duit(jumlahTunai)}`;

    const barisTransfer=document.createElement("p");
    barisTransfer.textContent=`🔵 Transfer (${transfer.length} resit): RM${duit(jumlahTransfer)}`;

    const barisBelum=document.createElement("p");
    barisBelum.textContent=`🟠 Belum pilih bayaran (${belumPilih.length} resit): RM${duit(jumlahBelumPilih)}`;

    senaraiBayaran.append(barisTunai,barisTransfer,barisBelum);

    const nota=document.createElement("p");
    nota.style.cssText="font-size:12px;color:#666;margin-top:12px;";
    nota.textContent="Laporan merangkumi semua rekod jualan dalam tempoh dipilih, termasuk rekod yang belum ditetapkan kaedah bayaran.";

    kad.append(tajuk,ringkasan,pecahan,senaraiBayaran,nota);
    hasil.appendChild(kad);

    const tajukSenarai=document.createElement("h3");
    tajukSenarai.textContent="📋 Senarai Resit";
    hasil.appendChild(tajukSenarai);

    if(!rekod.length){
      const kosong=document.createElement("p");
      kosong.textContent="Tiada rekod jualan untuk tempoh ini.";
      hasil.appendChild(kosong);
      return;
    }

    rekod.forEach(item=>{
      const order=item.order;
      const kadResit=document.createElement("div");
      kadResit.className="menu";
      kadResit.style.cssText="padding:12px;margin-bottom:9px;";

      const nama=document.createElement("strong");
      nama.textContent=nomborPesanan(order)+" - "+(order.customer_name||"Pelanggan");

      const butiran=document.createElement("p");
      butiran.style.cssText="white-space:pre-wrap;margin-bottom:0;";
      butiran.textContent=
        "Tarikh: "+formatTarikh(item.sale_at)+
        "\nJumlah: RM"+duit(order.total_amount)+
        "\nBayaran: "+(item.payment_method||"Belum dipilih");

      kadResit.append(nama,butiran);
      hasil.appendChild(kadResit);
    });
  };
}

// KAWALAN MENU ON/OFF
async function menuControlPage(){
  app.innerHTML=`<h2>🍜 Kawalan Menu</h2><p>Sedang mengambil senarai menu...</p><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const {data,error}=await db.from("menu_controls").select("*").order("group_name",{ascending:true}).order("item_name",{ascending:true});
  if(error){
    app.innerHTML=`<h2>🍜 Kawalan Menu</h2><p>Gagal mengambil senarai: ${error.message}</p><button id="kembali">⬅ Kembali</button>`;
    document.getElementById("kembali").onclick=dashboard;
    return;
  }
  paparKawalanMenu(data||[]);
}
function paparKawalanMenu(data){
  app.innerHTML=`<h2>🍜 Kawalan Menu</h2><p>ON = tersedia. OFF = tidak boleh dipilih dalam ORDER.</p><div id="senaraiKawalanMenu"></div><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const senarai=document.getElementById("senaraiKawalanMenu");
  if(!data.length){senarai.textContent="Tiada item menu dijumpai.";return;}
  const kumpulan={};
  data.forEach(item=>{
    const namaKumpulan=item.group_name||"Lain-lain";
    if(!kumpulan[namaKumpulan])kumpulan[namaKumpulan]=[];
    kumpulan[namaKumpulan].push(item);
  });
  Object.keys(kumpulan).forEach(namaKumpulan=>{
    const bahagian=document.createElement("section");
    bahagian.style.cssText="margin-bottom:22px;";
    const tajuk=document.createElement("h3");
    tajuk.textContent=namaKumpulan;
    bahagian.appendChild(tajuk);
    kumpulan[namaKumpulan].forEach(item=>{
      const kad=document.createElement("div");
      kad.className="menu";
      kad.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px;margin-bottom:8px;";
      const info=document.createElement("div");
      const nama=document.createElement("strong");
      nama.textContent=item.item_name;
      const jenis=document.createElement("p");
      jenis.style.cssText="margin:5px 0 0;font-size:13px;";
      jenis.textContent=item.item_type==="menu"?"Menu utama":item.item_type==="addon"?"Pilihan tambahan":"Pilihan wajib";
      info.append(nama,jenis);
      const butang=document.createElement("button");
      butang.textContent=item.is_available?"ON":"OFF";
      butang.style.cssText="min-width:70px;padding:10px;color:white;";
      butang.style.background=item.is_available?"#16803c":"#b42318";
      butang.onclick=async e=>{
        e.stopPropagation();
        butang.disabled=true;
        butang.textContent="...";
        const statusBaru=!item.is_available;
        const {data:disimpan,error:updateError}=await db.from("menu_controls")
          .update({is_available:statusBaru,updated_at:new Date().toISOString()})
          .eq("id",item.id).select("id");
        if(updateError||!disimpan?.length){
          alert("Gagal mengubah status: "+
            (updateError?.message||"Tiada rekod dikemas kini. Semak akaun login."));
          butang.disabled=false;
          butang.textContent=item.is_available?"ON":"OFF";
          return;
        }
        item.is_available=statusBaru;
        butang.textContent=statusBaru?"ON":"OFF";
        butang.style.background=statusBaru?"#16803c":"#b42318";
        butang.disabled=false;
      };
      kad.append(info,butang);
      bahagian.appendChild(kad);
    });
    senarai.appendChild(bahagian);
  });
}

// MODUL KOD DISKAUN
async function promoCodePage(){
  app.innerHTML=`<h2>🎟️ Kod Promosi</h2><p>Sedang mengambil senarai menu dan promosi...</p><button id="kembali">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  const [menuResult,promoResult,redemptionResult]=await Promise.all([
    db.from("menu_controls").select("item_name,item_type").eq("item_type","menu").order("item_name"),
    db.from("promo_codes").select("*").order("created_at",{ascending:false}),
    db.from("promo_redemptions").select("promo_code_id")
  ]);
  if(menuResult.error||promoResult.error||redemptionResult.error){
    const error=menuResult.error||promoResult.error||redemptionResult.error;
    app.innerHTML=`<h2>🎟️ Kod Promosi</h2><p>Gagal mengambil data: ${error.message}</p><button id="kembali">⬅ Kembali</button>`;
    document.getElementById("kembali").onclick=dashboard;return;
  }
  const menuList=menuResult.data||[],promos=promoResult.data||[],redemptions=redemptionResult.data||[],bilanganGuna={};
  redemptions.forEach(r=>{bilanganGuna[r.promo_code_id]=(bilanganGuna[r.promo_code_id]||0)+1;});
  let editId=null,focEditId=null;
  app.innerHTML=`
    <h2>🎟️ Kod Promosi</h2>
    <div class="menu" style="padding:14px;margin-bottom:16px;">
      <h3 id="tajukPromoForm">➕ Kod Diskaun</h3>
      <label>Kod diskaun</label><input id="promoCode" type="text" placeholder="Contoh: JIMAT2" style="width:100%;padding:12px;margin:7px 0 12px;text-transform:uppercase;">
      <label>Jenis diskaun</label><select id="promoType" style="width:100%;padding:12px;margin:7px 0 12px;"><option value="fixed">Potongan RM</option><option value="percent">Potongan peratus (%)</option></select>
      <label>Nilai diskaun</label><input id="promoValue" type="number" min="0.01" step="0.01" placeholder="Contoh: 2" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label>Kuantiti minimum item sama</label><input id="promoQty" type="number" min="2" step="1" value="2" style="width:100%;padding:12px;margin:7px 0 12px;">
      <h4>Menu yang layak</h4><p>Pelanggan perlu beli kuantiti minimum bagi salah satu menu dipilih.</p><div id="promoMenuList"></div>
      <label>Tarikh mula</label><input id="promoStart" type="date" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label>Tarikh tamat</label><input id="promoEnd" type="date" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label style="display:flex;gap:10px;align-items:center;padding:10px 0;"><input id="promoActive" type="checkbox" checked style="width:22px;height:22px;"><strong>Aktifkan kod diskaun</strong></label>
      <button id="simpanPromo" style="width:100%;padding:14px;margin-top:10px;">💾 Simpan Kod Diskaun</button>
      <button id="batalEditPromo" style="width:100%;padding:12px;display:none;">Batal Kemaskini</button><p id="promoStatus"></p>
    </div>
    <div class="menu" style="padding:14px;margin-bottom:16px;border:2px solid #ffd43b;">
      <h3 id="tajukFocForm">🎁 Cipta Kod FOC</h3>
      <p>Ganjaran item percuma. Pelanggan mesti belanja sekurang-kurangnya RM50 sebelum diskaun.</p>
      <label>Kod FOC</label><input id="focCode" type="text" placeholder="Contoh: FREEITEM" style="width:100%;padding:12px;margin:7px 0 12px;text-transform:uppercase;">
      <label>Item ganjaran</label><select id="focRewardItem" style="width:100%;padding:12px;margin:7px 0 12px;"></select>
      <label>Pilihan item (jika menu ada pilihan)</label><input id="focRewardChoice" type="text" placeholder="Contoh: Kerang (ikut pilihan menu)" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label>Kuantiti percuma</label><input id="focRewardQty" type="number" min="1" max="10" step="1" value="1" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label>Minimum belanja</label><input type="text" value="RM50 (sebelum diskaun)" readonly style="width:100%;padding:12px;margin:7px 0 12px;background:#eee;">
      <label>Tarikh mula</label><input id="focStart" type="date" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label>Tarikh tamat</label><input id="focEnd" type="date" style="width:100%;padding:12px;margin:7px 0 12px;">
      <label style="display:flex;gap:10px;align-items:center;padding:10px 0;"><input id="focActive" type="checkbox" checked style="width:22px;height:22px;"><strong>Aktifkan kod FOC</strong></label>
      <button id="simpanFoc" style="width:100%;padding:14px;margin-top:10px;">🎁 Simpan Kod FOC</button>
      <button id="batalEditFoc" style="width:100%;padding:12px;display:none;">Batal Kemaskini FOC</button><p id="focStatus"></p>
    </div>
    <h3>📋 Senarai Kod Promosi</h3><div id="senaraiPromo"></div><button id="kembaliBawah">⬅ Kembali</button>`;
  document.getElementById("kembali").onclick=dashboard;
  document.getElementById("kembaliBawah").onclick=dashboard;
  const menuContainer=document.getElementById("promoMenuList");
  const rewardSelect=document.getElementById("focRewardItem");
  menuContainer.innerHTML="";
  rewardSelect.innerHTML="";
  menuContainer.style.cssText="display:block;color:#222;background:#fff;visibility:visible;opacity:1;";
  rewardSelect.style.cssText="display:block;width:100%;min-height:46px;padding:12px;margin:7px 0 12px;color:#222;background:#fff;border:1px solid #777;visibility:visible;opacity:1;";
  const rewardPlaceholder=document.createElement("option");
  rewardPlaceholder.value="";
  rewardPlaceholder.textContent=menuList.length?"— Pilih item ganjaran —":"Tiada menu tersedia";
  rewardPlaceholder.disabled=true;
  rewardPlaceholder.selected=true;
  rewardSelect.appendChild(rewardPlaceholder);
  if(!menuList.length){
    menuContainer.textContent="Tiada menu utama diterima daripada menu_controls. Semak sambungan dan kebenaran baca.";
    rewardSelect.disabled=true;
  }else{
    rewardSelect.disabled=false;
    const kiraMenu=document.createElement("p");
    kiraMenu.textContent=menuList.length+" menu tersedia untuk promosi:";
    kiraMenu.style.cssText="font-weight:bold;color:#222;margin:8px 0;";
    menuContainer.appendChild(kiraMenu);
    menuList.forEach(item=>{
      if(!item.item_name)return;
      const label=document.createElement("label");
      label.style.cssText="display:flex;gap:10px;align-items:center;padding:10px 8px;border-bottom:1px solid #ddd;color:#222;background:#fff;min-height:40px;";
      const checkbox=document.createElement("input");
      checkbox.type="checkbox";checkbox.className="promoMenuCheck";checkbox.value=item.item_name;
      checkbox.style.cssText="width:22px;height:22px;flex:0 0 22px;accent-color:#16803c;";
      const teks=document.createElement("span");
      teks.textContent=item.item_name;
      teks.style.cssText="display:block;color:#222;background:#fff;font-size:15px;";
      label.append(checkbox,teks);menuContainer.appendChild(label);
      const option=document.createElement("option");
      option.value=item.item_name;option.textContent=item.item_name;
      option.style.cssText="color:#222;background:#fff;";
      rewardSelect.appendChild(option);
    });
  }
  function tarikhInput(value){
    if(!value)return "";
    const d=new Date(value);if(isNaN(d.getTime()))return "";
    return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kuala_Lumpur",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
  }
  async function refreshPromos(){
    const {data,error}=await db.from("promo_codes").select("*").order("created_at",{ascending:false});
    if(error)throw error;promos.splice(0,promos.length,...(data||[]));
    const {data:uses,error:usesError}=await db.from("promo_redemptions").select("promo_code_id");
    if(usesError)throw usesError;Object.keys(bilanganGuna).forEach(k=>delete bilanganGuna[k]);
    (uses||[]).forEach(r=>{bilanganGuna[r.promo_code_id]=(bilanganGuna[r.promo_code_id]||0)+1;});
    paparSenaraiPromo();
  }
  function resetPromoForm(){
    editId=null;document.getElementById("tajukPromoForm").textContent="➕ Kod Diskaun";
    document.getElementById("promoCode").value="";document.getElementById("promoType").value="fixed";
    document.getElementById("promoValue").value="";document.getElementById("promoQty").value=2;
    document.getElementById("promoStart").value="";document.getElementById("promoEnd").value="";
    document.getElementById("promoActive").checked=true;document.querySelectorAll(".promoMenuCheck").forEach(c=>c.checked=false);
    document.getElementById("simpanPromo").textContent="💾 Simpan Kod Diskaun";document.getElementById("batalEditPromo").style.display="none";
    document.getElementById("promoStatus").textContent="";
  }
  function pilihPromo(promo){
    if(promo.promo_kind==="free_item"){pilihFocPromo(promo);return;}
    editId=promo.id;document.getElementById("tajukPromoForm").textContent="✏️ Kemaskini Kod Diskaun";
    document.getElementById("promoCode").value=promo.code||"";document.getElementById("promoType").value=promo.discount_type||"fixed";
    document.getElementById("promoValue").value=promo.discount_value;document.getElementById("promoQty").value=promo.min_same_item_qty||2;
    document.getElementById("promoStart").value=tarikhInput(promo.starts_at);document.getElementById("promoEnd").value=tarikhInput(promo.ends_at);
    document.getElementById("promoActive").checked=Boolean(promo.is_active);
    const layak=Array.isArray(promo.eligible_items)?promo.eligible_items:[];
    document.querySelectorAll(".promoMenuCheck").forEach(c=>{c.checked=layak.includes(c.value);});
    document.getElementById("simpanPromo").textContent="💾 Kemaskini Kod Diskaun";
    document.getElementById("batalEditPromo").style.display="block";document.getElementById("promoStatus").textContent="";
    window.scrollTo({top:0,behavior:"smooth"});
  }
  function resetFocForm(){
    focEditId=null;document.getElementById("tajukFocForm").textContent="🎁 Cipta Kod FOC";
    document.getElementById("focCode").value="";document.getElementById("focRewardItem").selectedIndex=0;
    document.getElementById("focRewardChoice").value="";document.getElementById("focRewardQty").value=1;
    document.getElementById("focStart").value="";document.getElementById("focEnd").value="";
    document.getElementById("focActive").checked=true;document.getElementById("simpanFoc").textContent="🎁 Simpan Kod FOC";
    document.getElementById("batalEditFoc").style.display="none";document.getElementById("focStatus").textContent="";
  }
  function pilihFocPromo(promo){
    focEditId=promo.id;document.getElementById("tajukFocForm").textContent="✏️ Kemaskini Kod FOC";
    document.getElementById("focCode").value=promo.code||"";document.getElementById("focRewardItem").value=promo.reward_item_name||"";
    document.getElementById("focRewardChoice").value=promo.reward_choice||"";document.getElementById("focRewardQty").value=promo.reward_quantity||1;
    document.getElementById("focStart").value=tarikhInput(promo.starts_at);document.getElementById("focEnd").value=tarikhInput(promo.ends_at);
    document.getElementById("focActive").checked=Boolean(promo.is_active);
    document.getElementById("simpanFoc").textContent="💾 Kemaskini Kod FOC";document.getElementById("batalEditFoc").style.display="block";
    document.getElementById("focStatus").textContent="";window.scrollTo({top:0,behavior:"smooth"});
  }
  function paparSenaraiPromo(){
    const senarai=document.getElementById("senaraiPromo");senarai.innerHTML="";
    if(!promos.length){senarai.textContent="Belum ada kod promosi.";return;}
    promos.forEach(promo=>{
      const kad=document.createElement("div");kad.className="menu";kad.style.cssText="padding:14px;margin-bottom:12px;";
      const tajuk=document.createElement("h3");tajuk.textContent=promo.code;
      const butiran=document.createElement("p");butiran.style.whiteSpace="pre-wrap";
      if(promo.promo_kind==="free_item"){
        butiran.textContent="Jenis: FOC (ITEM PERCUMA)\nGanjaran: "+promo.reward_item_name+(promo.reward_choice?" ("+promo.reward_choice+")":"")+" × "+promo.reward_quantity+
          "\nMinimum belanja: RM"+duit(promo.min_eligible_subtotal||50)+" sebelum diskaun"+
          "\nMula: "+(promo.starts_at?formatTarikh(promo.starts_at):"Tiada had")+
          "\nTamat: "+(promo.ends_at?formatTarikh(promo.ends_at):"Tiada had")+
          "\nPenggunaan: "+(bilanganGuna[promo.id]||0)+"\nStatus: "+(promo.is_active?"ON":"OFF");
      }else{
        const jenis=promo.discount_type==="percent"?duit(promo.discount_value)+"%":"RM"+duit(promo.discount_value);
        const layak=Array.isArray(promo.eligible_items)?promo.eligible_items.join(", "):"-";
        butiran.textContent="Jenis: Diskaun "+jenis+"\nMinimum item sama: "+promo.min_same_item_qty+"\nMenu layak: "+layak+
          "\nMula: "+(promo.starts_at?formatTarikh(promo.starts_at):"Tiada had")+
          "\nTamat: "+(promo.ends_at?formatTarikh(promo.ends_at):"Tiada had")+
          "\nPenggunaan: "+(bilanganGuna[promo.id]||0)+"\nStatus: "+(promo.is_active?"ON":"OFF");
      }
      const edit=document.createElement("button");edit.textContent="✏️ Edit";edit.style.cssText="width:48%;padding:11px;margin:4px 1%;";edit.onclick=()=>pilihPromo(promo);
      const toggle=document.createElement("button");toggle.textContent=promo.is_active?"OFF":"ON";toggle.style.cssText="width:48%;padding:11px;margin:4px 1%;";
      toggle.style.background=promo.is_active?"#b42318":"#16803c";toggle.style.color="white";
      toggle.onclick=async()=>{
        toggle.disabled=true;toggle.textContent="...";
        const statusBaru=!promo.is_active;
        const {data,error}=await db.from("promo_codes").update({is_active:statusBaru}).eq("id",promo.id).select("id,is_active");
        if(error||!data?.length){alert("Gagal mengubah status: "+(error?.message||"Tiada rekod dikemas kini."));toggle.disabled=false;toggle.textContent=promo.is_active?"OFF":"ON";return;}
        promo.is_active=statusBaru;paparSenaraiPromo();
      };
      kad.append(tajuk,butiran,edit,toggle);senarai.appendChild(kad);
    });
  }
  document.getElementById("batalEditPromo").onclick=resetPromoForm;
  document.getElementById("batalEditFoc").onclick=resetFocForm;
  document.getElementById("simpanPromo").onclick=async()=>{
    const status=document.getElementById("promoStatus"),butang=document.getElementById("simpanPromo");
    const code=document.getElementById("promoCode").value.trim().toUpperCase(),type=document.getElementById("promoType").value;
    const value=Number(document.getElementById("promoValue").value),qty=Number(document.getElementById("promoQty").value);
    const start=document.getElementById("promoStart").value,end=document.getElementById("promoEnd").value,active=document.getElementById("promoActive").checked;
    const eligible=Array.from(document.querySelectorAll(".promoMenuCheck:checked")).map(c=>c.value);
    if(!/^[A-Z0-9_-]{3,30}$/.test(code)){status.textContent="Kod mesti 3–30 aksara. Guna huruf, nombor, - atau _ sahaja.";return;}
    if(!Number.isFinite(value)||value<=0){status.textContent="Masukkan nilai diskaun yang sah.";return;}
    if(type==="percent"&&value>100){status.textContent="Diskaun peratus tidak boleh melebihi 100%.";return;}
    if(!Number.isInteger(qty)||qty<2){status.textContent="Kuantiti minimum mesti 2 atau lebih.";return;}
    if(!eligible.length){status.textContent="Pilih sekurang-kurangnya satu menu yang layak.";return;}
    if(start&&end&&start>end){status.textContent="Tarikh tamat tidak boleh lebih awal daripada tarikh mula.";return;}
    const payload={code,discount_type:type,discount_value:value,eligible_items:eligible,min_same_item_qty:qty,
      starts_at:start?new Date(start+"T00:00:00+08:00").toISOString():null,
      ends_at:end?new Date(end+"T23:59:59+08:00").toISOString():null,is_active:active,promo_kind:"discount",min_eligible_subtotal:null,
      reward_item_name:null,reward_choice:null,reward_quantity:1};
    butang.disabled=true;butang.textContent="Sedang menyimpan...";status.textContent="";
    const result=editId?await db.from("promo_codes").update(payload).eq("id",editId):await db.from("promo_codes").insert(payload);
    if(result.error){status.textContent="Gagal menyimpan: "+result.error.message;butang.disabled=false;butang.textContent=editId?"💾 Kemaskini Kod Diskaun":"💾 Simpan Kod Diskaun";return;}
    butang.disabled=false;resetPromoForm();status.textContent="✓ Kod diskaun berjaya disimpan.";
    try{await refreshPromos();}catch(error){status.textContent="Kod disimpan, tetapi senarai gagal dikemas kini: "+error.message;}
  };
  document.getElementById("simpanFoc").onclick=async()=>{
    const status=document.getElementById("focStatus"),butang=document.getElementById("simpanFoc");
    const code=document.getElementById("focCode").value.trim().toUpperCase(),reward=document.getElementById("focRewardItem").value;
    const choice=document.getElementById("focRewardChoice").value.trim(),qty=Number(document.getElementById("focRewardQty").value);
    const start=document.getElementById("focStart").value,end=document.getElementById("focEnd").value,active=document.getElementById("focActive").checked;
    if(!/^[A-Z0-9_-]{3,30}$/.test(code)){status.textContent="Kod FOC mesti 3–30 aksara.";return;}
    if(!reward){status.textContent="Pilih item ganjaran.";return;}
    if(!Number.isInteger(qty)||qty<1||qty>10){status.textContent="Kuantiti ganjaran mesti antara 1 hingga 10.";return;}
    if(start&&end&&start>end){status.textContent="Tarikh tamat tidak boleh lebih awal daripada tarikh mula.";return;}
    const payload={code,promo_kind:"free_item",discount_type:"fixed",discount_value:0,eligible_items:[],min_same_item_qty:2,
      min_eligible_subtotal:50,reward_item_name:reward,reward_choice:choice||null,reward_quantity:qty,
      starts_at:start?new Date(start+"T00:00:00+08:00").toISOString():null,
      ends_at:end?new Date(end+"T23:59:59+08:00").toISOString():null,is_active:active};
    butang.disabled=true;butang.textContent="Sedang menyimpan...";status.textContent="";
    const result=focEditId?await db.from("promo_codes").update(payload).eq("id",focEditId):await db.from("promo_codes").insert(payload);
    if(result.error){status.textContent="Gagal menyimpan FOC: "+result.error.message;butang.disabled=false;butang.textContent=focEditId?"💾 Kemaskini Kod FOC":"🎁 Simpan Kod FOC";return;}
    butang.disabled=false;resetFocForm();status.textContent="✓ Kod FOC berjaya disimpan.";
    try{await refreshPromos();}catch(error){status.textContent="FOC disimpan, tetapi senarai gagal dikemas kini: "+error.message;}
  };
  paparSenaraiPromo();
}

// MODUL KEDAI
function bukaHalaman(nama){
  if(nama==="Pesanan Masuk"){pesananMasuk();return;}
  if(nama==="Jualan"){jualanPage();return;}
  if(nama==="Menu ON/OFF"){menuControlPage();return;}
  if(nama==="Waktu Operasi"){waktuOperasiPage();return;}
  if(nama==="Kod Diskaun"){promoCodePage();return;}
  if(nama==="Laporan"){laporanPage();return;}
  app.innerHTML=`<h2>${nama}</h2><p>Fungsi modul ini akan kita bina seterusnya.</p><button id="kembali">⬅ Kembali ke Dashboard</button>`;
  document.getElementById("kembali").onclick=dashboard;
}

// RESET PASSWORD
function paparanReset(){
  app.innerHTML=`<h2>Tetapkan Password Baharu</h2><input id="passwordBaru" type="password" placeholder="Password baharu"><input id="passwordSahkan" type="password" placeholder="Ulang password baharu"><button id="simpanPassword">Simpan Password</button><p id="resetStatus"></p>`;
  document.getElementById("simpanPassword").onclick=async()=>{
    const password=document.getElementById("passwordBaru").value,sahkan=document.getElementById("passwordSahkan").value,status=document.getElementById("resetStatus");
    if(password.length<6){status.textContent="Password mesti sekurang-kurangnya 6 aksara.";return;}
    if(password!==sahkan){status.textContent="Password tidak sama.";return;}
    const {error}=await db.auth.updateUser({password});
    if(error)status.textContent=error.message;
    else{status.textContent="Password berjaya ditukar!";setTimeout(dashboard,1500);}
  };
}

// AUTHENTICATION
db.auth.onAuthStateChange(event=>{if(event==="PASSWORD_RECOVERY")paparanReset();});

// MULA SISTEM
async function mula(){
  const {data,error}=await db.auth.getSession();
  if(error){loginPage();return;}
  if(data.session)dashboard();else loginPage();
}
mula(); 
