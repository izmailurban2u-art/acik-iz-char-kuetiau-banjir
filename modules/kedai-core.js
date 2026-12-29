const SUPABASE_URL = "https://sewsfaphyplkmzavbrer.supabase.co";
const SUPABASE_KEY = "sb_publishable_K_LZcqWwQgu_KwSig6k62A_MlGThdBM";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const app = document.getElementById("app");

let notificationTimer = null, knownOrderIds = new Set(), audioContext = null;
let swRegistration = null, notificationStarted = false, sedangSemak = false;

const GOOGLE_REVIEW_LINK = "https://www.google.com/search?sca_esv=f1372467171267ae&hl=en-MY&sxsrf=AKL5yDjx9Pnu-eLnAvHAyKwbpjC8nOjc4A:1797775090832&q=acik+iz+char+kuetiau+banjir+%40+doc+mosso+char+banjir+kuala+ lumpur+reviews&uds=AE2AFgYyt9Ch9J6Ii-PsnLBTkJBuUelCBbhoZlwOit50QfHuXTXfZKwBOOUqB0FL3ZIZwrRoi7jdciOEKR0P4i2gLysD-9WkuivkKkZ9MbJUPw1V8c2bnx-IctIUTEmlz_WJUY4Ogc5652fxQ2vr-GjhpqWTketeshtkJrcjQhQefEcO_q7QwSZqRjSGhkkdMpzsjJSm7AcOBW6HRe3kErX9IaAaQTnH43JbE4QWeepRxTl943AG5JUD40MxcsputjARxtKBTPTtI2NlNS-AnTCoKYN65BMPVUSOAkJGBVXYuCTqHUZSTT9JbcpxEceByyneOoA9UiWCrLjvcaZ5gTFVdrQVI0c0STQqzitUeFrVDSdSYrmvCMQ7lmNGvUtVZ-JywMHTsWpwBEFL-r_sMmZFfRYAN-kbKBKxznxocd6q7TVWv-aqPqBOmKR4_f4r4Kh-rHzbF24qjAn_xgilvSdwAQgCvdATLKspO54GEVNtxdtmdsq15oZFPljWgH0jKmoUV5w9kYY-y5lFAQOiCSXr4VzMQEodDsLbGvlpgcpJShQt-98sEcq5EpYDt91mWltt-GsdpaQ&si=AE1YtOqiKPb2pdLXAi8quZ9vbH4aVq_aX8-3H9iFBLpRNK95c5WtYjpIJjjoyGs0E1syHBoowFYzhv92YVTt0K0B0yUQUY035MmCitazqO0WbByCZuhDwx_YmrACZcizmTZA8pXHkg_-4f4iXDjGzr1iSvblhPswxm6LqugEdPzjU2PX_kTCTqJuuX6mqlyXXjv-fRxk2rDXcJ0vVk2F5E-CDseKzprsxQ%3D%3D&sa=X&ved=2ahUKEwiK8rKNkuKYAxV-RmcHHeeGDLkQk8gLegQIGxAB&ictx=1&stq=1&cs=0&lei=8t4na4qxMv6MnesP542yyAs#ebo=2";

// JADUAL OPERASI IKUT GRAB
const jadualAsal = {
  monday:[{open:"19:30",close:"23:59"},{open:"",close:""}],
  tuesday:[{open:"00:00",close:"00:30"},{open:"19:30",close:"23:59"}],
  wednesday:[{open:"00:00",close:"00:30"},{open:"19:30",close:"23:59"}],
  thursday:[{open:"00:00",close:"00:30"},{open:"19:30",close:"23:59"}],
  friday:[{open:"00:00",close:"00:30"},{open:"19:30",close:"23:59"}],
  saturday:[{open:"00:00",close:"00:30"},{open:"19:30",close:"23:59"}],
  sunday:[{open:"00:00",close:"01:00"},{open:"",close:""}]
};
const namaHari = [
  ["sunday","Ahad"],["monday","Isnin"],["tuesday","Selasa"],
  ["wednesday","Rabu"],["thursday","Khamis"],["friday","Jumaat"],["saturday","Sabtu"]
];
