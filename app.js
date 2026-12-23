{
const BLN=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
const API=(window.SMIAS_CONFIG||{}).apiUrl||'';
let IND=null,ISU=null,ACTS=[],ACT={},STAGES=[],ALLDOCS=[],OUT={},PICS=[],YEAR=2027,RULES={kak:14,um:10,spj:7,lap:14},REQ=[],LIBUR=new Set(),SET={};
const SIDS=['adm','pra','lak','pasca'];
let LOK=[];
const num=v=>{const n=Number(String(v??'').replace(/[^\d.-]/g,''));return isFinite(n)?n:0};
const yes=v=>/^(ya|y|yes|true|1)$/i.test(String(v??'').trim());
function applyConfig(c){
  SET=c.settings||{};YEAR=num(SET.tahun)||YEAR;IND=Array.isArray(c.indikator)?c.indikator:null;ISU=Array.isArray(c.isu)?c.isu:null;
  RULES={kak:num(SET.tenggat_kak_hari)||14,um:num(SET.tenggat_um_hk)||10,spj:num(SET.tenggat_spj_hk)||7,lap:num(SET.tenggat_lap_hk)||14};
  OUT={};Object.keys(SET).forEach(k=>{if(k.indexOf('output:')===0)OUT[k.slice(7)]=SET[k]});
  PICS=String(SET.pic||'').split(';').map(x=>x.trim()).filter(Boolean);
  LIBUR=new Set((c.libur||[]).map(String));
  LOK=(Array.isArray(c.lokasi)&&c.lokasi.length?c.lokasi:LOK0).map(r=>({nm:String(r.nama||''),al:String(r.alias||r.nama||'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean),lat:num(r.lat),lng:num(r.lng),j:String(r.jenis||'')})).filter(x=>x.nm&&x.lat&&x.lng);
  const rab={};(c.rab||[]).forEach(r=>{const k=String(r.kode).trim();(rab[k]=rab[k]||[]);
    if(!String(r.uraian||'').trim()&&String(r.sub_kegiatan||'').trim())rab[k].push({sub:String(r.sub_kegiatan),tot:num(r.jumlah)});
    else rab[k].push({akun:String(r.akun||''),ur:String(r.uraian||''),rinc:String(r.rincian||''),sat:num(r.harga_satuan),tot:num(r.jumlah)})});
  ACTS=(c.kegiatan||[]).map(k=>{const kode=String(k.kode).trim();const bulan=BLN.map(b=>num(k[b]));
    return{kode,nama:String(k.nama||''),output:String(k.output||kode.split('.').slice(0,2).join('.')).trim(),pic:String(k.pic||''),mek:String(k.mekanisme||''),target:String(k.target||''),lokasi:String(k.lokasi||''),bulan,pagu:bulan.reduce((a,b)=>a+b,0),rab:rab[kode]||[],kak:safeUrl(String(k.kak_url||'').trim()),kakUpd:String(k.kak_diperbarui||'').trim(),kakJudul:String(k.judul_kak||'').trim(),kakBy:String(k.kak_oleh||'').trim(),dok:parseDok(k.dok_lain)}});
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
/* Lokasi bawaan (perkiraan) bila sheet Lokasi belum ada; koreksi di sheet Lokasi. */
const LOK0=[['Ranu Pani','ranupani, ranu pani, ranunpani',-8.0164,112.9449,'desa'],['Ngadas','ngadas',-8.016,112.879,'desa'],['Ngadisari','ngadisari',-7.931,112.985,'desa'],['Cemoro Lawang (Seksi I)','cemoro lawang, cemorolawang',-7.929,112.967,'kantor'],['Wonokitri','wonokitri',-7.899,112.898,'desa'],['Kaldera Bromo','kaldera, lautan pasir',-7.947,112.942,'tapak'],['Oro-oro Ombo','oro oro ombo, oro-oro ombo, oro ombo',-8.05,112.932,'tapak'],['Ranu Darungan','darungan',-8.17,112.945,'tapak'],['Pronojiwo','pronojiwo',-8.205,112.935,'desa'],['Kantor Balai Besar TNBTS','balai besar tnbts, kantor balai',-7.9356,112.6512,'kantor'],['Malang','malang',-7.9797,112.6304,'kabupaten'],['Lumajang','lumajang',-8.1335,113.224,'kabupaten'],['Probolinggo','probolinggo',-7.7543,113.2159,'kabupaten'],['Pasuruan','pasuruan',-7.6453,112.9075,'kabupaten']].map(r=>({nama:r[0],alias:r[1],lat:r[2],lng:r[3],jenis:r[4]}));
/* Cocokkan teks lokasi ke titik: titik tapak/desa diutamakan; kabupaten hanya bila tak ada yang lebih spesifik. */
function lokOf(txt){const t=String(txt||'').toLowerCase();const hit=LOK.filter(l=>l.al.some(a=>a&&t.includes(a)));
  const spec=hit.filter(l=>l.j!=='kabupaten');return spec.length?spec:hit}
const QN=['Q1','Q2','Q3','Q4'],qOf=m=>Math.floor((+m||0)/3),qLbl=q=>QN[q]+' · '+BLN[q*3]+'–'+BLN[q*3+2]+' '+YEAR;
let TG={};const isOpen=(k,d)=>k in TG?TG[k]:d;
const MOB=()=>matchMedia('(max-width:700px)').matches;
const F0=()=>({q:'',o:'',s:'',m:'',pic:'',qt:''});
let VD=0;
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
/* Dokumen pendukung per kegiatan: kolom Kegiatan 'dok_lain', satu baris per dokumen "Nama | https://..." */
function parseDok(s){return String(s||'').split(/\r?\n/).map(l=>{const i=l.lastIndexOf('|');const nm=(i<0?'Dokumen':l.slice(0,i)).trim(),u=(i<0?l:l.slice(i+1)).trim();return{nm:nm||'Dokumen',u:/^https:\/\//i.test(u)?u:''}}).filter(d=>d.u)}
const dokMenu=a=>(a.dok||[]).length?'<details class="dokm"><summary class="btn sm">Dokumen ('+a.dok.length+')</summary><div class="dokpop">'+a.dok.map(d=>'<a href="'+esc(d.u)+'" target="_blank" rel="noopener">'+esc(d.nm)+' ↗</a>').join('')+'</div></details>':'';
const dokBtns=a=>(a.dok||[]).map(d=>'<a class="btn sm" href="'+esc(d.u)+'" target="_blank" rel="noopener">'+esc(d.nm)+' ↗</a>').join('');

/* ---------- state ---------- */
let TR={},ME='',lastSync=0,mode='lokal';
try{const s=JSON.parse(localStorage.getItem(LS)||'{}');TR=s.tr||{};lastSync=s.ls||0}catch(e){}
try{ME=localStorage.getItem(LSME)||''}catch(e){}
let saveT=0;
const saveLocal=()=>{clearTimeout(saveT);saveT=setTimeout(()=>{try{localStorage.setItem(LS,JSON.stringify({v:1,tr:TR,ls:lastSync}))}catch(e){}},250)};

function runs(){
  const out=[];
  for(const a of ACTS){const ms=a.bulan.map((v,i)=>v>0?i:-1).filter(i=>i>=0);ms.forEach((m,k)=>out.push({id:a.kode+'_'+pad(m+1),kode:a.kode,m0:m,pagu:a.bulan[m],ke:k+1,dari:ms.length}))}
  for(const id in TR){const r=TR[id];if(r.i&&r.i.x&&!r.i.del&&ACT[r.i.kode]&&!out.some(o=>o.id===id))out.push({id,kode:r.i.kode,m0:+r.i.m||0,pagu:+r.i.pagu||0,ke:'+',dari:'',x:1})}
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
function setDoc(id,k,patch){const r=rec(id);if(k==='kak'&&patch.v===1&&!((r.d||{}).kak||{}).ln){const a=ACT[(r.i&&r.i.kode)||id.split('_')[0]];if(a&&a.kak)patch=Object.assign({ln:a.kak},patch)}r.d=r.d||{};r.d[k]=Object.assign({},r.d[k],patch,{t:now(),by:ME||'Tanpa nama'});touch(id)}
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
  const j=await r.json();if(j.error==='pin')throw new PinError('pin');if(j.error){const e=new Error(j.message||j.error);e.code=j.error;throw e}return j;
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
let view='dashboard',F=F0(),openId=null;
const views={dashboard,tugas,kegiatan,timeline,kalender,peta,rekap,indikator,isu,keuangan,dokumen,data};
function drill(spec){
  F=F0();let go='kegiatan';
  String(spec).split(';').forEach(kv=>{const i=kv.indexOf('=');const k=kv.slice(0,i),v=decodeURIComponent(kv.slice(i+1));if(k==='go')go=v;else if(k==='mk'){TG['mk'+v]=true;MAKK=''}else if(k in F)F[k]=v});
  closeLayer(true);
  if(location.hash==='#'+go)rerender();else location.hash=go;
  if(go==='keuangan'&&/mk=/.test(spec))setTimeout(()=>{const el=document.querySelector('table.mak');if(el)el.scrollIntoView({behavior:'smooth',block:'start'})},80);
}
function closeLayer(skip){document.getElementById('layer').innerHTML='';openId=null;if(VD&&!skip){VD=0;rerender(false,true)}VD=0}
const fActive=()=>['q','o','s','m','pic','qt'].filter(k=>F[k]!=='').length;
function rerender(fromRemote,noPanel){
  const P=runs();const al=alerts(P);const n=al.filter(x=>x.n<0).length;
  const na=document.getElementById('navAlert');na.hidden=!n;na.textContent=n;const ni=document.getElementById('navIsu');if(ni){const k=ISU?isuAll().filter(x=>x.prio==='Tinggi'&&x.status!=='Selesai').length:0;ni.hidden=!k;ni.textContent=k}
  const v=document.getElementById('view');
  const ae=document.activeElement;const typing=ae&&(ae.tagName==='INPUT'||ae.tagName==='TEXTAREA'||ae.tagName==='SELECT');
  if(!(fromRemote&&typing&&v.contains(ae))){const y=scrollY;v.innerHTML=views[view](P,al);if(fromRemote)scrollTo(0,y)}
  if(openId&&!noPanel&&!(fromRemote&&typing&&document.getElementById('layer').contains(ae)))panel(P);
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.dataset.v===view));
  if(view==='keuangan')drawS(P);
  if(!document.getElementById('totop')){const b=document.createElement('button');b.id='totop';b.className='totop noprint';b.dataset.a='top';b.hidden=true;b.setAttribute('aria-label','Kembali ke atas');b.textContent='↑';document.body.appendChild(b)}
}
function route(){let h=location.hash.slice(1);if(h.indexOf('p=')===0){const id=decodeURIComponent(h.slice(2));history.replaceState(null,'','#tugas');h='tugas';view='tugas';rerender();scrollTo(0,0);if(runs().some(x=>x.id===id)){openId=id;panel()}return}
  view=views[h]?h:'dashboard';rerender();scrollTo(0,0)}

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
   '<div class="card kpi click" data-fl="s=selesai;go=kegiatan" title="Lihat pelaksanaan selesai"><div class="l">Pelaksanaan selesai</div><div class="v" style="color:var(--g)">'+(S.selesai||0)+'<small>/ '+P.length+'</small></div><div class="bar"><i style="width:'+pct(S.selesai||0,P.length)+'%;background:var(--g)"></i></div></div>'+
   '<div class="card kpi click" data-fl="s=berjalan;go=kegiatan" title="Lihat pelaksanaan berjalan"><div class="l">Sedang berjalan & pelaporan</div><div class="v" style="color:var(--o)">'+((S.berjalan||0)+(S.pelaporan||0))+'<small>kegiatan</small></div><div class="sm mute">'+(S.persiapan||0)+' dalam persiapan · '+(S.belum||0)+' belum mulai</div></div>'+
   '<div class="card kpi click" data-fl="go=keuangan" title="Buka Keuangan"><div class="l">Serapan anggaran</div><div class="v">'+rpS(real)+'<small>/ '+rpS(tot)+'</small></div><div class="bar"><i style="width:'+Math.min(100,pct(real,tot))+'%"></i></div></div>'+
   '<div class="card kpi click" data-fl="go=dokumen" title="Buka matriks dokumen"><div class="l">Kelengkapan dokumen</div><div class="v">'+Math.round(dp*100)+'<small>%</small></div><div class="sm" style="color:'+(od?'var(--r)':'var(--mute)')+'">'+(od?od+' tenggat SOP terlewat':'Tidak ada tenggat terlewat')+'</div></div></div>';
  h+='<div class="card" style="margin-bottom:16px"><div class="ch"><div><h2>Alur tahapan kegiatan</h2><div class="sm mute">Posisi setiap pelaksanaan dalam alur SOP</div></div></div><div class="pipe">'+
   [['adm','Administrasi','var(--mute)'],['pra','Pra-kegiatan','var(--b)'],['lak','Pelaksanaan','var(--o)'],['pasca','Pasca-kegiatan','var(--o)'],['selesai','Selesai','var(--g)']].map(x=>'<div><b style="color:'+x[2]+'">'+T[x[0]]+'</b><span>'+x[1]+'</span></div>').join('')+'</div></div>';
  h+=budgetSection(P)+frameworkSection(P);
  // alerts + outputs
  const G=[];al.forEach(x=>{let g=G.find(y=>y.p.id===x.p.id);if(!g)G.push(g={p:x.p,n:x.n,items:[],due:x.d.due,est:x.d.est,fill:x.d.est===undefined});g.items.push(x.d.nm)});const top=G.slice(0,7);
  h+='<div class="two"><div class="card"><div class="ch"><div><h2>Perlu tindakan</h2><div class="sm mute">Tenggat SOP dalam 14 hari ke depan atau sudah lewat</div></div><span class="tag">'+G.length+' pelaksanaan</span></div>'+
   (top.length?top.map(x=>{const cls=x.n<0?'od':x.n<=7?'soon':'ok';const lbl=x.n<0?(x.fill?'Isi data':Math.abs(x.n)+' hr lewat'):x.n===0?'Hari ini':x.n+' hari';
     return '<button class="alert" data-open="'+esc(x.p.id)+'"><span class="d '+cls+'">'+lbl+'</span><span><b style="font-size:14px">'+esc(x.p.a.nama)+' · '+BLN[x.p.m]+'</b><br><span class="sm mute">'+esc(x.items.join(' + '))+' · tenggat '+fd(x.due)+(x.est?' (perkiraan)':'')+' · '+esc(x.p.kode)+'</span></span></button>'}).join(''):'<p class="mute">Tidak ada tenggat mendesak.</p>')+
   '<a class="lnk" href="#tugas">Buka Tugas saya →</a></div>';
  h+='<div class="card"><div class="ch"><div><h2>Capaian per output</h2><div class="sm mute">Jumlah pelaksanaan & serapan anggaran</div></div><span class="tag">Kerangka LFA</span></div>'+
   '<div class="legend"><span style="--c:var(--g)">Selesai</span><span style="--c:var(--o)">Berjalan/pelaporan</span><span style="--c:var(--b)">Persiapan</span></div>'+
   Object.keys(OUT).map(o=>{const ps=P.filter(p=>p.a.output===o);const n=ps.length||1;const c=s=>ps.filter(p=>p._s===s).length;
     const pg=ps.reduce((s,p)=>s+p.pg,0),re=ps.reduce((s,p)=>s+(+(p.r.i||{}).real||0),0);
     return '<div class="orow click" data-fl="o='+encodeURIComponent(o)+';go=kegiatan" title="Lihat kegiatan output ini"><div class="t"><b>'+esc(outN(o))+'</b><span class="mute" style="white-space:nowrap">'+c('selesai')+'/'+ps.length+'</span></div><div class="stk"><i style="width:'+pct(c('selesai'),n)+'%;background:var(--g)"></i><i style="width:'+pct(c('berjalan')+c('pelaporan'),n)+'%;background:var(--o)"></i><i style="width:'+pct(c('persiapan'),n)+'%;background:var(--b)"></i></div><div class="sm mute" style="margin-top:6px">'+rpS(re)+' dari '+rpS(pg)+' · '+pct(re,pg).toLocaleString('id-ID')+'%</div></div>'}).join('')+'</div></div>';
  // months
  const plan=Array(12).fill(0),rl=Array(12).fill(0);P.forEach(p=>{plan[p.m]+=p.pg;const d=pd((p.r.i||{}).mulai);rl[d&&d.getFullYear()===YEAR?d.getMonth():p.m]+=+(p.r.i||{}).real||0});
  const mx=Math.max(...plan,...rl,1);
  h+='<div class="two"><div class="card"><div class="ch"><div><h2>Rencana vs realisasi per bulan</h2><div class="sm mute">Pagu AWP '+YEAR+' dibanding realisasi yang diinput</div></div></div><div class="legend"><span style="--c:var(--bl)">Rencana AWP</span><span style="--c:var(--b)">Realisasi</span></div>'+
   '<div class="months">'+plan.map((v,i)=>'<button class="m" data-fl="m='+i+';go=kegiatan" title="'+BLN[i]+': rencana '+rp(v)+' · realisasi '+rp(rl[i])+' — ketuk untuk melihat kegiatan bulan ini"><i style="height:'+pct(v,mx)+'%;background:var(--bl)"></i><i style="height:'+pct(rl[i],mx)+'%;background:var(--b)"></i><span class="tip">'+BLN[i]+'<b>'+rpS(v)+'</b></span></button>').join('')+'</div><div class="mlab">'+BLN.map(b=>'<span>'+b+'</span>').join('')+'</div><div class="sm mute" style="margin-top:6px">Ketuk batang bulan untuk melihat kegiatannya.</div>'+
   '<div class="sm mute" style="margin-top:10px">Puncak rencana: '+BLN[plan.indexOf(Math.max(...plan))]+' ('+rpS(Math.max(...plan))+')</div></div>';
  const q=[['Triwulan I '+YEAR,new Date(YEAR-1,11,31)],['Triwulan II',new Date(YEAR,2,31)],['Triwulan III',new Date(YEAR,5,30)],['Triwulan IV',new Date(YEAR,8,30)]];
  h+='<div class="card"><div class="ch"><div><h2>Pengingat SOP</h2><div class="sm mute">SOP Proyek SMIAS, Agustus 2026</div></div></div><ul class="sop">'+
   '<li>KAK + RAB diajukan ke PMU & FO paling lambat <b>2 minggu</b> sebelum kegiatan, lalu disetujui NPC.</li><li>Uang muka diajukan ke FO paling lambat <b>10 hari kerja</b> sebelum kegiatan.</li><li>SPJ keuangan ke FO paling lambat <b>7 hari kerja</b>, laporan kegiatan <b>14 hari kerja</b> setelah kegiatan.</li><li>Pertanggungjawaban uang muka lewat <b>15 hari kerja</b> dapat berujung teguran NPD.</li></ul>'+
   '<h3 style="margin:14px 0 6px">Rencana kerja triwulan + KAK triwulan</h3>'+q.map(x=>{const n=diff(x[1],TODAY);return '<div class="dl"><div class="row"><span>'+x[0]+'</span><b class="'+(n<0?'mute':n<=14?'od':'')+'" style="padding:2px 6px;border-radius:6px">'+fd(x[1])+(n>=0&&n<=60?' · '+n+' hari':'')+'</b></div></div>'}).join('')+'</div></div>';
  return h;
}

function filtered(P){
  const q=F.q.toLowerCase();
  return P.filter(p=>(!F.o||p.a.output===F.o)&&(!F.m||p.m===+F.m)&&(!F.qt||qOf(p.m)===+F.qt)&&(!F.pic||p.a.pic.includes(F.pic))&&(!F.s||status(p)===F.s)&&(!q||(p.kode+' '+p.a.nama+' '+p.a.lokasi+' '+p.a.pic+' '+p.a.mek).toLowerCase().includes(q)));
}
function filters(){
  const n=fActive();const rs=n?'<button class="btn sm" data-a="reset-f">Reset filter ('+n+')</button>':'';
  const sel=
  '<select id="fo" aria-label="Output"><option value="">Semua output</option>'+Object.keys(OUT).map(o=>'<option value="'+o+'"'+(F.o===o?' selected':'')+'>'+esc(outN(o).split(' · ')[0])+'</option>').join('')+'</select>'+
  '<select id="fs" aria-label="Status"><option value="">Semua status</option>'+Object.keys(STAT).map(s=>'<option value="'+s+'"'+(F.s===s?' selected':'')+'>'+STAT[s]+'</option>').join('')+'</select>'+
  '<select id="fqt" aria-label="Kuartal"><option value="">Semua kuartal</option>'+QN.map((q,i)=>'<option value="'+i+'"'+(F.qt===String(i)?' selected':'')+'>'+qLbl(i)+'</option>').join('')+'</select>'+
  '<select id="fm" aria-label="Bulan"><option value="">Semua bulan</option>'+BLN.map((b,i)=>'<option value="'+i+'"'+(F.m===String(i)?' selected':'')+'>'+b+' '+YEAR+'</option>').join('')+'</select>'+
  '<select id="fp" aria-label="PIC"><option value="">Semua PIC</option>'+PICS.map(p=>'<option'+(F.pic===p?' selected':'')+'>'+p+'</option>').join('')+'</select>';
  const srch='<input type="search" id="fq" placeholder="Cari kode, nama, lokasi, PIC…" value="'+esc(F.q)+'" aria-label="Cari">';
  if(MOB())return '<div class="flt">'+srch+rs+'</div><details class="fdet" data-tg="fdet"'+(isOpen('fdet',n>(F.q?1:0))?' open':'')+'><summary>Filter lainnya'+(n-(F.q?1:0)?' · '+(n-(F.q?1:0))+' aktif':'')+'</summary><div class="flt">'+sel+'</div></details>';
  return '<div class="flt">'+srch+sel+rs+'</div>';
}
function kegiatan(P){
  const fp=filtered(P);const ids=new Set(fp.map(p=>p.id));const al=new Set(alerts(P).filter(a=>a.n<0).map(a=>a.p.id));
  let h=head('SMIAS Portal › Kegiatan','Daftar kegiatan AWP '+YEAR,ACTS.length+' kegiatan · '+P.length+' pelaksanaan terjadwal, dikelompokkan per kuartal. Ketuk satu pelaksanaan untuk mengisi checklist.','<button class="btn noprint" data-a="bulk-kak">Unggah KAK massal</button>');
  h+='<div class="kpis qk">'+[0,1,2,3].map(q=>{const ps=P.filter(p=>qOf(p.m)===q);const pg=ps.reduce((s,p)=>s+p.pg,0),re=ps.reduce((s,p)=>s+(+(p.r.i||{}).real||0),0);const sel=ps.filter(p=>status(p)==='selesai').length;const nk=new Set(ps.map(p=>p.kode)).size;
    return '<button class="card kpi qcard'+(F.qt===String(q)?' on':'')+'" data-qt="'+q+'" aria-pressed="'+(F.qt===String(q))+'"><div class="l"><b>'+QN[q]+'</b> · '+BLN[q*3]+'–'+BLN[q*3+2]+'</div><div class="v">'+rpS(pg)+'</div><div class="sm mute">'+nk+' kegiatan · '+ps.length+' pelaksanaan · '+sel+' selesai</div><div class="bar" title="Serapan '+pct(re,pg).toLocaleString('id-ID')+'%"><i style="width:'+Math.min(100,pct(re,pg))+'%"></i></div></button>'}).join('')+'</div>';
  h+=filters();
  const qs=F.qt!==''?[+F.qt]:[0,1,2,3];let any=0;
  for(const q of qs){
    const qp=fp.filter(p=>qOf(p.m)===q);if(!qp.length)continue;any=1;
    const list=ACTS.filter(a=>qp.some(p=>p.kode===a.kode));const qpg=qp.reduce((s,p)=>s+p.pg,0);
    const cq=TODAY.getFullYear()===YEAR?qOf(TODAY.getMonth()):0;h+='<details class="tg qg" data-tg="q'+q+'"'+(isOpen('q'+q,F.qt!==''||!MOB()||q===cq)?' open':'')+'><summary><h2 style="margin:0">'+qLbl(q)+'</h2><span class="tag">'+list.length+' kegiatan · '+qp.length+' pelaksanaan · '+rpS(qpg)+'</span></summary>';
    h+=list.map(a=>{const ps=qp.filter(p=>p.kode===a.kode).sort((x,y)=>x.m-y.m);const pg=ps.reduce((s,p)=>s+p.pg,0),re=ps.reduce((s,p)=>s+(+(p.r.i||{}).real||0),0);const sel=ps.filter(p=>status(p)==='selesai').length;const all=P.filter(p=>p.kode===a.kode).length;
      return '<div class="card act"><div class="top"><div><span class="code">'+esc(a.kode)+'</span> <span class="sm mute">'+esc(outN(a.output).split(' · ')[0])+'</span><h3>'+esc(a.nama)+'</h3><div class="meta"><span>PIC: '+esc(a.pic||'—')+'</span><span>'+esc(a.lokasi||'Lokasi belum ditentukan')+'</span></div></div>'+
      '<div class="money"><b>'+rpS(pg)+'</b>'+(pg!==a.pagu||all!==ps.length?'<span class="sm">di '+QN[q]+' · setahun '+rpS(a.pagu)+'</span><br>':'')+'realisasi '+rpS(re)+' · '+sel+'/'+ps.length+' selesai<div style="display:flex;gap:6px;justify-content:flex-end;margin-top:8px;flex-wrap:wrap">'+(a.kak?'<a class="btn sm" href="'+esc(a.kak)+'" target="_blank" rel="noopener" title="'+(a.kakUpd?'Revisi terakhir '+esc(kakDate(a.kakUpd)):'Buka KAK')+'">KAK ↗'+(a.kakUpd?'<small class="kr">'+esc(kakDate(a.kakUpd,1))+'</small>':'')+'</a>':'')+dokMenu(a)+(isuOpen(a.kode).length?'<button class="btn sm isub" data-isuq="'+esc(a.kode)+'">'+isuOpen(a.kode).length+' isu</button>':'')+'<button class="btn sm" data-rab="'+esc(a.kode)+'">RAB</button><button class="btn sm" data-add="'+esc(a.kode)+'">+ Pelaksanaan</button></div></div></div>'+
      '<div class="runs">'+ps.map(p=>{const s=status(p);const t=tahap(p,s);const order=['adm','pra','lak','pasca','selesai'];const ti=order.indexOf(t);
        return '<button class="run'+(al.has(p.id)?' late':'')+'" data-open="'+esc(p.id)+'"><b>'+BLN[p.m]+' '+YEAR+(p.x?' · tambahan':' · '+p.ke+'/'+p.dari)+'</b>'+badge(s)+'<span class="st">'+['adm','pra','lak','pasca'].map((x,i)=>'<i class="'+(s==='batal'||s==='belum'?'':i<ti?'f':i===ti?(al.has(p.id)?'x':'p'):'')+'"></i>').join('')+'</span><span class="sm mute">'+rpS(p.pg)+'</span></button>'}).join('')+'</div></div>'}).join('');
    h+='</details>';
  }
  if(!any)h+='<div class="card mute">Tidak ada kegiatan yang cocok dengan filter.</div>';
  return h;
}

function timeline(P){
  let h=head('SMIAS Portal › Timeline','Jadwal pelaksanaan '+YEAR,'Warna sel mengikuti status. Ketuk sel untuk membuka checklist.');
  h+='<div class="legend">'+['selesai','berjalan','persiapan','belum','tunda'].map(s=>'<span style="--c:'+COL[s]+'">'+STAT[s]+'</span>').join('')+'</div>';
  h+=filters();
  const fp=filtered(P);const ids=new Set(fp.map(p=>p.id));const cm=TODAY.getFullYear()===YEAR?TODAY.getMonth():-1;
  h+='<div class="card scroll" style="padding:8px"><div class="gantt"><div class="gq"></div>'+QN.map((q,i)=>'<div class="gq'+(F.qt===String(i)?' on':'')+'" style="grid-column:span 3">'+q+'</div>').join('')+'<div class="gh" style="justify-content:flex-start">Kegiatan</div>'+BLN.map((b,i)=>'<div class="gh'+(i%3===0?' q0':'')+'"'+(i===cm?' style="color:var(--g)"':'')+'>'+b+'</div>').join('');
  for(const a of ACTS){const ps=P.filter(p=>p.kode===a.kode&&ids.has(p.id));if(!ps.length)continue;
    h+='<div><span class="gn"><span class="code">'+esc(a.kode)+'</span><br>'+esc(a.nama.length>70?a.nama.slice(0,68)+'…':a.nama)+'</span></div>';
    for(let m=0;m<12;m++){const here=ps.filter(p=>p.m===m);h+='<div class="gc'+(m%3===0?' q0':'')+'"'+(m===cm?' style="background:var(--gs)"':'')+'>'+here.map(p=>{const s=status(p);return '<button data-open="'+esc(p.id)+'" title="'+esc(a.nama)+' · '+BLN[m]+' · '+STAT[s]+'" style="background:'+COL[s]+';color:'+(s==='belum'||s==='batal'?'var(--ink)':'#fff')+'">'+(s==='selesai'?'✓':s==='belum'?'':'•')+'</button>'}).join('')+'</div>'}}
  return h+'</div></div>';
}

let MAKV='bulan',MAKK='';
function makData(P){
  const A={};
  ACTS.forEach(a=>{const lines=a.rab.filter(r=>r.akun&&r.tot);const rt=lines.reduce((s,r)=>s+r.tot,0);if(!rt)return;
    const per={};lines.forEach(r=>{const c=r.akun.slice(0,6);const o=per[c]=per[c]||{nm:r.akun,v:0,it:[]};o.v+=r.tot;o.it.push(r)});
    P.filter(p=>p.kode===a.kode).forEach(p=>{const f=p.pg/rt;for(const c in per){const o=per[c];
      const g=A[c]=A[c]||{c,nm:o.nm,m:Array(12).fill(0),keg:{}};const k=g.keg[a.kode]=g.keg[a.kode]||{a,m:Array(12).fill(0),it:o.it.map(r=>({r,m:Array(12).fill(0)}))};const v=o.v*f;g.m[p.m]+=v;k.m[p.m]+=v;k.it.forEach(x=>x.m[p.m]+=x.r.tot*f)}})});
  return A;
}
let MAKM='pagu';
function makReal(P){
  const A={};const nm={};ACTS.forEach(a=>a.rab.forEach(r=>{if(r.akun){const c=r.akun.slice(0,6);if(!nm[c])nm[c]=r.akun}}));let un=Array(12).fill(0);
  P.forEach(p=>{const i=p.r.i||{};const ra=(i.ra&&typeof i.ra==='object')?i.ra:{};let s=0;
    for(const c in ra){const v=+ra[c]||0;if(!v)continue;s+=v;const g=A[c]=A[c]||{c,nm:nm[c]||c,m:Array(12).fill(0),keg:{}};const k=g.keg[p.kode]=g.keg[p.kode]||{a:p.a,m:Array(12).fill(0),it:[]};g.m[p.m]+=v;k.m[p.m]+=v}
    const rest=(+i.real||0)-s;if(rest>0)un[p.m]+=rest});
  return {A,un};
}
function makSection(P){
  const R=MAKM==='real'?makReal(P):null;const A=R?R.A:makData(P);const cols=MAKV==='bulan'?BLN.map((b,i)=>({l:b,ix:[i]})):QN.map((q,i)=>({l:q,ix:[i*3,i*3+1,i*3+2]}));
  const sx=(m,ix)=>ix.reduce((s,i)=>s+m[i],0),tot=m=>m.reduce((s,v)=>s+v,0);
  const jt=v=>Math.round(v)?(v/1e6).toLocaleString('id-ID',{minimumFractionDigits:1,maximumFractionDigits:1}):'–';
  let L=Object.values(A).sort((x,y)=>x.c.localeCompare(y.c));
  if(MAKK)L=L.filter(g=>g.keg[MAKK]).map(g=>Object.assign({},g,{m:g.keg[MAKK].m,keg:{[MAKK]:g.keg[MAKK]}}));
  const G=Array(12).fill(0);L.forEach(g=>g.m.forEach((v,i)=>G[i]+=v));if(R&&!MAKK)R.un.forEach((v,i)=>G[i]+=v);
  const itemRows=(k,ind)=>(k.it||[]).map(x=>'<tr class="mi"><td style="padding-left:'+ind+'px"><span>'+esc(x.r.ur)+'</span>'+(x.r.rinc?'<br><span class="sm mute">'+esc(x.r.rinc)+'</span>':'')+'</td>'+cols.map(c=>cell(sx(x.m,c.ix))).join('')+cell(tot(x.m))+'</tr>').join('');
  const cell=(v,b)=>'<td class="r"'+(Math.round(v)?' title="'+rp(v)+'"':'')+'>'+(b?'<b>'+jt(v)+'</b>':jt(v))+'</td>';
  let h='<div class="card"><div class="ch"><div><h2>'+(MAKM==='real'?'Realisasi':'Anggaran')+' per MAK '+(MAKV==='bulan'?'per bulan':'per kuartal')+'</h2><div class="sm mute">Dalam juta rupiah. Ketuk kode MAK untuk melihat kegiatannya, lalu ketuk kegiatan untuk melihat isi belanjanya; arahkan/ketuk angka untuk nilai lengkap.</div></div></div>'+
   '<div class="flt noprint" style="align-items:center"><div class="seg sm2" role="group" aria-label="Nilai">'+[['pagu','Pagu'],['real','Realisasi']].map(x=>'<button data-makm="'+x[0]+'" class="'+(MAKM===x[0]?'on':'')+'">'+x[1]+'</button>').join('')+'</div><div class="seg sm2" role="group" aria-label="Periode">'+[['bulan','Bulan'],['kuartal','Kuartal']].map(x=>'<button data-makv="'+x[0]+'" class="'+(MAKV===x[0]?'on':'')+'">'+x[1]+'</button>').join('')+'</div>'+
   '<select id="makk" aria-label="Kegiatan"><option value="">Semua kegiatan</option>'+ACTS.map(a=>'<option value="'+esc(a.kode)+'"'+(MAKK===a.kode?' selected':'')+'>'+esc(a.kode)+' · '+esc(a.nama.slice(0,60))+'</option>').join('')+'</select></div>';
  h+='<div class="scroll"><table class="mak'+(MAKV==='kuartal'?' q':'')+'"><thead><tr><th>MAK</th>'+cols.map(c=>'<th class="r">'+c.l+'</th>').join('')+'<th class="r">Total</th></tr></thead><tbody>';
  L.forEach(g=>{const op=isOpen('mk'+g.c,!!MAKK);
    h+='<tr class="mg"><td><button class="mkb" data-mk="'+esc(g.c)+'" aria-expanded="'+op+'">'+(op?'▾ ':'▸ ')+'<b>'+esc(g.c)+'</b> <span class="sm">'+esc(g.nm.slice(7))+'</span></button></td>'+cols.map(c=>cell(sx(g.m,c.ix),1)).join('')+cell(tot(g.m),1)+'</tr>';
    if(op&&MAKK){h+=itemRows(g.keg[MAKK],18);return}
    if(op)Object.values(g.keg).sort((x,y)=>x.a.kode.localeCompare(y.a.kode)).forEach(k=>{const ki='mi'+g.c+'|'+k.a.kode,ko=isOpen(ki,0);
      h+='<tr class="mk"><td><button class="mkb" data-mki="'+esc(g.c+'|'+k.a.kode)+'" aria-expanded="'+ko+'">'+(ko?'▾ ':'▸ ')+'<span class="code">'+esc(k.a.kode)+'</span> <span class="sm">'+esc(k.a.nama.slice(0,48))+'</span></button></td>'+cols.map(c=>cell(sx(k.m,c.ix))).join('')+cell(tot(k.m))+'</tr>';
      if(ko)h+=itemRows(k,32)})});
  if(R&&!MAKK&&tot(R.un))h+='<tr class="mk"><td><i>Realisasi belum dirinci per MAK</i></td>'+cols.map(c=>cell(sx(R.un,c.ix))).join('')+cell(tot(R.un))+'</tr>';
  if(R&&!L.length&&!tot(R.un))h+='<tr><td colspan="'+(cols.length+2)+'" class="mute">Belum ada realisasi. Isi realisasi per MAK di panel pelaksanaan (bagian Keuangan).</td></tr>';
  h+='<tr class="mg"><td><b>Total</b></td>'+cols.map(c=>cell(sx(G,c.ix),1)).join('')+cell(tot(G),1)+'</tr></tbody></table></div>'+
   '<p class="sm mute" style="margin-top:8px">Nilai per bulan dihitung dari RAB tiap kegiatan dibagi menurut pagu pelaksanaan di bulan tersebut (termasuk jadwal yang digeser dan pelaksanaan tambahan). Rincian lengkap ada di Ekspor Excel → sheet "MAK per bulan".</p></div>';
  return h;
}
/* Dokumen acuan: kunci Pengaturan 'tautan:<nama>' = URL https */
const refLinks=()=>Object.keys(SET).filter(k=>k.indexOf('tautan:')===0&&safeUrl(SET[k])).map(k=>({nm:k.slice(7).trim(),u:SET[k]}));
function refBar(){const L=refLinks();if(!L.length)return '';return '<div class="refbar noprint"><span class="sm mute">Dokumen acuan</span>'+L.map(x=>'<a class="btn sm" href="'+esc(x.u)+'" target="_blank" rel="noopener">'+esc(x.nm)+' ↗</a>').join('')+'</div>'}
function keuangan(P){
  const tot=P.reduce((s,p)=>s+p.pg,0),real=P.reduce((s,p)=>s+(+(p.r.i||{}).real||0),0),um=P.reduce((s,p)=>s+(+(p.r.i||{}).um||0),0);
  let h=head('SMIAS Portal › Keuangan','Pagu '+rpS(tot)+', realisasi '+rpS(real),'RAB AWP '+YEAR+' dibanding realisasi yang diinput per pelaksanaan')+refBar();
  h+='<div class="kpis"><div class="card kpi"><div class="l">Pagu AWP '+YEAR+'</div><div class="v">'+rpS(tot)+'</div><div class="sm mute">'+ACTS.length+' kegiatan</div></div>'+
   '<div class="card kpi"><div class="l">Realisasi</div><div class="v" style="color:var(--b)">'+rpS(real)+'</div><div class="bar"><i style="width:'+Math.min(100,pct(real,tot))+'%"></i></div></div>'+
   '<div class="card kpi"><div class="l">Uang muka diterima</div><div class="v">'+rpS(um)+'</div><div class="sm mute">Sisa belum di-SPJ-kan: '+rpS(Math.max(0,um-real))+'</div></div>'+
   '<div class="card kpi"><div class="l">Sisa pagu</div><div class="v" style="color:var(--g)">'+rpS(tot-real)+'</div><div class="sm mute">'+(100-pct(real,tot)).toLocaleString('id-ID')+'% belum terserap</div></div></div>';
  h+='<div class="two"><div class="card"><div class="ch"><div><h2>Kurva S kumulatif</h2><div class="sm mute">Rencana pagu vs realisasi, akumulasi per bulan</div></div></div><div class="legend"><span style="--c:var(--bl)">Rencana</span><span style="--c:var(--b)">Realisasi</span></div><svg id="scurve" width="100%" height="220" role="img" aria-label="Kurva S anggaran"></svg></div>';
  const QP=[0,1,2,3].map(q=>{const ps=P.filter(p=>qOf(p.m)===q);return{q,n:ps.length,pg:ps.reduce((s,p)=>s+p.pg,0),re:ps.reduce((s,p)=>s+(+(p.r.i||{}).real||0),0)}});
  h+='<div class="card"><div class="ch"><div><h2>Pagu dan realisasi per kuartal</h2><div class="sm mute">Mengikuti bulan pelaksanaan (termasuk jadwal yang digeser)</div></div></div><div class="scroll"><table class="stack cardy"><thead><tr><th>Kuartal</th><th class="r">Pelaksanaan</th><th class="r">Pagu</th><th class="r">Realisasi</th><th class="r">Serapan</th><th class="r">Sisa</th></tr></thead><tbody>'+
   QP.map(x=>'<tr class="click" data-fl="qt='+x.q+';go=kegiatan" title="Lihat kegiatan '+QN[x.q]+'"><td data-l="Kuartal"><b>'+QN[x.q]+'</b> <span class="mute">'+BLN[x.q*3]+'–'+BLN[x.q*3+2]+'</span></td><td class="r" data-l="Pelaksanaan">'+x.n+'</td><td class="r" data-l="Pagu">'+rp(x.pg)+'</td><td class="r" data-l="Realisasi">'+rp(x.re)+'</td><td class="r" data-l="Serapan">'+pct(x.re,x.pg).toLocaleString('id-ID')+'%</td><td class="r" data-l="Sisa">'+rp(x.pg-x.re)+'</td></tr>').join('')+'</tbody></table></div></div></div>';
  const AK={};ACTS.forEach(a=>a.rab.forEach(r=>{if(!r.akun)return;const c=r.akun.slice(0,6);const g=AK[c]=AK[c]||{c,nm:r.akun,tot:0,keg:{}};if(r.akun.length<g.nm.length)g.nm=r.akun;g.tot+=r.tot;const k=g.keg[a.kode]=g.keg[a.kode]||{a,tot:0,items:[]};k.tot+=r.tot;k.items.push(r)}));
  const aks=Object.values(AK).sort((a,b)=>b.tot-a.tot);const am=aks[0]?aks[0].tot:1;const at=aks.reduce((s,g)=>s+g.tot,0);
  h+='<div class="card"><div class="ch"><div><h2>Komposisi akun belanja</h2><div class="sm mute">Total RAB '+YEAR+' per akun · ketuk akun untuk melihat rinciannya</div></div></div>'+aks.map(g=>{const ks=Object.values(g.keg).sort((a,b)=>b.tot-a.tot);
    return '<details class="ak" data-tg="ak'+esc(g.c)+'"'+(isOpen('ak'+g.c,0)?' open':'')+'><summary><div class="t"><span>'+esc(g.nm)+'</span><b>'+rpS(g.tot)+'</b></div><div class="bar"><i style="width:'+pct(g.tot,am)+'%;background:var(--g)"></i></div><div class="sm mute">'+ks.length+' kegiatan · '+pct(g.tot,at).toLocaleString('id-ID')+'% dari total RAB</div></summary><div class="akd">'+
     ks.map(k=>'<details class="akk" data-tg="ak'+esc(g.c+'|'+k.a.kode)+'"'+(isOpen('ak'+g.c+'|'+k.a.kode,0)?' open':'')+'><summary><span><span class="code">'+esc(k.a.kode)+'</span> '+esc(k.a.nama)+'</span><b>'+rp(k.tot)+'</b></summary><table class="mini"><thead><tr><th>Uraian</th><th>Rincian</th><th class="r">Harga satuan</th><th class="r">Jumlah</th></tr></thead><tbody>'+
       k.items.map(r=>'<tr><td>'+esc(r.ur||'—')+'</td><td class="mute">'+esc(r.rinc||'')+'</td><td class="r">'+(r.sat?rp(r.sat):'')+'</td><td class="r">'+rp(r.tot)+'</td></tr>').join('')+
       '</tbody></table><div style="text-align:right;margin-top:6px"><button class="btn sm" data-rab="'+esc(k.a.kode)+'">RAB lengkap kegiatan</button></div></details>').join('')+'</div></details>'}).join('')+'</div>';
  h+=makSection(P);
  h+='<details class="card tg rpk" data-tg="rpk"'+(isOpen('rpk',!MOB())?' open':'')+'><summary class="ch"><h2>Rincian per kegiatan <span class="sm mute">('+ACTS.length+')</span></h2></summary><div class="scroll"><table class="stack cardy"><thead><tr><th>Kode</th><th>Kegiatan</th><th class="r">Pagu</th><th class="r">Realisasi</th><th class="r">Serapan</th><th class="r">Sisa</th></tr></thead><tbody>'+
   ACTS.map(a=>{const ps=P.filter(p=>p.kode===a.kode);const pg=ps.reduce((s,p)=>s+p.pg,0),re=ps.reduce((s,p)=>s+(+(p.r.i||{}).real||0),0);const pc=pct(re,pg);
    return '<tr class="click" data-fl="q='+esc(a.kode)+';go=kegiatan"><td data-l="Kode"><span class="code">'+esc(a.kode)+'</span></td><td data-l="Kegiatan">'+esc(a.nama)+'</td><td class="r" data-l="Pagu">'+rp(pg)+'</td><td class="r" data-l="Realisasi">'+rp(re)+'</td><td class="r" data-l="Serapan" style="color:'+(pc>100?'var(--r)':'inherit')+'">'+pc.toLocaleString('id-ID')+'%</td><td class="r" data-l="Sisa">'+rp(pg-re)+'</td></tr>'}).join('')+
   '<tr><td></td><td><b>Total</b></td><td class="r"><b>'+rp(tot)+'</b></td><td class="r"><b>'+rp(real)+'</b></td><td class="r"><b>'+pct(real,tot).toLocaleString('id-ID')+'%</b></td><td class="r"><b>'+rp(tot-real)+'</b></td></tr></tbody></table></div></details>';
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
    const dots=cp.map((v,i)=>'<circle class="sdot" cx="'+x(i)+'" cy="'+y(v)+'" r="5" fill="var(--bl)" data-fl="m='+i+';go=kegiatan"><title>'+BLN[i]+': kumulatif rencana '+rp(v)+' · realisasi '+rp(cr[i])+'</title></circle>').join('');
    svg.innerHTML=g+line(cp,'var(--bl)',3)+line(cr,'var(--b)',3)+dots;};
  draw();if(sro)sro.disconnect();sro=new ResizeObserver(draw);sro.observe(svg);
}

function dokumen(P){
  const fp=filtered(P).sort((a,b)=>a.m-b.m||a.kode.localeCompare(b.kode));
  const cols=[['kak','KAK'],['rab','RAB'],['npc','NPC'],['um','UM'],['surat','Surat'],['hadir','Hadir'],['foto','Foto'],['spj','SPJ'],['vfo','Verif FO'],['lap','Lapor'],['clr','Clear']];
  const dlate=p=>{const o={};deadlines(p).forEach(d=>{if(!d.done&&!(d.post&&d.est)&&TODAY>d.due)o[d.k]=1});return o};
  let h=head('SMIAS Portal › Dokumen','Matriks kelengkapan dokumen','✓ lengkap · — tidak perlu · ! tenggat SOP lewat · kosong = belum. Ketuk baris untuk melengkapi.')+refBar();
  const DK=ACTS.filter(a=>(a.dok||[]).length);
  if(DK.length)h+='<div class="card" style="margin-bottom:12px"><b class="sm">Dokumen pendukung kegiatan</b><div class="dokl">'+DK.map(a=>'<div class="dokr"><span class="code">'+esc(a.kode)+'</span> <span class="sm">'+esc(a.nama.length>70?a.nama.slice(0,68)+'…':a.nama)+'</span><div class="dokb">'+(a.kak?'<a class="btn sm" href="'+esc(a.kak)+'" target="_blank" rel="noopener">KAK ↗</a>':'')+dokBtns(a)+'</div></div>').join('')+'</div></div>';
  h+=filters();
  h+='<div class="card scroll" style="padding:6px"><table class="mx"><thead><tr><th>Pelaksanaan</th><th>Status</th>'+cols.map(c=>'<th>'+c[1]+'</th>').join('')+'</tr></thead><tbody>'+
   fp.map(p=>{const lt=dlate(p);const s=status(p);return '<tr data-open="'+esc(p.id)+'" style="cursor:pointer"><td class="mxn" style="min-width:220px"><span class="code">'+esc(p.kode)+'</span> <b class="sm">'+BLN[p.m]+'</b><br><span class="sm">'+esc(p.a.nama.length>60?p.a.nama.slice(0,58)+'…':p.a.nama)+'</span></td><td>'+badge(s)+'</td>'+
     cols.map(c=>{const v=dv(p,c[0]);const late=(lt.kak&&(c[0]==='kak'||c[0]==='rab'))||lt[c[0]];return '<td data-l="'+c[1]+'">'+(v===1?'<i class="ok">✓</i>':v===2?'<i class="mute">—</i>':late?'<i class="od">!</i>':'<i style="background:var(--bg)"></i>')+'</td>'}).join('')+'</tr>'}).join('')+
   '</tbody></table></div>';
  return h;
}

function data(P){
  let h=head('SMIAS Portal › Data & Sinkron','Kerja online & offline','Isian tersimpan dulu di perangkat ini, lalu otomatis terkirim ke Google Sheet tim saat ada internet.');
  const n=Object.keys(TR).length;
  h+='<div class="two"><div class="card"><h2>Identitas Anda</h2><p class="sm mute">Nama dicatat di setiap perubahan, agar tim tahu siapa yang memperbarui.</p><div class="fld">Nama & jabatan<input id="me" value="'+esc(ME)+'" placeholder="mis. Alif — FPO TNBTS"></div>'+
   '<h2 style="margin-top:20px">Tampilan</h2><div class="seg" role="group" aria-label="Tema">'+['auto','light','dark'].map(x=>'<button class="'+(THEME===x?'on':'')+'" data-th="'+x+'" aria-pressed="'+(THEME===x)+'">'+THI[x]+THN[x]+'</button>').join('')+'</div><p class="sm mute" style="margin:6px 0 0">Otomatis mengikuti pengaturan HP/laptop.</p>'+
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
  let h='<div class="ov" data-a="close"></div><aside class="panel" role="dialog" aria-modal="true" aria-label="Detail pelaksanaan"><div class="ph"><div><span class="code">'+esc(a.kode)+'</span> '+badge(s)+'<h2>'+esc(a.nama)+'</h2><div class="sm mute">Pelaksanaan '+BLN[p.m]+' '+YEAR+(p.x?' (tambahan)':' · '+p.ke+' dari '+p.dari)+' · pagu termin '+rp(p.pg)+'</div><div class="pprog" title="Kelengkapan dokumen"><div class="bar"><i style="width:'+Math.round(docPct(p)*100)+'%;background:var(--g)"></i></div><span>'+Math.round(docPct(p)*100)+'% dokumen</span></div></div><div class="pn">'+navBtns(p,P)+'<button class="x" data-a="close" aria-label="Tutup">×</button></div></div><div class="pb">';
  const cs=curStep(p);
  h+=cs?'<div class="card next"><div class="sm mute">Langkah berikutnya · '+esc(STAGES[cs.si].nm)+' · tenggat '+fd(cs.due)+' ('+dueLbl(diff(cs.due,TODAY))+')</div>'+cs.list.map(x=>'<div class="nx"><b>'+esc(x.nm)+'</b><button class="btn sm pri" data-do="'+esc(p.id)+'|'+esc(x.k)+'">Tandai selesai</button></div>').join('')+'</div>':
    (s==='selesai'?'<div class="card next ok2"><b>Semua dokumen wajib lengkap ✓</b></div>':'');
  h+='<div class="card"><dl class="info"><div><dt>Output</dt><dd>'+esc(outN(a.output))+'</dd></div><div><dt>PIC & tim</dt><dd>'+esc(a.pic||'—')+'</dd></div><div><dt>Lokasi</dt><dd>'+esc(a.lokasi||'—')+'</dd></div><div><dt>Mekanisme</dt><dd>'+esc(a.mek||'—')+'</dd></div><div style="grid-column:1/-1"><dt>Target capaian</dt><dd>'+esc(a.target||'—')+'</dd></div><div><dt>Pagu kegiatan '+YEAR+'</dt><dd>'+rp(a.pagu)+'</dd></div><div style="grid-column:1/-1"><dt>KAK</dt><dd class="kakd">'+(a.kak?'<a class="lnk" href="'+esc(a.kak)+'" target="_blank" rel="noopener">Buka KAK di Drive ↗</a>':'<span class="mute">Belum ada tautan</span>')+(a.kakUpd?'<span class="sm mute">Revisi terakhir '+esc(kakDate(a.kakUpd))+(a.kakBy?' · '+esc(a.kakBy):'')+'</span>':'')+'<label class="btn sm" for="kakf">Unggah KAK revisi</label><input type="file" id="kakf" data-kode="'+esc(a.kode)+'" accept=".doc,.docx,.pdf,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden></dd></div>'+((a.dok||[]).length?'<div style="grid-column:1/-1"><dt>Dokumen pendukung</dt><dd class="kakd">'+dokBtns(a)+'</dd></div>':'')+'</dl>'+(isuOpen(a.kode).length?'<div class="pisu"><b class="sm">Isu terbuka untuk kegiatan ini</b>'+isuOpen(a.kode).map(x=>'<button class="pi" data-isuq="'+esc(a.kode)+'"><span class="badge '+PRC[x.prio]+'">'+esc(x.prio||'-')+'</span><span>'+esc(x.isu)+'</span></button>').join('')+'</div>':'')+'</div>';
  h+='<div class="card"><h3 style="margin-bottom:10px">Jadwal & status</h3><div class="fr"><label class="fld">Tanggal mulai<input type="date" data-f="mulai" value="'+esc(i.mulai||'')+'"></label><label class="fld">Tanggal selesai<input type="date" data-f="selesai" value="'+esc(i.selesai||'')+'"></label>'+
   '<label class="fld">Bulan rencana<select data-f="m">'+BLN.map((b,k)=>'<option value="'+k+'"'+(k===p.m?' selected':'')+'>'+b+' '+YEAR+(k===p.m0&&!p.x?' (AWP)':'')+'</option>').join('')+'</select></label>'+
   '<label class="fld">Lokasi pelaksanaan<input data-f="lok" value="'+esc(i.lok||'')+'" placeholder="'+esc(a.lokasi||'mis. Ranupani')+'"></label><label class="fld">Status khusus<select data-f="st"><option value="">Otomatis</option><option value="tunda"'+(i.st==='tunda'?' selected':'')+'>Ditunda</option><option value="batal"'+(i.st==='batal'?' selected':'')+'>Dibatalkan</option></select></label>'+(p.x?'<label class="fld">Pagu termin (Rp)<input inputmode="numeric" data-f="pagu" value="'+esc(i.pagu||'')+'"></label><div class="fld">&nbsp;<button type="button" class="btn" style="color:var(--r)" data-del="'+esc(p.id)+'">Hapus pelaksanaan tambahan</button></div>':'')+'</div>'+
   '<h3 style="margin:16px 0 8px">Tenggat SOP'+(i.mulai?'':' <span class="sm mute">(perkiraan dari bulan rencana)</span>')+'</h3><div class="dl">'+deadlines(p).map(d=>{const n=diff(d.due,TODAY);const c=d.done?'ok':n<0?'od':n<=5?'soon':'';return '<div class="row"><span>'+d.nm+'</span><b class="'+c+'" style="padding:2px 8px;border-radius:6px">'+(d.done?'✓ ':'')+fd(d.due)+(!d.done?(n<0?' · lewat '+(-n)+' hr':' · '+n+' hr'):'')+'</b></div>'}).join('')+'</div></div>';
  STAGES.forEach((sg,si)=>{const its=sg.items;const done=its.filter(it=>dv(p,it[0])>0).length;
    h+='<details class="stg"'+((opn.length?opn[si]:si===['adm','pra','lak','pasca','selesai'].indexOf(tahap(p,s))||(tahap(p,s)==='selesai'&&si===3))?' open':'')+'><summary><span class="num">'+(si+1)+'</span>'+sg.nm+'<span class="c">'+done+'/'+its.length+'</span>'+(done<its.length?'<button class="btn sm all" data-all="'+si+'">Centang semua</button>':'')+'</summary>'+
    its.map(it=>{const d=(p.r.d||{})[it[0]]||{};const v=d.v||0;const u=safeUrl(d.ln);
      return '<div class="it"><div class="h"><input type="checkbox" id="c_'+it[0]+'" data-d="'+it[0]+'"'+(v===1?' checked':'')+(v===2?' disabled':'')+'><label for="c_'+it[0]+'">'+it[1]+(it[2]?'<small>'+esc(it[2])+'</small>':'')+(d.by&&d.t?'<small>Diperbarui '+esc(d.by)+' · '+new Date(d.t).toLocaleDateString('id-ID')+'</small>':'')+'</label>'+(v!==2?'<label class="up" title="Unggah dokumen '+esc(it[1])+'"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.5 12.6 21a5.5 5.5 0 0 1-7.8-7.8l9-9a3.7 3.7 0 0 1 5.2 5.2l-9 9a1.8 1.8 0 0 1-2.6-2.6l8.3-8.3"/></svg><input type="file" multiple data-up="'+it[0]+'" hidden></label>':'')+(it[3]?'<button class="na'+(v===2?' on':'')+'" data-na="'+it[0]+'">Tidak perlu</button>':'')+'</div>'+
      (v===1?'<div class="more"><input type="date" data-dd="'+it[0]+'" data-k="tg" value="'+esc(d.tg||'')+'" aria-label="Tanggal"><input type="url" data-dd="'+it[0]+'" data-k="ln" value="'+esc(d.ln||'')+'" placeholder="Tautan dokumen (Google Drive, https://…)" aria-label="Tautan">'+(u?'<a class="lnk ct" href="'+esc(u)+'" target="_blank" rel="noopener">Buka dokumen ↗</a>':'')+'<input class="ct" data-dd="'+it[0]+'" data-k="ct" value="'+esc(d.ct||'')+'" placeholder="Catatan / nomor surat" aria-label="Catatan"></div>':'')+'</div>'}).join('')+'</details>'});
  const sisa=(+i.um||0)-(+i.real||0);
  const rl=a.rab.filter(r=>r.akun&&r.tot);const rtt=rl.reduce((x,r)=>x+r.tot,0);const ak={};rl.forEach(r=>{const c=r.akun.slice(0,6);(ak[c]=ak[c]||{nm:r.akun,v:0}).v+=r.tot});
  const ra=(i.ra&&typeof i.ra==='object')?i.ra:{};const hasRa=Object.values(ra).some(v=>+v);
  const raH=Object.keys(ak).length?'<details class="ra" data-tg="ra"'+(isOpen('ra',hasRa)?' open':'')+'><summary>Rincian realisasi per MAK'+(hasRa?' · terisi':'')+'</summary><div class="rag">'+Object.entries(ak).map(([c,o])=>{const pg=rtt?o.v*p.pg/rtt:0;return '<label class="fld">'+esc(o.nm)+' <span class="sm mute">pagu termin '+rp(pg)+'</span><input inputmode="numeric" data-ra="'+esc(c)+'" value="'+esc(ra[c]||'')+'" placeholder="0"></label>'}).join('')+'</div><p class="sm mute" style="margin:6px 0 0">Jika diisi, Realisasi / SPJ dihitung otomatis dari jumlah rincian ini.</p></details>':'';
  h+='<div class="card"><h3 style="margin-bottom:10px">Keuangan</h3><div class="fr"><label class="fld">Uang muka diterima (Rp)<input inputmode="numeric" data-f="um" value="'+esc(i.um||'')+'"></label><label class="fld">Realisasi / SPJ (Rp)<input inputmode="numeric" data-f="real" value="'+esc(i.real||'')+'"'+(hasRa?' readonly title="Dihitung dari rincian per MAK"':'')+'></label></div>'+raH+
   '<div class="dl" style="margin-top:10px"><div class="row">Serapan terhadap pagu termin<b style="color:'+(+i.real>p.pg?'var(--r)':'inherit')+'">'+pct(+i.real||0,p.pg).toLocaleString('id-ID')+'%</b></div>'+(i.um?'<div class="row">Sisa uang muka '+(sisa>=0?'dikembalikan':'kurang bayar')+'<b>'+rp(Math.abs(sisa))+'</b></div>':'')+'</div></div>';
  h+='<div class="card"><h3 style="margin-bottom:10px">Hasil & substansi</h3><div class="fr"><label class="fld">Peserta laki-laki<input inputmode="numeric" data-f="l" value="'+esc(i.l||'')+'"></label><label class="fld">Peserta perempuan<input inputmode="numeric" data-f="p" value="'+esc(i.p||'')+'"></label></div>'+
   '<label class="fld" style="margin-top:10px">Capaian / nilai penting<textarea rows="3" data-f="cap" placeholder="Hasil utama, kesepakatan, data lapangan…">'+esc(i.cap||'')+'</textarea></label><label class="fld" style="margin-top:10px">Kendala / tindak lanjut<textarea rows="2" data-f="cat">'+esc(i.cat||'')+'</textarea></label>'+
   '<div class="lapbox"><div><b>Draf laporan kegiatan</b><div class="sm mute">Google Doc dari isian di atas, realisasi per MAK, dan tautan dokumen checklist. Bisa diunduh sebagai Word.</div></div>'+(safeUrl(i.lapDoc)?'<a class="btn sm pri" href="'+esc(i.lapDoc)+'" target="_blank" rel="noopener">Buka draf ↗</a><button class="btn sm" data-lap="1">Buat ulang</button>':'<button class="btn sm pri" data-lap="1">Buat draf laporan</button>')+'</div>'+
   (i.t?'<p class="sm mute" style="margin:10px 0 0">Terakhir diperbarui '+esc(i.by||'')+' · '+new Date(i.t).toLocaleString('id-ID')+'</p>':'')+'</div>';
  h+='</div></aside>';
  L.innerHTML=h;const np=L.querySelector('.panel');np.scrollTop=st;
}
function navBtns(p,P){const ps=P.filter(x=>x.kode===p.kode).sort((a,b)=>a.m-b.m||a.id.localeCompare(b.id));const k=ps.findIndex(x=>x.id===p.id);
  const b=(x,lbl,ar)=>'<button class="x" '+(x?'data-nav="'+esc(x.id)+'" title="'+BLN[x.m]+'"':'disabled')+' aria-label="'+ar+'">'+lbl+'</button>';
  return ps.length>1?b(ps[k-1],'‹','Pelaksanaan sebelumnya')+b(ps[k+1],'›','Pelaksanaan berikutnya'):''}
function rabModal(kode){
  const a=ACT[kode];const L=document.getElementById('layer');openId=null;
  let cur='';const rows=a.rab.map(r=>{if(r.sub)return '<tr><td colspan="3"><b>'+esc(r.sub)+'</b></td><td class="r"><b>'+rp(r.tot)+'</b></td></tr>';let h='';if(r.akun!==cur){cur=r.akun;h='<tr><td colspan="4" class="sm mute" style="padding-top:14px">'+esc(r.akun)+'</td></tr>'}return h+'<tr><td>'+esc(r.ur)+'</td><td class="sm mute">'+esc(r.rinc)+'</td><td class="r">'+rp(r.sat)+'</td><td class="r">'+rp(r.tot)+'</td></tr>'}).join('');
  L.innerHTML='<div class="ov" data-a="close"></div><aside class="panel" role="dialog" aria-modal="true" aria-label="RAB"><div class="ph"><div><span class="code">'+esc(a.kode)+'</span><h2>RAB · '+esc(a.nama)+'</h2><div class="sm mute">Total '+rp(a.pagu)+' · sumber AWP/B '+YEAR+'</div></div><button class="x" data-a="close" aria-label="Tutup">×</button></div><div class="pb"><div class="card scroll" style="padding:6px"><table class="stack"><thead><tr><th>Uraian</th><th>Rincian</th><th class="r">Harga satuan</th><th class="r">Jumlah</th></tr></thead><tbody>'+rows+'<tr><td colspan="3"><b>Total</b></td><td class="r"><b>'+rp(a.pagu)+'</b></td></tr></tbody></table></div>'+
   '<div class="card"><h3>Jadwal pagu per bulan</h3><div class="dl" style="margin-top:8px">'+a.bulan.map((v,k)=>v?'<div class="row">'+BLN[k]+' '+YEAR+'<b>'+rp(v)+'</b></div>':'').join('')+'</div></div></div></aside>';
}
function addForm(kode){
  const a=ACT[kode];if(!a)return;const L=document.getElementById('layer');openId=null;const m0=TODAY.getFullYear()===YEAR?TODAY.getMonth():0;
  L.innerHTML='<div class="ov" data-a="close"></div><form class="card" id="addf" role="dialog" aria-modal="true" aria-label="Tambah pelaksanaan" style="position:fixed;z-index:42;left:50%;top:18%;transform:translateX(-50%);width:min(440px,92vw);display:grid;gap:12px">'+
   '<h2>Tambah pelaksanaan</h2><p class="sm mute" style="margin:0">'+esc(a.kode)+' · '+esc(a.nama)+'<br>Gunakan hanya untuk pelaksanaan di luar jadwal AWP. Untuk menggeser jadwal, ubah "Bulan rencana" di pelaksanaan yang ada.</p>'+
   '<div class="fr"><label class="fld">Bulan<select name="m">'+BLN.map((b,i)=>'<option value="'+i+'"'+(i===m0?' selected':'')+'>'+b+' '+YEAR+'</option>').join('')+'</select></label><label class="fld">Pagu termin (Rp)<input name="pagu" inputmode="numeric" placeholder="0"></label></div>'+
   '<div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="btn" data-a="close">Batal</button><button class="btn pri">Tambah</button></div></form>';
  document.getElementById('addf').onsubmit=ev=>{ev.preventDefault();const f=new FormData(ev.target);const id=a.kode+'_x'+Math.random().toString(36).slice(2,7);
    setInfo(id,{x:1,kode:a.kode,m:+f.get('m')||0,pagu:String(f.get('pagu')||'').replace(/[^\d]/g,'')});L.innerHTML='';openId=id;rerender();toast('Pelaksanaan tambahan dibuat.')};
}
function confirmBox(msg,ok){const L=document.getElementById('layer');L.innerHTML='<div class="ov" data-a="close"></div><div class="card" role="alertdialog" style="position:fixed;z-index:42;left:50%;top:30%;transform:translateX(-50%);width:min(420px,92vw)"><p style="margin-top:0">'+esc(msg)+'</p><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn" data-a="close">Batal</button><button class="btn pri" id="okb" style="background:var(--r);border-color:var(--r)">Ya, hapus</button></div></div>';document.getElementById('okb').onclick=()=>{L.innerHTML='';ok()}}

/* ---------- unggah KAK ---------- */
function kakDate(s,short){const m=/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}:\d{2}))?/.exec(String(s||''));if(!m)return String(s||'');const d=new Date(+m[1],+m[2]-1,+m[3]);return short?d.getDate()+' '+BLN[d.getMonth()]:fd(d)+(m[4]?' '+m[4]:'')}
const b64=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=no;r.readAsDataURL(f)});
const needV25=e=>e&&e.code==='unknown_action'?'Fitur ini butuh Code.gs v2.5 (tempel & deploy ulang).':(e&&e.message)||'gagal';
async function uploadDoc(input){
  const id=openId,k=input.dataset.up,files=[...input.files];input.value='';if(!id||!files.length)return;
  if(!navigator.onLine||!API){toast('Perlu koneksi internet untuk mengunggah.');return}
  const big=files.find(f=>f.size>15*1024*1024);if(big){toast('Maksimal 15 MB per berkas: '+big.name);return}
  const p=runs().find(x=>x.id===id);const it=ALLDOCS.find(d=>d.k===k);let last=null,n=0;
  for(const f of files){n++;toast('Mengunggah '+(files.length>1?n+'/'+files.length+' ':'')+f.name+' …');
    try{last=await api('uploadDoc',{id,k,label:BLN[p?p.m:0]+' '+YEAR,name:f.name,mime:f.type||'',data:await b64(f),by:ME||'Tanpa nama'})}
    catch(e){toast('Gagal mengunggah '+f.name+': '+needV25(e));return}}
  const ln=files.length>1?last.folder:last.url;
  setDoc(id,k,{v:1,tg:((rec(id).d||{})[k]||{}).tg||ymd(new Date()),ln});buzz();if(openId===id){panel();VD=1}
  toast('✓ '+(it?it.nm:k)+': '+files.length+' berkas tersimpan di Drive.');
}
async function makeLap(){
  const id=openId;const p=runs().find(x=>x.id===id);if(!p)return;if(!navigator.onLine||!API){toast('Perlu koneksi internet.');return}
  const a=p.a,i=p.r.i||{};const ra=(i.ra&&typeof i.ra==='object')?i.ra:{};const nm={};a.rab.forEach(r=>{if(r.akun){const c=r.akun.slice(0,6);nm[c]=nm[c]||r.akun}});
  const d={id,kode:a.kode,nama:a.nama,bulan:BLN[p.m]+' '+YEAR,mulai:i.mulai||'',selesai:i.selesai||'',lokasi:i.lok||a.lokasi,pic:a.pic.trim(),mek:a.mek.trim(),output:outN(a.output),target:a.target,
    l:+i.l||0,p:+i.p||0,cap:i.cap||'',cat:i.cat||'',pagu:p.pg,real:+i.real||0,um:+i.um||0,by:ME||'',
    rab:Object.keys(nm).map(c=>({akun:nm[c],real:+ra[c]||0})),docs:ALLDOCS.filter(x=>dv(p,x.k)!==2).map(x=>{const o=(p.r.d||{})[x.k]||{};return{nm:x.nm,ok:dv(p,x.k)===1,ln:safeUrl(o.ln)}})};
  toast('Membuat draf laporan …');
  try{const res=await api('laporan',{d});setInfo(id,{lapDoc:res.url});if(openId===id){panel();VD=1}toast('Draf laporan siap.');window.open(res.url,'_blank','noopener')}
  catch(e){toast('Gagal membuat draf: '+needV25(e))}
}
async function uploadKak(input){
  const f=input.files&&input.files[0];const kode=input.dataset.kode;input.value='';if(!f||!kode)return;
  if(!/\.(docx?|pdf)$/i.test(f.name)){toast('Pilih berkas .doc, .docx, atau .pdf.');return}
  if(f.size>15*1024*1024){toast('Ukuran berkas maksimal 15 MB.');return}
  if(!navigator.onLine){toast('Perlu internet untuk mengunggah KAK.');return}
  const lbl=document.querySelector('label[for=kakf]');if(lbl){lbl.textContent='Mengunggah…';lbl.style.pointerEvents='none'}
  try{
    const data=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=no;r.readAsDataURL(f)});
    const res=await api('uploadKak',{kode,name:f.name,mime:f.type||'',data,by:ME||'Tanpa nama'});
    const a=ACT[kode];if(a){a.kak=safeUrl(res.url)||a.kak;a.kakUpd=res.upd||'';a.kakBy=res.oleh||ME}
    toast('KAK revisi tersimpan di Drive dan tautan dashboard diperbarui.');
    try{await loadConfig()}catch(e){}
  }catch(e){toast(e.code==='unknown_action'?'Fitur ini butuh Code.gs v2.4 (minta koordinator memperbarui Apps Script).':'Gagal mengunggah: '+(e.message||'periksa koneksi'))}
  rerender();
}

/* ---------- unggah KAK massal ---------- */
const STOP=new Set('smias kak kerangka acuan kerja kegiatan revisi rev final draft dan di ke dari untuk dengan bersama serta para yang atau tingkat pada januari februari maret april mei juni juli agustus september oktober november desember jan feb mar apr jun jul agu agt sep okt nov des docx doc pdf copy salinan'.split(' '));
const toks=s=>String(s||'').toLowerCase().replace(/\.(docx?|pdf)$/,'').replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w.length>1&&!STOP.has(w)&&!/^\d+$/.test(w));
function matchKak(name){
  const m=/(\d+\.\d+\.\d+\.\d+\.\d+)/.exec(name);if(m&&ACT[m[1]])return{kode:m[1],score:1,how:'kode'};
  const nn=/^\s*(\d{1,2})[\s._-]/.exec(name);const byNo=nn?ACTS[+nn[1]-1]:null;
  const ft=new Set(toks(name));
  const j=t=>{const at=new Set(toks(t));if(!at.size)return 0;let hit=0;at.forEach(w=>{if(ft.has(w))hit++});return hit/new Set([...at,...ft]).size};const sc=a=>Math.max(j(a.nama),a.kakJudul?j(a.kakJudul):0);
  const all=ACTS.map(a=>({kode:a.kode,score:sc(a)+(byNo&&a.kode===byNo.kode?.35:0)})).sort((x,y)=>y.score-x.score);
  const best=all[0]||{kode:'',score:0},second=(all[1]||{score:0}).score;
  if(best.score<0.2)return{kode:'',score:best.score};
  return{kode:best.kode,score:best.score,how:best.score-second<0.06?'ragu':'judul'};
}
let BULK=[];
function bulkForm(){
  const L=document.getElementById('layer');openId=null;BULK=[];
  L.innerHTML='<div class="ov" data-a="close"></div><aside class="panel" role="dialog" aria-modal="true" aria-label="Unggah KAK massal"><div class="ph"><div><h2>Unggah KAK massal</h2><div class="sm mute">Pilih semua berkas KAK revisi (atau satu folder). Dashboard mencocokkan setiap berkas dengan kegiatannya; periksa lalu unggah.</div></div><button class="x" data-a="close" aria-label="Tutup">×</button></div><div class="pb" id="bulkb">'+
   '<div class="card" style="display:flex;gap:8px;flex-wrap:wrap"><label class="btn pri" for="bkf">Pilih berkas</label><input type="file" id="bkf" multiple accept=".doc,.docx,.pdf" hidden>'+
   '<label class="btn" for="bkd">Pilih folder</label><input type="file" id="bkd" webkitdirectory multiple hidden><p class="sm mute" style="margin:4px 0 0;width:100%">Di HP gunakan <b>Pilih berkas</b> lalu tandai semua berkas. Format .doc, .docx, atau .pdf, maksimal 15 MB per berkas. Versi lama tiap KAK otomatis dipindah ke "Arsip KAK".</p></div><div id="bkl"></div></div></aside>';
}
function bulkPick(files){
  BULK=[...files].filter(f=>/\.(docx?|pdf)$/i.test(f.name)&&!/^~\$/.test(f.name)).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true})).map(f=>{const m=matchKak(f.name);return{f,kode:m.kode,how:m.how||'',st:''}});
  bulkList();
}
function bulkList(){
  const el=document.getElementById('bkl');if(!el)return;
  if(!BULK.length){el.innerHTML='<div class="card mute">Tidak ada berkas .doc/.docx/.pdf yang dipilih.</div>';return}
  const cnt={};BULK.forEach(b=>{if(b.kode)cnt[b.kode]=(cnt[b.kode]||0)+1});
  const ok=BULK.filter(b=>b.kode&&b.f.size<=15*1024*1024&&b.st!=='ok').length;const unm=BULK.filter(b=>!b.kode).length;const dup=Object.values(cnt).filter(n=>n>1).length;
  el.innerHTML='<div class="card"><div class="ch"><div><b>'+BULK.length+' berkas</b> · '+(BULK.length-unm)+' cocok'+(unm?' · <span style="color:var(--o)">'+unm+' belum cocok</span>':'')+(dup?' · <span style="color:var(--r)">'+dup+' kegiatan dobel</span>':'')+'</div><button class="btn pri" data-a="bulk-go"'+(ok&&!BULK.busy?'':' disabled')+'>'+(BULK.busy?'Mengunggah…':'Unggah '+ok+' berkas')+'</button></div>'+
   '<div class="bkt">'+BULK.map((b,i)=>{const big=b.f.size>15*1024*1024;const warn=!b.kode?'Pilih kegiatan':b.how==='ragu'?'Periksa':cnt[b.kode]>1?'Dobel':'';
     return '<div class="bkr'+(b.st==='ok'?' done':'')+'"><div class="bkn"><b>'+esc(b.f.name)+'</b><span class="sm mute">'+(b.f.size/1024/1024).toFixed(1)+' MB'+(big?' · <span style="color:var(--r)">terlalu besar</span>':'')+'</span></div>'+
      '<select data-bk="'+i+'" aria-label="Kegiatan untuk '+esc(b.f.name)+'"'+(BULK.busy||b.st==='ok'?' disabled':'')+'><option value="">— lewati —</option>'+ACTS.map(a=>'<option value="'+esc(a.kode)+'"'+(a.kode===b.kode?' selected':'')+'>'+esc(a.kode)+' · '+esc(a.nama.slice(0,60))+'</option>').join('')+'</select>'+
      '<span class="bks">'+(b.st==='ok'?'<span class="badge s-selesai">✓ Terunggah</span>':b.st==='run'?'<span class="badge s-berjalan">Mengunggah…</span>':b.st?'<span class="badge s-tunda" title="'+esc(b.st)+'">Gagal</span>':warn?'<span class="badge '+(warn==='Periksa'?'s-berjalan':'s-tunda')+'">'+warn+'</span>':'<span class="badge s-persiapan">Siap</span>')+'</span></div>'}).join('')+'</div></div>';
}
async function bulkGo(){
  if(BULK.busy)return;if(!navigator.onLine){toast('Perlu internet untuk mengunggah.');return}
  BULK.busy=true;bulkList();let n=0,fail=0;
  for(const b of BULK){if(!b.kode||b.st==='ok'||b.f.size>15*1024*1024)continue;b.st='run';bulkList();
    try{const data=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]||'');r.onerror=no;r.readAsDataURL(b.f)});
      const res=await api('uploadKak',{kode:b.kode,name:b.f.name,mime:b.f.type||'',data,by:ME||'Tanpa nama'});
      const a=ACT[b.kode];if(a){a.kak=safeUrl(res.url)||a.kak;a.kakUpd=res.upd||'';a.kakBy=res.oleh||ME}b.st='ok';n++}
    catch(e){b.st=e.code==='unknown_action'?'Butuh Code.gs v2.4':(e.message||'gagal');fail++;if(e.code==='unknown_action'){BULK.forEach(x=>{if(x.st==='')x.st='Butuh Code.gs v2.4'});break}}
    bulkList()}
  BULK.busy=false;bulkList();try{await loadConfig()}catch(e){}rerender(false,true);
  toast(n+' KAK terunggah'+(fail?', '+fail+' gagal (lihat daftar)':'')+'.');
}

/* ---------- indikator & isu ---------- */
const PRC={Tinggi:'s-tunda',Sedang:'s-berjalan',Rendah:'s-belum'};
const ISTAT=['Terbuka','Dalam proses','Selesai','Ditunda'];
const ISC={Terbuka:'s-tunda','Dalam proses':'s-berjalan',Selesai:'s-selesai',Ditunda:'s-belum'};
let ISUF={st:'aktif',pr:'',jn:'',q:''};
function isuAll(){
  const out=[];const seen=new Set();
  (ISU||[]).forEach(r=>{const no=String(r.no).trim();if(!no)return;seen.add(no);const o=((TR['isu_'+no]||{}).i)||{};
    out.push({no,kode:o.kode??String(r.kode||''),jenis:o.jenis??String(r.jenis||''),isu:o.isu??String(r.isu||''),dampak:o.dampak??String(r.dampak||''),usulan:o.usulan??String(r.usulan_tindak_lanjut||''),
      prio:o.prio??String(r.prioritas||''),status:o.status??(String(r.status||'')||'Terbuka'),ke:o.ke??String(r.ditujukan_ke||''),tl:o.tl??String(r.tindak_lanjut_terakhir||''),by:o.by||'',t:o.t||0,upd:String(r.diperbarui||'')})});
  Object.keys(TR).forEach(id=>{if(id.indexOf('isu_')!==0)return;const no=id.slice(4);if(seen.has(no))return;const o=TR[id].i||{};if(!o.isu)return;
    out.push({no,kode:o.kode||'',jenis:o.jenis||'',isu:o.isu,dampak:o.dampak||'',usulan:o.usulan||'',prio:o.prio||'Sedang',status:o.status||'Terbuka',ke:o.ke||'',tl:o.tl||'',by:o.by||'',t:o.t||0,upd:'',baru:1})});
  return out;
}
const kodeMatch=(field,kode)=>String(field||'').split(/[;,]/).map(x=>x.trim()).some(t=>t&&(t===kode||(/\.x$/i.test(t)&&kode.indexOf(t.slice(0,-1))===0)));
const isuOpen=kode=>ISU?isuAll().filter(x=>x.status!=='Selesai'&&kodeMatch(x.kode,kode)):[];
function indVal(r,P){
  const no=String(r.no).trim();const o=((TR['ind_'+no]||{}).i)||{};const auto=String(r.otomatis||'').trim();
  let cap;if(auto==='peserta_l'||auto==='peserta_p'){const f=auto==='peserta_l'?'l':'p';cap=(P||runs()).reduce((a,p)=>a+(+(p.r.i||{})[f]||0),0)}else cap=o.cap!==undefined?o.cap:r.capaian_2027;
  const base=num(r.baseline),tgt=String(r.target??'').trim()===''?null:num(r.target),sd=String(r.capaian_sd_2026??'').trim()===''?null:num(r.capaian_sd_2026);
  const c27=String(cap??'').trim()===''?null:num(cap);const skor=/skor/i.test(String(r.satuan||''));
  const now=skor?(c27??sd??base):((sd||0)+(c27||0));
  const p=tgt===null?null:skor?(tgt===base?0:Math.max(0,Math.min(1,(now-base)/(tgt-base)))):(tgt?Math.min(1,now/tgt):0);
  return{no,auto,cap:c27,sd,now,tgt,base,p,sv:o.sv??String(r.sumber_verifikasi||''),cat:o.cat??String(r.catatan||''),by:o.by||'',t:o.t||0,skor};
}
const fmtN=v=>v===null||v===undefined?'—':Number(v).toLocaleString('id-ID',{maximumFractionDigits:2});
function indMini(oc){
  if(!IND)return '';const rows=IND.filter(r=>String(r.outcome).trim()===oc);if(!rows.length)return '';const P=runs();
  return '<div class="indm"><b class="sm">Indikator</b>'+rows.map(r=>{const v=indVal(r,P);return '<div class="im"><div class="imt"><span>'+esc(r.indikator)+'</span><b>'+fmtN(v.now)+(v.tgt!==null?' / '+fmtN(v.tgt):'')+' '+esc(r.satuan||'')+'</b></div>'+(v.p!==null?'<div class="bar"><i style="width:'+Math.round(v.p*100)+'%;background:var(--g)"></i></div>':'<div class="sm mute">Target belum ditetapkan</div>')+'</div>'}).join('')+'<a class="lnk sm" href="#indikator">Kelola indikator →</a></div>';
}
function needServer(){return '<div class="card"><h2>Perlu pembaruan Apps Script</h2><p class="mute">Fitur ini butuh Code.gs versi 2.3. Tempel Code.gs terbaru di editor Apps Script, lalu Deploy → Manage deployments → Edit → <b>New version</b>. Setelah itu buka Data & Sinkron → Muat ulang pengaturan.</p></div>'}
function indikator(P){
  if(!IND)return head('SMIAS Portal › Indikator','Indikator Prodoc','')+needServer();
  const vs=IND.map(r=>({r,v:indVal(r,P)}));const ok=vs.filter(x=>x.v.p!==null&&x.v.p>=1).length,withT=vs.filter(x=>x.v.p!==null).length,noT=vs.length-withT;
  let h=head('SMIAS Portal › Indikator',ok+' dari '+withT+' indikator bertarget sudah tercapai',(SET.lanskap?esc(SET.lanskap)+' · ':'')+'Target dari matriks hasil Prodoc. '+(noT?noT+' indikator belum punya target TNBTS. ':'')+'Isi capaian dari laporan yang sudah diverifikasi M&E, lengkap dengan sumber verifikasinya.');
  const ocs=[...new Set(IND.map(r=>String(r.outcome).trim()))];
  ocs.forEach((oc,ci)=>{h+='<h2 class="ih"><span class="dotc" style="background:'+PAL[ci%PAL.length]+'"></span>Outcome '+esc(oc)+(SET['outcome:'+oc]?' · <span class="mute">'+esc(SET['outcome:'+oc])+'</span>':'')+'</h2><div class="ind">';
    vs.filter(x=>String(x.r.outcome).trim()===oc).forEach(({r,v})=>{
      const keg=String(r.kegiatan_pendukung||'').split(/[;,]/).map(x=>x.trim()).filter(Boolean);
      h+='<div class="card ic"><div class="ich"><span class="code">'+esc(v.no)+'</span><b>'+esc(r.indikator)+'</b></div>'+
       '<div class="inum"><div><span>Baseline</span><b>'+fmtN(v.base)+'</b></div><div><span>'+(v.skor?'Nilai terkini':'Capaian kumulatif')+'</span><b>'+fmtN(v.now)+'</b></div><div><span>Target</span><b>'+(v.tgt===null?'—':fmtN(v.tgt))+'</b></div><div><span>Satuan</span><b>'+esc(r.satuan||'')+'</b></div></div>'+
       (v.p!==null?'<div class="bar big"><i style="width:'+Math.round(v.p*100)+'%;background:'+(v.p>=1?'var(--g)':'var(--b)')+'"></i></div><div class="sm mute">'+Math.round(v.p*100)+'% dari target'+(v.sd!==null?' · capaian s.d. 2026: '+fmtN(v.sd):'')+'</div>':'<div class="sm" style="color:var(--o)">Target TNBTS belum ditetapkan</div>')+
       (keg.length?'<div class="chips">'+keg.map(k=>ACT[k]?'<button class="chip sm" data-kq="'+esc(k)+'">'+esc(k)+'</button>':'<span class="chip sm">'+esc(k)+'</span>').join('')+'</div>':'')+
       '<div class="fr" style="margin-top:6px"><label class="fld">Capaian '+YEAR+(v.auto?' (otomatis dari peserta)':'')+'<input inputmode="decimal" data-ind="'+esc(v.no)+'" data-f="cap" value="'+esc(v.cap===null?'':String(v.cap))+'"'+(v.auto?' disabled':'')+'></label>'+
       '<label class="fld">Sumber verifikasi / tautan bukti<input data-ind="'+esc(v.no)+'" data-f="sv" value="'+esc(v.sv)+'"></label></div>'+(safeUrl(v.sv)?'<a class="lnk sm" href="'+esc(v.sv)+'" target="_blank" rel="noopener">Buka bukti ↗</a>':'')+
       '<label class="fld">Catatan<textarea rows="2" data-ind="'+esc(v.no)+'" data-f="cat">'+esc(v.cat)+'</textarea></label>'+(v.t?'<div class="sm mute">Diperbarui '+esc(v.by)+' · '+new Date(v.t).toLocaleString('id-ID')+'</div>':'')+'</div>'});
    h+='</div>'});
  return h;
}
function isu(P){
  if(!ISU)return head('SMIAS Portal › Isu','Isu & tindak lanjut','')+needServer();
  const all=isuAll();const q=ISUF.q.toLowerCase();
  const L=all.filter(x=>(ISUF.st==='aktif'?(x.status==='Terbuka'||x.status==='Dalam proses'):!ISUF.st||x.status===ISUF.st)&&(!ISUF.pr||x.prio===ISUF.pr)&&(!ISUF.jn||x.jenis===ISUF.jn)&&(!q||(x.kode+' '+x.isu+' '+x.ke+' '+x.usulan).toLowerCase().includes(q)));
  const hi=all.filter(x=>x.prio==='Tinggi'&&x.status!=='Selesai').length,open=all.filter(x=>x.status!=='Selesai').length,done=all.filter(x=>x.status==='Selesai').length;
  let h=head('SMIAS Portal › Isu & tindak lanjut',open+' isu belum selesai, '+hi+' prioritas tinggi','Isu AWP/B '+YEAR+' yang perlu diklarifikasi atau ditindaklanjuti. Perbarui status dan tindak lanjut terakhir; perubahan tercatat di sheet Isu.',
    '<button class="btn pri noprint" data-a="isu-new">+ Isu baru</button>');
  h+='<div class="pipe" style="margin-bottom:14px"><div><b style="color:var(--r)">'+hi+'</b><span>Prioritas tinggi terbuka</span></div><div><b>'+all.filter(x=>x.status==='Terbuka').length+'</b><span>Terbuka</span></div><div><b style="color:var(--o)">'+all.filter(x=>x.status==='Dalam proses').length+'</b><span>Dalam proses</span></div><div><b style="color:var(--g)">'+done+'</b><span>Selesai</span></div><div><b>'+all.length+'</b><span>Total</span></div></div>';
  const jen=[...new Set(all.map(x=>x.jenis).filter(Boolean))];
  h+='<div class="flt noprint"><input type="search" id="iq" placeholder="Cari kode, isu, PIC…" value="'+esc(ISUF.q)+'" aria-label="Cari isu">'+
    '<select id="ist" aria-label="Status"><option value="aktif"'+(ISUF.st==='aktif'?' selected':'')+'>Belum selesai</option><option value=""'+(ISUF.st===''?' selected':'')+'>Semua status</option>'+ISTAT.map(s=>'<option'+(ISUF.st===s?' selected':'')+'>'+s+'</option>').join('')+'</select>'+
    '<select id="ipr" aria-label="Prioritas"><option value="">Semua prioritas</option>'+['Tinggi','Sedang','Rendah'].map(s=>'<option'+(ISUF.pr===s?' selected':'')+'>'+s+'</option>').join('')+'</select>'+
    '<select id="ijn" aria-label="Jenis"><option value="">Semua jenis</option>'+jen.map(s=>'<option'+(ISUF.jn===s?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select></div>';
  if(!L.length)h+='<div class="card mute">Tidak ada isu yang cocok dengan filter.</div>';
  const order={Tinggi:0,Sedang:1,Rendah:2};
  L.sort((a,b)=>(a.status==='Selesai')-(b.status==='Selesai')||(order[a.prio]??3)-(order[b.prio]??3)||String(a.no).localeCompare(String(b.no),undefined,{numeric:true}));
  h+='<div class="isl">'+L.map(x=>{const ks=String(x.kode||'').split(/[;,]/).map(t=>t.trim()).filter(Boolean);
    return '<div class="card is'+(x.status==='Selesai'?' done':'')+'"><div class="ish"><span class="code">#'+esc(x.no)+'</span><span class="badge '+(PRC[x.prio]||'s-belum')+'">'+esc(x.prio||'—')+'</span>'+(x.jenis?'<span class="tag">'+esc(x.jenis)+'</span>':'')+ks.map(k=>ACT[k]?'<button class="chip sm" data-kq="'+esc(k)+'">'+esc(k)+'</button>':'<span class="chip sm">'+esc(k)+'</span>').join('')+'<span class="badge '+(ISC[x.status]||'s-belum')+'" style="margin-left:auto">'+esc(x.status)+'</span></div>'+
      '<p class="it1">'+esc(x.isu)+'</p>'+(x.dampak?'<p class="sm"><b>Dampak:</b> '+esc(x.dampak)+'</p>':'')+(x.usulan?'<p class="sm"><b>Usulan:</b> '+esc(x.usulan)+'</p>':'')+
      '<div class="fr"><label class="fld">Status<select data-isu="'+esc(x.no)+'" data-f="status">'+ISTAT.map(s=>'<option'+(x.status===s?' selected':'')+'>'+s+'</option>').join('')+'</select></label><label class="fld">Ditujukan ke<input data-isu="'+esc(x.no)+'" data-f="ke" value="'+esc(x.ke)+'"></label></div>'+
      '<label class="fld" style="margin-top:8px">Tindak lanjut terakhir<textarea rows="2" data-isu="'+esc(x.no)+'" data-f="tl" placeholder="mis. Sudah dikonfirmasi FO 15/1, revisi RAB diajukan">'+esc(x.tl)+'</textarea></label>'+
      (x.t?'<div class="sm mute" style="margin-top:6px">Diperbarui '+esc(x.by)+' · '+new Date(x.t).toLocaleString('id-ID')+'</div>':x.upd?'<div class="sm mute" style="margin-top:6px">Diperbarui '+esc(x.upd)+'</div>':'')+'</div>'}).join('')+'</div>';
  return h;
}
function isuForm(){
  const L=document.getElementById('layer');openId=null;
  L.innerHTML='<div class="ov" data-a="close"></div><aside class="panel" role="dialog" aria-modal="true" aria-label="Isu baru"><div class="ph"><div><h2>Isu baru</h2><div class="sm mute">Akan tercatat di sheet Isu dengan status Terbuka.</div></div><button class="x" data-a="close" aria-label="Tutup">×</button></div><form class="pb" id="isuf">'+
   '<div class="card" style="display:grid;gap:10px"><label class="fld">Kegiatan terkait<select name="kode"><option value="">— Umum / lintas kegiatan —</option>'+ACTS.map(a=>'<option value="'+esc(a.kode)+'">'+esc(a.kode)+' · '+esc(a.nama.slice(0,70))+'</option>').join('')+'</select></label>'+
   '<div class="fr"><label class="fld">Jenis<select name="jenis">'+['RAB','Standar biaya','Jadwal','Mekanisme','Safeguards','Kesenjangan','Administrasi','SOP','Lapangan','Lainnya'].map(j=>'<option>'+j+'</option>').join('')+'</select></label><label class="fld">Prioritas<select name="prio"><option>Tinggi</option><option selected>Sedang</option><option>Rendah</option></select></label></div>'+
   '<label class="fld">Isu<textarea name="isu" rows="3" required></textarea></label><label class="fld">Dampak<textarea name="dampak" rows="2"></textarea></label><label class="fld">Usulan tindak lanjut<textarea name="usulan" rows="2"></textarea></label><label class="fld">Ditujukan ke<input name="ke" placeholder="mis. FO / PLC"></label>'+
   '<button class="btn pri">Simpan isu</button></div></form></aside>';
  document.getElementById('isuf').onsubmit=ev=>{ev.preventDefault();const f=new FormData(ev.target);const v={};['kode','jenis','prio','isu','dampak','usulan','ke'].forEach(k=>v[k]=String(f.get(k)||'').trim().slice(0,1500));if(!v.isu)return;
    v.status='Terbuka';setInfo('isu_x'+Math.random().toString(36).slice(2,7),v);L.innerHTML='';ISUF.st='aktif';if(view!=='isu')location.hash='isu';else rerender();toast('Isu tersimpan.')};
}

/* ---------- grafik anggaran & kerangka hasil ---------- */
let DG='output',DM='pagu';
const PAL=['var(--c1)','var(--c2)','var(--c3)','var(--c4)','var(--c5)','var(--c6)','var(--c7)'];
const GROUPS={output:'Output',pic:'Pelaksana utama',akun:'Akun belanja',mek:'Mekanisme',komponen:'Komponen'};
const realOf=ps=>ps.reduce((a,p)=>a+(+(p.r.i||{}).real||0),0);
const outCode=o=>{const m=/Output\s+([\d.]+)/i.exec(outN(o));return m?m[1]:o};
const outDesc=o=>{const t=outN(o);const i=t.indexOf('·');return i>=0?t.slice(i+1).trim():t};
function budgetGroups(P,by,metric){
  const m={};const add=(k,pg,re,kode)=>{const g=m[k]||(m[k]={k,pagu:0,real:0,keg:new Set()});g.pagu+=pg;g.real+=re;if(kode)g.keg.add(kode)};
  if(by==='akun'){const nm={};ACTS.forEach(a=>a.rab.forEach(r=>{if(!r.akun)return;const c=r.akun.slice(0,6);if(!nm[c]||r.akun.length<nm[c].length)nm[c]=r.akun;add(c,r.tot,0,a.kode)}));Object.values(m).forEach(g=>g.nm=nm[g.k]);}
  else P.forEach(p=>{const a=p.a;let k,nm;
    if(by==='output'){k=a.output;nm=outCode(k)+' · '+outDesc(k)}
    else if(by==='pic'){k=(a.pic||'Belum ada PIC').split(/,|;|\//)[0].trim()||'Belum ada PIC';nm=k}
    else if(by==='mek'){k=(a.mek||'Belum ditentukan').trim();nm=k}
    else{k=a.kode.split('.')[0];nm=SET['komponen:'+k]||('Komponen '+k)}
    add(k,p.pg,+(p.r.i||{}).real||0,a.kode);if(nm)m[k].nm=nm});
  const arr=Object.values(m).map(g=>Object.assign(g,{v:metric==='real'?g.real:g.pagu,n:g.keg.size}));
  arr.sort((a,b)=>b.v-a.v||b.pagu-a.pagu);
  if(arr.length>7){const rest=arr.splice(6);arr.push(rest.reduce((o,g)=>(o.pagu+=g.pagu,o.real+=g.real,o.v+=g.v,o.n+=g.n,o),{k:'lain',nm:'Lainnya ('+rest.length+' kelompok)',pagu:0,real:0,v:0,n:0}))}
  return arr;
}
const gFl=g=>g.k==='lain'?'':DG==='output'?'o='+encodeURIComponent(g.k)+';go=kegiatan':DG==='akun'?'mk='+g.k+';go=keuangan':DG==='komponen'?'':'q='+encodeURIComponent(g.nm||g.k)+';go=kegiatan';
function donut(arr,total,center,sub){
  const R=80,C=2*Math.PI*R;let off=0;
  const seg=arr.map((g,i)=>{const f=total?g.v/total:0;const len=f*C;const mid=(off+len/2)/C*2*Math.PI-Math.PI/2;
    const lx=100+Math.cos(mid)*R,ly=100+Math.sin(mid)*R;
    const fl=gFl(g);const o='<circle'+(fl?' class="seg" data-fl="'+esc(fl)+'"':'')+' r="'+R+'" cx="100" cy="100" fill="none" stroke="'+PAL[i%PAL.length]+'" stroke-width="34" stroke-dasharray="'+Math.max(0,len-1.2)+' '+C+'" stroke-dashoffset="'+(-off)+'" transform="rotate(-90 100 100)"><title>'+esc(g.nm)+': '+rp(g.v)+'</title></circle>'+
      (f>=.06?'<text x="'+lx+'" y="'+(ly+4)+'" text-anchor="middle" font-size="11" font-weight="700" class="pl">'+Math.round(f*100)+'%</text>':'');
    off+=len;return o}).join('');
  return '<svg class="donut" viewBox="0 0 200 200" role="img" aria-label="Diagram donat anggaran"><circle r="'+R+'" cx="100" cy="100" fill="none" stroke="var(--line)" stroke-width="34"/>'+seg+
    '<text x="100" y="98" text-anchor="middle" font-size="19" font-weight="800" fill="var(--ink)">'+esc(center)+'</text><text x="100" y="117" text-anchor="middle" font-size="10" fill="var(--mute)">'+esc(sub)+'</text></svg>';
}
function budgetSection(P){
  const metric=(DG==='akun')?'pagu':DM;
  const arr=budgetGroups(P,DG,metric);const total=arr.reduce((a,g)=>a+g.v,0);const pagu=P.reduce((a,p)=>a+p.pg,0),re=realOf(P);
  const top=arr[0];const nKeg=ACTS.length;
  const title=metric==='real'?(re?rpS(re)+' terealisasi, '+(top?Math.round(top.v/total*100)+'% di '+(DG==='output'?'Output '+outCode(top.k):top.nm):''):'Belum ada realisasi yang diinput'):
    rpS(pagu).replace('Rp ','Rp')+' untuk '+(SET.lanskap||'tapak TNBTS')+(top&&total?', '+Math.round(top.v/total*100)+'% di '+(DG==='output'?'Output '+outCode(top.k):DG==='komponen'?top.nm.split('·')[0].trim():top.nm):'');
  let h='<section class="card viz"><div class="eyebrow">Anggaran '+YEAR+' · gambaran global</div><div class="ch"><h2 class="big">'+esc(title)+'</h2>'+
    '<div class="vctl noprint"><select id="dg" aria-label="Kelompokkan menurut">'+Object.keys(GROUPS).map(k=>'<option value="'+k+'"'+(DG===k?' selected':'')+'>'+GROUPS[k]+'</option>').join('')+'</select>'+
    '<div class="seg sm2" role="group" aria-label="Ukuran">'+[['pagu','Pagu'],['real','Realisasi']].map(x=>'<button data-dm="'+x[0]+'" class="'+(metric===x[0]?'on':'')+'"'+(DG==='akun'&&x[0]==='real'?' disabled title="Realisasi tidak dicatat per akun"':'')+'>'+x[1]+'</button>').join('')+'</div></div></div>';
  if(!total){return h+'<p class="mute">'+(metric==='real'?'Isi kolom Realisasi / SPJ pada pelaksanaan untuk melihat grafik ini.':'Belum ada data anggaran.')+'</p></section>'}
  h+='<div class="vgrid"><div class="dwrap">'+donut(arr,total,rpS(total).replace('Rp ','Rp'),DG==='akun'?nKeg+' kegiatan':(DG==='output'||DG==='komponen'?arr.reduce((a,g)=>a+g.n,0):nKeg)+' kegiatan')+'</div><div><ul class="leg">'+
    arr.map((g,i)=>'<li'+(gFl(g)?' class="click" data-fl="'+esc(gFl(g))+'" title="Ketuk untuk menyaring"':'')+'><i style="background:'+PAL[i%PAL.length]+'"></i><div><b>'+esc(g.nm||g.k)+'</b><span class="sm mute">'+g.n+' kegiatan'+(metric==='pagu'&&DG!=='akun'?' · realisasi '+rpS(g.real)+' ('+pct(g.real,g.pagu).toLocaleString('id-ID')+'%)':'')+'</span></div><b class="amt">'+rpS(g.v).replace('Rp ','Rp')+'</b></li>').join('')+'</ul>';
  const share=arr.slice(0,3).map(g=>(DG==='output'?'Output '+outCode(g.k):g.nm)+' '+Math.round(g.v/total*100)+'%').join(' · ');
  h+='<div class="note"><b>'+GROUPS[DG]+':</b> '+esc(share)+'. Total pagu '+rp(pagu)+'; realisasi '+rp(re)+' ('+pct(re,pagu).toLocaleString('id-ID')+'%).</div></div></div>';
  return h+'<div class="src"><span class="ft">Fakta</span> pagu dari sheet Kegiatan/RAB (AWP/B '+YEAR+'); realisasi dari isian tim.</div></section>';
}
function frameworkSection(P){
  const outs=[...new Set(ACTS.map(a=>a.output))].sort((a,b)=>outCode(a).localeCompare(outCode(b),undefined,{numeric:true}));
  if(!outs.length)return '';
  const oc={};outs.forEach(o=>{const c=outCode(o).split('.').slice(0,2).join('.');(oc[c]=oc[c]||[]).push(o)});
  const keys=Object.keys(oc).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
  let h='<section class="card viz fw"><div class="eyebrow">Kerangka hasil '+YEAR+'</div><h2 class="big">Kegiatan tapak '+YEAR+' mendorong '+keys.length+' outcome proyek</h2><div class="fwgrid" style="--n:'+Math.min(keys.length,4)+'">';
  keys.forEach((c,ci)=>{const ps=P.filter(p=>oc[c].includes(p.a.output));const pg=ps.reduce((a,p)=>a+p.pg,0),re=realOf(ps);const sel=ps.filter(p=>status(p)==='selesai').length;
    h+='<div class="fwcol"><div class="oc" style="background:'+PAL[ci%PAL.length]+'"><b>Outcome '+esc(c)+'</b><span>'+esc(SET['outcome:'+c]||'')+'</span><div class="ocm">'+rpS(pg)+' · '+sel+'/'+ps.length+' pelaksanaan selesai</div></div><div class="arrow" aria-hidden="true">↑</div>';
    oc[c].forEach(o=>{const po=ps.filter(p=>p.a.output===o);const pgo=po.reduce((a,p)=>a+p.pg,0),reo=realOf(po);const so=po.filter(p=>status(p)==='selesai').length;const nk=new Set(po.map(p=>p.kode)).size;
      h+='<div class="oput"><b>Output '+esc(outCode(o))+'</b><span>'+esc(outDesc(o))+'</span><div class="om"><span>'+nk+' kegiatan · '+rpS(pgo)+'</span><span>'+so+'/'+po.length+' selesai</span></div><div class="bar"><i style="width:'+pct(so,po.length)+'%;background:'+PAL[ci%PAL.length]+'"></i></div><div class="sm mute">Realisasi '+rpS(reo)+' ('+pct(reo,pgo).toLocaleString('id-ID')+'%)</div></div>'});
    h+=indMini(c)+'</div>'});
  h+='</div>'+(SET.indikator_inti?'<p class="sm mute" style="margin:14px 0 0">'+esc(SET.indikator_inti)+'</p>':'')+'<div class="src"><span class="ft">Fakta</span> outcome & output: sheet Pengaturan (outcome:*, output:*); kode: AWP/B '+YEAR+'.</div></section>';
  return h;
}

/* ---------- interaksi ---------- */
function buzz(){try{if(navigator.vibrate)navigator.vibrate(12)}catch(e){}}
let PALI=0,PALR=[];
const PAGES=[['dashboard','Dashboard'],['tugas','Tugas saya'],['indikator','Indikator'],['kegiatan','Kegiatan'],['timeline','Timeline'],['kalender','Kalender'],['peta','Peta TNBTS'],['rekap','Rekap bulanan'],['isu','Isu & tindak lanjut'],['keuangan','Keuangan'],['dokumen','Dokumen'],['data','Data & Sinkron']];
function palette(){
  const L=document.getElementById('layer');openId=null;
  L.innerHTML='<div class="ov" data-a="close"></div><div class="pal" role="dialog" aria-modal="true" aria-label="Pencarian cepat"><div class="palin"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="palq" placeholder="Cari kegiatan, kode, bulan, isu, MAK, halaman…" autocomplete="off" spellcheck="false"><button class="x" data-a="close" aria-label="Tutup">×</button></div><div id="palr" class="palr" role="listbox"></div><div class="palh sm mute">↑ ↓ pilih · Enter buka · Esc tutup · pintasan Ctrl K atau /</div></div>';
  PALI=0;palRender('');setTimeout(()=>{const q=document.getElementById('palq');if(q)q.focus()},10);
}
function palItems(){
  const it=[];
  PAGES.forEach(([v,n])=>it.push({g:'Halaman',t:n,s:'',run:()=>{closeLayer(true);location.hash=v}}));
  refLinks().forEach(x=>it.push({g:'Dokumen acuan',t:x.nm,s:'Buka di tab baru',run:()=>{closeLayer(true);window.open(x.u,'_blank','noopener')}}));
  ACTS.forEach(a=>(a.dok||[]).forEach(d=>it.push({g:'Dokumen kegiatan',t:d.nm,s:a.kode+' · '+a.nama,run:()=>{closeLayer(true);window.open(d.u,'_blank','noopener')}})));
  ACTS.forEach(a=>it.push({g:'Kegiatan',t:a.nama,s:a.kode+' · '+(a.pic||'')+' · '+rpS(a.pagu),run:()=>drill('q='+a.kode+';go=kegiatan')}));
  runs().forEach(p=>it.push({g:'Pelaksanaan',t:p.a.nama,s:p.kode+' · '+BLN[p.m]+' '+YEAR+' · '+STAT[status(p)],k:BLN[p.m]+' '+['januari','februari','maret','april','mei','juni','juli','agustus','september','oktober','november','desember'][p.m],run:()=>{openId=p.id;panel()}}));
  if(ISU)isuAll().forEach(x=>it.push({g:'Isu',t:'#'+x.no+' '+x.isu,s:(x.kode||'umum')+' · '+x.status+' · '+(x.prio||''),run:()=>{ISUF={st:'',pr:'',jn:'',q:String(x.isu).slice(0,40)};closeLayer(true);if(view==='isu')rerender();else location.hash='isu'}}));
  const ak={};ACTS.forEach(a=>a.rab.forEach(r=>{if(r.akun){const c=r.akun.slice(0,6);ak[c]=ak[c]||r.akun}}));
  Object.entries(ak).forEach(([c,n])=>it.push({g:'MAK',t:n,s:'Anggaran per MAK di Keuangan',run:()=>drill('mk='+c+';go=keuangan')}));
  return it;
}
function palRender(q){
  const toks=String(q||'').toLowerCase().split(/\s+/).filter(Boolean);
  const all=palItems();
  PALR=toks.length?all.filter(x=>{const h=(x.t+' '+x.s+' '+(x.k||'')+' '+x.g).toLowerCase();return toks.every(t=>h.includes(t))}).slice(0,40):all.filter(x=>x.g==='Halaman');
  if(!toks.length){const P=runs();const al=alerts(P).slice(0,5);al.forEach(x=>PALR.push({g:'Perlu tindakan',t:x.p.a.nama,s:x.p.kode+' · '+BLN[x.p.m]+' · '+x.d.nm,run:()=>{openId=x.p.id;panel()}}))}
  palPaint();
}
function palPaint(){
  const el=document.getElementById('palr');if(!el)return;let g='';
  el.innerHTML=PALR.length?PALR.map((x,i)=>{const hd=x.g!==g?'<div class="palg">'+esc(x.g)+'</div>':'';g=x.g;return hd+'<button class="pali'+(i===PALI?' on':'')+'" data-pal="'+i+'" role="option"><b>'+esc(x.t.length>90?x.t.slice(0,88)+'…':x.t)+'</b>'+(x.s?'<span>'+esc(x.s)+'</span>':'')+'</button>'}).join(''):'<p class="mute" style="padding:14px">Tidak ada hasil.</p>';
  const on=el.querySelector('.on');if(on)on.scrollIntoView({block:'nearest'});
}
function palRun(i){const x=PALR[i];if(!x)return;x.run()}

let CALM=null;
function kalender(P){
  const m=CALM!=null?CALM:(TODAY.getFullYear()===YEAR?TODAY.getMonth():0);CALM=m;
  const first=new Date(YEAR,m,1),days=new Date(YEAR,m+1,0).getDate();
  const ev={};const add=(d,x)=>{(ev[d]=ev[d]||[]).push(x)};const und=[];
  P.forEach(p=>{const i=p.r.i||{};const s=status(p);if(s==='batal')return;
    const a=pd(i.mulai),b=pd(i.selesai)||a;
    if(a){for(let d=new Date(a);d<=b;d=addD(d,1)){if(d.getFullYear()===YEAR&&d.getMonth()===m)add(d.getDate(),{k:'run',p,s,first:+d===+a})}}
    else if(p.m===m)und.push(p);
    deadlines(p).forEach(x=>{if(x.done)return;const d=x.due;if(d.getFullYear()===YEAR&&d.getMonth()===m)add(d.getDate(),{k:'due',p,nm:x.nm,late:TODAY>d,est:x.est})})});
  const grp=it=>{const runs=it.filter(x=>x.k==='run');const g={};it.filter(x=>x.k==='due').forEach(x=>{const k=x.nm.split(' ')[0];(g[k]=g[k]||[]).push(x)});return {runs,g}};
  const gchip=(k,xs,full)=>{const late=xs.some(x=>x.late);if(xs.length===1)return chip(xs[0]);
    return full?'<div class="cgr'+(late?' late':'')+'"><b>⏰ '+esc(k)+' · '+xs.length+' pelaksanaan</b><div class="cgc">'+xs.map(x=>'<button class="cpill" data-open="'+esc(x.p.id)+'" title="'+esc(x.nm)+' · '+esc(x.p.a.nama)+'">'+esc(x.p.kode)+'</button>').join('')+'</div></div>':
    '<button class="cev due'+(late?' late':'')+'" data-calm="'+m+'" data-scroll="ag" title="'+xs.length+' tenggat '+esc(k)+'">⏰ '+esc(k)+' ×'+xs.length+'</button>'};
  const chip=x=>x.k==='run'?'<button class="cev run" data-open="'+esc(x.p.id)+'" style="--c:'+COL[x.s]+'" title="'+esc(x.p.a.nama)+' · '+STAT[x.s]+'">'+esc(x.p.kode)+' '+esc(x.p.a.nama.slice(0,28))+'</button>':
    '<button class="cev due'+(x.late?' late':'')+'" data-open="'+esc(x.p.id)+'" title="Tenggat '+esc(x.nm)+' · '+esc(x.p.a.nama)+(x.est?' (perkiraan)':'')+'">⏰ '+esc(x.nm.split(' ')[0])+' · '+esc(x.p.kode)+'</button>';
  let h=head('SMIAS Portal › Kalender','Kalender '+BLN[m]+' '+YEAR,'Pelaksanaan (bertanggal) dan tenggat SOP. Ketuk item untuk membuka checklist.',
    '<div class="seg sm2 noprint"><button data-calm="'+Math.max(0,m-1)+'"'+(m?'':' disabled')+' aria-label="Bulan sebelumnya">‹</button><button data-calm="'+(TODAY.getFullYear()===YEAR?TODAY.getMonth():0)+'">Bulan ini</button><button data-calm="'+Math.min(11,m+1)+'"'+(m<11?'':' disabled')+' aria-label="Bulan berikutnya">›</button></div>');
  h+='<div class="mchips noprint">'+BLN.map((b,i)=>'<button class="chip sm2'+(i===m?' on':'')+'" data-calm="'+i+'">'+b+'</button>').join('')+'</div>';
  if(SET.kalender_id)h+='<div class="note noprint" style="margin-bottom:10px">Jadwal & tenggat ini juga tersinkron tiap pagi ke Google Calendar <b>SMIAS TNBTS '+YEAR+'</b>. <a class="lnk" href="https://calendar.google.com/calendar/u/0/r?cid='+encodeURIComponent(SET.kalender_id)+'" target="_blank" rel="noopener">Tambahkan ke kalender saya ↗</a></div>';
  h+='<div class="legend"><span style="--c:var(--b)">Pelaksanaan</span><span style="--c:var(--o)">Tenggat SOP</span><span style="--c:var(--r)">Tenggat lewat</span><span style="--c:var(--gs)">Libur / akhir pekan</span></div>';
  const off=(first.getDay()+6)%7;
  h+='<div class="card cal" style="padding:8px"><div class="cgrid">'+['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(d=>'<div class="ch2">'+d+'</div>').join('');
  for(let k=0;k<off;k++)h+='<div class="cc empty"></div>';
  for(let d=1;d<=days;d++){const dt=new Date(YEAR,m,d);const wk=dt.getDay()===0||dt.getDay()===6;const lb=LIBUR.has(ymd(dt));const it=ev[d]||[];
    h+='<div class="cc'+(wk||lb?' off':'')+(+dt===+TODAY?' today':'')+'"'+(lb?' title="Libur"':'')+'><div class="cd">'+d+(lb?' <span class="sm">libur</span>':'')+'</div>'+(()=>{const G=grp(it);const arr=G.runs.map(chip).concat(Object.entries(G.g).map(([k,xs])=>gchip(k,xs,0)));return arr.slice(0,3).join('')+(arr.length>3?'<span class="more2 sm mute">+'+(arr.length-3)+' lagi</span>':'')})()+'</div>'}
  h+='</div></div>';
  // agenda (selalu ada; di HP menjadi tampilan utama)
  const ds=Object.keys(ev).map(Number).sort((a,b)=>a-b);
  h+='<div class="card agenda" id="ag"><h2 style="margin-bottom:8px">Agenda '+BLN[m]+'</h2>'+(ds.length?ds.map(d=>{const dt=new Date(YEAR,m,d);return '<div class="ag'+(+dt===+TODAY?' today':'')+'"><div class="agd"><b>'+d+'</b><span>'+['Min','Sen','Sel','Rab','Kam','Jum','Sab'][dt.getDay()]+'</span></div><div class="agi">'+(()=>{const G=grp(ev[d]);return G.runs.map(chip).join('')+Object.entries(G.g).map(([k,xs])=>gchip(k,xs,1)).join('')})()+'</div></div>'}).join(''):'<p class="mute">Tidak ada pelaksanaan bertanggal atau tenggat di bulan ini.</p>')+'</div>';
  if(und.length)h+='<div class="card"><h2 style="margin-bottom:6px">Terjadwal '+BLN[m]+' (tanggal belum diisi)</h2><p class="sm mute" style="margin:0 0 8px">Isi tanggal mulai di panel pelaksanaan agar muncul di kalender.</p><div class="runs" style="border:0;background:none;padding:0">'+und.map(p=>{const s=status(p);return '<button class="run" data-open="'+esc(p.id)+'"><b>'+esc(p.kode)+'</b>'+badge(s)+'<span class="sm">'+esc(p.a.nama.slice(0,60))+'</span></button>'}).join('')+'</div></div>';
  return h;
}

/* ---------- peta ---------- */
let MAP=null,MLAY=null,BLAY=null,BASE=null,PK='',PB=(()=>{try{return localStorage.getItem('smias-peta-base')||'topo'}catch(e){return 'topo'}})();
const BASES={topo:['Topografi','https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png','© OpenStreetMap, SRTM · OpenTopoMap',17],
  sat:['Satelit','https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}','© Esri, Maxar, Earthstar',18],
  osm:['Jalan','https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png','© OpenStreetMap',19]};
function peta(P){
  const fp=filtered(P).filter(p=>status(p)!=='batal');
  const pts={};const un=[];
  fp.forEach(p=>{const L=lokOf((p.r.i||{}).lok||p.a.lokasi);if(!L.length){un.push(p);return}L.forEach(l=>{(pts[l.nm]=pts[l.nm]||{l,ps:[]}).ps.push(p)})});
  const arr=Object.values(pts).sort((a,b)=>b.ps.length-a.ps.length);
  let h=head('SMIAS Portal › Peta','Peta kegiatan '+YEAR+' di lanskap TNBTS',fp.length+' pelaksanaan di '+arr.length+' titik'+(un.length?' · '+un.length+' belum terpetakan':'')+'. Ketuk titik untuk melihat pelaksanaannya.',
    '<div class="seg sm2 noprint" role="group" aria-label="Peta dasar">'+Object.keys(BASES).map(k=>'<button data-pb="'+k+'" class="'+(PB===k?'on':'')+'">'+BASES[k][0]+'</button>').join('')+'</div>');
  h+=filters();
  h+='<div class="legend">'+['selesai','berjalan','pelaporan','persiapan','belum','tunda'].map(s=>'<span style="--c:'+COL[s]+'">'+STAT[s]+'</span>').join('')+'<span style="--c:#c2410c;border-radius:0">Batas TN (OSM)</span><span class="sm mute">Lingkaran putus-putus = lokasi tingkat kabupaten</span></div>';
  h+='<div class="mapwrap"><div id="map" role="region" aria-label="Peta TNBTS"></div><div class="mapside card">'+
    (PK&&pts[PK]?lokList(pts[PK]):'<h3 style="margin:0 0 8px">Titik kegiatan</h3>'+(arr.length?arr.map(x=>'<button class="lkrow" data-pk="'+esc(x.l.nm)+'"><i style="background:'+COL[domSt(x.ps)]+'"></i><span><b>'+esc(x.l.nm)+'</b><span class="sm mute">'+x.ps.length+' pelaksanaan · '+rpS(x.ps.reduce((s,p)=>s+p.pg,0))+'</span></span></button>').join(''):'<p class="mute">Tidak ada pelaksanaan pada filter ini.</p>'))+'</div></div>';
  if(un.length)h+='<details class="card" data-tg="unmap"'+(isOpen('unmap',0)?' open':'')+'><summary><b>Belum terpetakan ('+un.length+')</b> <span class="sm mute">— lokasinya umum/kosong. Isi "Lokasi pelaksanaan" di panel, atau tambah titik/alias di sheet Lokasi.</span></summary><div class="runs" style="border:0;background:none;padding:8px 0 0">'+un.map(p=>'<button class="run" data-open="'+esc(p.id)+'"><b>'+esc(p.kode)+' · '+BLN[p.m]+'</b>'+badge(status(p))+'<span class="sm">'+esc(p.a.nama.slice(0,60))+'</span><span class="sm mute">'+esc((p.r.i||{}).lok||p.a.lokasi||'lokasi kosong')+'</span></button>').join('')+'</div></details>';
  h+='<p class="sm mute">Koordinat titik bersifat perkiraan dan bisa dikoreksi di sheet <b>Lokasi</b> (nama, alias, lat, lng). Batas kawasan diambil dari OpenStreetMap saat online, lalu disimpan untuk offline. Peta dasar perlu internet; ubin yang pernah dibuka tersimpan sementara.</p>';
  setTimeout(()=>drawMap(arr),0);
  return h;
}
const CC={};function cssCol(v){if(CC[v])return CC[v];const e=document.createElement('i');e.style.color=v;document.body.appendChild(e);const c=getComputedStyle(e).color;e.remove();return CC[v]=c||'#1f5c3a'}
function domSt(ps){const o=['berjalan','pelaporan','persiapan','belum','tunda','selesai'];const ss=ps.map(status);return o.find(s=>ss.includes(s))||'belum'}
function lokList(x){return '<div class="ch" style="margin-bottom:6px"><h3 style="margin:0">'+esc(x.l.nm)+'</h3><button class="x" data-pk="" aria-label="Kembali ke daftar titik">×</button></div><div class="sm mute" style="margin-bottom:8px">'+x.ps.length+' pelaksanaan · pagu '+rpS(x.ps.reduce((s,p)=>s+p.pg,0))+'</div>'+
  x.ps.sort((a,b)=>a.m-b.m).map(p=>'<button class="lkrow" data-open="'+esc(p.id)+'"><i style="background:'+COL[status(p)]+'"></i><span><b>'+esc(p.kode)+' · '+BLN[p.m]+'</b><span class="sm">'+esc(p.a.nama.slice(0,70))+'</span><span class="sm mute">'+STAT[status(p)]+' · '+rpS(p.pg)+'</span></span></button>').join('')}
function setBase(){if(!MAP||!window.L)return;if(BASE)MAP.removeLayer(BASE);const b=BASES[PB]||BASES.topo;BASE=L.tileLayer(b[1],{attribution:b[2],maxZoom:b[3],subdomains:'abc',crossOrigin:true}).addTo(MAP);BASE.bringToBack();document.querySelectorAll('[data-pb]').forEach(x=>x.classList.toggle('on',x.dataset.pb===PB))}
function drawMap(arr){
  const el=document.getElementById('map');if(!el)return;
  if(!window.L){el.innerHTML='<p class="mute" style="padding:16px">Pustaka peta belum termuat. Muat ulang halaman saat online.</p>';return}
  if(MAP&&MAP.getContainer()!==el){MAP.remove();MAP=null;BASE=null;BLAY=null}
  if(!MAP){MAP=L.map(el,{zoomControl:true,attributionControl:true}).setView([-8.02,112.95],11);setBase();batas()}
  else{BASE&&BASE.bringToBack()}
  if(MLAY)MAP.removeLayer(MLAY);MLAY=L.layerGroup().addTo(MAP);
  const mx=Math.max(1,...arr.map(x=>x.ps.length));
  arr.forEach(x=>{const r=8+Math.round(14*Math.sqrt(x.ps.length/mx));const c=cssCol(COL[domSt(x.ps)]);
    const kab=x.l.j==='kabupaten';const m=L.circleMarker([x.l.lat,x.l.lng],{radius:r,color:kab?c:'#fff',weight:2,dashArray:kab?'4 3':null,fillColor:c,fillOpacity:kab?.3:.9}).addTo(MLAY);
    m.bindTooltip('<b>'+esc(x.l.nm)+'</b>'+(kab?' <i>(tingkat kabupaten)</i>':'')+'<br>'+x.ps.length+' pelaksanaan',{direction:'top'});
    m.on('click',()=>{PK=x.l.nm;rerender(false,true)});
    if(x.ps.length>1)L.marker([x.l.lat,x.l.lng],{icon:L.divIcon({className:'mcount'+(kab?' kab':''),html:String(x.ps.length),iconSize:[20,20]}),interactive:false}).addTo(MLAY)});
  if(!MAP._fit&&arr.length){MAP.fitBounds(L.latLngBounds(arr.map(x=>[x.l.lat,x.l.lng])),{padding:[30,30]});MAP._fit=1}
  if(PK){const x=arr.find(y=>y.l.nm===PK);if(x)MAP.setView([x.l.lat,x.l.lng],Math.max(MAP.getZoom(),12))}
  setTimeout(()=>MAP&&MAP.invalidateSize(),50);
}
const LSBT='smias-batas-tnbts-v1';
async function batas(){
  let gj=null;try{gj=JSON.parse(localStorage.getItem(LSBT)||'null')}catch(e){}
  const draw=g=>{if(!MAP||!g)return;if(BLAY)MAP.removeLayer(BLAY);BLAY=L.geoJSON(g,{style:{color:'#c2410c',weight:2.5,fill:true,fillOpacity:.04,dashArray:'6 4'},interactive:false}).addTo(MAP)};
  if(gj){draw(gj);return}
  if(!navigator.onLine)return;
  try{let g=null;
    if(/^https:\/\//.test(SET.batas_geojson||'')){g=await (await fetch(SET.batas_geojson)).json()}
    else{const q='[out:json][timeout:25];relation["boundary"="protected_area"]["name"~"Bromo Tengger Semeru",i];out geom;';
      const j=await (await fetch('https://overpass-api.de/api/interpreter',{method:'POST',body:'data='+encodeURIComponent(q)})).json();g=osmToGeo(j)}
    if(g&&(g.features||g.coordinates||g.geometry)){try{localStorage.setItem(LSBT,JSON.stringify(g))}catch(e){}draw(g)}
  }catch(e){}
}
function osmToGeo(j){const lines=[];(j.elements||[]).forEach(r=>(r.members||[]).forEach(m=>{if(m.type==='way'&&m.geometry&&m.role!=='inner')lines.push(m.geometry.map(p=>[+p.lon.toFixed(5),+p.lat.toFixed(5)]))}));
  return lines.length?{type:'FeatureCollection',features:[{type:'Feature',properties:{name:'TNBTS'},geometry:{type:'MultiLineString',coordinates:lines}}]}:null}

/* ---------- tema ---------- */
const LSTH='smias-theme',LSROLE='smias-role';
let THEME='auto',ROLE='',RM=null;
try{THEME=localStorage.getItem(LSTH)||'auto';ROLE=localStorage.getItem(LSROLE)||''}catch(e){}
const THI={auto:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/></svg>',
 light:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
 dark:'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>'};
const THN={auto:'Otomatis',light:'Terang',dark:'Gelap'};
function applyTheme(){
  const r=document.documentElement;if(THEME==='auto')r.removeAttribute('data-theme');else r.setAttribute('data-theme',THEME);
  const b=document.getElementById('theme');if(b){b.innerHTML=THI[THEME]+'<span>'+THN[THEME]+'</span>';b.setAttribute('aria-label','Tema tampilan: '+THN[THEME]+'. Ketuk untuk mengganti.')}
  const dark=THEME==='dark'||(THEME==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);
  const m=document.querySelector('meta[name=theme-color]');if(m)m.content=dark?'#16201a':'#1b5a38';
}
function setTheme(t){THEME=t;try{localStorage.setItem(LSTH,t)}catch(e){}applyTheme();if(view==='data')rerender(false,true);toast('Tema: '+THN[t])}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme);

/* ---------- langkah berikutnya ---------- */
function steps(p){
  const s=status(p);if(s==='batal'||s==='tunda'||s==='selesai')return [];
  const dl={};deadlines(p).forEach(d=>dl[d.k]=d.due);
  const i=p.r.i||{};const start=pd(i.mulai)||new Date(YEAR,p.m,1);const end=pd(i.selesai)||start;
  const out=[];
  STAGES.forEach((sg,si)=>sg.items.forEach(it=>{const k=it[0];if(it[3]||dv(p,k)>0)return;
    const due=si===0?dl.kak:si===1?(k==='um'?dl.um:addD(start,-1)):si===2?end:(['spj','vfo','sisa'].includes(k)?dl.spj:dl.lap);
    out.push({p,k,nm:it[1],si,due,est:!i.mulai})}));
  return out;
}
function curStep(p){const st=steps(p);if(!st.length)return null;const si=st[0].si;const list=st.filter(x=>x.si===si);return{si,list,due:new Date(Math.min(...list.map(x=>+x.due)))}}
const mine=p=>!ROLE||p.a.pic.toLowerCase().includes(ROLE.toLowerCase());
function taskGroups(P){
  const G={od:[],w:[],m:[],later:[]};
  P.filter(mine).forEach(p=>{const c=curStep(p);if(!c)return;const n=diff(c.due,TODAY);c.p=p;c.n=n;(n<0?G.od:n<=7?G.w:n<=30?G.m:G.later).push(c)});
  Object.values(G).forEach(g=>g.sort((a,b)=>a.due-b.due));return G;
}
function dueLbl(n){return n<0?Math.abs(n)+' hr lewat':n===0?'Hari ini':n===1?'Besok':n+' hari lagi'}
function tugas(P){
  const G=taskGroups(P);const tot=G.od.length+G.w.length+G.m.length;
  let h=head('SMIAS Portal › Tugas saya',G.od.length?G.od.length+' kegiatan terlambat, '+G.w.length+' jatuh tempo minggu ini':tot?G.w.length+' kegiatan perlu tindakan minggu ini'+(G.m.length?', '+G.m.length+' dalam 30 hari':''):'Tidak ada tugas mendesak',
    'Langkah berikutnya untuk setiap pelaksanaan, diurutkan menurut tenggat SOP. Centang langsung di sini bila sudah beres.');
  h+='<div class="flt noprint"><select id="role" aria-label="Tampilkan tugas untuk"><option value="">Semua PIC</option>'+PICS.map(x=>'<option'+(ROLE===x?' selected':'')+'>'+esc(x)+'</option>').join('')+'</select>'+
    '<button class="btn" data-a="wa-tugas">Bagikan ke WhatsApp</button><button class="btn" data-a="copy-tugas">Salin ringkasan</button></div>';
  const sec=(key,title,cls,open)=>{const g=G[key];if(!g.length)return '';
    return '<details class="tg"'+(open?' open':'')+'><summary><span class="badge '+cls+'">'+g.length+'</span><b>'+title+'</b></summary><div class="tasks">'+g.map(c=>{const p=c.p;
      return '<div class="task"><div class="tt"><span class="d '+(c.n<0?'od':c.n<=7?'soon':'ok')+'">'+dueLbl(c.n)+'</span><div class="tn"><b>'+esc(p.a.nama)+'</b><span class="sm mute">'+BLN[p.m]+' '+YEAR+' · '+esc(STAGES[c.si].nm)+' · tenggat '+fd(c.due)+(c.list[0].est?' (perkiraan)':'')+'</span></div><button class="btn sm" data-open="'+esc(p.id)+'">Buka</button></div>'+
        '<div class="tchk">'+c.list.map(x=>'<label><input type="checkbox" data-do="'+esc(p.id)+'|'+esc(x.k)+'"><span>'+esc(x.nm)+'</span></label>').join('')+'</div></div>'}).join('')+'</div></details>'};
  h+=sec('od','Terlambat','s-tunda',1)+sec('w','7 hari ke depan','s-berjalan',1)+sec('m','8–30 hari ke depan','s-persiapan',G.od.length+G.w.length<6)+sec('later','Lebih dari 30 hari','s-belum',0);
  if(!tot&&!G.later.length)h+='<div class="card mute">Semua pelaksanaan'+(ROLE?' untuk '+esc(ROLE):'')+' sudah beres atau belum dijadwalkan.</div>';
  return h;
}
function waTugas(P){
  const G=taskGroups(P);const line=c=>'• '+c.list.map(x=>x.nm).join(', ')+' — '+c.p.a.nama+' ('+BLN[c.p.m]+') · '+fd(c.due);
  let t='*'+(SET.judul||'SMIAS')+' — Tugas per '+fd(TODAY)+'*'+(ROLE?'\nPIC: '+ROLE:'')+'\n';
  if(G.od.length)t+='\n*Terlambat*\n'+G.od.map(line).join('\n')+'\n';
  if(G.w.length)t+='\n*7 hari ke depan*\n'+G.w.map(line).join('\n')+'\n';
  if(G.m.length)t+='\n*8–30 hari ke depan*\n'+G.m.slice(0,10).map(line).join('\n')+(G.m.length>10?'\n…dan '+(G.m.length-10)+' lainnya':'')+'\n';
  if(!G.od.length&&!G.w.length&&!G.m.length)t+='\nTidak ada tugas mendesak.\n';
  return t+'\nDetail: '+location.origin+location.pathname+'#tugas';
}

/* ---------- rekap bulanan ---------- */
function rekap(P){
  if(RM===null)RM=TODAY.getFullYear()===YEAR?TODAY.getMonth():0;
  const ps=P.filter(p=>p.m===RM).sort((a,b)=>a.kode.localeCompare(b.kode));
  const S=s=>ps.filter(p=>status(p)===s).length;
  const pg=ps.reduce((a,p)=>a+p.pg,0),re=ps.reduce((a,p)=>a+(+(p.r.i||{}).real||0),0);
  const docs=ps.filter(p=>status(p)!=='batal');const dp=docs.length?Math.round(docs.reduce((a,p)=>a+docPct(p),0)/docs.length*100):0;
  const pl=ps.reduce((a,p)=>a+(+(p.r.i||{}).l||0),0),pp=ps.reduce((a,p)=>a+(+(p.r.i||{}).p||0),0);
  let h=head('SMIAS Portal › Rekap bulanan','Rekap '+BLN[RM]+' '+YEAR+': '+S('selesai')+' dari '+ps.length+' pelaksanaan selesai',(SET.judul||'')+' · dicetak '+fd(TODAY),
    '<div class="flt noprint" style="margin:0"><select id="rm" aria-label="Bulan">'+BLN.map((b,i)=>'<option value="'+i+'"'+(i===RM?' selected':'')+'>'+b+' '+YEAR+'</option>').join('')+'</select><button class="btn pri" data-a="print">Cetak / PDF</button><button class="btn" data-a="wa-rekap">WhatsApp</button></div>');
  h+='<div class="kpis rk"><div class="card kpi"><div class="l">Pelaksanaan</div><div class="v">'+ps.length+'</div><div class="sm mute">'+S('selesai')+' selesai · '+(S('berjalan')+S('pelaporan'))+' berjalan/pelaporan · '+(S('belum')+S('persiapan'))+' belum/persiapan</div></div>'+
   '<div class="card kpi"><div class="l">Realisasi bulan ini</div><div class="v">'+rpS(re)+'</div><div class="sm mute">dari pagu '+rpS(pg)+' · '+pct(re,pg).toLocaleString('id-ID')+'%</div></div>'+
   '<div class="card kpi"><div class="l">Kelengkapan dokumen</div><div class="v">'+dp+'<small>%</small></div><div class="bar"><i style="width:'+dp+'%;background:var(--g)"></i></div></div>'+
   '<div class="card kpi"><div class="l">Peserta</div><div class="v">'+(pl+pp)+'</div><div class="sm mute">'+pl+' laki-laki · '+pp+' perempuan</div></div></div>';
  if(!ps.length)return h+'<div class="card mute">Tidak ada pelaksanaan terjadwal di bulan ini.</div>';
  h+='<div class="card scroll" style="padding:6px"><table class="stack rkt"><thead><tr><th>Kegiatan</th><th>Tanggal</th><th>Status</th><th>Dokumen per tahap</th><th class="r">Realisasi / pagu</th><th>Capaian & kendala</th></tr></thead><tbody>'+
   ps.map(p=>{const i=p.r.i||{};const s=status(p);
     const tah=STAGES.map(sg=>{const n=sg.items.filter(it=>dv(p,it[0])>0).length;return '<span class="tp'+(n===sg.items.length?' ok':'')+'" title="'+esc(sg.nm)+'">'+n+'/'+sg.items.length+'</span>'}).join('');
     return '<tr data-open="'+esc(p.id)+'"><td><span class="code">'+esc(p.kode)+'</span><br><b>'+esc(p.a.nama)+'</b><br><span class="sm mute">'+esc(p.a.pic)+'</span></td><td>'+(i.mulai?fd(i.mulai)+(i.selesai&&i.selesai!==i.mulai?' – '+fd(i.selesai):''):'<span class="mute">belum diisi</span>')+'</td><td>'+badge(s)+'</td><td><div class="tps">'+tah+'</div></td><td class="r">'+rp(+i.real||0)+'<br><span class="sm mute">'+rp(p.pg)+'</span></td><td class="sm">'+(i.cap?esc(i.cap):'<span class="mute">—</span>')+(i.cat?'<br><i class="mute">Kendala: '+esc(i.cat)+'</i>':'')+'</td></tr>'}).join('')+'</tbody></table></div>';
  return h;
}
function waRekap(P){
  const ps=P.filter(p=>p.m===RM).sort((a,b)=>a.kode.localeCompare(b.kode));
  let t='*Rekap '+BLN[RM]+' '+YEAR+' — '+(SET.judul||'SMIAS')+'*\n';
  ps.forEach(p=>{const i=p.r.i||{};t+='\n• '+p.a.nama+' — '+STAT[status(p)]+(i.mulai?' ('+fd(i.mulai)+')':'')+(+i.real?' · realisasi '+rpS(+i.real):'')+(i.cap?'\n  '+i.cap:'')});
  return t+'\n\nDetail: '+location.origin+location.pathname+'#rekap';
}
async function copyText(t){try{await navigator.clipboard.writeText(t);toast('Disalin. Tempel di WhatsApp atau email.')}catch(e){const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();try{document.execCommand('copy');toast('Disalin.')}catch(x){toast('Gagal menyalin.')}a.remove()}}
function openWa(t){const a=document.createElement('a');a.href='https://wa.me/?text='+encodeURIComponent(t);a.target='_blank';a.rel='noopener';document.body.appendChild(a);a.click();a.remove()}

/* ---------- export / import ---------- */
function rowsFor(P){
  return P.sort((a,b)=>a.kode.localeCompare(b.kode)||a.m-b.m).map(p=>{const i=p.r.i||{};const o={'Kode':p.kode,'Kegiatan':p.a.nama,'Output':outN(p.a.output),'PIC':p.a.pic,'Bulan rencana':BLN[p.m]+' '+YEAR,'Pagu termin (Rp)':p.pg,'Status':STAT[status(p)],'Tanggal mulai':i.mulai||'','Tanggal selesai':i.selesai||''};
    ALLDOCS.forEach(d=>{const x=(p.r.d||{})[d.k]||{};o[d.nm]=x.v===1?('✓ '+(x.tg||'')).trim():x.v===2?'Tidak perlu':''});
    Object.assign(o,{'Uang muka (Rp)':+i.um||0,'Realisasi (Rp)':+i.real||0,'Realisasi per MAK':(i.ra&&typeof i.ra==='object')?Object.entries(i.ra).map(([k,v])=>k+': '+v).join('; '):'','Peserta L':+i.l||0,'Peserta P':+i.p||0,'Capaian':i.cap||'','Kendala':i.cat||'','Diperbarui oleh':i.by||'','Diperbarui':i.t?new Date(i.t).toLocaleString('id-ID'):'','_sinkron':JSON.stringify({id:p.id,r:p.r})});return o});
}
function exportXlsx(){
  if(!window.XLSX){toast('Modul Excel tidak termuat.');return}
  const P=runs();const wb=XLSX.utils.book_new();
  const sum=ACTS.map(a=>{const ps=P.filter(p=>p.kode===a.kode);const re=ps.reduce((s,p)=>s+(+(p.r.i||{}).real||0),0);return{'Kode':a.kode,'Kegiatan':a.nama,'Output':outN(a.output),'PIC':a.pic,'Lokasi':a.lokasi,['Pagu '+YEAR+' (Rp)']:a.pagu,'Realisasi (Rp)':re,'Serapan %':pct(re,a.pagu),'Pelaksanaan':ps.length,'Selesai':ps.filter(p=>status(p)==='selesai').length}});
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(sum),'Ringkasan');
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rowsFor(P)),'Pelaksanaan');
  const rab=[];ACTS.forEach(a=>a.rab.forEach(r=>rab.push({'Kode':a.kode,'Kegiatan':a.nama,'Akun':r.akun||'','Uraian':r.ur||r.sub,'Rincian':r.rinc||'','Harga satuan':r.sat||'','Jumlah (Rp)':r.tot})));
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rab),'RAB '+YEAR);
  const MA=makData(P),mk=[];Object.values(MA).sort((x,y)=>x.c.localeCompare(y.c)).forEach(g=>Object.values(g.keg).forEach(k=>{const o={'MAK':g.c,'Nama akun':g.nm.slice(7),'Kode':k.a.kode,'Kegiatan':k.a.nama};BLN.forEach((b,i)=>o[b]=Math.round(k.m[i]));QN.forEach((q,i)=>o[q]=Math.round(k.m[i*3]+k.m[i*3+1]+k.m[i*3+2]));o['Total']=Math.round(k.m.reduce((s,v)=>s+v,0));mk.push(o)}));
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(mk),'MAK per bulan');
  const mi=[];Object.values(MA).sort((x,y)=>x.c.localeCompare(y.c)).forEach(g=>Object.values(g.keg).forEach(k=>k.it.forEach(x=>{const o={'MAK':g.c,'Kode':k.a.kode,'Kegiatan':k.a.nama,'Uraian':x.r.ur,'Rincian':x.r.rinc||'','Harga satuan':x.r.sat||''};BLN.forEach((b,i)=>o[b]=Math.round(x.m[i]));QN.forEach((q,i)=>o[q]=Math.round(x.m[i*3]+x.m[i*3+1]+x.m[i*3+2]));o['Total']=Math.round(x.r.tot);mi.push(o)})));
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(mi),'Rincian MAK per bulan');
  const buf=XLSX.write(wb,{bookType:'xlsx',type:'array'});saveFile('SMIAS_TNBTS_Monitoring_AWP2027_'+ymd(new Date())+'.xlsx',new Blob([buf]));
}
function exportJson(){saveFile('SMIAS_TNBTS_paket_sinkron_'+(ME||'tim').replace(/[^A-Za-z0-9]+/g,'_')+'_'+ymd(new Date())+'.json',JSON.stringify({app:'smias-tnbts-awp2027',v:1,at:now(),by:ME,tr:TR}))}
function absorb(map){let n=0;for(const id in map){if(!/^([\d.]+_[A-Za-z0-9]+|(ind|isu)_[A-Za-z0-9]+)$/.test(id))continue;const m=merge(TR[id],map[id]);if(sig(m)!==sig(TR[id])){TR[id]=m;n++;queuePush(id)}}saveLocal();rerender();toast(n?n+' pelaksanaan diperbarui dari file.':'Tidak ada data baru di file ini.')}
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
  const t=e.target.closest('[data-lap],[data-pk],[data-pb],[data-fl],[data-calm],[data-pal],[data-makm],[data-mki],[data-mk],[data-makv],[data-qt],[data-del],[data-isuq],[data-kq],button[data-dm],button[data-do],[data-open],[data-a],[data-rab],[data-add],[data-na],[data-go],[data-all],[data-nav],[data-th],#theme');if(!t)return;
  if(t.dataset.do&&t.tagName==='BUTTON'){const [id,k]=t.dataset.do.split('|');const it=ALLDOCS.find(d=>d.k===k);setDoc(id,k,{v:1,tg:ymd(new Date())});buzz();if(openId){panel();VD=1}else rerender();toast('✓ '+(it?it.nm:k));return}
  if(t.dataset.fl!==undefined){if(t.dataset.fl)drill(t.dataset.fl);return}
  if(t.dataset.calm!==undefined){CALM=+t.dataset.calm;rerender(false,true);if(t.dataset.scroll){const el=document.getElementById(t.dataset.scroll);if(el)el.scrollIntoView({behavior:'smooth'})}return}
  if(t.dataset.pal!==undefined){palRun(+t.dataset.pal);return}
  if(t.dataset.makm){MAKM=t.dataset.makm;rerender(false,true);return}
  if(t.dataset.lap){makeLap();return}
  if(t.dataset.pk!==undefined){PK=t.dataset.pk;rerender(false,true);return}
  if(t.dataset.pb){PB=t.dataset.pb;try{localStorage.setItem('smias-peta-base',PB)}catch(e){}if(MAP)setBase();return}
  if(t.dataset.makv){MAKV=t.dataset.makv;rerender(false,true);return}
  if(t.dataset.mk){const k='mk'+t.dataset.mk;TG[k]=!isOpen(k,!!MAKK);rerender(false,true);return}
  if(t.dataset.mki){const k='mi'+t.dataset.mki;TG[k]=!isOpen(k,0);rerender(false,true);return}
  if(t.dataset.qt!==undefined){F.qt=F.qt===t.dataset.qt?'':t.dataset.qt;if(F.qt!==''&&F.m!==''&&qOf(F.m)!==+F.qt)F.m='';rerender();return}
  if(t.id==='theme'){setTheme({auto:'light',light:'dark',dark:'auto'}[THEME]);return}
  if(t.dataset.th){setTheme(t.dataset.th);return}
  if(t.dataset.isuq){ISUF={st:'',pr:'',jn:'',q:t.dataset.isuq};document.getElementById('layer').innerHTML='';openId=null;location.hash='isu';if(view==='isu')rerender();return}
  if(t.dataset.kq){F.q=t.dataset.kq;location.hash='kegiatan';if(view==='kegiatan')rerender();return}
  if(t.dataset.dm){DM=t.dataset.dm;rerender(false,true);return}
  if(t.dataset.nav){openId=t.dataset.nav;const L=document.getElementById('layer');L.innerHTML='';panel();return}
  if(t.dataset.all!==undefined){e.preventDefault();const sg=STAGES[+t.dataset.all];const td=ymd(new Date());let n=0;sg.items.forEach(it=>{if(!it[3]&&dv({r:rec(openId)},it[0])===0){setDoc(openId,it[0],{v:1,tg:td});n++}});buzz();panel();VD=1;toast(n+' item ditandai selesai.');return}
  if(t.dataset.open){openId=t.dataset.open;panel();return}
  if(t.dataset.rab){rabModal(t.dataset.rab);return}
  if(t.dataset.go){location.hash=t.dataset.go;return}
  if(t.dataset.add){addForm(t.dataset.add);return}
  if(t.dataset.del){const id=t.dataset.del;confirmBox('Hapus pelaksanaan tambahan ini? Isian checklist di dalamnya ikut tersembunyi.',()=>{setInfo(id,{del:1});openId=null;rerender();toast('Pelaksanaan tambahan dihapus.')});return}
  if(t.dataset.na){const k=t.dataset.na;setDoc(openId,k,{v:dv({r:rec(openId)},k)===2?0:2});panel();VD=1;return}
  const a=t.dataset.a;
  if(a==='close'){closeLayer();return}
  if(a==='reset-f'){F=F0();rerender();return}
  if(a==='palette'){palette();return}
  if(a==='top'){scrollTo({top:0,behavior:'smooth'});return}
  if(a==='export-xlsx')exportXlsx();if(a==='print')print();if(a==='isu-new'){isuForm();return}if(a==='bulk-kak'){bulkForm();return}if(a==='bulk-go'){bulkGo();return}if(a==='wa-tugas')openWa(waTugas(runs()));if(a==='copy-tugas')copyText(waTugas(runs()));if(a==='wa-rekap')openWa(waRekap(runs()));if(a==='sync-now'){if(dirty.size)flush();else pull();toast('Menyinkronkan…')}if(a==='reload-config'){loadConfig().then(()=>{rerender();toast('Pengaturan dimuat ulang.')}).catch(()=>toast('Gagal memuat pengaturan. Periksa internet.'))}if(a==='logout'){try{localStorage.removeItem(LSPIN)}catch(x){}PIN='';gate()}if(a==='export-json')exportJson();if(a==='offline-copy')offlineCopy();
  if(a==='reset')confirmBox('Hapus semua data checklist di perangkat ini? Data online dan file yang sudah diekspor tidak terpengaruh.',()=>{TR={};srvT=0;saveLocal();rerender();pull();toast('Data lokal dihapus.')});
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.dataset.ind){let v=t.value.trim();if(t.dataset.f==='cap')v=v.replace(',','.').replace(/[^\d.\-]/g,'');setInfo('ind_'+t.dataset.ind,{[t.dataset.f]:v.slice(0,1500)});rerender(false,true);toast('Indikator diperbarui.');return}
  if(t.dataset.isu){setInfo('isu_'+t.dataset.isu,{[t.dataset.f]:t.value.trim().slice(0,1500)});rerender(false,true);toast('Isu diperbarui.');return}
  if(t.dataset.do){const [id,k]=t.dataset.do.split('|');const it=ALLDOCS.find(d=>d.k===k);if(t.checked){setDoc(id,k,{v:1,tg:ymd(new Date())});toast('✓ '+(it?it.nm:k))}rerender();return}
  if(t.dataset.d){const k=t.dataset.d;setDoc(openId,k,t.checked?{v:1,tg:((rec(openId).d||{})[k]||{}).tg||ymd(new Date())}:{v:0});if(t.checked)buzz();panel();VD=1;return}
  if(t.dataset.dd){let v=t.value.trim();if(t.dataset.k==='ln'&&v&&!safeUrl(v)){toast('Tautan harus diawali https://');return}setDoc(openId,t.dataset.dd,{[t.dataset.k]:v});panel();VD=1;return}
  if(t.dataset.f){let v=t.value;if(['um','real','l','p','pagu'].includes(t.dataset.f))v=v.replace(/[^\d]/g,'');if(t.dataset.f==='m')v=+v;setInfo(openId,{[t.dataset.f]:v});rerender(false,['cap','cat','l','p'].includes(t.dataset.f));return}
  if(t.id==='me'){ME=t.value.trim().slice(0,60);try{localStorage.setItem(LSME,ME)}catch(x){}paintMode();toast('Nama disimpan.');return}
  if(t.id==='kakf'){uploadKak(t);return}
  if(t.dataset.up){uploadDoc(t);return}
  if(t.id==='bkf'||t.id==='bkd'){bulkPick(t.files);t.value='';return}
  if(t.dataset.bk!==undefined){const b=BULK[+t.dataset.bk];if(b){b.kode=t.value;b.how='';b.st=''}bulkList();return}
  if(t.id==='imp'&&t.files[0]){importFile(t.files[0]);t.value='';return}
  if(t.id==='role'){ROLE=t.value;try{localStorage.setItem(LSROLE,ROLE)}catch(x){}rerender();return}
  if(t.id==='rm'){RM=+t.value;rerender();return}
  if(['ist','ipr','ijn'].includes(t.id)){ISUF[{ist:'st',ipr:'pr',ijn:'jn'}[t.id]]=t.value;rerender();return}
  if(t.dataset.ra){const i=rec(openId).i||{};const ra=Object.assign({},(i.ra&&typeof i.ra==='object')?i.ra:{});const v=t.value.replace(/[^\d]/g,'');if(v)ra[t.dataset.ra]=v;else delete ra[t.dataset.ra];const sum=Object.values(ra).reduce((x,y)=>x+(+y||0),0);setInfo(openId,Object.keys(ra).length?{ra,real:String(sum)}:{ra});panel();VD=1;toast('Realisasi per MAK disimpan.');return}
  if(t.id==='makk'){MAKK=t.value;rerender(false,true);return}
  if(t.id==='dg'){DG=t.value;rerender(false,true);return}
  if(['fo','fs','fm','fp','fqt'].includes(t.id)){F[{fo:'o',fs:'s',fm:'m',fp:'pic',fqt:'qt'}[t.id]]=t.value;if(t.id==='fqt'&&F.m!==''&&t.value!==''&&qOf(F.m)!==+t.value)F.m='';rerender()}
});
document.addEventListener('input',e=>{if(e.target.id==='iq'){ISUF.q=e.target.value;clearTimeout(F.t);F.t=setTimeout(()=>{rerender();const q=document.getElementById('iq');if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length)}},250);return}if(e.target.id==='fq'){F.q=e.target.value;clearTimeout(F.t);F.t=setTimeout(()=>{rerender();const q=document.getElementById('fq');if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length)}},250)}});
document.addEventListener('keydown',e=>{
  const L=document.getElementById('layer');
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();palette();return}
  const ae=document.activeElement;const typing=ae&&/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName);
  if(e.key==='/'&&!typing&&!L.innerHTML){e.preventDefault();palette();return}
  if(ae&&ae.id==='palq'){if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();PALI=Math.max(0,Math.min(PALR.length-1,PALI+(e.key==='ArrowDown'?1:-1)));palPaint();return}if(e.key==='Enter'){e.preventDefault();palRun(PALI);return}}
  if(e.key==='Escape'&&L.innerHTML){closeLayer()}
  if(openId&&!typing&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){const b=L.querySelectorAll('.pn [data-nav]');const want=e.key==='ArrowLeft'?'‹':'›';b.forEach(x=>{if(x.textContent===want)x.click()})}
});
document.addEventListener('input',e=>{if(e.target.id==='palq'){PALI=0;palRender(e.target.value)}});
addEventListener('scroll',()=>{const b=document.getElementById('totop');if(b)b.hidden=scrollY<700},{passive:true});
document.addEventListener('toggle',e=>{const d=e.target;if(d&&d.dataset&&d.dataset.tg)TG[d.dataset.tg]=d.open},true);
addEventListener('hashchange',route);
applyTheme();boot();
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
