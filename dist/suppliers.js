'use strict';
// Public research benchmarks, NOT account quotes. Same product/size only.
const signBenchmarks=[
 {name:'Prodigi',qty:1,print:13,shipping:null,extras:0,note:'Starting price; size-specific quote needed; stake included.',url:'https://www.prodigi.com/products/business-and-commercial/banners-and-signs/yard-signs/plastic-yard-signs/',status:'Indicative only'},
 {name:'Patriot Line',qty:5,print:50,shipping:null,extras:null,note:'Trade price, double-sided; stake and shipping quote needed.',url:'https://patriotline.net/signs-banners/yard-signs/',status:'Incomplete'},
 {name:'Patriot Line',qty:10,print:70,shipping:null,extras:null,note:'Trade price, double-sided; stake and shipping quote needed.',url:'https://patriotline.net/signs-banners/yard-signs/',status:'Incomplete'},
 {name:'Patriot Line',qty:20,print:140,shipping:null,extras:null,note:'Trade price, double-sided; stake and shipping quote needed.',url:'https://patriotline.net/signs-banners/yard-signs/',status:'Incomplete'},
 {name:'Patriot Line',qty:50,print:325,shipping:null,extras:null,note:'Trade price, double-sided; stake and shipping quote needed.',url:'https://patriotline.net/signs-banners/yard-signs/',status:'Incomplete'},
 {name:'SignToro',qty:10,print:99,shipping:20,extras:0,note:'One matching design; H-stakes included. Before tax.',url:'https://signtoro.com/',status:'Advertised only'},
 {name:'SignToro',qty:20,print:159,shipping:20,extras:0,note:'One matching design; H-stakes included. Before tax.',url:'https://signtoro.com/',status:'Advertised only'},
 {name:'SignToro',qty:50,print:349,shipping:20,extras:0,note:'One matching design; H-stakes included. Before tax.',url:'https://signtoro.com/',status:'Advertised only'},
 {name:'247SignZ',qty:100,print:369,shipping:0,extras:0,note:'100 minimum, H-stakes and shipping included. Before tax.',url:'https://www.247signz.com/shop',status:'Advertised only'}
];
const supplierDirectory=[
 ['4over','Reseller application required','https://4over.com/company/account/create','Wholesale signage, business cards and flyers; API credentials after onboarding.'],
 ['SinaLite','New API applications paused','https://sinalite.com/en_us/api-signup','Manual wholesale account is an option; API applications currently closed.'],
 ['Prodigi','Free account / sandbox','https://dashboard.prodigi.com/','Available for API testing; quote before selecting supplier.'],
 ['Patriot Line','Trade certificate / EIN required','https://patriotline.net/signs-banners/yard-signs/','Manual quote; blind shipping advertised.'],
 ['SignToro','Public pack pricing','https://signtoro.com/','Manual ordering; verify white-label and pricing terms.'],
 ['247SignZ','100 minimum','https://www.247signz.com/shop','Manual ordering; confirm white-label and campaign design limits.']
];
let supplierLocal=[],supplierState={product:'yard',qty:10,price:199,target:45,feePct:2.9,feeFlat:.30};
function clearSupplierWorkspace(){supplierLocal=[];supplierState={product:'yard',qty:10,price:199,target:45,feePct:2.9,feeFlat:.30};}
function supplierRows(){
 const {product,qty}=supplierState;
 return SupplierPricing.rank([
  ...(product==='yard'?signBenchmarks.filter(q=>q.qty===qty):[]),
  ...supplierLocal.filter(q=>q.product===product&&q.qty===qty)
 ],supplierState);
}
function renderSupplierPanel(){
 const root=el('supplierPanel');
 root.replaceChildren();
 const form=node('section','panel');form.innerHTML='<h2>Quote comparison</h2><p class="muted">Compare identical product and quantity. Enter whole-order costs, including any shipping, tax or hardware. No supplier is connected for live fulfillment.</p><div class="supplier-inputs"><label>Product<select id="spProduct"><option value="yard">18 × 24 double-sided yard signs + stakes</option><option value="flyer">8.5 × 11 single-sided flyers (same stock)</option><option value="card">3.5 × 2 double-sided business cards (same stock)</option></select></label><label>Quantity<input id="spQty" type="number" min="1" max="10000" step="1"></label><label>Order sale price ($)<input id="spPrice" type="number" min="0.01" step=".01"></label><label>Target margin (%)<input id="spTarget" type="number" min="0" max="90" step="1"></label><label>Payment fee (%)<input id="spFeePct" type="number" min="0" max="15" step=".1"></label><label>Payment fee ($)<input id="spFeeFlat" type="number" min="0" step=".01"></label></div><div id="spSummary" class="metrics"></div><div class="table-wrap" id="spResults"></div>';
 root.append(form);
 for(const [id,key] of [['spProduct','product'],['spQty','qty'],['spPrice','price'],['spTarget','target'],['spFeePct','feePct'],['spFeeFlat','feeFlat']]){
  el(id).value=supplierState[key];el(id).oninput=()=>{supplierState[key]=key==='product'?el(id).value:Number(el(id).value);updateSupplierResults();};
 }
 const manual=node('section','panel');manual.innerHTML='<h2>Add a comparable quote</h2><p class="muted">Use a real supplier quote for the selected product and quantity. Include every vendor cost, taxes you cannot recover, and accessories. Quotes remain in this session only; do not enter API secrets or customer data.</p><form id="spQuoteForm"><div class="supplier-inputs"><label>Supplier<input id="spSupplier" maxlength="70" required></label><label>Print order total ($)<input id="spPrint" type="number" min="0" step=".01" required></label><label>Shipping total ($)<input id="spShip" type="number" min="0" step=".01" required></label><label>Hardware, tax, other ($)<input id="spExtras" type="number" min="0" step=".01" required></label><label>Confirmation<select id="spVerification"><option value="Manual estimate">Estimate</option><option value="Owner confirmed">Supplier quote confirmed by owner</option></select></label></div><button class="primary" type="submit">Compare quote</button> <button class="secondary" type="button" id="spClear">Clear manual quotes</button></form>';
 root.append(manual);
 el('spQuoteForm').onsubmit=e=>{e.preventDefault();const q={name:el('spSupplier').value.trim(),product:supplierState.product,qty:supplierState.qty,print:Number(el('spPrint').value),shipping:Number(el('spShip').value),extras:Number(el('spExtras').value),status:el('spVerification').value,note:'Entered by administrator; no automatic purchase.'};
  if(!q.name||!Number.isInteger(q.qty)||q.qty<1||!SupplierPricing.economics({...supplierState,...q}))return;
  supplierLocal.push(q);e.target.reset();updateSupplierResults();};
 el('spClear').onclick=()=>{supplierLocal=[];updateSupplierResults();};
 const list=node('section','panel');list.append(node('h2','','Supplier onboarding'),node('p','muted','No vendor credentials in the browser. Live API and payments must be configured server-side.'));
 for(const [name,status,url,desc] of supplierDirectory){const r=node('div','integration');const left=node('div');const anchor=node('a','',name+' ↗');anchor.href=url;anchor.target='_blank';anchor.rel='noopener noreferrer';left.append(anchor,node('p','muted',desc));r.append(left,node('span','tag',status));list.append(r);}
 root.append(list);updateSupplierResults();
}
function updateSupplierResults(){
 const out=el('spResults'),summary=el('spSummary');out.replaceChildren();summary.replaceChildren();
 const {qty,price,target}=supplierState,valid=Number.isInteger(qty)&&qty>0&&qty<=10000&&SupplierPricing.economics({...supplierState,print:0,shipping:0,extras:0});
 if(!valid){out.append(node('p','empty','Enter a valid quantity, price, fees and target margin.'));return;}
 const rs=supplierRows(),best=rs.find(q=>q.result),verified=rs.find(q=>q.result&&q.status==='Owner confirmed'&&q.result.margin>=target);
 const {maxLanded}=SupplierPricing.economics({...supplierState,print:0,shipping:0,extras:0});
 for(const [label,value,desc] of [['Maximum landed cost',money(maxLanded),'To meet '+target+'% contribution margin'],['Best priced comparison',best?money(best.result.landed):'—','May be a public benchmark, not a confirmed quote'],['Projected best margin',best?best.result.margin.toFixed(1)+'%':'—','Before support/refund/overhead'],['Confirmed meeting target',verified?verified.name:'None','Manual owner confirmation required']]){
  const card=node('div','metric');card.append(node('div','metric-label',label),node('div','metric-value',value),node('div','metric-detail',desc));summary.append(card);
 }
 if(!rs.length){out.append(node('p','empty','No benchmark for this exact quantity/product. Add a comparable supplier quote.'));return;}
 const t=node('table'),head=node('thead'),hr=node('tr');for(const title of ['Supplier','Print','Shipping','Other','Landed','Profit','Margin','Target price','Confidence'])hr.append(node('th','',title));head.append(hr);t.append(head);
 const body=node('tbody');for(const q of rs){const tr=node('tr'),r=q.result;const supplier=node('td');if(q.url){const a=node('a','',q.name+' ↗');a.href=q.url;a.target='_blank';a.rel='noopener noreferrer';supplier.append(a);}else supplier.textContent=q.name;supplier.title=q.note;tr.append(supplier);
  for(const value of [q.print==null?'—':money(q.print),q.shipping==null?'Quote needed':money(q.shipping),q.extras==null?'Quote needed':money(q.extras),r?money(r.landed):'—',r?money(r.profit):'—',r?r.margin.toFixed(1)+'%':'—',r?money(r.recommended):'—',q.status])tr.append(node('td','',value));body.append(tr);}
 t.append(body);out.append(t,node('p','muted','Public benchmark prices checked December 21, 2026; not live quotes. Missing costs are never treated as zero. Confirm identical specifications, delivery, white-label packaging and all taxes before ordering.'));
}
