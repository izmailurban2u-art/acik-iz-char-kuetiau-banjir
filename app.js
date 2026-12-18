const app = document.getElementById("app");

function dashboard() {
  app.innerHTML = `
    <h2>Dashboard Kedai</h2>
    <p>Selamat datang ke System Kedai Acik Iz.</p>

    <div class="menu" data-page="Pesanan Masuk">
      <h3>📥 Pesanan Masuk</h3>
      <p>Urus pesanan pelanggan dari Order.</p>
    </div>

    <div class="menu" data-page="Jualan">
      <h3>💰 Jualan</h3>
      <p>Rekod jualan harian dan platform.</p>
    </div>

    <div class="menu" data-page="Belanja Niaga">
      <h3>🧾 Belanja Niaga</h3>
      <p>Rekod perbelanjaan kedai.</p>
    </div>

    <div class="menu" data-page="Stok">
      <h3>📦 Stok</h3>
      <p>Urus stok bahan mentah.</p>
    </div>

    <div class="menu" data-page="Menu ON/OFF">
      <h3>🍜 Menu ON/OFF</h3>
      <p>Kawal menu yang tersedia atau habis.</p>
    </div>

    <div class="menu" data-page="Laporan">
      <h3>📊 Laporan</h3>
      <p>Semak jualan dan untung rugi.</p>
    </div>
  `;
}

function bukaHalaman(nama) {
  if (nama === "Pesanan Masuk") {
    app.innerHTML = `
      <h2>📥 Pesanan Masuk</h2>

      <p>Senarai pesanan pelanggan dari Order.</p>

      <div class="menu">
        <h3>Belum ada pesanan</h3>
        <p>Pesanan pelanggan akan dipaparkan di sini.</p>
      </div>

      <p><strong>Status:</strong> Sambungan Order belum dibuat.</p>

      <button id="kembali">⬅ Kembali ke Dashboard</button>
    `;
  } else {
    app.innerHTML = `
      <h2>${nama}</h2>
      <p>Modul ${nama} Acik Iz.</p>
      <p>Fungsi modul ini akan kita bina seterusnya.</p>
      <button id="kembali">⬅ Kembali ke Dashboard</button>
    `;
  }

  document.getElementById("kembali").addEventListener("click", dashboard);
}

app.addEventListener("click", function(e) {
  const menu = e.target.closest(".menu");

  if (menu && menu.dataset.page) {
    bukaHalaman(menu.dataset.page);
  }
});

dashboard();
