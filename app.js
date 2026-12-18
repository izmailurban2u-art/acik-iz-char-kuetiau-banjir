const SUPABASE_URL = "https://sewsfaphyplkmzavbrer.supabase.co";
const SUPABASE_KEY = "sb_publishable_K_LZcqWwQgu_KwSig6k62A_MlGThdBM";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const app = document.getElementById("app");

let notificationTimer = null;
let knownOrderIds = new Set();
let swRegistration = null;
let audioContext = null;

function loginPage() {
  hentikanNotifikasi();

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

    <div class="menu">
      <h3>🔔 Notifikasi Pesanan</h3>
      <p id="notificationStatus">Memeriksa tetapan...</p>
      <button id="aktifNotifikasi">Aktifkan Notifikasi</button>
    </div>

    <button id="logout">Log Keluar</button>
  `;

  document.getElementById("logout").addEventListener("click", async () => {
    hentikanNotifikasi();
    await db.auth.signOut();
    loginPage();
  });

  document.getElementById("aktifNotifikasi")
    .addEventListener("click", aktifkanNotifikasi);

  kemasKiniStatusNotifikasi();
  mulaNotifikasi();
}

function kemasKiniStatusNotifikasi() {
  const status = document.getElementById("notificationStatus");
  if (!status) return;

  if (!("Notification" in window)) {
    status.textContent = "Pelayar tidak menyokong notifikasi.";
  } else if (Notification.permission === "granted") {
    status.textContent = "Notifikasi sudah dibenarkan.";
  } else if (Notification.permission === "denied") {
    status.textContent = "Notifikasi disekat dalam tetapan pelayar.";
  } else {
    status.textContent = "Tekan Aktifkan Notifikasi.";
  }
}

async function aktifkanNotifikasi() {
  if (!("Notification" in window)) {
    alert("Pelayar ini tidak menyokong notifikasi.");
    return;
  }

  const permission = await Notification.requestPermission();

  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio) {
      audioContext = audioContext || new Audio();
      await audioContext.resume();
    }
  } catch (e) {
    console.log("Audio tidak tersedia.");
  }

  kemasKiniStatusNotifikasi();

  if (permission === "granted") {
    alert("Notifikasi berjaya diaktifkan!");
  } else {
    alert("Kebenaran notifikasi belum diberikan.");
  }
}

async function mulaNotifikasi() {
  if (notificationTimer) return;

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
    console.log("Gagal menyediakan notifikasi:", error.message);
    return;
  }

  knownOrderIds = new Set((data || []).map(order => order.id));

  notificationTimer = setInterval(semakPesananBaharu, 15000);
}

function hentikanNotifikasi() {
  if (notificationTimer) {
    clearInterval(notificationTimer);
    notificationTimer = null;
  }

  knownOrderIds.clear();
}

async function semakPesananBaharu() {
  const { data, error } = await db
    .from("orders")
    .select("id,customer_name,total_amount,created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error || !data) {
    console.log("Semakan pesanan gagal:", error?.message);
    return;
  }

  const pesananBaru = data.filter(order =>
    !knownOrderIds.has(order.id)
  );

  data.forEach(order => knownOrderIds.add(order.id));

  pesananBaru.reverse().forEach(order => {
    paparAmaranPesanan(order);
  });
}

function bunyiAmaran() {
  try {
    if (!audioContext || audioContext.state !== "running") return;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.frequency.value = 880;
    gain.gain.value = 0.15;

    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.4);
  } catch (error) {
    console.log("Bunyi amaran tidak tersedia.");
  }
}

function paparAmaranPesanan(order) {
  const nama = order.customer_name || "Pelanggan";
  const jumlah = Number(order.total_amount || 0).toFixed(2);

  paparToast(`Pesanan baru: ${nama} · RM${jumlah}`);
  bunyiAmaran();

  if ("Notification" in window &&
      Notification.permission === "granted") {

    const options = {
      body: `${nama} membuat pesanan. Jumlah RM${jumlah}`,
      icon: "./icon.svg",
      tag: "order-" + order.id
    };

    if (swRegistration) {
      swRegistration.showNotification("Pesanan Baru Acik Iz!", options)
        .catch(error => console.log(error));
    } else {
      new Notification("Pesanan Baru Acik Iz!", options);
    }
  }

  if ("vibrate" in navigator) {
    navigator.vibrate([300, 150, 300]);
  }
}

function paparToast(mesej) {
  let toast = document.getElementById("orderAlert");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "orderAlert";
    toast.style.cssText = `
      position:fixed;
      top:15px;
      left:5%;
      width:90%;
      padding:16px;
      background:#166534;
      color:white;
      font-weight:bold;
      border-radius:12px;
      z-index:99999;
      box-shadow:0 4px 12px #0005;
      text-align:center;
    `;
    document.body.appendChild(toast);
  }

  toast.textContent = "🔔 " + mesej;
  toast.style.display = "block";

  clearTimeout(toast.hideTimer);
  toast.hideTimer = setTimeout(() => {
    toast.style.display = "none";
  }, 7000);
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
      <p id="ralat"></p>
      <button id="kembali">⬅ Kembali</button>
    `;

    document.getElementById("ralat").textContent =
      "Gagal mengambil pesanan: " + error.message;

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
      butiran.style.whiteSpace = "pre-wrap";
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

    const { error } = await db.auth.updateUser({ password });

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
