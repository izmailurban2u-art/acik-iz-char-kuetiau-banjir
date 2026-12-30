const SUPABASE_URL = "https://sewsfaphyplkmzavbrer.supabase.co";
const SUPABASE_KEY = "sb_publishable_K_LZcqWwQgu_KwSig6k62A_MlGThdBM";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const app = document.getElementById("app");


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
  pasangKawalanNotifikasi();
}
function kemasStatusNoti(){
  const status=document.getElementById("statusNoti");if(!status)return;
  if(!("Notification" in window))status.textContent="Browser tidak menyokong notifikasi.";
  else if(Notification.permission==="granted")status.textContent="Notifikasi telefon telah dibenarkan.";
  else status.textContent="Notifikasi belum diaktifkan.";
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

