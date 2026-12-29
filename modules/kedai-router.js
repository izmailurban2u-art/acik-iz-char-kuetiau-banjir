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
