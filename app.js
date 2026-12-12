{
const BLN=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const API=(window.SMIAS_CONFIG||{}).apiUrl||'';
let ACTS=[],ACT={},STAGES=[],ALLDOCS=[],OUT={},PICS=[],YEAR=2027,RULES={kak:14,um:10,spj:7,lap:14},REQ=[],LIBUR=new Set(),SET={};
const SIDS=['adm','pra','lak','pasca'];
const num=v=>{const n=Number(String(v??'').replace(/[^\d.-]/g,''));return isFinite(n)?n:0};
const yes=v=>/^(ya|y|yes|true|1)$/i.test(String(v??'').trim());
function applyConfig(c){
  SET=c.settings||{};YEAR=num(SET.tahun)||YEAR;
  RULES={kak:num(SET.tenggat_kak_hari)||14,um:num(SET.tenggat_um_hk)||10,spj:num(SET.tenggat_spj_hk)||7,lap:num(SET.tenggat_lap_hk)||14};
  OUT={};Object.keys(SET).forEach(k=>{if(k.indexOf('output:')===0)OUT[k.slice(7)]=SET[k]});
  PICS=String(SET.pic||'').split(';').map(x=>x.trim()).filter(Boolean);
  LIBUR=new Set((c.libur||[]).map(String));
  const rab={};(c.rab||[]).forEach(r=>{const k=String(r.kode).trim();(rab[k]=rab[k]||[]);
    if(!String(r.uraian||'').trim()&&String(r.sub_kegiatan||'').trim())rab[k].push({sub:String(r.sub_kegiatan),tot:num(r.jumlah)});
    else rab[k].push({akun:String(r.akun||''),ur:String(r.uraian||''),rinc:String(r.rincian||''),sat:num(r.harga_satuan),tot:num(r.jumlah)})});
  ACTS=(c.kegiatan||[]).map(k=>{const kode=String(k.kode).trim();const bulan=BLN.map(b=>num(k[b]));
    return{kode,nama:String(k.nama||''),output:String(k.output||kode.split('.').slice(0,2).join('.')).trim(),pic:String(k.pic||''),mek:String(k.mekanisme||''),target:String(k.target||''),lokasi:String(k.lokasi||''),bulan,pagu:bulan.reduce((a,b)=>a+b,0),rab:rab[kode]||[]}});
  ACT={};ACTS.forEach(a=>{ACT[a.kode]=a;if(!OUT[a.output])OUT[a.output]='Output '+a.output});
  STAGES=SIDS.map((id,i)=>({id,nm:SET['nama_tahap_'+(i+1)]||id,items:[]}));
  (c.checklist||[]).forEach(r=>{if(r.aktif!==undefined&&String(r.aktif).trim()!==''&&!yes(r.aktif))return;const t=Math.min(4,Math.max(1,num(r.tahap)||1))-1;const k=String(r.kode||'').trim();if(!/^[a-z0-9_]+$/i.test(k))return;
    STAGES[t].items.push([k,String(r.nama||k),String(r.keterangan||''),yes(r.opsional)?1:0,yes(r.syarat_selesai)])});
  ALLDOCS=STAGES.flatMap(s=>s.items.map(i=>({k:i[0],nm:i[1],s:s.id,opt:!!i[3]})));
  REQ=ALLDOCS.filter((d,ix)=>STAGES.flatMap(s=>s.items)[ix][4]).map(d=>d.k);
  if(!REQ.length)REQ=STAGES[3].items.map(i=>i[0]);
  document.getElementById('ttl').textContent=SET.judul||'SMIAS';document.getElementById('sub').textContent=SET.subjudul||'';
  document.getElementById('foot').textContent=SET.catatan_kaki||'';document.title=(SET.judul||'SMIAS')+' · Dashboard';
}
const outN=o=>OUT[o]||('Output '+o);
const STAT={belum:'Belum mulai',persiapan:'Persiapan',berjalan:'Berjalan',pelaporan:'Pelaporan',selesai:'Selesai',tunda:'Ditunda',batal:'Dibatalkan'};
const LS='smias-tnbts-awp2027-v1',LSME='smias-tnbts-me',LSCFG='smias-cfg-v2',LSPIN='smias-pin';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rp=n=>'Rp '+Math.round(n||0).toLocaleString('id-ID');
const rpS=n=>{n=n||0;if(n>=1e9)return 'Rp '+(n/1e9).toLocaleString('id-ID',{maximumFractionDigits:2})+' M';if(n>=1e6)return 'Rp '+(n/1e6).toLocaleString('id-ID',{maximumFractionDigits:1})+' jt';return rp(n)};
const pct=(a,b)=>b?Math.round(a/b*1000)/10:0;
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const pd=s=>{if(!s)return null;const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const fd=s=>{const d=typeof s==='string'?pd(s):s;return d?d.getDate()+' '+BLN[d.getMonth()]+' '+d.getFullYear():'—'};
const TODAY=(()=>{const d=new Date();d.setHours(0,0,0,0);return d})();
const addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const addHK=(d,n)=>{const x=new Date(d);const s=Math.sign(n);let k=Math.abs(n);while(k>0){x.setDate(x.getDate()+s);const w=x.getDay();if(w&&w<6&&!LIBUR.has(ymd(x)))k--}return x};
const diff=(a,b)=>Math.round((a-b)/864e5);
const safeUrl=u=>/^https:\/\//i.test(u||'')?u:'';

/* ---------- state ---------- */
let TR={},ME='',lastSync=0,mode='lokal';
try{const s=JSON.parse(localStorage.getItem(LS)||'{}');TR=s.tr||{};lastSync=s.ls||0}catch(e){}
try{ME=localStorage.getItem(LSME)||''}catch(e){}
let saveT=0;
const saveLocal=()=>{clearTimeout(saveT);saveT=setTimeout(()=>{try{localStorage.setItem(LS,JSON.stringify({v:1,tr:TR,ls:lastSync}))}catch(e){}},250)};

function runs(){
  const out=[];
  for(const a of ACTS){const ms=a.bulan.map((v,i)=>v>0?i:-1).filter(i=>i>=0);ms.forEach((m,k)=>out.push({id:a.kode+'_'+pad(m+1),kode:a.kode,m0:m,pagu:a.bulan[m],ke:k+1,dari:ms.length}))}
  for(const id in TR){const r=TR[id];if(r.i&&r.i.x&&ACT[r.i.kode]&&!out.some(o=>o.id===id))out.push({id,kode:r.i.kode,m0:+r.i.m||0,pagu:+r.i.pagu||0,ke:'+',dari:'',x:1})}
  return out.map(p=>{const r=TR[p.id]||{i:{},d:{}};const m=(r.i&&r.i.m!=null&&r.i.m!=='')?+r.i.m:p.m0;return Object.assign(p,{r,m,a:ACT[p.kode],pg:(r.i&&r.i.x)?(+r.i.pagu||0):p.pagu})});
}
const dv=(p,k)=>((p.r.d||{})[k]||{}).v||0;
function status(p){
  const i=p.r.i||{};if(i.st==='batal')return 'batal';if(i.st==='tunda')return 'tunda';
  if(REQ.length&&REQ.every(k=>dv(p,k)>0))return 'selesai';
  const mu=pd(i.mulai),se=pd(i.selesai)||mu;
  if(se&&TODAY>se)return 'pelaporan';if(mu&&TODAY>=mu)return 'berjalan';
  if(ALLDOCS.some(d=>dv(p,d.k)>0))return 'persiapan';return 'belum';
}
function tahap(p,s){s=s||status(p);if(s==='selesai')return 'selesai';if(s==='pelaporan')return 'pasca';if(s==='berjalan')return 'lak';
  const done=st=>STAGES.find(x=>x.id===st).items.every(it=>dv(p,it[0])>0);return done('adm')?(done('pra')?'lak':'pra'):'adm'}
function deadlines(p){
  const i=p.r.i||{};const est=!i.mulai;const start=pd(i.mulai)||new Date(YEAR,p.m,1);const end=pd(i.selesai)||start;
  return [
   {k:'kak',nm:'KAK & RAB ke PMU/FO',due:addD(start,-RULES.kak),done:dv(p,'kak')>0&&dv(p,'rab')>0,est},
   {k:'um',nm:'Pengajuan uang muka ke FO',due:addHK(start,-RULES.um),done:dv(p,'um')>0,est},
   {k:'spj',nm:'SPJ keuangan ke FO',due:addHK(end,RULES.spj),done:dv(p,'spj')>0,est,post:1},
   {k:'lap',nm:'Laporan kegiatan',due:addHK(end,RULES.lap),done:dv(p,'lap')>0,est,post:1}];
}
function alerts(P){
  const out=[];
  for(const p of P){const s=status(p);if(s==='batal'||s==='selesai'||s==='tunda')continue;
    for(const d of deadlines(p)){if(d.done)continue;if(d.post&&d.est)continue;const n=diff(d.due,TODAY);if(n<=14)out.push({p,d,n})}
    if(!(p.r.i||{}).mulai&&new Date(YEAR,p.m+1,0)<TODAY)out.push({p,d:{nm:'Tanggal pelaksanaan belum diisi',due:new Date(YEAR,p.m+1,0)},n:-1})}
  return out.sort((a,b)=>a.n-b.n);
}
const docPct=p=>{const need=ALLDOCS.filter(d=>dv(p,d.k)!==2);const ok=need.filter(d=>dv(p,d.k)===1).length;return need.length?ok/need.length:0};

/* ---------- edits ---------- */
const now=()=>Date.now();
function rec(id){return TR[id]||(TR[id]={i:{},d:{}})}
function setInfo(id,patch){const r=rec(id);r.i=Object.assign({},r.i,patch,{t:now(),by:ME||'Tanpa nama'});touch(id)}
function setDoc(id,k,patch){const r=rec(id);r.d=r.d||{};r.d[k]=Object.assign({},r.d[k],patch,{t:now(),by:ME||'Tanpa nama'});touch(id)}
function touch(id){saveLocal();queuePush(id)}

/* ---------- merge / sync ---------- */
function merge(a,b){
  if(!b||typeof b!=='object')return a;if(!a)return clean(b);
  const o={i:((b.i||{}).t||0)>((a.i||{}).t||0)?clean(b).i:a.i,d:Object.assign({},a.d)};
  const bd=(b.d&&typeof b.d==='object')?b.d:{};
  for(const k in bd){if(!ALLDOCS.some(d=>d.k===k))continue;if(((bd[k]||{}).t||0)>((o.d[k]||{}).t||0))o.d[k]=Object.assign({},bd[k])}
  return o;
}
function clean(b){const i=(b.i&&typeof b.i==='object')?Object.assign({},b.i):{};const d={};if(b.d&&typeof b.d==='object')for(const k in b.d)if(ALLDOCS.some(x=>x.k===k))d[k]=Object.assign({},b.d[k]);return{i,d}}
const sig=r=>{if(!r)return '';const d=r.d||{};return ((r.i||{}).t||0)+'|'+Object.keys(d).sort().map(k=>k+':'+(d[k].t||0)).join(',')};
let srvT=0,gT=0,busy=false,PIN='';const dirty=new Set();
try{PIN=localStorage.getItem(LSPIN)||''}catch(e){}
class PinError extends Error{}
async function api(action,payload){
  if(!API)throw new Error('noapi');
  const r=await fetch(API,{method:'POST',body:JSON.stringify(Object.assign({pin:PIN,action},payload||{}))});
  const j=await r.json();if(j.error==='pin')throw new PinError('pin');if(j.error)throw new Error(j.error);return j;
}
function rowOf(id){const p=runs().find(x=>x.id===id);if(!p)return null;const o=rowsFor([p])[0];delete o._sinkron;return o}
function absorbSrv(res){let ch=false;(res.recs||[]).forEach(x=>{const m=merge(TR[x.id],x.rec);if(sig(m)!==sig(TR[x.id])){TR[x.id]=m;ch=true}if(sig(merge(x.rec,TR[x.id]))!==sig(x.rec))dirty.add(x.id)});if(res.now>srvT)srvT=res.now;return ch}
async function pull(first){
  if(busy)return;busy=true;
  try{const res=await api('since',{since:srvT});const ch=absorbSrv(res);
    if(first){const known=new Set((res.recs||[]).map(x=>x.id));for(const id in TR)if(!known.has(id))dirty.add(id)}
    mode='online';lastSync=now();if(ch){saveLocal();rerender(true)}paintMode();if(dirty.size)flushSoon()}
  catch(e){mode='lokal';paintMode();if(e instanceof PinError)gate('PIN sudah diganti. Masukkan PIN tim yang baru.')}
  busy=false;
}
function flushSoon(){clearTimeout(gT);gT=setTimeout(flush,1500)}
async function flush(){
  if(!dirty.size)return;if(busy){flushSoon();return}busy=true;
  const ids=[...dirty];dirty.clear();
  try{const res=await api('save',{list:ids.filter(id=>TR[id]).map(id=>({id,rec:TR[id],row:rowOf(id)}))});if(absorbSrv(res)){saveLocal();rerender(true)}mode='online';lastSync=now();paintMode()}
  catch(e){ids.forEach(id=>dirty.add(id));mode='lokal';paintMode();clearTimeout(gT);gT=setTimeout(flush,30000)}
  busy=false;
}
function queuePush(id){dirty.add(id);flushSoon()}
let started=false;
function startSync(){if(started)return;started=true;mode='menghubungkan';paintMode();pull(true);
  setInterval(()=>{if(document.visibilityState==='visible'){if(dirty.size)flush();else pull()}},45000);
  addEventListener('online',()=>{pull();flushSoon()});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')pull()})}
async function loadConfig(){const c=await api('config');try{localStorage.setItem(LSCFG,JSON.stringify(c))}catch(e){}applyConfig(c);return c}
function gate(msg){
  const g=document.getElementById('gate');g.hidden=false;
  g.innerHTML='<form class="card gbox" id="gform"><div class="logo" style="margin:0 auto 12px"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M5 20c0-8 5-14 14-15-1 9-7 14-14 15z"/><path d="M5 20 13 12"/></svg></div><h2>Masuk dashboard tim</h2><p class="sm mute">'+esc(msg||'Masukkan PIN tim dari koordinator. Cukup sekali di perangkat ini.')+'</p><input id="gpin" inputmode="numeric" autocomplete="off" placeholder="PIN tim" value="" aria-label="PIN tim"><button class="btn pri" style="width:100%">Masuk</button></form>';
  document.getElementById('gform').onsubmit=async ev=>{ev.preventDefault();const v=document.getElementById('gpin').value.trim();if(!v)return;PIN=v;
    const b=ev.target.querySelector('button');b.disabled=true;b.textContent='Memeriksa…';
    try{await loadConfig();try{localStorage.setItem(LSPIN,PIN)}catch(e){}g.hidden=true;route();startSync()}
    catch(e){console.error('login',e);b.disabled=false;b.textContent='Masuk';gate(e instanceof PinError?'PIN salah. Coba lagi.':'Tidak dapat terhubung. Periksa internet lalu coba lagi.')}};
  setTimeout(()=>{const i=document.getElementById('gpin');if(i)i.focus()},50);
}
async function boot(){
  paintMode();
  let cached=null;try{cached=JSON.parse(localStorage.getItem(LSCFG)||'null')}catch(e){}
  if(cached){applyConfig(cached);route()}
  if(!API){document.getElementById('view').innerHTML='<div class="card"><h2>API belum diatur</h2><p class="mute">Isi alamat Web App Apps Script di file <code>config.js</code>.</p></div>';return}
  if(!PIN){gate();return}
  try{await loadConfig();route()}
  catch(e){if(e instanceof PinError){gate('PIN sudah tidak berlaku. Masukkan PIN tim yang baru.');return}
    if(!cached){document.getElementById('view').innerHTML='<div class="card"><h2>Perlu koneksi internet</h2><p class="mute">Buka dashboard sekali saat online agar data kegiatan tersimpan di perangkat. Setelah itu dashboard bisa dipakai tanpa sinyal.</p></div>';return}}
  startSync();
}
function paintMode(){
  const el=document.getElementById('mode');const c={online:'var(--g)',menghubungkan:'var(--o)',lokal:'var(--b)'}[mode];
  const t={online:'Online · Google Sheet',menghubungkan:'Menghubungkan…',lokal:'Offline · tersimpan di perangkat'}[mode];
  el.innerHTML='<i class="dot" style="background:'+c+'"></i><span>'+t+'</span>';
  document.getElementById('who').innerHTML='<span>'+(ME?esc(ME):'Atur nama Anda')+'</span>';
}
function saveFile(name,data){
  const blob=data instanceof Blob?data:new Blob([data]);const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);toast('File diunduh: '+name);
}
let installEv=null;addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEv=e;if(view==='data')rerender()});
function toast(t){const el=document.getElementById('toast');el.textContent=t;el.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>el.hidden=true,3200)}

/* ---------- views ---------- */
let view='dashboard',F={q:'',o:'',s:'',m:'',pic:''},openId=null;
const views={dashboard,kegiatan,timeline,keuangan,dokumen,data};
function rerender(fromRemote,noPanel){
  const P=runs();const al=alerts(P);const n=al.filter(x=>x.n<0).length;
  const na=document.getElementById('navAlert');na.hidden=!n;na.textContent=n;
  const v=document.getElementById('view');
  const ae=document.activeElement;const typing=ae&&(ae.tagName==='INPUT'||ae.tagName==='TEXTAREA'||ae.tagName==='SELECT');
  if(!(fromRemote&&typing&&v.contains(ae))){const y=scrollY;v.innerHTML=views[view](P,al);if(fromRemote)scrollTo(0,y)}
  if(openId&&!noPanel&&!(fromRemote&&typing&&document.getElementById('layer').contains(ae)))panel(P);
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.dataset.v===view));
  if(view==='keuangan')drawS(P);
}
function route(){const h=location.hash.slice(1);view=views[h]?h:'dashboard';rerender();scrollTo(0,0)}

function head(crumb,title,sub,right){return '<div class="head"><div><div class="crumb">'+crumb+'</div><h1>'+title+'</h1>'+(sub?'<div class="mute" style="margin-top:6px">'+sub+'</div>':'')+'</div>'+(right||'')+'</div>'}
const badge=s=>'<span class="badge s-'+s+'">'+STAT[s]+'</span>';
const COL={selesai:'var(--g)',berjalan:'var(--o)',pelaporan:'var(--o)',persiapan:'var(--b)',belum:'var(--gr)',tunda:'var(--r)',batal:'var(--gr)'};

function dashboard(P,al){
  const tot=P.reduce((s,p)=>s+p.pg,0),real=P.reduce((s,p)=>s+(+(p.r.i||{}).real||0),0);
  const S={};P.forEach(p=>{const s=status(p);S[s]=(S[s]||0)+1;p._s=s});
  const docs=P.filter(p=>p._s!=='batal');const dp=docs.length?docs.reduce((s,p)=>s+docPct(p),0)/docs.length:0;
  const T={adm:0,pra:0,lak:0,pasca:0,selesai:0};P.forEach(p=>{if(p._s!=='batal')T[tahap(p,p._s)]++});
  const od=al.filter(a=>a.n<0).length;
  const title=(S.selesai||0)+' dari '+P.length+' pelaksanaan selesai · '+pct(real,tot).toLocaleString('id-ID')+'% anggaran terserap';
  const t0=!(S.selesai||0)&&!real?P.length+' pelaksanaan terjadwal, '+al.length+' tenggat SOP dalam 14 hari':title;
  let h=head('SMIAS Portal › Dashboard',esc(t0),'Periode AWP '+YEAR+' · '+ACTS.length+' kegiatan TNBTS · data per '+fd(TODAY));
  h+='<div class="kpis">'+
   '<div class="card kpi"><div class="l">Pelaksanaan selesai</div><div class="v" style="color:var(--g)">'+(S.selesai||0)+'<small>/ '+P.length+'</small></div><div class="bar"><i style="width:'+pct(S.selesai||0,P.length)+'%;background:var(--g)"></i></div></div>'+
   '<div class="card kpi"><div class="l">Sedang berjalan & pelaporan</div><div class="v" style="color:var(--o)">'+((S.berjalan||0)+(S.pelaporan||0))+'<small>kegiatan</small></div><div class="sm mute">'+(S.persiapan||0)+' dalam persiapan · '+(S.belum||0)+' belum mulai</div></div>'+
   '<div class="card kpi"><div class="l">Serapan anggaran</div><div class="v">'+rpS(real)+'<small>/ '+rpS(tot)+'</small></div><div class="bar"><i style="width:'+Math.min(100,pct(real,tot))+'%"></i></div></div>'+
   '<div class="card kpi"><div class="l">Kelengkapan dokumen</div><div class="v">'+Math.round(dp*100)+'<small>%</small></div><div class="sm" style="color:'+(od?'var(--r)':'var(--mute)')+'">'+(od?od+' tenggat SOP terlewat':'Tidak ada tenggat terlewat')+'</div></div></div>';
  h+='<div class="card" style="margin-bottom:16px"><div class="ch"><div><h2>Alur tahapan kegiatan</h2><div class="sm mute">Posisi setiap pelaksanaan dalam alur SOP</div></div></div><div class="pipe">'+
   [['adm','Administrasi','var(--mute)'],['pra','Pra-kegiatan','var(--b)'],['lak','Pelaksanaan','var(--o)'],['pasca','Pasca-kegiatan','var(--o)'],['selesai','Selesai','var(--g)']].map(x=>'<div><b style="color:'+x[2]+'">'+T[x[0]]+'</b><span>'+x[1]+'</span></div>').join('')+'</div></div>';
  // alerts + outputs
  const G=[];al.forEach(x=>{let g=G.find(y=>y.p.id===x.p.id);if(!g)G.push(g={p:x.p,n:x.n,items:[],due:x.d.due,est:x.d.est,fill:x.d.est===undefined});g.items.push(x.d.nm)});const top=G.slice(0,7);
  h+='<div class="two"><div class="card"><div class="ch"><div><h2>Perlu tindakan</h2><div class="sm mute">Tenggat SOP dalam 14 hari ke depan atau sudah lewat</div></div><span class="tag">'+G.length+' pelaksanaan</span></div>'+
   (top.length?top.map(x=>{const cls=x.n<0?'od':x.n<=7?'soon':'ok';const lbl=x.n<0?(x.fill?'Isi data':Math.abs(x.n)+' hr lewat'):x.n===0?'Hari ini':x.n+' hari';
     return '<button class="alert" data-open="'+esc(x.p.id)+'"><span class="d '+cls+'">'+lbl+'</span><span><b style="font-size:14px">'+esc(x.p.a.nama)+' · '+BLN[x.p.m]+'</b><br><span class="sm mute">'+esc(x.items.join(' + '))+' · tenggat '+fd(x.due)+(x.est?' (perkiraan)':'')+' · '+esc(x.p.kode)+'</span></span></button>'}).join(''):'<p class="mute">Tidak ada tenggat mendesak.</p>')+
   (G.length>7?'<a class="lnk" href="#dokumen">Lihat semua di matriks dokumen →</a>':'')+'</div>';
  h+='<div class="card"><div class="ch"><div><h2>Capaian per output</h2><div class="sm mute">Jumlah pelaksanaan & serapan anggaran</div></div><span class="tag">Kerangka LFA</span></div>'+
   '<div class="legend"><span style="--c:var(--g)">Selesai</span><span style="--c:var(--o)">Berjalan/pelaporan</span><span style="--c:var(--b)">Persiapan</span></div>'+
   Object.keys(OUT).map(o=>{const ps=P.filter(p=>p.a.output===o);const n=ps.length||1;const c=s=>ps.filter(p=>p._s===s).length;
     const pg=ps.reduce((s,p)=>s+p.pg,0),re=ps.reduce((s,p)=>s+(+(p.r.i||{}).real||0),0);
     return '<div class="orow"><div class="t"><b>'+esc(outN(o))+'</b><span class="mute" style="white-space:nowrap">'+c('selesai')+'/'+ps.length+'</span></div><div class="stk"><i style="width:'+pct(c('selesai'),n)+'%;background:var(--g)"></i><i style="width:'+pct(c('berjalan')+c('pelaporan'),n)+'%;background:var(--o)"></i><i style="width:'+pct(c('persiapan'),n)+'%;background:var(--b)"></i></div><div class="sm mute" style="margin-top:6px">'+rpS(re)+' dari '+rpS(pg)+' · '+pct(re,pg).toLocaleString('id-ID')+'%</div></div>'}).join('')+'</div></div>';
  // months
  const plan=Array(12).fill(0),rl=Array(12).fill(0);P.forEach(p=>{plan[p.m]+=p.pg;const d=pd((p.r.i||{}).mulai);rl[d&&d.getFullYear()===YEAR?d.getMonth():p.m]+=+(p.r.i||{}).real||0});
  const mx=Math.max(...plan,...rl,1);
  h+='<div class="two"><div class="card"><div class="ch"><div><h2>Rencana vs realisasi per bulan</h2><div class="sm mute">Pagu AWP '+YEAR+' dibanding realisasi yang diinput</div></div></div><div class="legend"><span style="--c:var(--bl)">Rencana AWP</span><span style="--c:var(--b)">Realisasi</span></div>'+
   '<div class="months">'+plan.map((v,i)=>'<div class="m" title="'+BLN[i]+': rencana '+rp(v)+' · realisasi '+rp(rl[i])+'"><i style="height:'+pct(v,mx)+'%;background:var(--bl)"></i><i style="height:'+pct(rl[i],mx)+'%;background:var(--b)"></i></div>').join('')+'</div><div class="mlab">'+BLN.map(b=>'<span>'+b+'</span>').join('')+'</div>'+
   '<div class="sm mute" style="margin-top:10px">Puncak rencana: '+BLN[plan.indexOf(Math.max(...plan))]+' ('+rpS(Math.max(...plan))+')</div></div>';
  const q=[['Triwulan I '+YEAR,new Date(YEAR-1,11,31)],['Triwulan II',new Date(YEAR,2,31)],['Triwulan III',new Date(YEAR,5,30)],['Triwulan IV',new Date(YEAR,8,30)]];
  h+='<div class="card"><div class="ch"><div><h2>Pengingat SOP</h2><div class="sm mute">SOP Proyek SMIAS, Agustus 2026</div></div></div><ul class="sop">'+
   '<li>KAK + RAB diajukan ke PMU & FO paling lambat <b>2 minggu</b> sebelum kegiatan, lalu disetujui NPC.</li><li>Uang muka diajukan ke FO paling lambat <b>10 hari kerja</b> sebelum kegiatan.</li><li>SPJ keuangan ke FO paling lambat <b>7 hari kerja</b>, laporan kegiatan <b>14 hari kerja</b> setelah kegiatan.</li><li>Pertanggungjawaban uang muka lewat <b>15 hari kerja</b> dapat berujung teguran NPD.</li></ul>'+
   '<h3 style="margin:14px 0 6px">Rencana kerja triwulan + KAK triwulan</h3>'+q.map(x=>{const n=diff(x[1],TODAY);return '<div class="dl"><div class="row"><span>'+x[0]+'</span><b class="'+(n<0?'mute':n<=14?'od':'')+'" style="padding:2px 6px;border-radius:6px">'+fd(x[1])+(n>=0&&n<=60?' · '+n+' hari':'')+'</b></div></div>'}).join('')+'</div></div>';
  return h;
}

function filtered(P){
  const q=F.q.toLowerCase();
  return P.filter(p=>(!F.o||p.a.output===F.o)&&(!F.m||p.m===+F.m)&&(!F.pic||p.a.pic.includes(F.pic))&&(!F.s||status(p)===F.s)&&(!q||(p.kode+' '+p.a.nama+' '+p.a.lokasi+' '+p.a.pic).toLowerCase().includes(q)));
}
function filters(){
  return '<div class="flt"><input type="search" id="fq" placeholder="Cari kode, nama, lokasi, PIC…" value="'+esc(F.q)+'" aria-label="Cari">'+
  '<select id="fo" aria-label="Output"><option value="">Semua output</option>'+Object.keys(OUT).map(o=>'<option value="'+o+'"'+(F.o===o?' selected':'')+'>'+esc(outN(o).split(' · ')[0])+'</option>').join('')+'</select>'+
  '<select id="fs" aria-label="Status"><option value="">Semua status</option>'+Object.keys(STAT).map(s=>'<option value="'+s+'"'+(F.s===s?' selected':'')+'>'+STAT[s]+'</option>').join('')+'</select>'+
  '<select id="fm" aria-label="Bulan"><option value="">Semua bulan</option>'+BLN.map((b,i)=>'<option value="'+i+'"'+(F.m===String(i)?' selected':'')+'>'+b+' '+YEAR+'</option>').join('')+'</select>'+
  '<select id="fp" aria-label="PIC"><option value="">Semua PIC</option>'+PICS.map(p=>'<option'+(F.pic===p?' selected':'')+'>'+p+'</option>').join('')+'</select></div>';
}
function kegiatan(P){
  const fp=filtered(P);const ids=new Set(fp.map(p=>p.id));const al=new Set(alerts(P).filter(a=>a.n<0).map(a=>a.p.id));
  let h=head('SMIAS Portal › Kegiatan','Daftar kegiatan AWP '+YEAR,ACTS.length+' kegiatan · '+P.length+' pelaksanaan terjadwal. Ketuk satu pelaksanaan untuk mengisi checklist.');
  h+=filters();
  const list=ACTS.filter(a=>P.some(p=>p.kode===a.kode&&ids.has(p.id)));
  if(!list.length)h+='<div class="card mute">Tidak ada kegiatan yang cocok dengan filter.</div>';
  h+=list.map(a=>{const ps=P.filter(p=>p.kode===a.kode).sort((x,y)=>x.m-y.m);const re=ps.reduce((s,p)=>s+(+(p.r.i||{}).real||0),0);const sel=ps.filter(p=>status(p)==='selesai').length;
    return '<div class="card act"><div class="top"><div><span class="code">'+esc(a.kode)+'</span> <span class="sm mute">'+esc(outN(a.output).split(' · ')[0])+'</span><h3>'+esc(a.nama)+'</h3><div class="meta"><span>PIC: '+esc(a.pic||'—')+'</span><span>'+esc(a.lokasi||'Lokasi belum ditentukan')+'</span></div></div>'+
    '<div class="money"><b>'+rpS(a.pagu)+'</b>realisasi '+rpS(re)+' · '+sel+'/'+ps.length+' selesai<div style="display:flex;gap:6px;justify-content:flex-end;margin-top:8px"><button class="btn sm" data-rab="'+esc(a.kode)+'">RAB</button><button class="btn sm" data-add="'+esc(a.kode)+'">+ Pelaksanaan</button></div></div></div>'+
    '<div class="runs">'+ps.filter(p=>ids.has(p.id)).map(p=>{const s=status(p);const t=tahap(p,s);const order=['adm','pra','lak','pasca','selesai'];const ti=order.indexOf(t);
      return '<button class="run'+(al.has(p.id)?' late':'')+'" data-open="'+esc(p.id)+'"><b>'+BLN[p.m]+' '+YEAR+(p.x?' · tambahan':' · '+p.ke+'/'+p.dari)+'</b>'+badge(s)+'<span class="st">'+['adm','pra','lak','pasca'].map((x,i)=>'<i class="'+(s==='batal'||s==='belum'?'':i<ti?'f':i===ti?(al.has(p.id)?'x':'p'):'')+'"></i>').join('')+'</span><span class="sm mute">'+rpS(p.pg)+'</span></button>'}).join('')+'</div></div>'}).join('');
  return h;
}

function timeline(P){
  let h=head('SMIAS Portal › Timeline','Jadwal pelaksanaan '+YEAR,'Warna sel mengikuti status. Ketuk sel untuk membuka checklist.');
  h+='<div class="legend">'+['selesai','berjalan','persiapan','belum','tunda'].map(s=>'<span style="--c:'+COL[s]+'">'+STAT[s]+'</span>').join('')+'</div>';
  h+=filters();
  const fp=filtered(P);const ids=new Set(fp.map(p=>p.id));const cm=TODAY.getFullYear()===YEAR?TODAY.getMonth():-1;
  h+='<div class="card scroll" style="padding:8px"><div class="gantt"><div class="gh" style="justify-content:flex-start">Kegiatan</div>'+BLN.map((b,i)=>'<div class="gh"'+(i===cm?' style="color:var(--g)"':'')+'>'+b+'</div>').join('');
  for(const a of ACTS){const ps=P.filter(p=>p.kode===a.kode&&ids.has(p.id));if(!ps.length)continue;
    h+='<div><span class="gn"><span class="code">'+esc(a.kode)+'</span><br>'+esc(a.nama.length>70?a.nama.slice(0,68)+'…':a.nama)+'</span></div>';
    for(let m=0;m<12;m++){const here=ps.filter(p=>p.m===m);h+='<div class="gc"'+(m===cm?' style="background:var(--gs)"':'')+'>'+here.map(p=>{const s=status(p);return '<button data-open="'+esc(p.id)+'" title="'+esc(a.nama)+' · '+BLN[m]+' · '+STAT[s]+'" style="background:'+COL[s]+';color:'+(s==='belum'||s==='batal'?'var(--ink)':'#fff')+'">'+(s==='selesai'?'✓':s==='belum'?'':'•')+'</button>'}).join('')+'</div>'}}
  return h+'</div></div>';
}

function keuangan(P){
  const tot=P.reduce((s,p)=>s+p.pg,0),real=P.reduce((s,p)=>s+(+(p.r.i||{}).real||0),0),um=P.reduce((s,p)=>s+(+(p.r.i||{}).um||0),0);
  let h=head('SMIAS Portal › Keuangan','Pagu '+rpS(tot)+', realisasi '+rpS(real),'RAB AWP '+YEAR+' dibanding realisasi yang diinput per pelaksanaan');
  h+='<div class="kpis"><div class="card kpi"><div class="l">Pagu AWP '+YEAR+'</div><div class="v">'+rpS(tot)+'</div><div class="sm mute">'+ACTS.length+' kegiatan</div></div>'+
   '<div class="card kpi"><div class="l">Realisasi</div><div class="v" style="color:var(--b)">'+rpS(real)+'</div><div class="bar"><i style="width:'+Math.min(100,pct(real,tot))+'%"></i></div></div>'+
   '<div class="card kpi"><div class="l">Uang muka diterima</div><div class="v">'+rpS(um)+'</div><div class="sm mute">Sisa belum di-SPJ-kan: '+rpS(Math.max(0,um-real))+'</div></div>'+
   '<div class="card kpi"><div class="l">Sisa pagu</div><div class="v" style="color:var(--g)">'+rpS(tot-real)+'</div><div class="sm mute">'+(100-pct(real,tot)).toLocaleString('id-ID')+'% belum terserap</div></div></div>';
  h+='<div class="two"><div class="card"><div class="ch"><div><h2>Kurva S kumulatif</h2><div class="sm mute">Rencana pagu vs realisasi, akumulasi per bulan</div></div></div><div class="legend"><span style="--c:var(--bl)">Rencana</span><span style="--c:var(--b)">Realisasi</span></div><svg id="scurve" width="100%" height="220" role="img" aria-label="Kurva S anggaran"></svg></div>';
  const ak={},akn={};ACTS.forEach(a=>a.rab.forEach(r=>{if(r.akun){const c=r.akun.slice(0,6);ak[c]=(ak[c]||0)+r.tot;if(!akn[c]||r.akun.length<akn[c].length)akn[c]=r.akun}}));const aks=Object.entries(ak).sort((a,b)=>b[1]-a[1]);const am=aks[0]?aks[0][1]:1;
  h+='<div class="card"><div class="ch"><div><h2>Komposisi akun belanja</h2><div class="sm mute">Total RAB '+YEAR+' per akun</div></div></div>'+aks.map(([k,v])=>'<div style="margin:8px 0"><div class="t" style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><span>'+esc(akn[k])+'</span><b style="white-space:nowrap">'+rpS(v)+'</b></div><div class="bar"><i style="width:'+pct(v,am)+'%;background:var(--g)"></i></div></div>').join('')+'</div></div>';
  h+='<div class="card"><div class="ch"><h2>Rincian per kegiatan</h2></div><div class="scroll"><table class="stack"><thead><tr><th>Kode</th><th>Kegiatan</th><th class="r">Pagu</th><th class="r">Realisasi</th><th class="r">Serapan</th><th class="r">Sisa</th></tr></thead><tbody>'+
   ACTS.map(a=>{const ps=P.filter(p=>p.kode===a.kode);const pg=ps.reduce((s,p)=>s+p.pg,0),re=ps.reduce((s,p)=>s+(+(p.r.i||{}).real||0),0);const pc=pct(re,pg);
    return '<tr><td><span class="code">'+esc(a.kode)+'</span></td><td>'+esc(a.nama)+'</td><td class="r">'+rp(pg)+'</td><td class="r">'+rp(re)+'</td><td class="r" style="color:'+(pc>100?'var(--r)':'inherit')+'">'+pc.toLocaleString('id-ID')+'%</td><td class="r">'+rp(pg-re)+'</td></tr>'}).join('')+
   '<tr><td></td><td><b>Total</b></td><td class="r"><b>'+rp(tot)+'</b></td><td class="r"><b>'+rp(real)+'</b></td><td class="r"><b>'+pct(real,tot).toLocaleString('id-ID')+'%</b></td><td class="r"><b>'+rp(tot-real)+'</b></td></tr></tbody></table></div></div>';
  return h;
}
let sro=null;
function drawS(P){
  const svg=document.getElementById('scurve');if(!svg)return;
  const plan=Array(12).fill(0),rl=Array(12).fill(0);P.forEach(p=>{plan[p.m]+=p.pg;const d=pd((p.r.i||{}).mulai);rl[d&&d.getFullYear()===YEAR?d.getMonth():p.m]+=+(p.r.i||{}).real||0});
  const cp=[],cr=[];plan.reduce((s,v,i)=>(cp[i]=s+v),0);rl.reduce((s,v,i)=>(cr[i]=s+v),0);
  const draw=()=>{const W=svg.clientWidth||600,H=220,L=48,B=24,T=10;const mx=Math.max(cp[11],cr[11],1);
    const x=i=>L+(W-L-10)*i/11,y=v=>T+(H-T-B)*(1-v/mx);
    const line=(arr,c,w)=>'<polyline fill="none" stroke="'+c+'" stroke-width="'+w+'" points="'+arr.map((v,i)=>x(i)+','+y(v)).join(' ')+'"/>';
    let g='';for(let k=0;k<=4;k++){const v=mx*k/4;g+='<line x1="'+L+'" x2="'+(W-10)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="var(--line)"/><text x="'+(L-6)+'" y="'+(y(v)+4)+'" text-anchor="end" font-size="11" fill="var(--mute)">'+(v/1e9).toLocaleString('id-ID',{maximumFractionDigits:1})+' M</text>'}
    BLN.forEach((b,i)=>{if(W>420||i%2===0)g+='<text x="'+x(i)+'" y="'+(H-6)+'" text-anchor="middle" font-size="11" fill="var(--mute)">'+b+'</text>'});
    svg.innerHTML=g+line(cp,'var(--bl)',3)+line(cr,'var(--b)',3);};
  draw();if(sro)sro.disconnect();sro=new ResizeObserver(draw);sro.observe(svg);
}

function dokumen(P){
  const fp=filtered(P).sort((a,b)=>a.m-b.m||a.kode.localeCompare(b.kode));
  const cols=[['kak','KAK'],['rab','RAB'],['npc','NPC'],['um','UM'],['surat','Surat'],['hadir','Hadir'],['foto','Foto'],['spj','SPJ'],['vfo','Verif FO'],['lap','Lapor'],['clr','Clear']];
  const dlate=p=>{const o={};deadlines(p).forEach(d=>{if(!d.done&&!(d.post&&d.est)&&TODAY>d.due)o[d.k]=1});return o};
  let h=head('SMIAS Portal › Dokumen','Matriks kelengkapan dokumen','✓ lengkap · — tidak perlu · ! tenggat SOP lewat · kosong = belum. Ketuk baris untuk melengkapi.');
  h+=filters();
  h+='<div class="card scroll" style="padding:6px"><table class="mx"><thead><tr><th>Pelaksanaan</th><th>Status</th>'+cols.map(c=>'<th>'+c[1]+'</th>').join('')+'</tr></thead><tbody>'+
   fp.map(p=>{const lt=dlate(p);const s=status(p);return '<tr data-open="'+esc(p.id)+'" style="cursor:pointer"><td style="min-width:220px"><span class="code">'+esc(p.kode)+'</span> <b class="sm">'+BLN[p.m]+'</b><br><span class="sm">'+esc(p.a.nama.length>60?p.a.nama.slice(0,58)+'…':p.a.nama)+'</span></td><td>'+badge(s)+'</td>'+
     cols.map(c=>{const v=dv(p,c[0]);const late=(lt.kak&&(c[0]==='kak'||c[0]==='rab'))||lt[c[0]];return '<td>'+(v===1?'<i class="ok">✓</i>':v===2?'<i class="mute">—</i>':late?'<i class="od">!</i>':'<i style="background:var(--bg)"></i>')+'</td>'}).join('')+'</tr>'}).join('')+
   '</tbody></table></div>';
  return h;
}

function data(P){
  let h=head('SMIAS Portal › Data & Sinkron','Kerja online & offline','Isian tersimpan dulu di perangkat ini, lalu otomatis terkirim ke Google Sheet tim saat ada internet.');
  const n=Object.keys(TR).length;
  h+='<div class="two"><div class="card"><h2>Identitas Anda</h2><p class="sm mute">Nama dicatat di setiap perubahan, agar tim tahu siapa yang memperbarui.</p><div class="fld">Nama & jabatan<input id="me" value="'+esc(ME)+'" placeholder="mis. Alif — FPO TNBTS"></div>'+
   '<h2 style="margin-top:20px">Status</h2><div class="dl" style="margin-top:8px"><div class="row">Koneksi<b>'+({online:'Online · Google Sheet',menghubungkan:'Menghubungkan',lokal:'Offline · perangkat ini'}[mode])+'</b></div><div class="row">Menunggu terkirim<b>'+dirty.size+' pelaksanaan</b></div><div class="row">Pelaksanaan dengan data<b>'+n+'</b></div><div class="row">Sinkron terakhir<b>'+(lastSync?new Date(lastSync).toLocaleString('id-ID'):'—')+'</b></div></div>'+
   '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn sm" data-a="sync-now">Sinkronkan sekarang</button><button class="btn sm" data-a="reload-config">Muat ulang pengaturan</button><button class="btn sm" data-a="logout">Ganti PIN</button></div></div>';
  h+='<div class="card"><h2>Pasang di HP & kerja tanpa sinyal</h2><p class="sm mute">Dashboard bisa dipasang seperti aplikasi. Setelah dibuka sekali saat online, dashboard tetap terbuka tanpa sinyal; isian akan terkirim otomatis saat online kembali.</p>'+
   '<button class="btn pri" data-a="offline-copy">'+(installEv?'Pasang sebagai aplikasi':'Cara memasang')+'</button>'+
   '<ol class="sop" style="margin-top:12px"><li><b>Android (Chrome/Brave):</b> menu titik tiga → <i>Tambahkan ke layar utama</i> / <i>Install app</i>.</li><li><b>iPhone (Safari):</b> tombol Bagikan → <i>Add to Home Screen</i>.</li><li><b>Laptop (Chrome/Edge/Brave):</b> ikon pasang di ujung kanan address bar.</li></ol>'+
   '<h3 style="margin-top:18px">Tukar data manual (cadangan)</h3><p class="sm mute">Untuk arsip bulanan atau jika perlu memindahkan data antar perangkat.</p>'+
   '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><button class="btn" data-a="export-json">Ekspor paket (.json)</button><button class="btn" data-a="export-xlsx">Ekspor Excel</button><label class="btn" for="imp">Impor paket / Excel</label><input id="imp" type="file" accept=".json,.xlsx" hidden></div></div></div>';
  h+='<div class="card"><h2>Reset perangkat ini</h2><p class="sm mute">Menghapus isian di perangkat ini saja. Data di Google Sheet tidak terhapus dan akan dimuat ulang saat online. Pastikan "Menunggu terkirim" = 0 sebelum reset.</p><button class="btn" data-a="reset" style="color:var(--r)">Hapus data lokal</button></div>';
  return h;
}

/* ---------- detail panel ---------- */
function panel(P){
  P=P||runs();const p=P.find(x=>x.id===openId);const L=document.getElementById('layer');if(!p){L.innerHTML='';openId=null;return}
  const a=p.a,i=p.r.i||{},s=status(p);const keep=L.querySelector('.panel');const st=keep?keep.scrollTop:0;
  const opn=[...L.querySelectorAll('details.stg')].map(d=>d.open);
  let h='<div class="ov" data-a="close"></div><aside class="panel" role="dialog" aria-modal="true" aria-label="Detail pelaksanaan"><div class="ph"><div><span class="code">'+esc(a.kode)+'</span> '+badge(s)+'<h2>'+esc(a.nama)+'</h2><div class="sm mute">Pelaksanaan '+BLN[p.m]+' '+YEAR+(p.x?' (tambahan)':' · '+p.ke+' dari '+p.dari)+' · pagu termin '+rp(p.pg)+'</div></div><button class="x" data-a="close" aria-label="Tutup">×</button></div><div class="pb">';
  h+='<div class="card"><dl class="info"><div><dt>Output</dt><dd>'+esc(outN(a.output))+'</dd></div><div><dt>PIC & tim</dt><dd>'+esc(a.pic||'—')+'</dd></div><div><dt>Lokasi</dt><dd>'+esc(a.lokasi||'—')+'</dd></div><div><dt>Mekanisme</dt><dd>'+esc(a.mek||'—')+'</dd></div><div style="grid-column:1/-1"><dt>Target capaian</dt><dd>'+esc(a.target||'—')+'</dd></div><div><dt>Pagu kegiatan '+YEAR+'</dt><dd>'+rp(a.pagu)+'</dd></div></dl></div>';
  h+='<div class="card"><h3 style="margin-bottom:10px">Jadwal & status</h3><div class="fr"><label class="fld">Tanggal mulai<input type="date" data-f="mulai" value="'+esc(i.mulai||'')+'"></label><label class="fld">Tanggal selesai<input type="date" data-f="selesai" value="'+esc(i.selesai||'')+'"></label>'+
   '<label class="fld">Bulan rencana<select data-f="m">'+BLN.map((b,k)=>'<option value="'+k+'"'+(k===p.m?' selected':'')+'>'+b+' '+YEAR+(k===p.m0&&!p.x?' (AWP)':'')+'</option>').join('')+'</select></label>'+
   '<label class="fld">Status khusus<select data-f="st"><option value="">Otomatis</option><option value="tunda"'+(i.st==='tunda'?' selected':'')+'>Ditunda</option><option value="batal"'+(i.st==='batal'?' selected':'')+'>Dibatalkan</option></select></label>'+(p.x?'<label class="fld">Pagu termin (Rp)<input inputmode="numeric" data-f="pagu" value="'+esc(i.pagu||'')+'"></label>':'')+'</div>'+
   '<h3 style="margin:16px 0 8px">Tenggat SOP'+(i.mulai?'':' <span class="sm mute">(perkiraan dari bulan rencana)</span>')+'</h3><div class="dl">'+deadlines(p).map(d=>{const n=diff(d.due,TODAY);const c=d.done?'ok':n<0?'od':n<=5?'soon':'';return '<div class="row"><span>'+d.nm+'</span><b class="'+c+'" style="padding:2px 8px;border-radius:6px">'+(d.done?'✓ ':'')+fd(d.due)+(!d.done?(n<0?' · lewat '+(-n)+' hr':' · '+n+' hr'):'')+'</b></div>'}).join('')+'</div></div>';
  STAGES.forEach((sg,si)=>{const its=sg.items;const done=its.filter(it=>dv(p,it[0])>0).length;
    h+='<details class="stg"'+((opn.length?opn[si]:si===['adm','pra','lak','pasca','selesai'].indexOf(tahap(p,s))||(tahap(p,s)==='selesai'&&si===3))?' open':'')+'><summary><span class="num">'+(si+1)+'</span>'+sg.nm+'<span class="c">'+done+'/'+its.length+'</span></summary>'+
    its.map(it=>{const d=(p.r.d||{})[it[0]]||{};const v=d.v||0;const u=safeUrl(d.ln);
      return '<div class="it"><div class="h"><input type="checkbox" id="c_'+it[0]+'" data-d="'+it[0]+'"'+(v===1?' checked':'')+(v===2?' disabled':'')+'><label for="c_'+it[0]+'">'+it[1]+(it[2]?'<small>'+esc(it[2])+'</small>':'')+(d.by&&d.t?'<small>Diperbarui '+esc(d.by)+' · '+new Date(d.t).toLocaleDateString('id-ID')+'</small>':'')+'</label>'+(it[3]?'<button class="na'+(v===2?' on':'')+'" data-na="'+it[0]+'">Tidak perlu</button>':'')+'</div>'+
      (v===1?'<div class="more"><input type="date" data-dd="'+it[0]+'" data-k="tg" value="'+esc(d.tg||'')+'" aria-label="Tanggal"><input type="url" data-dd="'+it[0]+'" data-k="ln" value="'+esc(d.ln||'')+'" placeholder="Tautan dokumen (Google Drive, https://…)" aria-label="Tautan">'+(u?'<a class="lnk ct" href="'+esc(u)+'" target="_blank" rel="noopener">Buka dokumen ↗</a>':'')+'<input class="ct" data-dd="'+it[0]+'" data-k="ct" value="'+esc(d.ct||'')+'" placeholder="Catatan / nomor surat" aria-label="Catatan"></div>':'')+'</div>'}).join('')+'</details>'});
  const sisa=(+i.um||0)-(+i.real||0);
  h+='<div class="card"><h3 style="margin-bottom:10px">Keuangan</h3><div class="fr"><label class="fld">Uang muka diterima (Rp)<input inputmode="numeric" data-f="um" value="'+esc(i.um||'')+'"></label><label class="fld">Realisasi / SPJ (Rp)<input inputmode="numeric" data-f="real" value="'+esc(i.real||'')+'"></label></div>'+
   '<div class="dl" style="margin-top:10px"><div class="row">Serapan terhadap pagu termin<b style="color:'+(+i.real>p.pg?'var(--r)':'inherit')+'">'+pct(+i.real||0,p.pg).toLocaleString('id-ID')+'%</b></div>'+(i.um?'<div class="row">Sisa uang muka '+(sisa>=0?'dikembalikan':'kurang bayar')+'<b>'+rp(Math.abs(sisa))+'</b></div>':'')+'</div></div>';
  h+='<div class="card"><h3 style="margin-bottom:10px">Hasil & substansi</h3><div class="fr"><label class="fld">Peserta laki-laki<input inputmode="numeric" data-f="l" value="'+esc(i.l||'')+'"></label><label class="fld">Peserta perempuan<input inputmode="numeric" data-f="p" value="'+esc(i.p||'')+'"></label></div>'+
   '<label class="fld" style="margin-top:10px">Capaian / nilai penting<textarea rows="3" data-f="cap" placeholder="Hasil utama, kesepakatan, data lapangan…">'+esc(i.cap||'')+'</textarea></label><label class="fld" style="margin-top:10px">Kendala / tindak lanjut<textarea rows="2" data-f="cat">'+esc(i.cat||'')+'</textarea></label>'+
   (i.t?'<p class="sm mute" style="margin:10px 0 0">Terakhir diperbarui '+esc(i.by||'')+' · '+new Date(i.t).toLocaleString('id-ID')+'</p>':'')+'</div>';
  h+='</div></aside>';
  L.innerHTML=h;const np=L.querySelector('.panel');np.scrollTop=st;
}
function rabModal(kode){
  const a=ACT[kode];const L=document.getElementById('layer');openId=null;
  let cur='';const rows=a.rab.map(r=>{if(r.sub)return '<tr><td colspan="3"><b>'+esc(r.sub)+'</b></td><td class="r"><b>'+rp(r.tot)+'</b></td></tr>';let h='';if(r.akun!==cur){cur=r.akun;h='<tr><td colspan="4" class="sm mute" style="padding-top:14px">'+esc(r.akun)+'</td></tr>'}return h+'<tr><td>'+esc(r.ur)+'</td><td class="sm mute">'+esc(r.rinc)+'</td><td class="r">'+rp(r.sat)+'</td><td class="r">'+rp(r.tot)+'</td></tr>'}).join('');
  L.innerHTML='<div class="ov" data-a="close"></div><aside class="panel" role="dialog" aria-modal="true" aria-label="RAB"><div class="ph"><div><span class="code">'+esc(a.kode)+'</span><h2>RAB · '+esc(a.nama)+'</h2><div class="sm mute">Total '+rp(a.pagu)+' · sumber AWP/B '+YEAR+'</div></div><button class="x" data-a="close" aria-label="Tutup">×</button></div><div class="pb"><div class="card scroll" style="padding:6px"><table class="stack"><thead><tr><th>Uraian</th><th>Rincian</th><th class="r">Harga satuan</th><th class="r">Jumlah</th></tr></thead><tbody>'+rows+'<tr><td colspan="3"><b>Total</b></td><td class="r"><b>'+rp(a.pagu)+'</b></td></tr></tbody></table></div>'+
   '<div class="card"><h3>Jadwal pagu per bulan</h3><div class="dl" style="margin-top:8px">'+a.bulan.map((v,k)=>v?'<div class="row">'+BLN[k]+' '+YEAR+'<b>'+rp(v)+'</b></div>':'').join('')+'</div></div></div></aside>';
}
function confirmBox(msg,ok){const L=document.getElementById('layer');L.innerHTML='<div class="ov" data-a="close"></div><div class="card" role="alertdialog" style="position:fixed;z-index:42;left:50%;top:30%;transform:translateX(-50%);width:min(420px,92vw)"><p style="margin-top:0">'+esc(msg)+'</p><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" data-a="close">Batal</button><button class="btn pri" id="okb" style="background:var(--r);border-color:var(--r)">Ya, hapus</button></div></div>';document.getElementById('okb').onclick=()=>{L.innerHTML='';ok()}}

/* ---------- export / import ---------- */
function rowsFor(P){
  return P.sort((a,b)=>a.kode.localeCompare(b.kode)||a.m-b.m).map(p=>{const i=p.r.i||{};const o={'Kode':p.kode,'Kegiatan':p.a.nama,'Output':outN(p.a.output),'PIC':p.a.pic,'Bulan rencana':BLN[p.m]+' '+YEAR,'Pagu termin (Rp)':p.pg,'Status':STAT[status(p)],'Tanggal mulai':i.mulai||'','Tanggal selesai':i.selesai||''};
    ALLDOCS.forEach(d=>{const x=(p.r.d||{})[d.k]||{};o[d.nm]=x.v===1?('✓ '+(x.tg||'')).trim():x.v===2?'Tidak perlu':''});
    Object.assign(o,{'Uang muka (Rp)':+i.um||0,'Realisasi (Rp)':+i.real||0,'Peserta L':+i.l||0,'Peserta P':+i.p||0,'Capaian':i.cap||'','Kendala':i.cat||'','Diperbarui oleh':i.by||'','Diperbarui':i.t?new Date(i.t).toLocaleString('id-ID'):'','_sinkron':JSON.stringify({id:p.id,r:p.r})});return o});
}
function exportXlsx(){
  if(!window.XLSX){toast('Modul Excel tidak termuat.');return}
  const P=runs();const wb=XLSX.utils.book_new();
  const sum=ACTS.map(a=>{const ps=P.filter(p=>p.kode===a.kode);const re=ps.reduce((s,p)=>s+(+(p.r.i||{}).real||0),0);return{'Kode':a.kode,'Kegiatan':a.nama,'Output':outN(a.output),'PIC':a.pic,'Lokasi':a.lokasi,['Pagu '+YEAR+' (Rp)']:a.pagu,'Realisasi (Rp)':re,'Serapan %':pct(re,a.pagu),'Pelaksanaan':ps.length,'Selesai':ps.filter(p=>status(p)==='selesai').length}});
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(sum),'Ringkasan');
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rowsFor(P)),'Pelaksanaan');
  const rab=[];ACTS.forEach(a=>a.rab.forEach(r=>rab.push({'Kode':a.kode,'Kegiatan':a.nama,'Akun':r.akun||'','Uraian':r.ur||r.sub,'Rincian':r.rinc||'','Harga satuan':r.sat||'','Jumlah (Rp)':r.tot})));
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rab),'RAB '+YEAR);
  const buf=XLSX.write(wb,{bookType:'xlsx',type:'array'});saveFile('SMIAS_TNBTS_Monitoring_AWP2027_'+ymd(new Date())+'.xlsx',new Blob([buf]));
}
function exportJson(){saveFile('SMIAS_TNBTS_paket_sinkron_'+(ME||'tim').replace(/[^A-Za-z0-9]+/g,'_')+'_'+ymd(new Date())+'.json',JSON.stringify({app:'smias-tnbts-awp2027',v:1,at:now(),by:ME,tr:TR}))}
function absorb(map){let n=0;for(const id in map){if(!/^[\d.]+_[A-Za-z0-9]+$/.test(id))continue;const m=merge(TR[id],map[id]);if(sig(m)!==sig(TR[id])){TR[id]=m;n++;queuePush(id)}}saveLocal();rerender();toast(n?n+' pelaksanaan diperbarui dari file.':'Tidak ada data baru di file ini.')}
async function importFile(f){
  try{
    if(/\.json$/i.test(f.name)){const j=JSON.parse(await f.text());if(j.app!=='smias-tnbts-awp2027'||!j.tr)throw 0;absorb(j.tr);return}
    if(!window.XLSX)throw 0;const wb=XLSX.read(await f.arrayBuffer(),{type:'array'});const ws=wb.Sheets['Pelaksanaan'];if(!ws)throw 0;
    const map={};XLSX.utils.sheet_to_json(ws).forEach(r=>{try{const j=JSON.parse(r._sinkron);map[j.id]=j.r}catch(e){}});absorb(map);
  }catch(e){toast('File tidak dikenali. Gunakan paket sinkron atau Excel dari aplikasi ini.')}
}
async function offlineCopy(){if(installEv){installEv.prompt();installEv=null;rerender()}else toast('Gunakan menu browser → "Tambahkan ke layar utama" / "Install app".')}

/* ---------- events ---------- */
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-open],[data-a],[data-rab],[data-add],[data-na],[data-go]');if(!t)return;
  if(t.dataset.open){openId=t.dataset.open;panel();return}
  if(t.dataset.rab){rabModal(t.dataset.rab);return}
  if(t.dataset.go){location.hash=t.dataset.go;return}
  if(t.dataset.add){const a=ACT[t.dataset.add];const id=a.kode+'_x'+Math.random().toString(36).slice(2,7);setInfo(id,{x:1,kode:a.kode,m:TODAY.getFullYear()===YEAR?TODAY.getMonth():0,pagu:0});openId=id;rerender();toast('Pelaksanaan tambahan dibuat — atur bulan & pagunya.');return}
  if(t.dataset.na){const k=t.dataset.na;setDoc(openId,k,{v:dv({r:rec(openId)},k)===2?0:2});rerender();return}
  const a=t.dataset.a;
  if(a==='close'){document.getElementById('layer').innerHTML='';openId=null;return}
  if(a==='export-xlsx')exportXlsx();if(a==='sync-now'){if(dirty.size)flush();else pull();toast('Menyinkronkan…')}if(a==='reload-config'){loadConfig().then(()=>{rerender();toast('Pengaturan dimuat ulang.')}).catch(()=>toast('Gagal memuat pengaturan. Periksa internet.'))}if(a==='logout'){try{localStorage.removeItem(LSPIN)}catch(x){}PIN='';gate()}if(a==='export-json')exportJson();if(a==='offline-copy')offlineCopy();
  if(a==='reset')confirmBox('Hapus semua data checklist di perangkat ini? Data online dan file yang sudah diekspor tidak terpengaruh.',()=>{TR={};srvT=0;saveLocal();rerender();pull();toast('Data lokal dihapus.')});
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.dataset.d){const k=t.dataset.d;setDoc(openId,k,t.checked?{v:1,tg:((rec(openId).d||{})[k]||{}).tg||ymd(new Date())}:{v:0});rerender();return}
  if(t.dataset.dd){let v=t.value.trim();if(t.dataset.k==='ln'&&v&&!safeUrl(v)){toast('Tautan harus diawali https://');return}setDoc(openId,t.dataset.dd,{[t.dataset.k]:v});rerender();return}
  if(t.dataset.f){let v=t.value;if(['um','real','l','p','pagu'].includes(t.dataset.f))v=v.replace(/[^\d]/g,'');if(t.dataset.f==='m')v=+v;setInfo(openId,{[t.dataset.f]:v});rerender(false,['cap','cat','l','p'].includes(t.dataset.f));return}
  if(t.id==='me'){ME=t.value.trim().slice(0,60);try{localStorage.setItem(LSME,ME)}catch(x){}paintMode();toast('Nama disimpan.');return}
  if(t.id==='imp'&&t.files[0]){importFile(t.files[0]);t.value='';return}
  if(['fo','fs','fm','fp'].includes(t.id)){F[{fo:'o',fs:'s',fm:'m',fp:'pic'}[t.id]]=t.value;rerender()}
});
document.addEventListener('input',e=>{if(e.target.id==='fq'){F.q=e.target.value;clearTimeout(F.t);F.t=setTimeout(()=>{rerender();const q=document.getElementById('fq');if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length)}},250)}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('layer').innerHTML){document.getElementById('layer').innerHTML='';openId=null}});
addEventListener('hashchange',route);
boot();
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
