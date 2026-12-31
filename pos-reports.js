// POS REPORTS — laporan POS + Order Apps, tidak campur sales online
async function posReportData(from,to){
 const {data,error}=await db.from("pos_sales").select("*").gte("created_at",from).lt("created_at",to).order("created_at",{ascending:true});
 if(error)throw error;return data||[];
}
function posReportSummary(rows){
 const sum=source=>rows.filter(x=>x.sale_source===source).reduce((s,x)=>s+Number(x.total_amount||0),0);
 return {makan:sum("POS_MAKAN"),bungkus:sum("POS_BUNGKUS"),apps:sum("APPS_DELIVERY"),riderFoc:rows.filter(x=>x.sale_source==="APPS_DELIVERY").reduce((s,x)=>s+Number(x.rider_foc_qty||0),0)};
}
