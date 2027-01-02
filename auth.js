// Modul Kedai Acik Iz — auth
// Fungsi asal dipindahkan sepenuhnya; globals kekal dalam app.js.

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

function dashboard(){
  app.innerHTML=`
    <h2>Dashboard Kedai</h2><p>Selamat datang ke System Kedai Acik Iz.</p>
    <div class="menu" data-page="Pesanan Masuk"><h3>📥 Pesanan Masuk</h3><p>Urus pesanan pelanggan dari Order.</p></div>
    <button id="aktifNoti">🔔 Aktifkan Notifikasi</button><button id="ujiSiren">🔊 Uji Bunyi Siren</button><p id="statusNoti"></p>
    <div class="menu" data-page="Jualan Online"><h3>🌐 Jualan Online</h3><p>Pesanan pelanggan daripada Git Order.</p></div>\n    <div class="menu" data-page="POS Kedai"><h3>🧾 POS Kedai</h3><p>Jualan kaunter, bungkus dan Order Apps.</p></div>\n    <div class="menu" data-page="Jualan"><h3>💰 Jualan</h3><p>Rekod bayaran pesanan online.</p></div>
    <div class="menu" data-page="Settlement Qalbi"><h3>💳 Settlement & Transaksi</h3><p>Qalbi, Grab/Shopee/Panda, Online Sale dan Direct Sale.</p></div>
    <div class="menu" data-page="Menu ON/OFF"><h3>🍜 Menu ON/OFF</h3><p>Kawal menu, add-on dan pilihan pelanggan.</p></div>
    <div class="menu" data-page="Waktu Operasi"><h3>🕒 Waktu Operasi & Special Close</h3><p>Tetapkan jadual automatik dan tutup kedai secara manual.</p></div>
    <div class="menu" data-page="Kod Diskaun"><h3>🎟️ Kod Diskaun</h3><p>Cipta promosi, tetapkan syarat dan semak penggunaan.</p></div>
    <div class="menu" data-page="Laporan"><h3>📊 Laporan</h3><p>Semak laporan jualan.</p></div><button id="logout">Log Keluar</button>`;
  app.querySelectorAll(".menu[data-page]").forEach(kad=>kad.addEventListener("click",function(){bukaHalaman(this.dataset.page);}));
  document.getElementById("logout").onclick=async()=>{hentikanNotifikasi();await db.auth.signOut();loginPage();};
  pasangKawalanNotifikasi();
}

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

async function mula(){
  const {data,error}=await db.auth.getSession();
  if(error){loginPage();return;}
  if(data.session)dashboard();else loginPage();
}
