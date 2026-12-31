// POS MENU — sumber menu dan harga rujukan Acik Iz (selaras Git Order core.js)
const POS_MENU_DATA = [
 {group:"Char Kuetiau Banjir",items:[
  {name:"Char Kosong-Kosong",price:6.5,key:"menu-char-kosong",addons:["Extra Kuetiau","Telur Mata","Telur Dadar"]},
  {name:"Char Budget",price:7.5,key:"menu-char-budget",choice:["Udang","Kerang"],choiceKeys:["choice-budget-udang","choice-budget-kerang"],addons:["Extra Kuetiau","Extra Udang","Extra Kerang","Telur Mata","Telur Dadar"]},
  {name:"Char Banjir",price:9,key:"menu-char-banjir",addons:["Extra Kuetiau","Extra Udang","Extra Kerang","Telur Mata","Telur Dadar"]},
  {name:"Char Banjir Kilat",price:10,key:"menu-char-kilat",addons:["Extra Kuetiau","Extra Udang","Extra Kerang"]},
  {name:"Char Budget Cunn",price:13.5,key:"menu-char-cunn"},
  {name:"Char Gempa",price:17,key:"menu-char-gempa"}
 ]},
 {group:"Char Kuetiau Goreng",items:[
  {name:"Char Kemarau",price:11,key:"menu-kemarau",addons:["Extra Kuetiau","Extra Udang","Extra Kerang"]},
  {name:"Char Konflik",price:10.5,key:"menu-konflik",addons:["Extra Kuetiau","Extra Udang","Extra Kerang"]},
  {name:"Char KeBenaran",price:10.5,key:"menu-kebenaran",addons:["Extra Kuetiau"]}
 ]},
 {group:"Menu Santai",items:[
  {name:"Tora-Tora Single Set",price:10,key:"menu-tora-single",choice:["Ayam","Daging"],choiceKeys:["choice-tora-single-ayam","choice-tora-single-daging"]},
  {name:"Tora-Tora Double Set",price:15,key:"menu-tora-double",choice:["Ayam","Daging"],choiceKeys:["choice-tora-double-ayam","choice-tora-double-daging"]},
  {name:"Manpuku Set",price:8,key:"menu-manpuku",choice:["Daging Black Pepper","Ayam Cayenne"],choiceKeys:["choice-manpuku-daging","choice-manpuku-ayam"]},
  {name:"Pipi Zola Chicken Roll (Mesra Kanak2)",price:6,key:"menu-pipi-zola"},
  {name:"Papa Zola Spicy Sardine Roll",price:7,key:"menu-papa-zola"},
  {name:"Nachos",price:5.5,key:"menu-nachos"}
 ]},
 {group:"Special Edition Menu",items:[
  {name:"Kiwami Saigo",price:22,key:"menu-kiwami-saigo",choice:["Kiwami Banjir","Kiwami Goreng"],choiceKeys:["choice-kiwami-banjir","choice-kiwami-goreng"],addons:["Extra Kuetiau"]}
 ]}
];
const POS_ADDON_DATA=[
 {name:"Extra Kuetiau",price:1,key:"addon-extra-kuetiau"},
 {name:"Extra Udang",price:6,key:"addon-extra-udang"},
 {name:"Extra Kerang",price:2.5,key:"addon-extra-kerang"},
 {name:"Telur Mata",price:1.8,key:"addon-telur-mata"},
 {name:"Telur Dadar",price:2.2,key:"addon-telur-dadar"}
];
// Cili Jeruk memang termasuk automatik — tidak disenaraikan sebagai add-on POS.
function posHarga(n){return "RM"+Number(n||0).toFixed(2);}
