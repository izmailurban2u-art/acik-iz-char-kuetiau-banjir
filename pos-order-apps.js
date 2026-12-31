// POS ORDER APPS — input pesanan delivery dan FOC rider automatik
function posPrepareAppsRecord(){
 const items=posCart.map(x=>({...x,addons:x.addons.map(a=>({...a}))}));
 items.push({name:"Kuetiau Goreng — FOC Rider",price:0,choice:"",addons:[],qty:1,item_type:"rider_foc"});
 return items;
}
