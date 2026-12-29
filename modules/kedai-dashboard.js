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
