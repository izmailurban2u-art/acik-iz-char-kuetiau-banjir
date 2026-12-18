
const SUPABASE_URL = "https://sewsfaphyplkmzavbrer.supabase.co";
const SUPABASE_KEY = "sb_publishable_K_LZcqWwQgu_KwSig6k62A_MlGThdBM";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const app = document.getElementById("app");

function loginPage() {
  app.innerHTML = `
    <h2>Login Pemilik Kedai</h2>
    <p>Masukkan email dan password akaun pemilik.</p>
    <form id="loginForm">
      <input id="email" type="email" placeholder="Email" required>
      <input id="password" type="password" placeholder="Password" required>
      <button type="submit">Login</button>
    </form>
    <p id="loginStatus"></p>
  `;

  document.getElementById("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;
    const status = document.getElementById("loginStatus");

    status.textContent = "Sedang login...";

    const { error } = await db.auth.signInWithPassword({ email, password });

    if (error) {
      status.textContent = "Login gagal: " + error.message;
      return;
    }

    dashboard();
  });
}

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

    <button id="logout">Log Keluar</button>
  `;

  document.getElementById("logout").addEventListener("click", async () => {
    await db.auth.signOut();
    loginPage();
  });
}

async function pesananMasuk() {
  app.innerHTML = `
    <h2>📥 Pesanan Masuk</h2>
    <p>Sedang mengambil pesanan...</p>
    <button id="kembali">⬅ Kembali</button>
  `;

  document.getElementById("kembali").addEventListener("click", dashboard);

  const { data, error } = await db
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    app.innerHTML = `
      <h2>📥 Pesanan Masuk</h2>
      <p>Gagal mengambil pesanan: ${error.message}</p>
      <button id="kembali">⬅ Kembali</button>
    `;
    document.getElementById("kembali").addEventListener("click", dashboard);
    return;
  }

  if (!data.length) {
    app.innerHTML = `
      <h2>📥 Pesanan Masuk</h2>
      <p>Belum ada pesanan.</p>
      <button id="kembali">⬅ Kembali</button>
    `;
  } else {
    app.innerHTML = `
      <h2>📥 Pesanan Masuk (${data.length})</h2>
      <div id="senaraiPesanan"></div>
      <button id="kembali">⬅ Kembali</button>
    `;

    const senarai = document.getElementById("senaraiPesanan");

    data.forEach(order => {
      const item = document.createElement("div");
      item.className = "menu";

      const tajuk = document.createElement("h3");
      tajuk.textContent = order.customer_name || "Pelanggan";

      const butiran = document.createElement("p");
      butiran.textContent =
        "Telefon: " + (order.customer_phone || "-") +
        "\nJenis: " + (order.order_type || "-") +
        "\nAlamat: " + (order.delivery_address || "-") +
        "\nPesanan: " + JSON.stringify(order.order_items) +
        "\nJumlah: RM" + Number(order.total_amount).toFixed(2) +
        "\nStatus: " + (order.status || "Baru");

      item.append(tajuk, butiran);
      senarai.appendChild(item);
    });

    document.getElementById("kembali").addEventListener("click", dashboard);
  }
}

function bukaHalaman(nama) {
  if (nama === "Pesanan Masuk") {
    pesananMasuk();
    return;
  }

  app.innerHTML = `
    <h2>${nama}</h2>
    <p>Fungsi modul ini akan kita bina seterusnya.</p>
    <button id="kembali">⬅ Kembali ke Dashboard</button>
  `;

  document.getElementById("kembali").addEventListener("click", dashboard);
}

app.addEventListener("click", function(e) {
  const menu = e.target.closest(".menu");

  if (menu && menu.dataset.page) {
    bukaHalaman(menu.dataset.page);
  }
});

function paparanReset() {
  app.innerHTML = `
    <h2>Tetapkan Password Baharu</h2>
    <input id="passwordBaru" type="password"
      placeholder="Password baharu">
    <input id="passwordSahkan" type="password"
      placeholder="Ulang password baharu">
    <button id="simpanPassword">Simpan Password</button>
    <p id="resetStatus"></p>
  `;

  document.getElementById("simpanPassword").onclick = async () => {
    const password = document.getElementById("passwordBaru").value;
    const sahkan = document.getElementById("passwordSahkan").value;
    const status = document.getElementById("resetStatus");

    if (password.length < 6) {
      status.textContent = "Password mesti sekurang-kurangnya 6 aksara.";
      return;
    }

    if (password !== sahkan) {
      status.textContent = "Password tidak sama.";
      return;
    }

    const { error } = await db.auth.updateUser({
      password: password
    });

    if (error) {
      status.textContent = error.message;
    } else {
      status.textContent = "Password berjaya ditukar!";
      setTimeout(() => dashboard(), 1500);
    }
  };
}

db.auth.onAuthStateChange((event) => {
  if (event === "PASSWORD_RECOVERY") {
    paparanReset();
  }
});

async function mula() {
  const { data } = await db.auth.getSession();

  if (data.session) {
    dashboard();
  } else {
    loginPage();
  }
}

mula();
