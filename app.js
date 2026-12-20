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

// LINK GOOGLE REVIEW - TELEFON KHALIS
const GOOGLE_REVIEW_LINK = "https://www.google.com/search?sca_esv=63e18edc07cc1565&sxsrf=AKL5yDjMFT7ufLGjDecazFAGEKjs5ZisSg:1797784025439&q=acik+iz+char+kuetiau+banjir+%40+doc+mosso+char+banjir+kuala+lumper+reviews&uds=AE2AFgYyt9Chq9J6Ii-PsnLBTkJBuUelCBbhoZlwOit50QfHuXTXfZKwBOOUqB0FL3ZIZwrRoi7jdciOEKR0P4i2gLysD-9WkuivkKkZ9MbJUPw1V8c2bnx-IctIUTEmlz_WJUY4Ogc5652fxQ2vr-GjhpqWTketeshtkJrcjQhQefEcO_q7QwSZqRjSGhkkdMpzsjJSm7AcOBW6HRe3kErX9IaAaQTnH43JbE4QWeepRxTl943AG5JUD40MxcsputjARxtKBTPTtI2NlNS-AnTCoKYN65BMPVUSOAkJGBVXYuCTqHUZSTT9JbcpxEceByyneOoA9UiWCrLjvcaZ5gTFVdrQVI0c0STQqzitUeFrVDSdSYrmvCMQ7lmNGvUtVZ-JywMHTsWpwBEFL-r_sMmZFfRYAN-kbKBKxznxocd6q7TVWv-aqPqBOmKR4_f4r4Kh-rHzbF24qjAn_xgilvSdwAQgCvdATLKspO54GEVNtxdtmdsq15oZFPljWgH0jKmoUV5w9kYY-y5lFAQOiCSXr4VzMQEodDsLbGvlpgcpJShQt-98sEcq5EpYDt91mWltt-GsdpaQ&sa=X&ved=2ahUKEwiqgOCxs-KYAxVjVmwGHbXOJMEQk8gLegQIHBAB&ictx=1&biw=360&bih=672&dpr=2#ebo=2";

// JADUAL OPERASI IKUT GRAB
const jadualAsal = {
  monday: [{open:"19:30",close:"23:59"},{open:"",close:""}],
  tuesday: [{open:"00:00",close:"00:30"},{open:"19:30",close:"23:59"}],
  wednesday: [{open:"00:00",close:"00:30"},{open:"19:30",close:"23:59"}],
  thursday: [{open:"00:00",close:"00:30"},{open:"19:30",close:"23:59"}],
  friday: [{open:"00:00",close:"00:30"},{open:"19:30",close:"23:59"}],
  saturday: [{open:"00:00",close:"00:30"},{open:"19:30",close:"23:59"}],
  sunday: [{open:"00:00",close:"01:00"},{open:"",close:""}]
};

const namaHari = [
  ["sunday","Ahad"],["monday","Isnin"],["tuesday","Selasa"],
  ["wednesday","Rabu"],["thursday","Khamis"],
  ["friday","Jumaat"],["saturday","Sabtu"]
];

function duit(value) {
  return Number(value || 0).toFixed(2);
}

function nomborPesanan(order) {
  if (order.order_no == null) return "Menunggu nombor";
  return "#" + String(order.order_no).padStart(3,"0");
}

function bacaJSON(value) {
  if (value == null || value === "") return null;
  if (typeof value === "string") {
    try { return JSON.parse(value); }
    catch { return value; }
  }
  return value;
}

function formatPesanan(items) {
  items = bacaJSON(items);
  if (!items) return "-";
  if (!Array.isArray(items)) return String(items);
  if (!items.length) return "-";

  return items.map((p,i) => {
    if (typeof p === "string") return `${i+1}. ${p}`;
    const nama = p.name || p.nama || "Item";
    const qty = Number(p.quantity || p.qty || 1);
    const pilihan = p.choice ? ` (${p.choice})` : "";
    const addon = Array.isArray(p.addons) && p.addons.length
      ? "\n   Tambahan: " + p.addons.join(", ") : "";
    const harga = p.item_total != null
      ? "\n   Harga: RM" + duit(p.item_total) : "";
    return `${i+1}. ${nama} × ${qty}${pilihan}${addon}${harga}`;
  }).join("\n\n");
}

// DAPATKAN MAKLUMAT PROMO UNTUK RESIT
async function dapatkanButiranPromo(order) {
  const jumlahAkhir = Number(order.total_amount || 0);
  let kodPromo = "";
  let diskaun = 0;

  if (order.order_no != null) {
    const {data,error} = await db.from("promo_redemptions")
      .select("promo_code_id,discount_amount")
      .eq("order_no",order.order_no)
      .limit(1)
      .maybeSingle();

    if (!error && data) {
      diskaun = Number(data.discount_amount || 0);

      if (data.promo_code_id) {
        const {data:promo,error:promoError} = await db.from("promo_codes")
          .select("code")
          .eq("id",data.promo_code_id)
          .maybeSingle();

        if (!promoError && promo) {
          kodPromo = promo.code || "";
        }
      }
    }
  }

  const items = bacaJSON(order.order_items);
  let subtotalItem = 0;
  let adaHargaItem = false;

  if (Array.isArray(items)) {
    items.forEach(item => {
      if (item && typeof item === "object" && item.item_total != null) {
        subtotalItem += Number(item.item_total) || 0;
        adaHargaItem = true;
      }
    });
  }

  if (!adaHargaItem) {
    subtotalItem = jumlahAkhir + diskaun;
  }

  if (diskaun <= 0 && subtotalItem > jumlahAkhir) {
    diskaun = subtotalItem - jumlahAkhir;
  }

  return {
    subtotal:subtotalItem,
    kodPromo,
    diskaun,
    jumlahAkhir
  };
}

// FORMAT RESIT WHATSAPP
async function formatResit(order) {
  const items = bacaJSON(order.order_items);
  let senaraiItem = "";

  if (Array.isArray(items) && items.length) {
    senaraiItem = items.map((p,i) => {
      if (typeof p === "string") {
        return `${i+1}. ${p}`;
      }

      const nama = p.name || p.nama || "Item";
      const qty = Number(p.quantity || p.qty || 1);
      const pilihan = p.choice ? ` (${p.choice})` : "";
      const addon = Array.isArray(p.addons) && p.addons.length
        ? `\n   Tambahan: ${p.addons.join(", ")}` : "";
      const harga = p.item_total != null
        ? `\n   RM${duit(p.item_total)}` : "";

      return `${i+1}. ${nama}${pilihan} × ${qty}${addon}${harga}`;
    }).join("\n\n");
  } else {
    senaraiItem = formatPesanan(order.order_items);
  }

  const promo = await dapatkanButiranPromo(order);

  const jenis = String(order.order_type || "-");
  const alamat = order.delivery_address
    ? `\nAlamat: ${order.delivery_address}`
    : "";

  const nota = order.notes
    ? `\nNota: ${order.notes}`
    : "";

  return (
    "🧾 RESIT ACIK IZ\n" +
    "Char Kuetiau Banjir\n" +
    "------------------------\n" +
    "No. Pesanan: " + nomborPesanan(order) + "\n" +
    "Tarikh: " + formatTarikh(order.created_at) + "\n" +
    "Pelanggan: " + (order.customer_name || "Pelanggan") + "\n" +
    "Telefon: " + (order.customer_phone || "-") + "\n" +
    "Jenis: " + jenis + alamat + "\n" +
    "------------------------\n" +
    "SENARAI PESANAN\n" +
    senaraiItem + "\n" +
    "------------------------\n" +
    "SUBTOTAL: RM" + duit(promo.subtotal) + "\n" +
    "KOD PROMO: " + (promo.kodPromo || "Tiada") + "\n" +
    "DISKAUN: -RM" + duit(promo.diskaun) + "\n" +
    "------------------------\n" +
    "JUMLAH BAYAR: RM" + duit(promo.jumlahAkhir) + "\n" +
    "STATUS: READY ✓\n" +
    "------------------------\n" +
    "Pesanan anda sudah siap! 🍜\n" +
    "Terima kasih kerana memilih Acik Iz.\n" +
    "Dari kuali turun ke hati ❤️\n\n" +
    "⭐ Puas hati dengan pesanan anda?\n" +
    "Bantu Acik Iz dengan memberi rating dan review di Google:\n" +
    GOOGLE_REVIEW_LINK
  );
}

function nomborWhatsApp(fon) {
  let nombor = String(fon || "").replace(/\D/g,"");
  if (nombor.startsWith("0")) nombor = "60" + nombor.substring(1);
  else if (!nombor.startsWith("60")) nombor = "60" + nombor;
  return nombor;
}

function formatTarikh(value) {
  if (!value) return "-";
  const tarikh = new Date(value);
  if (isNaN(tarikh.getTime())) return "-";
  return tarikh.toLocaleString("ms-MY", {
    day:"2-digit",month:"2-digit",year:"numeric",
    hour:"2-digit",minute:"2-digit",hour12:true,
    timeZone:"Asia/Kuala_Lumpur"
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

  const {data,error} = await db.from("store_settings")
    .select("*").eq("id",1).maybeSingle();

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
    if (Array.isArray(simpanan[key])) hours[key] = simpanan[key];
    else if (simpanan[key] && simpanan[key].open) {
      hours[key] = [
        {open:simpanan[key].open,close:simpanan[key].close},
        {open:"",close:""}
      ];
    } else hours[key] = asal.map(slot => ({...slot}));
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
    <textarea id="specialMessage" rows="3"
      placeholder="Contoh: Kedai bercuti. Kami akan beroperasi semula seperti biasa."
      style="width:100%;padding:12px;margin-top:8px;border-radius:8px;"></textarea>
    <button id="simpanWaktu" style="width:100%;padding:14px;margin-top:18px;">
      💾 Simpan Tetapan
    </button>
    <p id="statusSimpan"></p>
    <button id="kembali">⬅ Kembali</button>
  `;

  const senarai = document.getElementById("senaraiWaktu");

  namaHari.forEach(([key,nama]) => {
    const kad = document.createElement("div");
    kad.className = "menu";
    kad.style.cssText = "padding:12px;margin-bottom:10px;";
    const tajuk = document.createElement("strong");
    tajuk.textContent = nama;
    kad.appendChild(tajuk);

    for (let i=0;i<2;i++) {
      const slot = hours[key][i] || {open:"",close:""};
      const label = document.createElement("p");
      label.textContent = "Slot " + (i+1);
      label.style.margin = "10px 0 5px";

      const baris = document.createElement("div");
      baris.style.cssText = "display:flex;align-items:center;gap:8px;";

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

      baris.append(buka,hingga,tutup);
      kad.append(label,baris);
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

    for (const [key,nama] of namaHari) {
      const slotHari = [];
      for (let i=0;i<2;i++) {
        const buka = document.getElementById(`buka_${key}_${i}`).value;
        const tutup = document.getElementById(`tutup_${key}_${i}`).value;
        if (!buka && !tutup) continue;
        if (!buka || !tutup || buka === tutup) {
          alert("Sila semak Slot " + (i+1) + " bagi " + nama + ".");
          return;
        }
        slotHari.push({open:buka,close:tutup});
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

    const {error} = await db.from("store_settings").update({
      operating_hours:waktuBaru,
      special_close:special.checked,
      special_close_message:message.value.trim() || null,
      updated_at:new Date().toISOString()
    }).eq("id",1);

    status.textContent = error
      ? "Gagal menyimpan: " + error.message
      : "✓ Tetapan berjaya disimpan.";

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
      <input id="username" type="text" placeholder="Username"
        autocomplete="username" required>
      <input id="pin" type="password" placeholder="PIN 6 digit"
        inputmode="numeric" maxlength="6" pattern="[0-9]{6}"
        autocomplete="current-password" required>
      <button type="submit">Login</button>
    </form>
    <p id="loginStatus"></p>
  `;

  document.getElementById("loginForm").addEventListener("submit",async e => {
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
    const {error} = await db.auth.signInWithPassword({
      email:"izmailurban2u@gmail.com",password:pin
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

    <div class="menu" data-page="Kod Diskaun">
      <h3>🎟️ Kod Diskaun</h3>
      <p>Cipta promosi, tetapkan syarat dan semak penggunaan.</p>
    </div>

    <div class="menu" data-page="Laporan">
      <h3>📊 Laporan</h3>
      <p>Semak laporan jualan harian, bulanan dan tahunan.</p>
    </div>

    <button id="logout">Log Keluar</button>
  `;

  app.querySelectorAll(".menu[data-page]").forEach(kad => {
    kad.addEventListener("click",function() {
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
    console.log("Audio:",error.message);
    return false;
  }
}

function bunyiNotifikasi() {
  if (!audioContext || audioContext.state !== "running") return;
  const masa = audioContext.currentTime;

  for (let i=0;i<2;i++) {
    const mula = masa + i*0.9;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = "sawtooth";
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
  },6000);
}

// NOTIFIKASI

async function mulaNotifikasi() {
  if (notificationStarted) return;
  if ("serviceWorker" in navigator) {
    try {
      swRegistration = await navigator.serviceWorker.register("./sw.js");
    } catch (error) {
      console.log("Service worker:",error.message);
    }
  }

  const {data,error} = await db.from("orders")
    .select("id").order("created_at",{ascending:false}).limit(100);

  if (error) {
    console.log("Gagal memulakan notifikasi:",error.message);
    return;
  }
  knownOrderIds = new Set((data || []).map(o => o.id));
  notificationStarted = true;
  notificationTimer = setInterval(semakPesananBaharu,15000);
}

async function semakPesananBaharu() {
  if (sedangSemak) return;
  sedangSemak = true;
  try {
    const {data,error} = await db.from("orders")
      .select("*").order("created_at",{ascending:false}).limit(100);
    if (error) {
      console.log("Semakan pesanan gagal:",error.message);
      return;
    }
    const baharu = (data || [])
      .filter(order => !knownOrderIds.has(order.id)).reverse();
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
  paparToast("📥 PESANAN BAHARU!\n" + no + "\n" + nama + " - RM" + jumlah);
  bunyiNotifikasi();
  if ("vibrate" in navigator) navigator.vibrate([300,100,300]);

  if ("Notification" in window && Notification.permission === "granted") {
    try {
      const pilihan = {
        body:no + " | " + nama + " telah membuat pesanan RM" + jumlah,
        icon:"./icon.svg",tag:"order-" + order.id
      };
      if (swRegistration) {
        await swRegistration.showNotification("Pesanan Baharu - Acik Iz",pilihan);
      } else {
        new Notification("Pesanan Baharu - Acik Iz",pilihan);
      }
    } catch (error) {
      console.log("Notifikasi telefon:",error.message);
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

  const {data,error} = await db.from("orders")
    .select("*").order("created_at",{ascending:false});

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
    tajuk.textContent = nomborPesanan(order) + " - " +
      (order.customer_name || "Pelanggan");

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

    item.append(tajuk,butiran);
    const statusReady = String(order.status || "").toUpperCase() === "READY";
    const butang = document.createElement("button");
    butang.textContent = statusReady ? "✓ READY" : "✓ Tandakan READY & WhatsApp";
    butang.disabled = statusReady;
    butang.style.cssText = "width:100%;padding:12px;margin-top:8px;";
    butang.onclick = () => tandakanReady(order,butang);
    item.append(butang);
    senarai.appendChild(item);
  });
  document.getElementById("kembali").onclick = dashboard;
}

// READY + WHATSAPP RESIT

async function tandakanReady(order,butang) {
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

  const resit = await formatResit(order);

  const mesej =
    "Assalamualaikum " + (order.customer_name || "pelanggan") + ".\n\n" +
    "Pesanan Acik Iz anda sudah READY! 🍜\n\n" +
    resit;

  const url = "https://wa.me/" + nombor + "?text=" + encodeURIComponent(mesej);

  const {error} = await db.from("orders")
    .update({status:"READY"}).eq("id",order.id);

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

  const {data,error} = await db.from("sales").select(`
    id,order_id,sale_at,payment_method,created_at,
    orders (customer_name,order_no,total_amount)
  `).order("sale_at",{ascending:false});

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
    tajuk.textContent = nomborPesanan(order) + " - " +
      (order.customer_name || "Pelanggan");
    const butiran = document.createElement("p");
    butiran.style.whiteSpace = "pre-wrap";
    butiran.textContent = "Tarikh jualan: " + formatTarikh(rekod.sale_at) +
      "\nJumlah: RM" + duit(order.total_amount);
    const label = document.createElement("p");
    label.textContent = "Kaedah bayaran:";
    const pilihan = document.createElement("select");
    pilihan.style.cssText = "width:100%;padding:12px;margin-bottom:10px;";
    const kosong = document.createElement("option");
    kosong.value = "";
    kosong.textContent = "Belum pilih bayaran";
    pilihan.appendChild(kosong);

    ["Tunai","Transfer"].forEach(kaedah => {
      const option = document.createElement("option");
      option.value = kaedah;
      option.textContent = kaedah;
      pilihan.appendChild(option);
    });
    pilihan.value = rekod.payment_method || "";

    const simpan = document.createElement("button");
    simpan.textContent = rekod.payment_method
      ? "Kemaskini Bayaran"
      : "Simpan Bayaran";
    simpan.style.cssText = "width:100%;padding:12px;margin-top:4px;";
    const status = document.createElement("p");

    simpan.onclick = async () => {
      const kaedah = pilihan.value;
      if (!kaedah) {
        alert("Pilih Tunai atau Transfer dahulu.");
        return;
      }
      simpan.disabled = true;
      simpan.textContent = "Menyimpan...";
      const {error:updateError} = await db.from("sales")
        .update({payment_method:kaedah}).eq("id",rekod.id);
      if (updateError) {
        status.textContent = "Gagal menyimpan: " + updateError.message;
        simpan.disabled = false;
        simpan.textContent = rekod.payment_method
          ? "Kemaskini Bayaran"
          : "Simpan Bayaran";
        return;
      }
      rekod.payment_method = kaedah;
      status.textContent = "✓ Bayaran " + kaedah + " disimpan.";
      simpan.disabled = false;
      simpan.textContent = "Kemaskini Bayaran";
    };
    kad.append(tajuk,butiran,label,pilihan,simpan,status);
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

  const {data,error} = await db.from("menu_controls").select("*")
    .order("group_name",{ascending:true})
    .order("item_name",{ascending:true});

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
      jenis.textContent = item.item_type === "menu" ? "Menu utama" :
        item.item_type === "addon" ? "Pilihan tambahan" : "Pilihan wajib";
      info.append(nama,jenis);

      const butang = document.createElement("button");
      butang.textContent = item.is_available ? "ON" : "OFF";
      butang.style.cssText = "min-width:70px;padding:10px;color:white;";
      butang.style.background = item.is_available ? "#16803c" : "#b42318";

      butang.onclick = async e => {
        e.stopPropagation();
        butang.disabled = true;
        butang.textContent = "...";
        const statusBaru = !item.is_available;
        const {error:updateError} = await db.from("menu_controls")
          .update({is_available:statusBaru,updated_at:new Date().toISOString()})
          .eq("id",item.id);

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
      kad.append(info,butang);
      bahagian.appendChild(kad);
    });
    senarai.appendChild(bahagian);
  });
}

// MODUL KOD DISKAUN

async function promoCodePage() {
  app.innerHTML = `
    <h2>🎟️ Kod Diskaun</h2>
    <p>Sedang mengambil senarai menu dan promosi...</p>
    <button id="kembali">⬅ Kembali</button>
  `;
  document.getElementById("kembali").onclick = dashboard;

  const [menuResult,promoResult,redemptionResult] = await Promise.all([
    db.from("menu_controls").select("item_name,item_type")
      .eq("item_type","menu").order("item_name"),
    db.from("promo_codes").select("*").order("created_at",{ascending:false}),
    db.from("promo_redemptions").select("promo_code_id")
  ]);

  if (menuResult.error || promoResult.error || redemptionResult.error) {
    const error = menuResult.error || promoResult.error || redemptionResult.error;
    app.innerHTML = `
      <h2>🎟️ Kod Diskaun</h2>
      <p>Gagal mengambil data: ${error.message}</p>
      <p>Jika mesej menyebut permission atau RLS, tetapan akses Supabase perlu diperiksa.</p>
      <button id="kembali">⬅ Kembali</button>
    `;
    document.getElementById("kembali").onclick = dashboard;
    return;
  }

  const menuList = menuResult.data || [];
  const promos = promoResult.data || [];
  const redemptions = redemptionResult.data || [];
  const bilanganGuna = {};

  redemptions.forEach(r => {
    bilanganGuna[r.promo_code_id] = (bilanganGuna[r.promo_code_id] || 0) + 1;
  });

  let editId = null;

  app.innerHTML = `
    <h2>🎟️ Kod Diskaun</h2>
    <p>Cipta kod promosi untuk pelanggan ORDER.</p>

    <div class="menu" style="padding:14px;margin-bottom:18px;">
      <h3 id="tajukPromoForm">➕ Cipta Kod Baharu</h3>

      <label>Kod promosi</label>
      <input id="promoCode" type="text" placeholder="Contoh: JIMAT2"
        style="width:100%;padding:12px;margin:7px 0 12px;text-transform:uppercase;">

      <label>Jenis diskaun</label>
      <select id="promoType" style="width:100%;padding:12px;margin:7px 0 12px;">
        <option value="fixed">Potongan RM</option>
        <option value="percent">Potongan peratus (%)</option>
      </select>

      <label>Nilai diskaun</label>
      <input id="promoValue" type="number" min="0.01" step="0.01"
        placeholder="Contoh: 2"
        style="width:100%;padding:12px;margin:7px 0 12px;">

      <label>Kuantiti minimum item yang sama</label>
      <input id="promoQty" type="number" min="2" step="1" value="2"
        style="width:100%;padding:12px;margin:7px 0 12px;">

      <h3>Menu yang layak</h3>
      <p>Pelanggan perlu beli kuantiti minimum bagi salah satu menu yang dipilih.</p>
      <div id="promoMenuList"></div>

      <label>Tarikh mula</label>
      <input id="promoStart" type="date"
        style="width:100%;padding:12px;margin:7px 0 12px;">

      <label>Tarikh tamat</label>
      <input id="promoEnd" type="date"
        style="width:100%;padding:12px;margin:7px 0 12px;">

      <label style="display:flex;gap:10px;align-items:center;padding:10px 0;">
        <input id="promoActive" type="checkbox" checked style="width:22px;height:22px;">
        <strong>Aktifkan kod promosi</strong>
      </label>

      <button id="simpanPromo" style="width:100%;padding:14px;margin-top:10px;">
        💾 Simpan Kod Diskaun
      </button>
      <button id="batalEditPromo" style="width:100%;padding:12px;display:none;">
        Batal Kemaskini
      </button>
      <p id="promoStatus"></p>
    </div>

    <h3>📋 Senarai Kod Promosi</h3>
    <div id="senaraiPromo"></div>
    <button id="kembali">⬅ Kembali</button>
  `;

  document.getElementById("kembali").onclick = dashboard;

  const menuContainer = document.getElementById("promoMenuList");

  if (!menuList.length) {
    menuContainer.textContent = "Tiada menu utama ditemui dalam Menu ON/OFF.";
  }

  menuList.forEach(item => {
    const label = document.createElement("label");
    label.style.cssText =
      "display:flex;gap:10px;align-items:center;padding:9px;border-bottom:1px solid #ddd;";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "promoMenuCheck";
    checkbox.value = item.item_name;
    checkbox.style.cssText = "width:20px;height:20px;";
    const teks = document.createElement("span");
    teks.textContent = item.item_name;
    label.append(checkbox,teks);
    menuContainer.appendChild(label);
  });

  function tarikhInput(value) {
    if (!value) return "";
    const d = new Date(value);
    if (isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("en-CA",{
      timeZone:"Asia/Kuala_Lumpur",
      year:"numeric",month:"2-digit",day:"2-digit"
    }).format(d);
  }

  function resetPromoForm() {
    editId = null;
    document.getElementById("tajukPromoForm").textContent = "➕ Cipta Kod Baharu";
    document.getElementById("promoCode").value = "";
    document.getElementById("promoType").value = "fixed";
    document.getElementById("promoValue").value = "";
    document.getElementById("promoQty").value = 2;
    document.getElementById("promoStart").value = "";
    document.getElementById("promoEnd").value = "";
    document.getElementById("promoActive").checked = true;
    document.querySelectorAll(".promoMenuCheck").forEach(c => c.checked = false);
    document.getElementById("simpanPromo").textContent = "💾 Simpan Kod Diskaun";
    document.getElementById("batalEditPromo").style.display = "none";
    document.getElementById("promoStatus").textContent = "";
  }

  function pilihPromo(promo) {
    editId = promo.id;
    document.getElementById("tajukPromoForm").textContent = "✏️ Kemaskini Kod";
    document.getElementById("promoCode").value = promo.code || "";
    document.getElementById("promoType").value = promo.discount_type || "fixed";
    document.getElementById("promoValue").value = promo.discount_value;
    document.getElementById("promoQty").value = promo.min_same_item_qty || 2;
    document.getElementById("promoStart").value = tarikhInput(promo.starts_at);
    document.getElementById("promoEnd").value = tarikhInput(promo.ends_at);
    document.getElementById("promoActive").checked = Boolean(promo.is_active);

    const layak = Array.isArray(promo.eligible_items) ? promo.eligible_items : [];
    document.querySelectorAll(".promoMenuCheck").forEach(c => {
      c.checked = layak.includes(c.value);
    });

    document.getElementById("simpanPromo").textContent = "💾 Kemaskini Kod";
    document.getElementById("batalEditPromo").style.display = "block";
    document.getElementById("promoStatus").textContent = "";
    window.scrollTo({top:0,behavior:"smooth"});
  }

  function paparSenaraiPromo() {
    const senarai = document.getElementById("senaraiPromo");
    senarai.innerHTML = "";

    if (!promos.length) {
      senarai.textContent = "Belum ada kod promosi.";
      return;
    }

    promos.forEach(promo => {
      const kad = document.createElement("div");
      kad.className = "menu";
      kad.style.cssText = "padding:14px;margin-bottom:12px;";

      const tajuk = document.createElement("h3");
      tajuk.textContent = promo.code;

      const butiran = document.createElement("p");
      butiran.style.whiteSpace = "pre-wrap";
      const jenisDiskaun = promo.discount_type === "percent"
        ? duit(promo.discount_value) + "%"
        : "RM" + duit(promo.discount_value);
      const menuLayak = Array.isArray(promo.eligible_items)
        ? promo.eligible_items.join(", ") : "-";

      butiran.textContent =
        "Diskaun: " + jenisDiskaun +
        "\nMinimum item sama: " + promo.min_same_item_qty +
        "\nMenu layak: " + menuLayak +
        "\nMula: " + (promo.starts_at ? formatTarikh(promo.starts_at) : "Tiada had") +
        "\nTamat: " + (promo.ends_at ? formatTarikh(promo.ends_at) : "Tiada had") +
        "\nPenggunaan: " + (bilanganGuna[promo.id] || 0) +
        "\nStatus: " + (promo.is_active ? "ON" : "OFF");

      const edit = document.createElement("button");
      edit.textContent = "✏️ Edit";
      edit.style.cssText = "width:48%;padding:11px;margin:4px 1%;";
      edit.onclick = () => pilihPromo(promo);

      const toggle = document.createElement("button");
      toggle.textContent = promo.is_active ? "OFF" : "ON";
      toggle.style.cssText = "width:48%;padding:11px;margin:4px 1%;";
      toggle.style.background = promo.is_active ? "#b42318" : "#16803c";
      toggle.style.color = "white";

      toggle.onclick = async () => {
        toggle.disabled = true;
        toggle.textContent = "...";
        const statusBaru = !promo.is_active;

        const {error} = await db.from("promo_codes")
          .update({is_active:statusBaru})
          .eq("id",promo.id);

        if (error) {
          alert("Gagal mengubah status: " + error.message);
          toggle.disabled = false;
          toggle.textContent = promo.is_active ? "OFF" : "ON";
          return;
        }
        promo.is_active = statusBaru;
        paparSenaraiPromo();
      };

      kad.append(tajuk,butiran,edit,toggle);
      senarai.appendChild(kad);
    });
  }

  document.getElementById("batalEditPromo").onclick = resetPromoForm;

  document.getElementById("simpanPromo").onclick = async () => {
    const status = document.getElementById("promoStatus");
    const butang = document.getElementById("simpanPromo");

    const code = document.getElementById("promoCode").value.trim().toUpperCase();
    const type = document.getElementById("promoType").value;
    const value = Number(document.getElementById("promoValue").value);
    const qty = Number(document.getElementById("promoQty").value);
    const start = document.getElementById("promoStart").value;
    const end = document.getElementById("promoEnd").value;
    const active = document.getElementById("promoActive").checked;
    const eligible = Array.from(
      document.querySelectorAll(".promoMenuCheck:checked")
    ).map(c => c.value);

    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) {
      status.textContent = "Kod mesti 3–30 aksara. Guna huruf, nombor, - atau _ sahaja.";
      return;
    }
    if (!Number.isFinite(value) || value <= 0) {
      status.textContent = "Masukkan nilai diskaun yang sah.";
      return;
    }
    if (type === "percent" && value > 100) {
      status.textContent = "Diskaun peratus tidak boleh melebihi 100%.";
      return;
    }
    if (!Number.isInteger(qty) || qty < 2) {
      status.textContent = "Kuantiti minimum mesti 2 atau lebih.";
      return;
    }
    if (!eligible.length) {
      status.textContent = "Pilih sekurang-kurangnya satu menu yang layak.";
      return;
    }
    if (start && end && start > end) {
      status.textContent = "Tarikh tamat tidak boleh lebih awal daripada tarikh mula.";
      return;
    }

    const payload = {
      code,
      discount_type:type,
      discount_value:value,
      eligible_items:eligible,
      min_same_item_qty:qty,
      starts_at:start ? new Date(start + "T00:00:00+08:00").toISOString() : null,
      ends_at:end ? new Date(end + "T23:59:59+08:00").toISOString() : null,
      is_active:active
    };

    butang.disabled = true;
    butang.textContent = "Sedang menyimpan...";
    status.textContent = "";

    let result;
    if (editId) {
      result = await db.from("promo_codes").update(payload).eq("id",editId);
    } else {
      result = await db.from("promo_codes").insert(payload);
    }

    if (result.error) {
      status.textContent = "Gagal menyimpan: " + result.error.message;
      butang.disabled = false;
      butang.textContent = editId ? "💾 Kemaskini Kod" : "💾 Simpan Kod Diskaun";
      return;
    }

    status.textContent = "✓ Kod promosi berjaya disimpan.";
    butang.disabled = false;
    resetPromoForm();

    const {data:promoBaru,error:refreshError} = await db.from("promo_codes")
      .select("*").order("created_at",{ascending:false});

    if (!refreshError) {
      promos.splice(0,promos.length,...(promoBaru || []));
      paparSenaraiPromo();
    }
  };

  paparSenaraiPromo();
}

// MODUL LAPORAN JUALAN

async function laporanPage() {
  const tarikhSekarang = new Date();
  const tarikhMalaysia = new Intl.DateTimeFormat("en-CA", {
    timeZone:"Asia/Kuala_Lumpur",
    year:"numeric",
    month:"2-digit",
    day:"2-digit"
  }).format(tarikhSekarang);

  app.innerHTML = `
    <h2>📊 Laporan Jualan</h2>

    <label>Jenis laporan</label>
    <select id="jenisLaporan" style="width:100%;padding:12px;margin:8px 0;">
      <option value="harian">Harian</option>
      <option value="bulanan">Bulanan</option>
      <option value="tahunan">Tahunan</option>
    </select>

    <label id="labelTarikhLaporan">Pilih tarikh</label>
    <input id="tarikhLaporan" type="date" value="${tarikhMalaysia}"
      style="width:100%;padding:12px;margin:8px 0;">

    <button id="cariLaporan" style="width:100%;padding:13px;margin:10px 0;">
      🔍 Papar Laporan
    </button>

    <p id="statusLaporan">Sedang menyediakan laporan...</p>
    <div id="hasilLaporan"></div>

    <button id="kembali">⬅ Kembali</button>
  `;

  document.getElementById("kembali").onclick = dashboard;

  const jenisInput = document.getElementById("jenisLaporan");
  const tarikhInput = document.getElementById("tarikhLaporan");
  const labelTarikh = document.getElementById("labelTarikhLaporan");

  jenisInput.onchange = () => {
    if (jenisInput.value === "bulanan") {
      labelTarikh.textContent = "Pilih bulan";
      tarikhInput.type = "month";
      tarikhInput.value = tarikhMalaysia.substring(0,7);
    } else if (jenisInput.value === "tahunan") {
      labelTarikh.textContent = "Pilih tahun";
      tarikhInput.type = "number";
      tarikhInput.min = "2000";
      tarikhInput.max = "2100";
      tarikhInput.value = String(tarikhSekarang.getFullYear());
    } else {
      labelTarikh.textContent = "Pilih tarikh";
      tarikhInput.type = "date";
      tarikhInput.value = tarikhMalaysia;
    }
  };

  async function paparLaporan() {
    const jenis = jenisInput.value;
    const nilaiTarikh = tarikhInput.value;
    const status = document.getElementById("statusLaporan");
    const hasil = document.getElementById("hasilLaporan");
    const butang = document.getElementById("cariLaporan");

    if (!nilaiTarikh) {
      status.textContent = "Sila pilih tempoh laporan dahulu.";
      return;
    }

    let mula;
    let akhir;
    let tajuk;

    if (jenis === "harian") {
      mula = new Date(`${nilaiTarikh}T00:00:00+08:00`);
      akhir = new Date(mula.getTime() + 24 * 60 * 60 * 1000);
      tajuk = "Laporan Harian: " + formatTarikhRingkas(nilaiTarikh);
    } else if (jenis === "bulanan") {
      const bahagian = nilaiTarikh.split("-");
      if (bahagian.length !== 2) {
        status.textContent = "Format bulan tidak sah.";
        return;
      }

      const tahun = Number(bahagian[0]);
      const bulan = Number(bahagian[1]);

      if (!tahun || bulan < 1 || bulan > 12) {
        status.textContent = "Bulan atau tahun tidak sah.";
        return;
      }

      const bulanMula = String(bulan).padStart(2,"0");
      const bulanSeterusnya = bulan === 12 ? 1 : bulan + 1;
      const tahunSeterusnya = bulan === 12 ? tahun + 1 : tahun;
      const bulanAkhir = String(bulanSeterusnya).padStart(2,"0");

      mula = new Date(`${tahun}-${bulanMula}-01T00:00:00+08:00`);
      akhir = new Date(`${tahunSeterusnya}-${bulanAkhir}-01T00:00:00+08:00`);

      tajuk = "Laporan Bulanan: " + bulanMula + "/" + tahun;
    } else {
      const tahun = Number(nilaiTarikh);

      if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) {
        status.textContent = "Sila masukkan tahun yang sah.";
        return;
      }

      mula = new Date(`${tahun}-01-01T00:00:00+08:00`);
      akhir = new Date(`${tahun + 1}-01-01T00:00:00+08:00`);
      tajuk = "Laporan Tahunan: " + tahun;
    }

    butang.disabled = true;
    butang.textContent = "Sedang mengambil data...";
    status.textContent = "Sedang mengira jualan...";
    hasil.innerHTML = "";

    const {data,error} = await db.from("sales").select(`
      id,sale_at,payment_method,
      orders (order_no,total_amount)
    `)
      .gte("sale_at",mula.toISOString())
      .lt("sale_at",akhir.toISOString())
      .order("sale_at",{ascending:true});

    butang.disabled = false;
    butang.textContent = "🔍 Papar Laporan";

    if (error) {
      status.textContent = "Gagal mengambil laporan: " + error.message;
      return;
    }

    const rekod = data || [];

    let jumlahJualan = 0;
    let jumlahTunai = 0;
    let jumlahTransfer = 0;
    let jumlahBelumBayar = 0;

    let bilTunai = 0;
    let bilTransfer = 0;
    let bilBelumBayar = 0;

    rekod.forEach(item => {
      const order = item.orders || {};
      const jumlah = Number(order.total_amount || 0);
      const kaedah = String(item.payment_method || "").toLowerCase();

      jumlahJualan += jumlah;

      if (kaedah === "tunai") {
        jumlahTunai += jumlah;
        bilTunai++;
      } else if (kaedah === "transfer") {
        jumlahTransfer += jumlah;
        bilTransfer++;
      } else {
        jumlahBelumBayar += jumlah;
        bilBelumBayar++;
      }
    });

    hasil.innerHTML = `
      <div class="menu" style="padding:14px;margin:12px 0;">
        <h3>${tajuk}</h3>

        <p>Jumlah Resit</p>
        <h2>${rekod.length}</h2>

        <hr>

        <p>Jumlah Jualan</p>
        <h2>RM${duit(jumlahJualan)}</h2>

        <hr>

        <h3>💵 Pecahan Bayaran</h3>

        <p>🟢 Tunai (${bilTunai} resit)</p>
        <h3>RM${duit(jumlahTunai)}</h3>

        <p>🔵 Transfer (${bilTransfer} resit)</p>
        <h3>RM${duit(jumlahTransfer)}</h3>

        <p>🟠 Belum Pilih Bayaran (${bilBelumBayar} resit)</p>
        <h3>RM${duit(jumlahBelumBayar)}</h3>
      </div>

      <h3>📋 Senarai Jualan</h3>
      <div id="senaraiLaporan"></div>
    `;

    const senarai = document.getElementById("senaraiLaporan");

    if (!rekod.length) {
      senarai.textContent = "Tiada rekod jualan untuk tempoh ini.";
    } else {
      rekod.forEach(item => {
        const order = item.orders || {};
        const kad = document.createElement("div");
        kad.className = "menu";
        kad.style.cssText = "padding:12px;margin-bottom:8px;white-space:pre-wrap;";

        kad.textContent =
          nomborPesanan(order) +
          "\nTarikh: " + formatTarikh(item.sale_at) +
          "\nBayaran: " + (item.payment_method || "Belum pilih bayaran") +
          "\nJumlah: RM" + duit(order.total_amount);

        senarai.appendChild(kad);
      });
    }

    status.textContent = "✓ Laporan berjaya dipaparkan.";
  }

  function formatTarikhRingkas(value) {
    const bahagian = value.split("-");
    return bahagian[2] + "/" + bahagian[1] + "/" + bahagian[0];
  }

  document.getElementById("cariLaporan").onclick = paparLaporan;

  await paparLaporan();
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
  if (nama === "Kod Diskaun") {
    promoCodePage();
    return;
  }
  if (nama === "Laporan") {
    laporanPage();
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

    const {error} = await db.auth.updateUser({password});
    if (error) status.textContent = error.message;
    else {
      status.textContent = "Password berjaya ditukar!";
      setTimeout(dashboard,1500);
    }
  };
}

// AUTHENTICATION

db.auth.onAuthStateChange(event => {
  if (event === "PASSWORD_RECOVERY") paparanReset();
});

// MULA SISTEM

async function mula() {
  const {data,error} = await db.auth.getSession();
  if (error) {
    loginPage();
    return;
  }
  if (data.session) dashboard();
  else loginPage();
}

mula();
