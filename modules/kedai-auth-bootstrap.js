// RESET PASSWORD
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

// AUTHENTICATION
db.auth.onAuthStateChange(event=>{if(event==="PASSWORD_RECOVERY")paparanReset();});

// MULA SISTEM
async function mula(){
  const {data,error}=await db.auth.getSession();
  if(error){loginPage();return;}
  if(data.session)dashboard();else loginPage();
}
mula(); 
