// POS CART — pilihan item, add-on, kuantiti dan jumlah
let posCart=[];
let posDiscountAmount=0;
function posNetTotal(){return Math.max(0,Number((posCartTotal()-posDiscountAmount).toFixed(2)));}
function posSetDiscount(value,type){
 const n=Math.max(0,Number(value)||0),base=posCartTotal();
 posDiscountAmount=Math.min(base,Number((type==="percent"?base*Math.min(n,100)/100:n).toFixed(2)));
 posRender();
}
let posControls={};
let posActiveItem=null;
function posItemTotal(item){return (item.price+item.addons.reduce((s,a)=>s+a.price,0))*item.qty;}
function posCartTotal(){return posCart.reduce((s,x)=>s+posItemTotal(x),0);}
function posControlOn(key){return !key||posControls[key]!==false;}
function posAddSelectedItem(){
 const item=posActiveItem;if(!item)return;
 const choiceEl=document.getElementById("posChoice");
 const choice=choiceEl?choiceEl.value:"";
 if(item.choice?.length&&!choice){alert("Sila pilih jenis menu dahulu.");return;}
 const addons=(item.addons||[]).filter(a=>document.getElementById("posAddon_"+a.key)?.checked)
  .map(name=>POS_ADDON_DATA.find(a=>a.name===name)).filter(Boolean);
 const qty=Number(document.getElementById("posQty")?.value||1);
 if(!Number.isInteger(qty)||qty<1){alert("Kuantiti tidak sah.");return;}
 posCart.push({name:item.name,price:item.price,choice,addons: addons.map(a=>({name:a.name,price:a.price})),qty});
 posActiveItem=null;posRender();
}
function posChangeQty(index,delta){
 if(!posCart[index])return;
 posCart[index].qty+=delta;
 if(posCart[index].qty<1)posCart.splice(index,1);
 posRender();
}
function posRemoveItem(index){posCart.splice(index,1);posRender();}
