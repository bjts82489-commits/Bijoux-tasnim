// Bijoux Tasnim API (Cloudflare Pages Function + D1). Secrets: ADMIN_PASSWORD, SESSION_SECRET, IMAGEKIT_PRIVATE_KEY
const J=(d,s=200,h={})=>new Response(JSON.stringify(d),{status:s,headers:{'content-type':'application/json','cache-control':'no-store',...h}});
const enc=new TextEncoder(),TTL=7*864e5,STAT=['new','confirmed','shipped','delivered','cancelled'];
const str=(v,n)=>String(v??'').trim().slice(0,n);
async function sign(v,key){const k=await crypto.subtle.importKey('raw',enc.encode(key),{name:'HMAC',hash:'SHA-256'},false,['sign']);return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC',k,enc.encode(v))))).replace(/[+/=]/g,c=>({'+':'-','/':'_','=':''}[c]))}
const eq=(a,b)=>{if(a.length!==b.length)return false;let r=0;for(let i=0;i<a.length;i++)r|=a.charCodeAt(i)^b.charCodeAt(i);return r===0};
async function authed(req,env){const m=(req.headers.get('cookie')||'').match(/tt=(\d+)\.([\w-]+)/);if(!m||+m[1]<Date.now()||!env.SESSION_SECRET)return false;return eq(m[2],await sign(m[1],env.SESSION_SECRET))}
async function hit(db,k,max,win){const n=Date.now();await db.prepare('DELETE FROM throttle WHERE ts<?').bind(n-864e5).run();const r=await db.prepare('SELECT COUNT(*) c FROM throttle WHERE k=? AND ts>?').bind(k,n-win).first();if(r.c>=max)return false;await db.prepare('INSERT INTO throttle VALUES(?,?)').bind(k,n).run();return true}
const fix=p=>({...p,images:JSON.parse(p.images||'[]')});

export async function onRequest({request:req,env,params}){
  const p='/'+[].concat(params.path||[]).join('/'),m=req.method,db=env.DB;
  try{
    if(p==='/store'&&m==='GET'){
      const [s,pr]=await Promise.all([db.prepare('SELECT k,v FROM settings').all(),db.prepare('SELECT * FROM products WHERE active=1 ORDER BY id DESC').all()]);
      return J({settings:Object.fromEntries(s.results.map(r=>[r.k,r.v])),products:pr.results.map(fix)});
    }
    if(p==='/order'&&m==='POST')return order(req,env);
    if(p==='/admin/login'&&m==='POST')return login(req,env);
    if(p==='/admin/logout')return J({ok:1},200,{'set-cookie':'tt=;Path=/;Max-Age=0;HttpOnly;Secure;SameSite=Strict'});
    if(p.startsWith('/admin')){if(!(await authed(req,env)))return J({error:'unauthorized'},401);return admin(p,m,req,env)}
    return J({error:'not found'},404);
  }catch(e){console.error(e);return J({error:'server'},500)}
}

async function login(req,env){
  const ip=req.headers.get('cf-connecting-ip')||'x';
  if(!await hit(env.DB,'l'+ip,8,9e5))return J({error:'Trop de tentatives. Réessayez dans 15 minutes.'},429);
  if(!env.ADMIN_PASSWORD||!env.SESSION_SECRET)return J({error:'Secrets ADMIN_PASSWORD / SESSION_SECRET non configurés.'},500);
  const {password=''}=await req.json().catch(()=>({}));
  if(!eq(await sign('pw',String(password)),await sign('pw',env.ADMIN_PASSWORD)))return J({error:'Mot de passe incorrect.'},401);
  const exp=Date.now()+TTL;
  return J({ok:1},200,{'set-cookie':`tt=${exp}.${await sign(String(exp),env.SESSION_SECRET)};Path=/;Max-Age=${TTL/1000};HttpOnly;Secure;SameSite=Strict`});
}

async function order(req,env){
  const db=env.DB,ip=req.headers.get('cf-connecting-ip')||'x';
  if(!await hit(db,'o'+ip,6,36e5))return J({error:'too_many'},429);
  const b=await req.json().catch(()=>null);
  if(!b||b.website)return J({error:'invalid'},400); // honeypot
  const name=str(b.name,80),phone=String(b.phone||'').replace(/[\s.\-]/g,''),city=str(b.city,60),address=str(b.address,250),note=str(b.note,300);
  if(name.length<2||!/^(\+212|00212|0)[5-7]\d{8}$/.test(phone)||city.length<2||address.length<5)return J({error:'invalid_fields'},400);
  const items=(Array.isArray(b.items)?b.items:[]).slice(0,30).map(i=>({id:+i.id,q:Math.min(10,Math.max(1,parseInt(i.qty)||1))})).filter(i=>Number.isInteger(i.id));
  if(!items.length)return J({error:'empty'},400);
  const ids=[...new Set(items.map(i=>i.id))];
  const rows=(await db.prepare(`SELECT * FROM products WHERE active=1 AND id IN (${ids.map(()=>'?').join()})`).bind(...ids).all()).results;
  const lines=[];
  for(const i of items){
    const r=rows.find(x=>x.id===i.id);
    if(!r||r.price<=0||r.stock<i.q)return J({error:'unavailable',name:r?.name_fr||''},409);
    lines.push({id:r.id,name:r.name_fr,price:r.price,qty:i.q});
  }
  const set=Object.fromEntries((await db.prepare("SELECT k,v FROM settings WHERE k IN ('delivery_fee','free_delivery_min')").all()).results.map(r=>[r.k,+r.v||0]));
  const sub=lines.reduce((a,l)=>a+l.price*l.qty,0),del=set.free_delivery_min>0&&sub>=set.free_delivery_min?0:set.delivery_fee,total=sub+del;
  const ref='TS-'+crypto.randomUUID().slice(0,6).toUpperCase();
  await db.batch([
    db.prepare('INSERT INTO orders(ref,name,phone,city,address,note,items,subtotal,delivery,total) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(ref,name,phone,city,address,note,JSON.stringify(lines),sub,del,total),
    ...lines.map(l=>db.prepare('UPDATE products SET stock=stock-? WHERE id=?').bind(l.qty,l.id))
  ]);
  return J({ref,total,delivery:del});
}

const pv=b=>[str(b.name_fr,120)||'Sans nom',str(b.name_ar,120),str(b.desc_fr,2000),str(b.desc_ar,2000),Math.max(0,+b.price||0),b.old_price?+b.old_price:null,Math.max(0,parseInt(b.stock)||0),b.active?1:0,str(b.category,40),JSON.stringify((b.images||[]).filter(u=>/^https:\/\//.test(u)).slice(0,10))];
const COLS=['name_fr','name_ar','desc_fr','desc_ar','price','old_price','stock','active','category','images'];

async function admin(p,m,req,env){
  const db=env.DB;let x;
  if(p==='/admin/orders'&&m==='GET')return J((await db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 300').all()).results.map(o=>({...o,items:JSON.parse(o.items||'[]')})));
  if((x=p.match(/^\/admin\/orders\/(\d+)$/))&&m==='PATCH'){const {status}=await req.json();if(!STAT.includes(status))return J({error:'bad status'},400);await db.prepare('UPDATE orders SET status=? WHERE id=?').bind(status,+x[1]).run();return J({ok:1})}
  if(p==='/admin/products'&&m==='GET')return J((await db.prepare('SELECT * FROM products ORDER BY id DESC').all()).results.map(fix));
  if(p==='/admin/products'&&m==='POST'){const r=await db.prepare(`INSERT INTO products(${COLS}) VALUES(${COLS.map(()=>'?')})`).bind(...pv(await req.json())).run();return J({id:r.meta.last_row_id})}
  if((x=p.match(/^\/admin\/products\/(\d+)$/))){
    if(m==='PUT'){await db.prepare(`UPDATE products SET ${COLS.map(c=>c+'=?')} WHERE id=?`).bind(...pv(await req.json()),+x[1]).run();return J({ok:1})}
    if(m==='DELETE'){await db.prepare('DELETE FROM products WHERE id=?').bind(+x[1]).run();return J({ok:1})}
  }
  if(p==='/admin/settings'&&m==='GET')return J(Object.fromEntries((await db.prepare('SELECT k,v FROM settings').all()).results.map(r=>[r.k,r.v])));
  if(p==='/admin/settings'&&m==='PUT'){const b=await req.json();const st=Object.entries(b).filter(([k])=>/^[a-z_]{2,40}$/.test(k)).map(([k,v])=>db.prepare('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v').bind(k,str(v,5000)));await db.batch(st);return J({ok:1})}
  if(p==='/admin/upload'&&m==='POST'){
    if(!env.IMAGEKIT_PRIVATE_KEY)return J({error:'ImageKit non configuré (secret IMAGEKIT_PRIVATE_KEY).'},500);
    const f=(await req.formData()).get('file');
    if(!f||!String(f.type).startsWith('image/')||f.size>8e6)return J({error:'Image invalide (max 8 Mo).'},400);
    const fd=new FormData();fd.append('file',f);fd.append('fileName',f.name||'photo.jpg');fd.append('folder','/tasnim');
    const r=await fetch('https://upload.imagekit.io/api/v1/files/upload',{method:'POST',headers:{authorization:'Basic '+btoa(env.IMAGEKIT_PRIVATE_KEY+':')},body:fd});
    const j=await r.json().catch(()=>({}));
    return r.ok?J({url:j.url}):J({error:j.message||'Échec de l\'envoi.'},502);
  }
  return J({error:'not found'},404);
}
