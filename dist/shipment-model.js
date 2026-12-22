// Manual shipment records; no carrier API or payment authority.
(function(root){
 const states=['confirmed','artwork-approved','printing','shipped','delivered','exception','cancelled'];
 const labels={'confirmed':'Confirmed','artwork-approved':'Artwork approved','printing':'Printing','shipped':'Shipped','delivered':'Delivered','exception':'Exception','cancelled':'Cancelled'};
 const carriers=['UPS','FedEx','USPS','DHL','Other'];
 const terminal=s=>['delivered','cancelled'].includes(s);
 const ms=v=>v&&typeof v.toMillis==='function'?v.toMillis():v instanceof Date?v.getTime():NaN;
 function health(r,now=Date.now()){
  if(terminal(r.status))return r.status==='delivered'?'Delivered':'Cancelled';
  if(r.status==='exception')return 'Exception';
  if(Number.isFinite(ms(r.eta))&&ms(r.eta)<now)return 'Overdue';
  if(r.status==='shipped'&&!r.tracking)return 'Missing tracking';
  if(Number.isFinite(ms(r.updatedAt))&&now-ms(r.updatedAt)>72*3600000)return 'Needs update';
  return Number.isFinite(ms(r.eta))?'On schedule':'No estimate';
 }
 function trackingUrl(carrier,number){
  if(typeof number!=='string'||!number.match(/^[A-Za-z0-9 -]{4,80}$/))return null;
  const n=encodeURIComponent(number.replace(/ /g,''));
  const bases={UPS:'https://www.ups.com/track?tracknum=',FedEx:'https://www.fedex.com/fedextrack/?trknbr=',USPS:'https://tools.usps.com/go/TrackConfirmAction?tLabels=',DHL:'https://www.dhl.com/us-en/home/tracking.html?tracking-id='};
  return Object.hasOwn(bases,carrier)?bases[carrier]+n:null;
 }
 function match(r,search,filter,now){
  const h=health(r,now);
  return (!search||[r.id,r.uid,r.product,r.supplier,r.supplierOrder,r.carrier,r.tracking,labels[r.status],h].join(' ').toLowerCase().includes(search.trim().toLowerCase()))&&
    (filter==='all'||filter==='attention'&&['Exception','Overdue','Missing tracking','Needs update','No estimate'].includes(h)||filter===r.status);
 }
 root.ShipmentModel={states,labels,carriers,terminal,ms,health,trackingUrl,match};
})(typeof window!=='undefined'?window:globalThis);
