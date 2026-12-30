// Passerelle commune AL-RABAJ : site + espaces Secrétariat / Président / Trésorier
// Liaison KV : HUB. Variables : KEY_SECRETARIAT, KEY_PRESIDENT, KEY_TRESORIER (clés secrètes, une par espace).
// Clés des espaces écrites dans le code (utilisées si la variable KEY_… n'existe pas dans Cloudflare).
// ATTENTION : le dépôt GitHub doit rester PRIVÉ.
const CLES={secretariat:'yAoUBvyjzPo1FOo58W5DJpNb',president:'LQzWBtc9EGMFuhZKvqf5frwH',tresorier:'l6zQqnHFhiWtu9OtJSUOGCrR'};
const SP=['secretariat','president','tresorier'],
READ={president:['secretariat','tresorier'],tresorier:['president','secretariat'],secretariat:['president']},
TTL=60*60*24*90,J=(o,s=200)=>new Response(JSON.stringify(o),{status:s,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}}),
rid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8),pad=t=>String(t).padStart(14,'0'),
eq=(a,b)=>{a=String(a||'');b=String(b||'');if(!b||a.length!==b.length)return false;let r=0;for(let i=0;i<a.length;i++)r|=a.charCodeAt(i)^b.charCodeAt(i);return r===0};
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),
hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''),
NOM={secretariat:'Secrétariat',president:'Président',tresorier:'Trésorier'};
async function idOf(ep){return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ep))).slice(0,16)}
async function vapid(env){const v=await env.HUB.get('vapid');if(v)return JSON.parse(v);const kp=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']),o={priv:await crypto.subtle.exportKey('jwk',kp.privateKey),pub:b64u(await crypto.subtle.exportKey('raw',kp.publicKey))};await env.HUB.put('vapid',JSON.stringify(o));return o}
async function jwt(env,aud){const v=await vapid(env),E=x=>b64u(new TextEncoder().encode(JSON.stringify(x))),h=E({typ:'JWT',alg:'ES256'}),p=E({aud,exp:Math.floor(Date.now()/1000)+43200,sub:'mailto:contact@ong-alrajaj.com'}),k=await crypto.subtle.importKey('jwk',v.priv,{name:'ECDSA',namedCurve:'P-256'},false,['sign']);return h+'.'+p+'.'+b64u(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},k,new TextEncoder().encode(h+'.'+p)))}
async function notify(env,spaces,n){const v=await vapid(env);for(const sp of spaces){const ks=(await env.HUB.list({prefix:'push:'+sp+':',limit:50})).keys;for(const k of ks){try{const o=JSON.parse(await env.HUB.get(k.name)),ep=o.sub.endpoint;await env.HUB.put('notif:'+o.id,JSON.stringify(n),{expirationTtl:600});
 const r=await fetch(ep,{method:'POST',headers:{TTL:'86400',Urgency:'normal',Authorization:'vapid t='+await jwt(env,new URL(ep).origin)+', k='+v.pub}});if(r.status===404||r.status===410)await env.HUB.delete(k.name)}catch(e){}}}}
const pend=(s,sp)=>{try{const d=JSON.parse(s),c=(k,f)=>(d[k]||[]).filter(f).length;
 if(sp==='secretariat')return{to:'president',n:c('membres',x=>x.Statut==='En attente')+c('sortants',x=>x.Statut==='Brouillon')+c('actualites',x=>x.Statut==='À valider')+c('publications',x=>x.Statut==='À valider'),txt:'élément(s) du Secrétariat à valider'};
 if(sp==='tresorier')return{to:'president',n:c('depenses',x=>x.Statut==='À autoriser'),txt:'demande(s) de dépense à autoriser'};
 if(sp==='president')return{to:'tresorier',n:c('depenses',x=>x.Statut==='Autorisée'),txt:'dépense(s) autorisée(s) à payer'}}catch(e){}return null};
async function fedapay(request,env){const raw=await request.text(),sec=env.FEDAPAY_WEBHOOK_SECRET;if(!sec)return J({erreur:'Secret FedaPay non configuré'},500);
 const kv={};(request.headers.get('X-FEDAPAY-SIGNATURE')||'').split(',').forEach(p=>{const i=p.indexOf('=');if(i>0)kv[p.slice(0,i).trim()]=p.slice(i+1).trim()});if(!kv.t||!kv.s)return J({erreur:'Signature absente'},400);
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(sec),{name:'HMAC',hash:'SHA-256'},false,['sign']),exp=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(kv.t+'.'+raw)));
 if(!eq(kv.s.toLowerCase(),exp))return J({erreur:'Signature invalide'},400);if(Math.abs(Date.now()/1000-(+kv.t))>600)return J({erreur:'Horodatage hors tolérance'},400);
 let ev;try{ev=JSON.parse(raw)}catch{return J({erreur:'Corps invalide'},400)}
 const tx=ev.entity||(ev.data&&ev.data.object)||ev;if((ev.name||ev.event)!=='transaction.approved')return J({ok:1,ignore:1});
 const tid=String(tx.id||'').replace(/\W/g,'');if(!tid)return J({erreur:'Transaction inconnue'},400);if(await env.HUB.get('fp:'+tid))return J({ok:1,deja:1});
 const md=tx.custom_metadata||{},desc=String(tx.description||''),m=desc.match(/^Don de (.+?) \(WhatsApp (.+?)\)/),nom=String(md.nom||(m&&m[1])||(tx.customer&&((tx.customer.firstname||'')+' '+(tx.customer.lastname||'')).trim())||'Donateur').slice(0,100),
 wa=String(md.wa||(m&&m[2])||'').slice(0,40),mail=String(md.mail||(tx.customer&&tx.customer.email)||'').slice(0,100),amount=Math.round(+tx.amount||0),date=String(tx.approved_at||tx.updated_at||'').slice(0,10)||new Date().toISOString().slice(0,10);
 await env.HUB.put('fp:'+tid,'1',{expirationTtl:60*60*24*90});
 await deposer(env,{id:'fp'+tid,from:'site',to:['tresorier','president'],type:'don',title:'Don en ligne : '+amount+' F · '+nom,note:'Donateur : '+nom+'\nWhatsApp : '+wa+'\nMode : '+String(tx.mode||'')+'\nTransaction : '+String(tx.reference||tid),don:{tx:tid,ref:String(tx.reference||''),amount,nom,wa,mail,mode:String(tx.mode||''),date},t:Date.now()});return J({ok:1})}
async function deposer(env,meta,file){const t=meta.t;if(file)await env.HUB.put('file:'+meta.id,JSON.stringify({from:meta.from,to:meta.to,...file}),{expirationTtl:TTL});
 for(const r of meta.to)await env.HUB.put('msg:'+r+':'+pad(t)+'-'+meta.id,JSON.stringify(meta),{expirationTtl:TTL});
 try{await notify(env,meta.to,{title:meta.from==='site'?(meta.type==='don'?'Don en ligne reçu':'Message du site'):'Message de '+(NOM[meta.from]||meta.from),body:String(meta.title||meta.note||'').slice(0,120),tag:'msg-'+meta.from,url:'./'})}catch(e){}}
async function forms(request,env){const ip=request.headers.get('CF-Connecting-IP')||'x',rk='rl:'+ip,n=+(await env.HUB.get(rk)||0);
 if(n>=8)return J({erreur:'Trop de messages, réessayez plus tard.'},429);await env.HUB.put(rk,String(n+1),{expirationTtl:600});
 let b;try{b=await request.json()}catch{return J({erreur:'Requête invalide'},400)}
 const title=String(b.sujet||'Message du site').slice(0,120),note=String(b.message||'').slice(0,4000);if(!note.trim())return J({erreur:'Message vide'},400);
 const to=/don|soutien|parrain/i.test(title)?SP:/adh/i.test(title)?['secretariat','president']:['secretariat'];
 const id=rid();await deposer(env,{id,from:'site',to,type:'site',title,note,t:Date.now()});return J({ok:1,id})}
export async function onRequest({request,env,params}){
 if(!env.HUB)return J({erreur:'Base HUB non liée'},500);
 const p='/'+[].concat(params.path||[]).join('/'),M=request.method,url=new URL(request.url);
 try{
 if(M==='OPTIONS')return new Response(null,{status:204});
 if(p==='/forms'&&M==='POST')return await forms(request,env);
 if(p==='/fedapay'&&M==='POST')return await fedapay(request,env);
 let q;
 if((q=p.match(/^\/notif\/(\w+)$/))&&M==='GET'){const v=await env.HUB.get('notif:'+q[1]);return v?new Response(v,{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}}):J({title:'ONG AL-RABAJ',body:'Nouveauté dans votre espace.'})}
 if(p==='/public'&&M==='GET'){const v=await env.HUB.get('pub:index'),items=v?JSON.parse(v).items:[];return new Response(JSON.stringify({items:items.map(x=>({...x,images:(x.images||[]).map(i=>'/api/hub/media/'+i)}))}),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=60'}})}
 if((q=p.match(/^\/media\/(\w+)$/))&&M==='GET'){const v=await env.HUB.get('media:'+q[1]);if(!v)return J({erreur:'Introuvable'},404);const o=JSON.parse(v),ro=await env.HUB.get('ro:'+q[1]);if(ro&&request.headers.get('Sec-Fetch-Dest')==='document')return J({erreur:'Document en lecture seule : ouvrez-le depuis le site.'},403);return new Response(Uint8Array.from(atob(o.data),c=>c.charCodeAt(0)),{headers:{'Content-Type':o.mime,'Cache-Control':ro?'no-store':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff','Content-Disposition':'inline; filename="'+o.name.replace(/[^\w.\- ]/g,'_')+'"'}})}
 const sp=request.headers.get('X-Space'),k=(request.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');
 if(!SP.includes(sp)||!eq(k,env['KEY_'+sp.toUpperCase()]||CLES[sp]))return J({erreur:'Accès refusé : vérifiez la clé de l’espace.'},401);
 let m;
 if(p==='/ping')return J({ok:1,space:sp,t:Date.now()});
 if(p==='/push/key'&&M==='GET')return J({key:(await vapid(env)).pub});
 if(p==='/push/sub'&&M==='POST'){const b=await request.json(),sub=b.sub||{};if(!/^https:\/\//.test(sub.endpoint||'')||!sub.keys)return J({erreur:'Abonnement invalide'},400);const id=await idOf(sub.endpoint);await env.HUB.put('push:'+sp+':'+id,JSON.stringify({id,sub:{endpoint:sub.endpoint,keys:sub.keys},t:Date.now()}));return J({id})}
 if(p==='/push/sub'&&M==='DELETE'){const b=await request.json();if(b.endpoint)await env.HUB.delete('push:'+sp+':'+await idOf(b.endpoint));return J({ok:1})}
 if(p==='/attach'&&M==='POST'){const b=await request.json();if(!/^\w{4,40}$/.test(b.id||'')||!b.data||String(b.data).length>24e6)return J({erreur:'Fichier invalide ou trop lourd (17 Mo maximum)'},413);await env.HUB.put('att:'+b.id,JSON.stringify({mime:String(b.mime||'application/octet-stream').slice(0,80),name:String(b.name||'fichier').slice(0,120),data:b.data}));return J({ok:1})}
 if((q=p.match(/^\/attach\/(\w+)$/))&&M==='GET'){const v=await env.HUB.get('att:'+q[1]);return v?new Response(v,{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}}):J({erreur:'Introuvable'},404)}
 if(p==='/media'&&M==='POST'){if(sp!=='secretariat')return J({erreur:'Interdit'},403);const b=await request.json();if(!/^\w{4,40}$/.test(b.id||'')||!b.data||String(b.data).length>24e6)return J({erreur:'Fichier invalide ou trop lourd (17 Mo maximum)'},413);
  await env.HUB.put('media:'+b.id,JSON.stringify({mime:String(b.mime||'application/octet-stream').slice(0,80),name:String(b.name||'fichier').slice(0,120),data:b.data}));return J({ok:1})}
 if(p==='/pub'&&M==='POST'){if(sp!=='secretariat')return J({erreur:'Interdit'},403);const b=await request.json(),S=(x,n)=>String(x||'').slice(0,n),W=x=>S(x,40).replace(/\W/g,''),
  items=(b.items||[]).slice(0,100).map(x=>({id:W(x.id),rub:S(x.rub,20),axe:S(x.axe,60),titre:S(x.titre,120),date:S(x.date,10),lieu:S(x.lieu,120),desc:S(x.desc,1500),res:S(x.res,400),video:S(x.video,200),images:(x.images||[]).slice(0,12).map(W),docs:(x.docs||[]).slice(0,8).map(d=>({id:W(d.id),name:S(d.name,120),dl:!!d.dl}))})),
  keep=new Set(items.flatMap(x=>[...x.images,...x.docs.map(d=>d.id)])),old=await env.HUB.get('pub:index');
  if(old)for(const x of JSON.parse(old).items)for(const i of [...x.images,...(x.docs||[]).map(d=>d.id)])if(!keep.has(i)){await env.HUB.delete('media:'+i);await env.HUB.delete('ro:'+i)}
  for(const x of items)for(const d of x.docs){if(d.dl)await env.HUB.delete('ro:'+d.id);else await env.HUB.put('ro:'+d.id,'1')}
  await env.HUB.put('pub:index',JSON.stringify({t:Date.now(),items}));return J({ok:1,n:items.length})}
 if(p==='/snap'&&M==='POST'){const b=await request.text();if(b.length>4e6)return J({erreur:'Données trop volumineuses'},413);const t=Date.now();await env.HUB.put('snap:'+sp,JSON.stringify({t,data:b}));const c=pend(b,sp);if(c){const kk='cnt:'+sp,pv=+(await env.HUB.get(kk)||0);await env.HUB.put(kk,String(c.n));if(c.n>pv)await notify(env,[c.to],{title:'À traiter',body:c.n+' '+c.txt,tag:'pend-'+sp,url:'./'})}return J({t})}
 if((m=p.match(/^\/snap\/(\w+)$/))&&M==='GET'){if(!READ[sp].includes(m[1]))return J({erreur:'Interdit'},403);const v=await env.HUB.get('snap:'+m[1]);if(!v)return J({t:0});const o=JSON.parse(v);return J(o.t>(+url.searchParams.get('since')||0)?o:{t:o.t,same:1})}
 if(p==='/send'&&M==='POST'){const b=await request.json(),to=[].concat(b.to||[]).filter(x=>SP.includes(x)&&x!==sp);if(!to.length)return J({erreur:'Destinataire invalide'},400);
  if(b.file&&String(b.file).length>24e6)return J({erreur:'Document trop lourd (17 Mo maximum)'},413);
  const id=rid(),meta={id,from:sp,to,type:String(b.type||'message').slice(0,20),title:String(b.title||'').slice(0,160),note:String(b.note||'').slice(0,2000),re:String(b.re||'').slice(0,40),status:String(b.status||'').slice(0,40),ref:String(b.ref||'').slice(0,40),t:Date.now()};
  let f=null;if(b.file){f={name:String(b.name||'document').slice(0,120),mime:String(b.mime||'application/octet-stream').slice(0,80),data:String(b.file)};meta.file={name:f.name,mime:f.mime}}
  await deposer(env,meta,f);return J({id,t:meta.t})}
 if(p==='/inbox'&&M==='GET'){const pre='msg:'+sp+':',since=pre+pad(Math.max(0,(+url.searchParams.get('since')||0)-1000)),ks=(await env.HUB.list({prefix:pre,limit:1000})).keys.filter(x=>x.name>since).slice(-60);
  const msgs=(await Promise.all(ks.map(x=>env.HUB.get(x.name)))).filter(Boolean).map(JSON.parse);return J({t:Date.now(),msgs})}
 if((m=p.match(/^\/file\/(\w+)$/))&&M==='GET'){const v=await env.HUB.get('file:'+m[1]);if(!v)return J({erreur:'Document introuvable ou expiré'},404);const o=JSON.parse(v);if(o.from!==sp&&!o.to.includes(sp))return J({erreur:'Interdit'},403);return J(o)}
 if((m=p.match(/^\/msg\/(\w+)$/))&&M==='DELETE'){const pre='msg:'+sp+':';for(const x of (await env.HUB.list({prefix:pre,limit:1000})).keys)if(x.name.endsWith('-'+m[1]))await env.HUB.delete(x.name);return J({ok:1})}
 return J({erreur:'Introuvable'},404)}catch(e){return J({erreur:'Erreur du serveur'},500)}}
