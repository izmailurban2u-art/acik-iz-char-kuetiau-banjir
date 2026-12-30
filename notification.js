// MODUL NOTIFIKASI KEDAI
// Semua bunyi, toast, siren, polling order dan notifikasi telefon berada di fail ini.
let notificationTimer = null;
let knownOrderIds = new Set();
let audioContext = null;
let swRegistration = null;
let notificationStarted = false;
let sedangSemak = false;
let bunyiPilihan = null;
let sumberBunyi = null;

async function simpananBunyi(mode, kerja){
  const pangkalan = await new Promise((ok, gagal)=>{
    const r = indexedDB.open("acik-iz-bunyi", 1);
    r.onupgradeneeded = ()=>r.result.createObjectStore("bunyi");
    r.onsuccess = ()=>ok(r.result);
    r.onerror = ()=>gagal(r.error);
  });
  return new Promise((ok, gagal)=>{
    const tx = pangkalan.transaction("bunyi", mode);
    const r = kerja(tx.objectStore("bunyi"));
    tx.oncomplete = ()=>{ pangkalan.close(); ok(r.result); };
    tx.onabort = ()=>{ pangkalan.close(); gagal(tx.error); };
    tx.onerror = ()=>{ pangkalan.close(); gagal(tx.error); };
  });
}

async function muatBunyi(){
  try{
    const fail = await simpananBunyi("readonly", s=>s.get("noti"));
    if(fail) bunyiPilihan = await audioContext.decodeAudioData(await fail.arrayBuffer());
  }catch(error){ console.log("Muat bunyi:", error.message); }
}

async function pilihBunyi(event){
  const input = event.target;
  const fail = input.files[0];
  input.value = "";
  if(!fail) return;
  if(fail.size > 2*1024*1024){ alert("Fail terlalu besar. Maksimum 2MB."); return; }
  if(!(await sediakanAudio())){ alert("Audio tidak dapat diaktifkan."); return; }
  try{
    const buffer = await audioContext.decodeAudioData(await fail.arrayBuffer());
    await simpananBunyi("readwrite", s=>s.put(fail, "noti"));
    bunyiPilihan = buffer;
    bunyiNotifikasi();
  }catch(error){ alert("Bunyi ini tidak boleh digunakan."); }
}

async function gunaBunyiAsal(){
  try{
    await simpananBunyi("readwrite", s=>s.delete("noti"));
    bunyiPilihan = null;
    await sediakanAudio();
    bunyiNotifikasi();
  }catch(error){ alert("Gagal tukar bunyi."); }
}

function pasangKawalanNotifikasi(){
  const aktif=document.getElementById("aktifNoti");
  const uji=document.getElementById("ujiSiren");
  if(aktif)aktif.onclick=aktifkanNotifikasi;
  if(uji)uji.onclick=async()=>{
    const berjaya=await sediakanAudio();
    if(berjaya)bunyiNotifikasi();
    else alert("Audio tidak dapat diaktifkan. Cuba tekan sekali lagi.");
  };
  if(uji && !document.getElementById("pilihBunyi")){
    uji.insertAdjacentHTML("afterend",
      '<label for="pilihBunyi">Pilih bunyi: <input type="file" id="pilihBunyi" accept="audio/*"></label> ' +
      '<button type="button" id="bunyiAsal">Guna bunyi asal</button>');
    document.getElementById("pilihBunyi").onchange=pilihBunyi;
    document.getElementById("bunyiAsal").onclick=gunaBunyiAsal;
  }
  kemasStatusNoti();
  mulaNotifikasi();
}

function kemasStatusNoti(){
  const status=document.getElementById("statusNoti");
  if(!status)return;
  if(!("Notification" in window))status.textContent="Browser tidak menyokong notifikasi.";
  else if(Notification.permission==="granted")status.textContent="Notifikasi telefon telah dibenarkan.";
  else status.textContent="Notifikasi belum diaktifkan.";
}

async function sediakanAudio(){
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return false;
  try{
    if(!audioContext)audioContext=new Audio();
    if(audioContext.state==="suspended")await audioContext.resume();
    if(!bunyiPilihan) await muatBunyi();
    return audioContext.state==="running";
  }catch(error){
    console.log("Audio:",error.message);
    return false;
  }
}

function bunyiSiren(){
  if(!audioContext||audioContext.state!=="running")return;
  const masa=audioContext.currentTime;
  for(let i=0;i<2;i++){
    const mula=masa+i*0.9;
    const oscillator=audioContext.createOscillator();
    const gain=audioContext.createGain();
    oscillator.type="sawtooth";
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    gain.gain.setValueAtTime(0,mula);
    gain.gain.linearRampToValueAtTime(0.12,mula+0.1);
    gain.gain.setValueAtTime(0.12,mula+0.65);
    gain.gain.linearRampToValueAtTime(0,mula+0.8);
    oscillator.frequency.setValueAtTime(650,mula);
    oscillator.frequency.linearRampToValueAtTime(1100,mula+0.4);
    oscillator.frequency.linearRampToValueAtTime(650,mula+0.8);
    oscillator.start(mula);
    oscillator.stop(mula+0.8);
  }
}

function bunyiNotifikasi(){
  if(!audioContext || audioContext.state !== "running") return;
  if(!bunyiPilihan){ bunyiSiren(); return; }
  try{
    if(sumberBunyi){
      try{sumberBunyi.stop();}catch(_error){}
      sumberBunyi=null;
    }
    const sumber = audioContext.createBufferSource();
    sumberBunyi = sumber;
    sumber.buffer = bunyiPilihan;
    sumber.connect(audioContext.destination);
    sumber.onended=()=>{ if(sumberBunyi===sumber) sumberBunyi=null; };
    sumber.start();
    sumber.stop(audioContext.currentTime + 8);
  }catch(error){
    console.log("Bunyi pilihan:",error.message);
    sumberBunyi=null;
    bunyiSiren();
  }
}

async function aktifkanNotifikasi(){
  if(!("Notification" in window)){
    alert("Browser ini tidak menyokong notifikasi.");
    return;
  }
  const permission=await Notification.requestPermission();
  if(permission!=="granted"){
    alert("Kebenaran notifikasi belum diberikan.");
    return;
  }
  await sediakanAudio();
  const status=document.getElementById("statusNoti");
  if(status)status.textContent="Notifikasi berjaya diaktifkan.";
  bunyiNotifikasi();
  await mulaNotifikasi();
  alert("Notifikasi Acik Iz berjaya diaktifkan.");
}

function paparToast(teks){
  let toast=document.getElementById("notiToast");
  if(!toast){
    toast=document.createElement("div");
    toast.id="notiToast";
    toast.style.cssText="position:fixed;top:15px;left:5%;width:90%;padding:16px;background:#222;color:white;border-radius:12px;z-index:99999;box-sizing:border-box;box-shadow:0 3px 12px #888;white-space:pre-wrap;";
    document.body.appendChild(toast);
  }
  toast.textContent=teks;
  toast.style.display="block";
  clearTimeout(toast.hideTimer);
  toast.hideTimer=setTimeout(()=>{toast.style.display="none";},6000);
}

async function mulaNotifikasi(){
  if(notificationStarted)return;
  if("serviceWorker" in navigator){
    try{swRegistration=await navigator.serviceWorker.register("./sw.js?v=34");}
    catch(error){console.log("Service worker:",error.message);}
  }
  const {data,error}=await db.from("orders").select("id").order("created_at",{ascending:false}).limit(100);
  if(error){
    console.log("Gagal memulakan notifikasi:",error.message);
    return;
  }
  knownOrderIds=new Set((data||[]).map(o=>o.id));
  notificationStarted=true;
  notificationTimer=setInterval(semakPesananBaharu,15000);
}

async function semakPesananBaharu(){
  if(sedangSemak)return;
  sedangSemak=true;
  try{
    const {data,error}=await db.from("orders").select("*").order("created_at",{ascending:false}).limit(100);
    if(error){
      console.log("Semakan pesanan gagal:",error.message);
      return;
    }
    const baharu=(data||[]).filter(order=>!knownOrderIds.has(order.id)).reverse();
    for(const order of baharu){
      knownOrderIds.add(order.id);
      paparAmaranPesanan(order);
    }
  }finally{
    sedangSemak=false;
  }
}

async function paparAmaranPesanan(order){
  const nama=order.customer_name||"Pelanggan";
  const no=nomborPesanan(order);
  const jumlah=duit(order.total_amount);
  paparToast((order.is_preorder?"🗓️ PRA-TEMPAHAN BAHARU!":"📥 PESANAN BAHARU!")+
    "\n"+no+"\n"+nama+" - RM"+jumlah+
    (order.is_preorder?"\nPickup: "+formatTarikh(order.pickup_at):""));
  bunyiNotifikasi();
  if("vibrate" in navigator)navigator.vibrate([300,100,300]);
  if("Notification" in window&&Notification.permission==="granted"){
    try{
      const pilihan={body:no+" | "+nama+" telah membuat pesanan RM"+jumlah,icon:"./icon.svg",tag:"order-"+order.id};
      if(swRegistration)await swRegistration.showNotification("Pesanan Baharu - Acik Iz",pilihan);
      else new Notification("Pesanan Baharu - Acik Iz",pilihan);
    }catch(error){
      console.log("Notifikasi telefon:",error.message);
    }
  }
}

function hentikanNotifikasi(){
  if(notificationTimer){
    clearInterval(notificationTimer);
    notificationTimer=null;
  }
  notificationStarted=false;
  knownOrderIds.clear();
}
