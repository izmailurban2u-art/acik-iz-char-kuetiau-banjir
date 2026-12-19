const SUPABASE_URL = "https://sewsfaphyplkmzavbrer.supabase.co";
const SUPABASE_KEY = "sb_publishable_K_LZcqWwQgu_KwSig6k62A_MlGThdBM";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const app = document.getElementById("app");

let notificationTimer = null;
let knownOrderIds = new Set();
let audioContext = null;
let swRegistration = null;
let notificationStarted = false;

// ===============================
// LOGIN
// ===============================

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

    const { error } = await db.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      status.textContent = "Login gagal: " + error.message;
      return;
    }

    dashboard();
  });
}

// ===============================
// DASHBOARD
// ===============================

function dashboard() {
  app.innerHTML = `
    <h2>Dashboard Kedai</h2>
    <p>Selamat datang ke System Kedai Acik Iz.</p>

    <div class="menu" data-page="Pesanan Masuk">
      <h3>📥 Pesanan Masuk</h3>
      <p>Urus pesanan pelanggan dari Order.</p>
    </div>

    <button id="aktifNoti">🔔 Aktifkan Notifikasi</button>
    <p id="statusNoti"></p>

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

  document.getElementById("logout").onclick = async () => {
    hentikanNotifikasi();
    await db.auth.signOut();
    loginPage();
  };

  
document.getElementById("aktifNoti").onclick = aktifkanNotifikasi;

const status = document.getElementById("statusNoti");

if ("Notification" in window) {
  status.textContent =
    Notification.permission === "granted"
      ? "Notifikasi telefon telah dibenarkan."
      : "Notifikasi belum diaktifkan.";
}

mulaNotifikasi();
}

// ===============================
// AKTIFKAN NOTIFIKASI
// ===============================

async function aktifkanNotifikasi() {
  if (!("Notification" in window)) {
    alert("Telefon atau browser ini tidak menyokong notifikasi.");
    return;
  }

  const permission = await Notification.requestPermission();

  if (permission !== "granted") {
    alert("Kebenaran notifikasi belum diberikan.");
    return;
  }

  const Audio = window.AudioContext || window.webkitAudioContext;

  if (Audio) {
    audioContext = audioContext || new Audio();
    await audioContext.resume();
  }

  await mulaNotifikasi();

  document.getElementById("statusNoti").textContent =
    "Notifikasi berjaya diaktifkan!";

  alert("Notifikasi Acik Iz berjaya diaktifkan.");
}

// ===============================
// BUNYI NOTIFIKASI - SIREN
// ===============================

function bunyiNotifikasi() {
  if (!audioContext || audioContext.state !== "running") return;

  const masa = audioContext.currentTime;

  for (let i = 0; i < 2; i++) {
    const mula = masa + (i * 0.9);

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "sawtooth";
    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    gain.gain.setValueAtTime(0, mula);
    gain.gain.linearRampToValueAtTime(0.12, mula + 0.1);
    gain.gain.setValueAtTime(0.12, mula + 0.65);
    gain.gain.linearRampToValueAtTime(0, mula + 0.8);

    oscillator.frequency.setValueAtTime(650, mula);
    oscillator.frequency.linearRampToValueAtTime(1100, mula + 0.4);
    oscillator.frequency.linearRampToValueAtTime(650, mula + 0.8);

    oscillator.start(mula);
    oscillator.stop(mula + 0.8);
  }
}

// ===============================
// TOAST NOTIFIKASI
// ===============================

function paparToast(teks) {
  let toast = document.getElementById("notiToast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "notiToast";

    toast.style.cssText = `
      position:fixed;
      top:15px;
      left:5%;
      width:90%;
      padding:16px;
      background:#222;
      color:white;
      border-radius:12px;
      z-index:99999;
      box-sizing:border-box;
      box-shadow:0 3px 12px #888;
    `;

    document.body.appendChild(toast);
  }

  toast.textContent = teks;
  toast.style.display = "block";

  clearTimeout(toast.hideTimer);

  toast.hideTimer = setTimeout(() => {
    toast.style.display = "none";
  }, 6000);
}

// ===============================
// MULAKAN SISTEM NOTIFIKASI
// ===============================

async function mulaNotifikasi() {
  if (notificationStarted) return;

  notificationStarted = true;

  if ("serviceWorker" in navigator) {
    try {
      swRegistration = await navigator.serviceWorker.register("./sw.js");
    } catch (error) {
      console.log("Service worker:", error.message);
    }
  }

  const { data, error } = await db
    .from("orders")
    .select("id")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    notificationStarted = false;
    console.log("Gagal memulakan notifikasi:", error.message);
    return;
  }

  knownOrderIds = new Set((data || []).map(order => order.id));

  notificationTimer = setInterval(semakPesananBaharu, 15000);
}


// ===============================
// SEMAK PESANAN BAHARU
// ===============================

async function semakPesananBaharu() {
  const { data, error } = await db
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    console.log("Semakan pesanan gagal:", error.message);
    return;
  }

  const pesananBaharu = (data || [])
    .filter(order => !knownOrderIds.has(order.id))
    .reverse();

  for (const order of pesananBaharu) {
    knownOrderIds.add(order.id);
    paparAmaranPesanan(order);
  }
}

// ===============================
// PAPAR AMARAN PESANAN
// ===============================

async function paparAmaranPesanan(order) {
  const nama = order.customer_name || "Pelanggan";
  const jumlah = Number(order.total_amount || 0).toFixed(2);

  paparToast(
    "📥 PESANAN BAHARU!\n" +
    nama + " - RM" + jumlah
  );

  bunyiNotifikasi();

  if ("vibrate" in navigator) {
    navigator.vibrate([300, 100, 300]);
  }

  if ("Notification" in window &&
      Notification.permission === "granted") {

    try {
      const tajuk = "Pesanan Baharu - Acik Iz";
      const pilihan = {
        body: nama + " telah membuat pesanan RM" + jumlah,
        icon: "./icon.svg",
        tag: "order-" + order.id
      };

      if (swRegistration) {
        await swRegistration.showNotification(tajuk, pilihan);
      } else {
        new Notification(tajuk, pilihan);
      }
    } catch (error) {
      console.log("Notifikasi telefon:", error.message);
    }
  }
}

// ===============================
// HENTIKAN NOTIFIKASI
// ===============================

function hentikanNotifikasi() {
  if (notificationTimer) {
    clearInterval(notificationTimer);
    notificationTimer = null;
  }

  notificationStarted = false;
  knownOrderIds.clear();
}
function formatPesanan(orderItems) {
  let items = orderItems;

  if (typeof items === "string") {
    items = items
      .replace(/&#91;/g, "[")
      .replace(/&#93;/g, "]")
      .replace(/&quot;/g, '"')
      .replace(/&#34;/g, '"');

    try {
      items = JSON.parse(items);
    } catch {
      return items;
    }
  }

  if (!Array.isArray(items)) return "-";

  return items.map((p, i) => {
    const nama = p.name || "Item";
    const qty = p.quantity || 1;
    const pilihan = p.choice ? ` (${p.choice})` : "";
    const addon = p.addons?.length
      ? " + " + p.addons.join(", ")
      : "";

    return `${i + 1}. ${nama} × ${qty}${pilihan}${addon}`;
  }).join("\n");
}
// ===============================
// PESANAN MASUK
// ===============================

async function pesananMasuk() {
  app.innerHTML = `
    <h2>📥 Pesanan Masuk</h2>
    <p>Sedang mengambil pesanan...</p>
    <button id="kembali">⬅ Kembali</button>
  `;

  const { data, error } = await db
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    app.innerHTML = `
      <h2>📥 Pesanan Masuk</h2>
      <p id="ralat"></p>
      <button id="kembali">⬅ Kembali</button>
    `;

    document.getElementById("ralat").textContent =
      "Gagal mengambil pesanan: " + error.message;

    document.getElementById("kembali").onclick = dashboard;
    return;
  }

  if (!data || data.length === 0) {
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
      butiran.style.whiteSpace = "pre-wrap";

      butiran.textContent =
        "Telefon: " + (order.customer_phone || "-") +
        "\nJenis: " + (order.order_type || "-") +
        "\nAlamat: " + (order.delivery_address || "-") +
        "\nPesanan:\n" + formatPesanan(order.order_items) +
        "\nJumlah: RM" + Number(order.total_amount || 0).toFixed(2) +
        "\nStatus: " + (order.status || "Baru");

      item.append(tajuk, butiran);
      senarai.appendChild(item);
    });
  }

  document.getElementById("kembali").onclick = dashboard;
}

// ===============================
// MODUL KEDAI
// ===============================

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

  document.getElementById("kembali").onclick = dashboard;
}

app.addEventListener("click", function(e) {
  const menu = e.target.closest(".menu");

  if (menu && menu.dataset.page) {
    bukaHalaman(menu.dataset.page);
  }
});

// ===============================
// TETAPKAN PASSWORD BAHARU
// ===============================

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
      status.textContent =
        "Password mesti sekurang-kurangnya 6 aksara.";
      return;
    }

    if (password !== sahkan) {
      status.textContent = "Password tidak sama.";
      return;
    }

    const { error } = await db.auth.updateUser({ password });

    if (error) {
      status.textContent = error.message;
    } else {
      status.textContent = "Password berjaya ditukar!";
      setTimeout(() => dashboard(), 1500);
    }
  };
}

// ===============================
// AUTHENTICATION
// ===============================

db.auth.onAuthStateChange((event) => {
  if (event === "PASSWORD_RECOVERY") {
    paparanReset();
  }
});

// ===============================
// MULA SISTEM
// ===============================

async function mula() {
  const { data, error } = await db.auth.getSession();

  if (error) {
    loginPage();
    return;
  }

  if (data.session) {
    dashboard();
  } else {
    loginPage();
  }
}

mula();
