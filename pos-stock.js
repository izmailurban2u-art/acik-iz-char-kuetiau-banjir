// POS STOCK — bacaan stok daripada Belanja Niaga; tiada baki direka.
function posStockEsc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function posStockPage(){
 app.innerHTML='<h2>📦 Stok & Low Stock</h2><p>Memuatkan rekod stok Belanja Niaga...</p><button id="posStockBack">Kembali ke POS</button>';
 document.getElementById("posStockBack").onclick=posStartPage;
 try{
  const [barangRes,gerakRes,minRes]=await Promise.all([
   db.from("niaga_barang").select("id,nama,unit_asas,kategori,aktif").eq("aktif",true).order("nama"),
   db.from("niaga_gerak").select("barang_id,kuantiti,jenis"),
   db.from("niaga_stok_minimum").select("barang_id,paras_minimum")
  ]);
  if(barangRes.error)throw barangRes.error;
  if(gerakRes.error)throw gerakRes.error;
  if(minRes.error)throw new Error("Jadual paras minimum belum disediakan. Perlu pasang SQL Low Stock dahulu.");
  const gerakan={};(gerakRes.data||[]).forEach(g=>{
   const x=gerakan[g.barang_id]||(gerakan[g.barang_id]={total:0,adaMasuk:false,adaRekod:false});
   const q=Number(g.kuantiti||0);x.total+=q;x.adaRekod=true;if(q>0)x.adaMasuk=true;
  });
  const minima={};(minRes.data||[]).forEach(x=>minima[x.barang_id]=Number(x.paras_minimum||0));
  const rows=(barangRes.data||[]).map(b=>{
   const g=gerakan[b.id],known=!!g&&g.adaMasuk&&g.total>=0;
   const min=minima[b.id]??0;
   const status=!g?"Belum ada rekod stok":!known?"Stok awal belum lengkap":min<=0?"Paras minimum belum ditetapkan":g.total<=min?"LOW STOCK":"Stok mencukupi";
   return {...b,baki:known?g.total:null,min,status};
  });
  const low=rows.filter(x=>x.status==="LOW STOCK").length;
  const unknown=rows.filter(x=>x.status==="Belum ada rekod stok"||x.status==="Stok awal belum lengkap").length;
  app.innerHTML='<h2>📦 Stok & Low Stock</h2><section class="menu" style="padding:12px"><b>Low Stock: '+low+'</b><br>Belum ada / belum lengkap stok: '+unknown+'<br><small>Stok dikira daripada stok pembukaan + belian − penggunaan.</small></section><input id="posStockSearch" placeholder="Cari nama barang..." style="width:100%;padding:11px;margin:10px 0"><div id="posStockRows"></div><button id="posStockBack" style="width:100%;padding:12px;margin-top:10px">Kembali ke POS</button>';
  const render=()=>{
   const q=document.getElementById("posStockSearch").value.trim().toLowerCase();
   const shown=rows.filter(x=>(x.nama+" "+x.kategori).toLowerCase().includes(q));
   document.getElementById("posStockRows").innerHTML=shown.map(x=>{
    const color=x.status==="LOW STOCK"?"#b42318":x.status==="Stok mencukupi"?"#18794e":"#805b00";
    return '<section class="menu" style="padding:11px;margin:8px 0"><b>'+posStockEsc(x.nama)+'</b><br><small>'+posStockEsc(x.kategori)+' · Unit: '+posStockEsc(x.unit_asas)+'</small><p style="margin:7px 0">Baki: <b>'+(x.baki===null?"Belum diketahui":Number(x.baki).toLocaleString("ms-MY"))+'</b> '+posStockEsc(x.unit_asas)+'<br>Paras minimum: '+(x.min>0?x.min+" "+posStockEsc(x.unit_asas):"Belum ditetapkan")+'<br><b style="color:'+color+'">'+posStockEsc(x.status)+'</b></p><label>Ubah paras minimum</label><div style="display:flex;gap:7px"><input type="number" min="0" step="0.001" id="posMin_'+x.id+'" value="'+x.min+'" style="flex:1;min-width:0;padding:9px"><button data-stock-save="'+x.id+'" style="padding:9px">Simpan</button></div></section>';
   }).join("")||"<p>Tiada barang ditemui.</p>";
   document.querySelectorAll("[data-stock-save]").forEach(btn=>btn.onclick=async()=>{
    const id=btn.dataset.stockSave,input=document.getElementById("posMin_"+id),value=Number(input.value);
    if(!Number.isFinite(value)||value<0){alert("Paras minimum tidak sah.");return;}
    btn.disabled=true;btn.textContent="Simpan...";
    const {error}=await db.from("niaga_stok_minimum").upsert({barang_id:id,paras_minimum:value,updated_at:new Date().toISOString()},{onConflict:"barang_id"});
    if(error){alert("Gagal simpan: "+error.message);btn.disabled=false;btn.textContent="Simpan";return;}
    alert("Paras minimum disimpan.");await posStockPage();
   });
  };
  document.getElementById("posStockSearch").oninput=render;render();
  document.getElementById("posStockBack").onclick=posStartPage;
 }catch(e){
  app.innerHTML='<h2>📦 Stok & Low Stock</h2><p>'+posStockEsc(e.message||String(e))+'</p><p>Data asal Belanja Niaga tidak diubah.</p><button id="posStockBack" style="width:100%;padding:12px">Kembali ke POS</button>';
  document.getElementById("posStockBack").onclick=posStartPage;
 }
}
