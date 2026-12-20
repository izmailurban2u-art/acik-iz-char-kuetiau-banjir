const SUPABASE_URL = "https://sewsfaphyplkmzavbrer.supabase.co";
const SUPABASE_KEY = "sb_publishable_K_LZcqWwQgu_KwSig6k62A_MlGThdBM";

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const app = document.getElementById("app");

let notificationTimer = null;
let knownOrderIds = new Set();
let audioContext = null;
let swRegistration = null;
let notificationStarted = false;
let sedangSemak = false;

// JADUAL OPERASI IKUT GRAB
const jadualAsal = {
  monday: [
    { open: "19:30", close: "23:59" },
    { open: "", close: "" }
  ],
  tuesday: [
    { open: "00:00", close: "00:30" },
    { open: "19:30", close: "23:59" }
  ],
  wednesday: [
    { open: "00:00", close: "00:30" },
    { open: "19:30", close: "23:59" }
  ],
  thursday: [
    { open: "00:00", close: "00:30" },
    { open: "19:30", close: "23:59" }
  ],
  friday: [
    { open: "00:00", close: "00:30" },
    { open: "19:30", close: "23:59" }
  ],
  saturday: [
    { open: "00:00", close: "00:30" },
    { open: "19:30", close: "23:59" }
  ],
  sunday: [
    { open: "00:00", close: "01:00" },
    { open: "", close: "" }
  ]
};

const namaHari = [
  ["sunday", "Ahad"],
  ["monday", "Isnin"],
  ["tuesday", "Selasa"],
  ["wednesday", "Rabu"],
  ["thursday", "Khamis"],
  ["friday", "Jumaat"],
  ["saturday", "Sabtu"]
];

function duit(value) {
  return Number(value || 0).toFixed(2);
}

function nomborPesanan(order) {
  if (order.order_no == null) return "Menunggu nombor";
  return "#" + String(order.order_no).padStart(3, "0");
}

function bacaJSON(value) {
  if (value == null || value === "") return null;

  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }

  return value;
}

function formatPesanan(items) {
  items = bacaJSON(items);

  if (!items) return "-";
  if (!Array.isArray(items)) return String(items);
  if (!items.length) return "-";

  return items.map((p, i) => {
    if (typeof p === "string") return `${i + 1}. ${p}`;

    const nama = p.name || p.nama || "Item";
    const qty = Number(p.quantity || p.qty || 1);
    const pilihan = p.choice ? ` (${p.choice})` : "";

    const addon = Array.isArray(p.addons) && p.addons.length
      ? "\n   Tambahan: " + p.addons.join(", ")
      : "";

    const harga = p.item_total != null
      ? "\n   Harga: RM" + duit(p.item_total)
      : "";

    return `${i + 1}. ${nama} × ${qty}${pilihan}${addon}${harga}`;
  }).join("\n\n");
}

function nomborWhatsApp(fon) {
  let nombor = String(fon || "").replace(/\D/g, "");

  if (nombor.startsWith("0")) {
    nombor = "60" + nombor.substring(1);
  } else if (!nombor.startsWith("60")) {
    nombor = "60" + nombor;
  }

  return nombor;
}

function formatTarikh(value) {
  if (!value) return "-";

  const tarikh = new Date(value);
  if (isNaN(tarikh.getTime())) return "-";

  return tarikh.toLocaleString("ms-MY", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });
}

// WAKTU OPERASI & SPECIAL CLOSE

async function waktuOperasiPage() {
  app.innerHTML = `
    <h2>🕒 Waktu Operasi</h2>
    <p>Sedang mengambil tetapan...</p>
    <button id="kembali">⬅ Kembali</button>
  `;

  document.getElementById("kembali").onclick = dashboard;

  const { data, error } = await db
    .from("store_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error || !data) {
    app.innerHTML = `
      <h2>🕒 Waktu Operasi</h2>
      <p>Gagal mengambil tetapan waktu operasi.</p>
      <p>${error ? error.message : "Rekod tetapan tidak dijumpai."}</p>
      <button id="kembali">⬅ Kembali</button>
    `;

    document.getElementById("kembali").onclick = dashboard;
    return;
  }

  paparTetapanWaktu(data);
}

function paparTetapanWaktu(data) {
  const simpanan = data.operating_hours || {};
  const hours = {};

  namaHari.forEach(([key]) => {
    const asal = jadualAsal[key];

    if (Array.isArray(simpanan[key])) {
      hours[key] = simpanan[key];
    } else if (simpanan[key] && simpanan[key].open) {
      // Sokongan sementara untuk format jadual lama
      hours[key] = [
        {
          open: simpanan[key].open,
          close: simpanan[key].close
        },
        { open: "", close: "" }
      ];
    } else {
      hours[key] = asal.map(slot => ({ ...slot }));
    }
  });

  app.innerHTML = `
    <h2>🕒 Waktu Operasi</h2>
    <p>Jadual ini mengikut waktu operasi Grab.</p>
    <p>Setiap hari boleh mempunyai dua slot operasi.</p>

    <div id="senaraiWaktu"></div>

    <hr>

    <h3>🚫 Special Close</h3>
    <p>Gunakan apabila kedai bercuti atau berlaku kecemasan.</p>

    <label style="display:flex;align-items:center;gap:10px;padding:12px;background:#f2f2f2;border-radius:10px;">
      <input id="specialClose" type="checkbox" style="width:22px;height:22px;">
      <strong>AKTIFKAN SPECIAL CLOSE</strong>
    </label>

    <p id="specialStatus"></p>

    <label for="specialMessage">Mesej kepada pelanggan (pilihan)</label>
    <textarea id="specialMessage"
      placeholder="Contoh: Kedai bercuti. Kami akan beroperasi semula seperti biasa."
      rows="3"
      style="width:100%;padding:12px;margin-top:8px;border-radius:8px;"></textarea>

    <button id="simpanWaktu" style="width:100%;padding:14px;margin-top:18px;">
      💾 Simpan Tetapan
    </button>

    <p id="statusSimpan"></p>
    <button id="kembali">⬅ Kembali</button>
  `;

  const senarai = document.getElementById("senaraiWaktu");

  namaHari.forEach(([key, nama]) => {
    const kad = document.createElement("div");
    kad.className = "menu";
    kad.style.cssText = "padding:12px;margin-bottom:10px;";

    const tajuk = document.createElement("strong");
    tajuk.textContent = nama;
    kad.appendChild(tajuk);

    for (let i = 0; i < 2; i++) {
      const slot = hours[key][i] || { open: "", close: "" };

      const label = document.createElement("p");
      label.textContent = "Slot " + (i + 1);
      label.style.margin = "10px 0 5px";

      const baris = document.createElement("div");
      baris.style.cssText =
        "display:flex;align-items:center;gap:8px;";

      const buka = document.createElement("input");
      buka.type = "time";
      buka.value = slot.open || "";
      buka.id = `buka_${key}_${i}`;
      buka.style.cssText = "width:45%;padding:10px;";

      const hingga = document.createElement("span");
      hingga.textContent = "hingga";

      const tutup = document.createElement("input");
      tutup.type = "time";
      tutup.value = slot.close || "";
      tutup.id = `tutup_${key}_${i}`;
      tutup.style.cssText = "width:45%;padding:10px;";

      baris.append(buka, hingga, tutup);
      kad.append(label, baris);
    }

    senarai.appendChild(kad);
  });

  const special = document.getElementById("specialClose");
  const message = document.getElementById("specialMessage");

  special.checked = Boolean(data.special_close);
  message.value = data.special_close_message || "";

  kemasSpecialStatus();
  special.onchange = kemasSpecialStatus;

  function kemasSpecialStatus() {
    document.getElementById("specialStatus").textContent =
      special.checked
        ? "⚠️ Special Close AKTIF. ORDER akan ditutup."
        : "✓ Special Close tidak aktif. ORDER ikut jadual automatik.";
  }

  document.getElementById("simpanWaktu").onclick = async () => {
    const butang = document.getElementById("simpanWaktu");
    const status = document.getElementById("statusSimpan");
    const waktuBaru = {};

    for (const [key, nama] of namaHari) {
      const slotHari = [];

      for (let i = 0; i < 2; i++) {
        const buka = document.getElementById(`buka_${key}_${i}`).value;
        const tutup = document.getElementById(`tutup_${key}_${i}`).value;

        if (!buka && !tutup) continue;

        if (!buka || !tutup || buka === tutup) {
          alert("Sila semak Slot " + (i + 1) + " bagi " + nama + ".");
          return;
        }

        slotHari.push({
          open: buka,
          close: tutup
        });
      }

      if (!slotHari.length) {
        alert("Sila masukkan sekurang-kurangnya satu slot untuk " + nama + ".");
        return;
      }

      waktuBaru[key] = slotHari;
    }

    butang.disabled = true;
    butang.textContent = "Sedang menyimpan...";
    status.textContent = "";

    const { error } = await db
      .from("store_settings")
      .update({
        operating_hours: waktuBaru,
        special_close: special.checked,
        special_close_message: message.value.trim() || null,
        updated_at: new Date().toISOString()
      })
      .eq("id", 1);

    if (error) {
      status.textContent = "Gagal menyimpan: " + error.message;
    } else {
      status.textContent = "✓ Tetapan berjaya disimpan.";
    }

    butang.disabled = false;
    butang.textContent = "💾 Simpan Tetapan";
  };

  document.getElementById("kembali").onclick = dashboard;
}

// LOGIN
function loginPage() {
  app.innerHTML = `
    <h2>Login Acik Iz</h2>
    <form id="loginForm">
      <input id="username" type="text"
        placeholder="Username"
        autocomplete="username"
        required>

      <input id="pin" type="password"
        placeholder="PIN 6 digit"
        inputmode="numeric"
        maxlength="6"
        pattern="[0-9]{6}"
        autocomplete="current-password"
        required>

      <button type="submit">Login</button>
    </form>
    <p id="loginStatus"></p>
  `;

  document.getElementById("loginForm").addEventListener("submit", async e => {
    e.preventDefault();

    const username = document.getElementById("username").value.trim();
    const pin = document.getElementById("pin").value;
    const status = document.getElementById("loginStatus");

    if (username.toLowerCase() !== "acikiz") {
      status.textContent = "Username tidak betul.";
      return;
    }

    if (!/^[0-9]{6}$/.test(pin)) {
      status.textContent = "PIN mesti 6 digit.";
      return;
    }

    status.textContent = "Sedang login...";

    const { error } = await db.auth.signInWithPassword({
      email: "izmailurban2u@gmail.com",
      password: pin
    });

    if (error) {
      status.textContent = "Login gagal. Semak PIN.";
      return;
    }

    dashboard();
  });
}

// DASHBOARD

function dashboard() {
  app.innerHTML = `
    <h2>Dashboard Kedai</h2>
    <p>Selamat datang ke System Kedai Acik Iz.</p>

    <div class="menu" data-page="Pesanan Masuk">
      <h3>📥 Pesanan Masuk</h3>
      <p>Urus pesanan pelanggan dari Order.</p>
    </div>

    <button id="aktifNoti">🔔 Aktifkan Notifikasi</button>
    <button id="ujiSiren">🔊 Uji Bunyi Siren</button>
    <p id="statusNoti"></p>

    <div class="menu" data-page="Jualan">
      <h3>💰 Jualan</h3>
      <p>Rekod jualan dan kaedah bayaran.</p>
    </div>

    <div class="menu" data-page="Menu ON/OFF">
      <h3>🍜 Menu ON/OFF</h3>
      <p>Kawal menu, add-on dan pilihan pelanggan.</p>
    </div>

    <div class="menu" data-page="Waktu Operasi">
      <h3>🕒 Waktu Operasi & Special Close</h3>
      <p>Tetapkan jadual automatik dan tutup kedai secara manual.</p>
    </div>

    <div class="menu" data-page="Laporan">
      <h3>📊 Laporan</h3>
      <p>Semak laporan jualan.</p>
    </div>

    <button id="logout">Log Keluar</button>
  `;

  const semuaKad = app.querySelectorAll(".menu[data-page]");

  semuaKad.forEach(kad => {
    kad.addEventListener("click", function() {
      bukaHalaman(this.dataset.page);
    });
  });

  document.getElementById("logout").onclick = async () => {
    hentikanNotifikasi();
    await db.auth.signOut();
    loginPage();
  };

  document.getElementById("aktifNoti").onclick = aktifkanNotifikasi;

  document.getElementById("ujiSiren").onclick = async () => {
    const berjaya = await sediakanAudio();
    if (berjaya) bunyiNotifikasi();
    else alert("Audio tidak dapat diaktifkan. Cuba tekan sekali lagi.");
  };

  kemasStatusNoti();
  mulaNotifikasi();
}

function kemasStatusNoti() {
  const status = document.getElementById("statusNoti");
  if (!status) return;

  if (!("Notification" in window)) {
    status.textContent = "Browser tidak menyokong notifikasi.";
  } else if (Notification.permission === "granted") {
    status.textContent = "Notifikasi telefon telah dibenarkan.";
  } else {
    status.textContent = "Notifikasi belum diaktifkan.";
  }
}

// AUDIO

async function sediakanAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return false;

  try {
    if (!audioContext) audioContext = new Audio();
    if (audioContext.state === "suspended") await audioContext.resume();
    return audioContext.state === "running";
  } catch (error) {
    console.log("Audio:", error.message);
    return false;
  }
}

function bunyiNotifikasi() {
  if (!audioContext || audioContext.state !== "running") return;

  const masa = audioContext.currentTime;

  for (let i = 0; i < 2; i++) {
    const mula = masa + i * 0.9;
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

async function aktifkanNotifikasi() {
  if (!("Notification" in window)) {
    alert("Browser ini tidak menyokong notifikasi.");
    return;
  }

  const permission = await Notification.requestPermission();

  if (permission !== "granted") {
    alert("Kebenaran notifikasi belum diberikan.");
    return;
  }

  await sediakanAudio();

  const status = document.getElementById("statusNoti");
  if (status) status.textContent = "Notifikasi berjaya diaktifkan.";

  bunyiNotifikasi();
  await mulaNotifikasi();

  alert("Notifikasi Acik Iz berjaya diaktifkan.");
}

// TOAST

function paparToast(teks) {
  let toast = document.getElementById("notiToast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "notiToast";
    toast.style.cssText = `
      position:fixed;top:15px;left:5%;width:90%;
      padding:16px;background:#222;color:white;
      border-radius:12px;z-index:99999;
      box-sizing:border-box;box-shadow:0 3px 12px #888;
      white-space:pre-wrap;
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

// NOTIFIKASI

async function mulaNotifikasi() {
  if (notificationStarted) return;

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
    console.log("Gagal memulakan notifikasi:", error.message);
    return;
  }

  knownOrderIds = new Set((data || []).map(o => o.id));
  notificationStarted = true;
  notificationTimer = setInterval(semakPesananBaharu, 15000);
}

async function semakPesananBaharu() {
  if (sedangSemak) return;
  sedangSemak = true;

  try {
    const { data, error } = await db
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.log("Semakan pesanan gagal:", error.message);
      return;
    }

    const baharu = (data || [])
      .filter(order => !knownOrderIds.has(order.id))
      .reverse();

    for (const order of baharu) {
      knownOrderIds.add(order.id);
      paparAmaranPesanan(order);
    }
  } finally {
    sedangSemak = false;
  }
}

async function paparAmaranPesanan(order) {
  const nama = order.customer_name || "Pelanggan";
  const no = nomborPesanan(order);
  const jumlah = duit(order.total_amount);

  paparToast(
    "📥 PESANAN BAHARU!\n" + no + "\n" +
    nama + " - RM" + jumlah
  );

  bunyiNotifikasi();

  if ("vibrate" in navigator) {
    navigator.vibrate([300, 100, 300]);
  }

  if ("Notification" in window &&
      Notification.permission === "granted") {
    try {
      const pilihan = {
        body: no + " | " + nama + " telah membuat pesanan RM" + jumlah,
        icon: "./icon.svg",
        tag: "order-" + order.id
      };

      if (swRegistration) {
        await swRegistration.showNotification("Pesanan Baharu - Acik Iz", pilihan);
      } else {
        new Notification("Pesanan Baharu - Acik Iz", pilihan);
      }
    } catch (error) {
      console.log("Notifikasi telefon:", error.message);
    }
  }
}

function hentikanNotifikasi() {
  if (notificationTimer) {
    clearInterval(notificationTimer);
    notificationTimer = null;
  }

  notificationStarted = false;
  knownOrderIds.clear();
}

// PAPARAN PESANAN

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
      <p>Gagal mengambil pesanan: ${error.message}</p>
      <button id="kembali">⬅ Kembali</button>
    `;
    document.getElementById("kembali").onclick = dashboard;
    return;
  }

  if (!data || !data.length) {
    app.innerHTML = `
      <h2>📥 Pesanan Masuk</h2>
      <p>Belum ada pesanan.</p>
      <button id="kembali">⬅ Kembali</button>
    `;
    document.getElementById("kembali").onclick = dashboard;
    return;
  }

  app.innerHTML = `
    <h2>📥 Pesanan Masuk (${data.length})</h2>
    <div id="senaraiPesanan"></div>
    <button id="kembali">⬅ Kembali</button>
  `;

  const senarai = document.getElementById("senaraiPesanan");

  data.forEach(order => {
    const item = document.createElement("div");
    item.className = "menu";
    item.style.cssText = "padding:14px;margin-bottom:12px;";

    const tajuk = document.createElement("h3");
    tajuk.textContent =
      nomborPesanan(order) + " - " + (order.customer_name || "Pelanggan");

    const butiran = document.createElement("p");
    butiran.style.whiteSpace = "pre-wrap";

    butiran.textContent =
      "Telefon: " + (order.customer_phone || "-") +
      "\nJenis: " + (order.order_type || "-") +
      "\nAlamat: " + (order.delivery_address || "-") +
      "\nPesanan:\n" + formatPesanan(order.order_items) +
      "\nJumlah: RM" + duit(order.total_amount) +
      "\nNota: " + (order.notes || "-") +
      "\nStatus: " + (order.status || "Baru");

    item.append(tajuk, butiran);

    const statusReady =
      String(order.status || "").toUpperCase() === "READY";

    const butang = document.createElement("button");
    butang.textContent = statusReady
      ? "✓ READY"
      : "✓ Tandakan READY & WhatsApp";

    butang.disabled = statusReady;
    butang.style.cssText = "width:100%;padding:12px;margin-top:8px;";
    butang.onclick = () => tandakanReady(order, butang);

    item.append(butang);
    senarai.appendChild(item);
  });

  document.getElementById("kembali").onclick = dashboard;
}

// READY + WHATSAPP

async function tandakanReady(order, butang) {
  if (butang.disabled) return;

  butang.disabled = true;
  butang.textContent = "Sedang mengemas kini...";

  const nombor = nomborWhatsApp(order.customer_phone);

  if (!order.customer_phone || nombor.length < 10) {
    butang.disabled = false;
    butang.textContent = "✓ Tandakan READY & WhatsApp";
    alert("Nombor telefon pelanggan tidak lengkap. Status belum diubah.");
    return;
  }

  const mesej =
    "Assalamualaikum " + (order.customer_name || "pelanggan") + ".\n\n" +
    "Pesanan Acik Iz anda sudah READY! 🍜\n" +
    "Nombor pesanan: " + nomborPesanan(order) + "\n" +
    "Jumlah: RM" + duit(order.total_amount) + "\n\n" +
    "Terima kasih kerana membuat pesanan dengan Acik Iz.";

  const url =
    "https://wa.me/" + nombor +
    "?text=" + encodeURIComponent(mesej);

  const { error } = await db
    .from("orders")
    .update({ status: "READY" })
    .eq("id", order.id);

  if (error) {
    butang.disabled = false;
    butang.textContent = "✓ Tandakan READY & WhatsApp";
    alert("Gagal mengemas kini status: " + error.message);
    return;
  }

  order.status = "READY";
  butang.textContent = "✓ READY";

  window.location.assign(url);
}

// PAPARAN JUALAN

async function jualanPage() {
  app.innerHTML = `
    <h2>💰 Jualan</h2>
    <p>Sedang mengambil rekod jualan...</p>
    <button id="kembali">⬅ Kembali</button>
  `;

  document.getElementById("kembali").onclick = dashboard;

  const { data, error } = await db
    .from("sales")
    .select(`
      id,
      order_id,
      sale_at,
      payment_method,
      created_at,
      orders (
        customer_name,
        order_no,
        total_amount
      )
    `)
    .order("sale_at", { ascending: false });

  if (error) {
    app.innerHTML = `
      <h2>💰 Jualan</h2>
      <p>Gagal mengambil rekod jualan: ${error.message}</p>
      <button id="kembali">⬅ Kembali</button>
    `;
    document.getElementById("kembali").onclick = dashboard;
    return;
  }

  app.innerHTML = `
    <h2>💰 Jualan (${data.length})</h2>
    <div id="senaraiJualan"></div>
    <button id="kembali">⬅ Kembali</button>
  `;

  document.getElementById("kembali").onclick = dashboard;

  const senarai = document.getElementById("senaraiJualan");

  if (!data.length) {
    senarai.textContent = "Belum ada rekod jualan.";
    return;
  }

  data.forEach(rekod => {
    const order = rekod.orders || {};

    const kad = document.createElement("div");
    kad.className = "menu";
    kad.style.cssText = "padding:14px;margin-bottom:12px;";

    const tajuk = document.createElement("h3");
    tajuk.textContent =
      nomborPesanan(order) + " - " +
      (order.customer_name || "Pelanggan");

    const butiran = document.createElement("p");
    butiran.style.whiteSpace = "pre-wrap";
    butiran.textContent =
      "Tarikh jualan: " + formatTarikh(rekod.sale_at) +
      "\nJumlah: RM" + duit(order.total_amount);

    const label = document.createElement("p");
    label.textContent = "Kaedah bayaran:";

    const pilihan = document.createElement("select");
    pilihan.style.cssText =
      "width:100%;padding:12px;margin-bottom:10px;";

    const kosong = document.createElement("option");
    kosong.value = "";
    kosong.textContent = "Belum pilih bayaran";
    pilihan.appendChild(kosong);

    ["Tunai", "Transfer"].forEach(kaedah => {
      const option = document.createElement("option");
      option.value = kaedah;
      option.textContent = kaedah;
      pilihan.appendChild(option);
    });

    pilihan.value = rekod.payment_method || "";

    const simpan = document.createElement("button");
    simpan.textContent = "Simpan Bayaran";
    simpan.style.cssText =
      "width:100%;padding:12px;margin-top:4px;";

    const status = document.createElement("p");

    simpan.onclick = async () => {
      const kaedah = pilihan.value;

      if (!kaedah) {
        alert("Pilih Tunai atau Transfer dahulu.");
        return;
      }

      simpan.disabled = true;
      simpan.textContent = "Menyimpan...";

      const { error: updateError } = await db
        .from("sales")
        .update({ payment_method: kaedah })
        .eq("id", rekod.id);

      if (updateError) {
        status.textContent =
          "Gagal menyimpan: " + updateError.message;
        simpan.disabled = false;
        simpan.textContent = "Simpan Bayaran";
        return;
      }

      rekod.payment_method = kaedah;
      status.textContent = "✓ Bayaran " + kaedah + " disimpan.";
      simpan.disabled = false;
      simpan.textContent = "Kemaskini Bayaran";
    };

    kad.append(tajuk, butiran, label, pilihan, simpan, status);
    senarai.appendChild(kad);
  });
}

// KAWALAN MENU ON/OFF

async function menuControlPage() {
  app.innerHTML = `
    <h2>🍜 Kawalan Menu</h2>
    <p>Sedang mengambil senarai menu...</p>
    <button id="kembali">⬅ Kembali</button>
  `;

  document.getElementById("kembali").onclick = dashboard;

  const { data, error } = await db
    .from("menu_controls")
    .select("*")
    .order("group_name", { ascending: true })
    .order("item_name", { ascending: true });

  if (error) {
    app.innerHTML = `
      <h2>🍜 Kawalan Menu</h2>
      <p>Gagal mengambil senarai: ${error.message}</p>
      <button id="kembali">⬅ Kembali</button>
    `;
    document.getElementById("kembali").onclick = dashboard;
    return;
  }

  paparKawalanMenu(data || []);
}

function paparKawalanMenu(data) {
  app.innerHTML = `
    <h2>🍜 Kawalan Menu</h2>
    <p>ON = tersedia. OFF = tidak boleh dipilih dalam ORDER.</p>
    <div id="senaraiKawalanMenu"></div>
    <button id="kembali">⬅ Kembali</button>
  `;

  document.getElementById("kembali").onclick = dashboard;

  const senarai = document.getElementById("senaraiKawalanMenu");

  if (!data.length) {
    senarai.textContent = "Tiada item menu dijumpai.";
    return;
  }

  const kumpulan = {};

  data.forEach(item => {
    const namaKumpulan = item.group_name || "Lain-lain";
    if (!kumpulan[namaKumpulan]) kumpulan[namaKumpulan] = [];
    kumpulan[namaKumpulan].push(item);
  });

  Object.keys(kumpulan).forEach(namaKumpulan => {
    const bahagian = document.createElement("section");
    bahagian.style.cssText = "margin-bottom:22px;";

    const tajuk = document.createElement("h3");
    tajuk.textContent = namaKumpulan;
    bahagian.appendChild(tajuk);

    kumpulan[namaKumpulan].forEach(item => {
      const kad = document.createElement("div");
      kad.className = "menu";
      kad.style.cssText =
        "display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px;margin-bottom:8px;";

      const info = document.createElement("div");

      const nama = document.createElement("strong");
      nama.textContent = item.item_name;

      const jenis = document.createElement("p");
      jenis.style.cssText = "margin:5px 0 0;font-size:13px;";
      jenis.textContent =
        item.item_type === "menu" ? "Menu utama" :
        item.item_type === "addon" ? "Pilihan tambahan" :
        "Pilihan wajib";

      info.append(nama, jenis);

      const butang = document.createElement("button");
      butang.textContent = item.is_available ? "ON" : "OFF";
      butang.style.cssText = "min-width:70px;padding:10px;";
      butang.style.background = item.is_available ? "#16803c" : "#b42318";
      butang.style.color = "white";

      butang.onclick = async (e) => {
        e.stopPropagation();
        butang.disabled = true;
        butang.textContent = "...";

        const statusBaru = !item.is_available;

        const { error: updateError } = await db
          .from("menu_controls")
          .update({
            is_available: statusBaru,
            updated_at: new Date().toISOString()
          })
          .eq("id", item.id);

        if (updateError) {
          alert("Gagal mengubah status: " + updateError.message);
          butang.disabled = false;
          butang.textContent = item.is_available ? "ON" : "OFF";
          return;
        }

        item.is_available = statusBaru;
        butang.textContent = statusBaru ? "ON" : "OFF";
        butang.style.background = statusBaru ? "#16803c" : "#b42318";
        butang.disabled = false;
      };

      kad.append(info, butang);
      bahagian.appendChild(kad);
    });

    senarai.appendChild(bahagian);
  });
}

// MODUL KEDAI

function bukaHalaman(nama) {
  if (nama === "Pesanan Masuk") {
    pesananMasuk();
    return;
  }

  if (nama === "Jualan") {
    jualanPage();
    return;
  }

  if (nama === "Menu ON/OFF") {
    menuControlPage();
    return;
  }

  if (nama === "Waktu Operasi") {
    waktuOperasiPage();
    return;
  }

  app.innerHTML = `
    <h2>${nama}</h2>
    <p>Fungsi modul ini akan kita bina seterusnya.</p>
    <button id="kembali">⬅ Kembali ke Dashboard</button>
  `;

  document.getElementById("kembali").onclick = dashboard;
}

// RESET PASSWORD

function paparanReset() {
  app.innerHTML = `
    <h2>Tetapkan Password Baharu</h2>
    <input id="passwordBaru" type="password" placeholder="Password baharu">
    <input id="passwordSahkan" type="password" placeholder="Ulang password baharu">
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
      setTimeout(dashboard, 1500);
    }
  };
}

// AUTHENTICATION

db.auth.onAuthStateChange(event => {
  if (event === "PASSWORD_RECOVERY") {
    paparanReset();
  }
});

// MULA SISTEM

async function mula() {
  const { data, error } = await db.auth.getSession();

  if (error) {
    loginPage();
    return;
  }

  if (data.session) dashboard();
  else loginPage();
}

mula();
