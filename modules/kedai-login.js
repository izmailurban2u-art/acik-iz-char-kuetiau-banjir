// LOGIN
function loginPage(){
  app.innerHTML=`<h2>Login Acik Iz</h2><form id="loginForm">
    <input id="username" type="text" placeholder="Username" autocomplete="username" required>
    <input id="pin" type="password" placeholder="PIN 6 digit" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" autocomplete="current-password" required>
    <button type="submit">Login</button></form><p id="loginStatus"></p>`;
  document.getElementById("loginForm").addEventListener("submit",async e=>{
    e.preventDefault();
    const username=document.getElementById("username").value.trim(),pin=document.getElementById("pin").value,status=document.getElementById("loginStatus");
    if(username.toLowerCase()!=="acikiz"){status.textContent="Username tidak betul.";return;}
    if(!/^[0-9]{6}$/.test(pin)){status.textContent="PIN mesti 6 digit.";return;}
    status.textContent="Sedang login...";
    const {error}=await db.auth.signInWithPassword({email:"izmailurban2u@gmail.com",password:pin});
    if(error){status.textContent="Login gagal. Semak PIN.";return;}dashboard();
  });
}
