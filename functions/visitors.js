'use strict';
// Privacy-minimized daily estimate: a shared date marker, never a browser ID.
// No application-level IP, fingerprint, precise location, or cross-day identity.
const C=require('./core');
const DAY='rm_day', SITE='rm_site_day';
function optedOut(req){return req.get('Sec-GPC')==='1'||req.get('DNT')==='1';}
function eligible(req){return !optedOut(req)&&!C.bot(req.get('User-Agent')||'');}
function seen(req,name,day){return (req.get('Cookie')||'').split(';').some(v=>v.trim()===name+'='+day);}
function cookie(name,day,path,now=Date.now()){
 const maxAge=Math.max(1,Math.ceil((Date.parse(day+'T00:00:00Z')+86400000-now)/1000));
 return name+'='+day+'; Path='+path+'; Max-Age='+maxAge+'; Secure; HttpOnly; SameSite=Lax';
}
function marker(req,{day,path,name=DAY,now=Date.now()}){
 const repeat=seen(req,name,day);return {repeat,cookie:cookie(name,day,path,now)};
}
function qrRoute(path){
 const m=path.match(/^\/(branded\/)?r\/([A-Za-z0-9_-]{20,80})\/?$/);
 return m?{branded:!!m[1],id:m[2]}:null;
}
function sameSite(req){
 const origin=req.get('Origin');
 return ['https://realtymetriq.com','https://www.realtymetriq.com','https://realtymetriq.web.app','https://realtymetriq.firebaseapp.com'].includes(origin)&&(!req.get('Sec-Fetch-Site')||req.get('Sec-Fetch-Site')==='same-origin');
}
function validSite(req){
 return req.method==='POST'&&sameSite(req)&&req.body&&Object.keys(req.body).length===1&&['home','property','agent'].includes(req.body.page);
}
module.exports={DAY,SITE,optedOut,eligible,seen,cookie,marker,qrRoute,validSite,sameSite};
