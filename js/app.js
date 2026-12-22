{
const $=s=>document.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const S=()=>Store.settings(),I=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const X=I('<path d="M6 6l12 12M18 6L6 18"/>'),TICK=I('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),STAR=I('<path d="M12 2.5l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.5 9.5l6.6-.9z"/>');
const BACK=I('<path d="M14.5 5l-7 7 7 7"/>');
const LENS=I('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>');
const pos={}; // scroll position of each tab
const MONTHS=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const CONT=['Africa','Antarctica','Asia','Europe','North America','Oceania','South America'];

/* ---------- colours ---------- */
const THEMES={ // [sea, land, been, lived, want] for light, then sea and land for dark
  lagoon:['Lagoon','#1c8c98','#f3f7f1','#ff6847','#7d1d5f','#ffcb47','#0a3037','#33575c'],
  poster:['Poster','#f2b134','#fff6dd','#d7263d','#1b4079','#2e9e83','#4a3205','#80683a'],
  blossom:['Blossom','#f29bb4','#fff4f3','#b3174f','#3c2a75','#ff9f45','#43192b','#7a4a5b'],
  moss:['Moss','#a9cfd3','#e9e7cf','#2f7d3b','#9a4a14','#e0b400','#112b30','#454d38'],
  cobalt:['Cobalt','#2347c5','#e9edfb','#ff5d8f','#12c2a9','#ffd84d','#0c1a4d','#3a4a86'],
  ink:['Ink','#ffffff','#dcdcdc','#161616','#e4002b','#8a8a8a','#121212','#3d3d3d']};
const isDark=()=>lum(getComputedStyle(document.body).backgroundColor)<.3;
let pal;
function palette(){
  const s=S(),t=THEMES[s.theme]||THEMES.lagoon,dark=isDark(),cu=s.theme==='custom'&&s.custom;
  let sea=cu?cu.sea:dark?t[6]:t[1],land=cu?cu.land:dark?t[7]:t[2],been=t[3],lived=t[4],want=t[5];
  if(cu){been=cu.been;lived=cu.lived;want=cu.want}
  else if(dark){if(lum(lived)<.12)lived=d3.interpolateRgb(lived,'#fff')(.38);if(lum(been)<.12)been=s.theme==='ink'?'#ffffff':d3.interpolateRgb(been,'#fff')(.28)}
  const deep=lum(sea)>.22?d3.interpolateRgb(sea,'#04181c')(.62):d3.interpolateRgb(sea,'#04181c')(.3);
  return{sea,land,line:lum(land)>.5?d3.interpolateRgb(land,sea==='#ffffff'?'#fff':'#0b3a41')(sea==='#ffffff'?1:.28):d3.interpolateRgb(land,'#000')(.45),grid:lum(sea)>.4?'#0000001c':'#ffffff22',space:dark?'#0d1c1f':d3.interpolateRgb(sea,'#fff')(.82),ink:lum(land)>.4?'#0b1f23':'#fff',ring:dark?'#0d1c1f':'#fff',deep,gilt:lum(want)>.35?want:'#fff',been,lived,want,dark}}
const status=id=>S().statuses.find(s=>s.id===id);
const scol=s=>s?(s.col||pal[s.id]||'#888'):null;
const cvar=s=>{const c=scol(s);return`--c:${c};--t:${ink(c)}`};
function paintTheme(){
  const s=S(),r=document.documentElement;s.mode==='auto'?r.removeAttribute('data-mode'):r.setAttribute('data-mode',s.mode);
  pal=palette();r.toggleAttribute('data-dark',pal.dark);
  r.style.setProperty('--sea',pal.sea);r.style.setProperty('--deep',pal.deep);r.style.setProperty('--gilt',pal.gilt);
  // The interface accent follows the map's sea colour, pushed until text on it reads.
  let a=pal.sea==='#ffffff'||pal.sea==='#121212'?(pal.dark?'#eee':'#222'):s.theme!=='custom'?(THEMES[s.theme]||THEMES.lagoon)[1]:pal.sea,i=0;
  while(i++<14&&(pal.dark?lum(a)<.4:lum(a)>.14))a=d3.interpolateRgb(a,pal.dark?'#fff':'#061c20')(.14);
  r.style.setProperty('--accent',a);r.style.setProperty('--on',pal.dark?'#08181b':'#fff');
  $('meta[name=theme-color]').content=pal.sea}

/* ---------- data ---------- */
let C={},world,feats=[],nations=[],landRest,cityList=null,cityBy=null,flagsImg=null;const regionFiles={};
const get=async(p,t='json')=>{const r=await fetch(p);if(!r.ok)throw Error(p);return r[t]()};
const loadCities=async()=>{if(!cityList){cityList=await get('data/cities.json');cityBy=new Map(cityList.map(c=>[c[0],c]));for(const c of cityList)c.q=fold(c[1])}return cityList};
const rid=cc=>C[cc]?.k==='nation'?'GB':cc;
const loadRegions=async cc=>{const f=C[cc].c.toLowerCase().replace(/ /g,'-');regionFiles[f]??=get(`data/regions-${f}.json`).catch(e=>{delete regionFiles[f];throw e});return(await regionFiles[f])[cc]};
const parse=k=>{const[t,a,...b]=k.split(':');return{t,cc:t==='t'?Store.get(k)?.cc||cityBy?.get(+a)?.[2]:a,id:t==='r'?b.join(':'):a}};
const cname=id=>C[id]?.n||id;
const pname=k=>{const p=parse(k);return p.t==='c'?cname(p.id):Store.get(k)?.n||(p.t==='t'?cityBy?.get(+p.id)?.[1]:null)||temp[k]?.n||p.id};
const temp={}; // names of places opened but not saved yet
const flag=(id,st='')=>{const f=C[id]?.f??C[C[id]?.p]?.f;return f==null?`<i class="flag" style="${st}"></i>`:`<i class="flag" style="background-position:${-(f%16)*40}px ${-(f/16|0)*30}px;${st}"></i>`};
const visited=k=>!!status(Store.get(k)?.s)?.counts;
const countable=()=>{const s=S(),ok={un:1,obs:s.count!=='un',part:s.count==='part'||s.count==='all',terr:s.count==='all'};
  return Object.keys(C).filter(i=>{const c=C[i];if(c.k==='nation')return s.splitUK;if(i==='GB')return!s.splitUK;if(c.p)return s.count==='all';return ok[c.k]})};
const markable=()=>Object.keys(C).filter(i=>C[i].k==='nation'?S().splitUK:i==='GB'?!S().splitUK:true);
const keysOf=t=>Object.keys(Store.all()).filter(k=>k.startsWith(t+':'));
const plural=(n,a,b=a+'s')=>`${n} ${n===1?a:b}`;

/* ---------- changing a place ---------- */
function edit(k,patch,quiet){const r={...temp[k],...Store.get(k),...patch};if(!r.at)r.at=Date.now();Store.put(k,r,quiet)}
function setStatus(k,id){
  const old=Store.get(k),now=old?.s===id?null:id,also=[];
  edit(k,{s:now,at:Date.now()});
  const p=parse(k);
  if(p.t!=='c'&&now&&status(now)?.counts&&S().autoMark){
    let cc=p.cc;if(cc==='GB'&&S().splitUK)cc=p.t==='r'?(/scotland$/.test(p.id)?'GB-SCT':/wales$/.test(p.id)?'GB-WLS':/northern-ireland$/.test(p.id)?'GB-NIR':'GB-ENG'):null;
    if(cc&&!visited('c:'+cc)){const ck='c:'+cc;also.push([ck,Store.get(ck)]);edit(ck,{s:status('been')?'been':now})}}
  const st=status(now);
  toast(st?`${pname(k)}: ${st.n}${also.length?`. ${cname(parse(also[0][0]).id)} marked too`:''}`:`${pname(k)} cleared`,'Undo',()=>{Store.put(k,old||null);for(const[a,b]of also)Store.put(a,b||null)});
}
let tt;function toast(m,act,fn){const t=$('#toast');t.innerHTML=`<span>${esc(m)}</span>${act?`<button type="button">${act}</button>`:''}`;t.hidden=false;if(act)t.lastChild.onclick=()=>{t.hidden=true;fn()};clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,act?7000:4000)}

/* ---------- map ---------- */
const cityMarks=()=>keysOf('t').map(k=>{const r=Store.get(k);return r.s&&r.ll&&status(r.s)?{key:k,ll:r.ll,n:r.n,col:scol(status(r.s))}:null}).filter(Boolean);
let marks=[];
const colorOf=id=>{let r=Store.get('c:'+id);if(!r?.s&&C[id]?.p&&C[id].k!=='nation')r=Store.get('c:'+C[id].p);return scol(status(r?.s))};
let views={};try{views=JSON.parse(localStorage.getItem('stamped.view'))||{}}catch{}
let setCache=null; // settings are read for every frame, so keep one copy until they change
function hoverAt(k,p){const h=$('#hover');$('#world').style.cursor=k?'pointer':'grab';if(!k){h.hidden=true;return}const st=status(Store.get(k)?.s);h.textContent=pname(k)+(st?', '+st.n:'');h.hidden=false;const w=$('#stage').clientWidth;h.style.left=clamp(p[0]+14,4,w-h.offsetWidth-4)+'px';h.style.top=Math.max(4,p[1]-38)+'px'}
const map=new WorldMap($('#world'),{palette:()=>pal,settings:()=>setCache??=S(),color:colorOf,name:cname,cities:()=>marks,hover:hoverAt,saved:v=>views[v],moved:(v,at)=>{views[v]=at;try{localStorage.setItem('stamped.view',JSON.stringify(views))}catch{}},pick:k=>k?openSheet(k):closeSheet()});
const borders=()=>{const sp=S().splitUK,o=world.objects,m=topojson.mesh(world,{type:'GeometryCollection',geometries:o.world.geometries.filter(g=>!sp||g.id!=='GB')},(a,b)=>a!==b);return sp?{type:'MultiLineString',coordinates:[...m.coordinates,...topojson.mesh(world,o.nations,(a,b)=>a!==b).coordinates]}:m};
const mapFeats=()=>S().splitUK?[...feats.filter(f=>f.id!=='GB'),...nations]:feats;
function drawTally(){
  const list=countable(),n=list.filter(i=>visited('c:'+i)).length;$('#n').textContent=n;$('#of').textContent=`of ${list.length} countries`;
  $('#legend').innerHTML=S().statuses.map(s=>{const c=markable().filter(i=>Store.get('c:'+i)?.s===s.id).length;return c?`<button type="button" data-l="${esc(s.id)}"><i style="--c:${scol(s)}"></i>${esc(s.n)} ${c}</button>`:''}).join('')||'Tap a country to begin';
}
function drawMap(){const s=S(),v=s.view;setCache=null;marks=s.cityDots?cityMarks():[];map.setView(v,s.projection);$('#flat').setAttribute('aria-pressed',v==='flat');$('#globe').setAttribute('aria-pressed',v==='globe');drawTally();map.recolor()}
$('#legend').onclick=e=>{const b=e.target.closest('[data-l]');if(b){Object.assign(pl,{kind:'countries',s:b.dataset.l,c:'',q:''});pos.places=0;go('places')}};
$('#find').onclick=()=>searchDialog();
$('#flat').onclick=()=>Store.set({view:'flat'});$('#globe').onclick=()=>Store.set({view:'globe'});
$('#zin').onclick=()=>map.by(1.7);$('#zout').onclick=()=>map.by(1/1.7);$('#zfit').onclick=()=>map.reset();$('#share').onclick=()=>shareDialog();

/* ---------- details sheet ---------- */
let cur=null;
let from=null; // where Back leads, when that is not simply the tab underneath
function openSheet(k,fly,origin=null){
  from=origin;  cur=k;map.sel=k;drawSheet();const el=$('#sheet');peek(view==='map');el.style.transform='';el.hidden=false;el.scrollTop=0;document.body.classList.add('open');map.draw();
  if(view==='map')requestAnimationFrame(()=>fly?flyTo(k):uncover(k));trail()}
// On a phone the panel opens small over the map, so the country stays in sight; details unfold on request.
function peek(on){document.body.classList.toggle('peek',on);const el=$('#sheet');requestAnimationFrame(()=>document.body.style.setProperty('--sh',el.offsetHeight+'px'));if($('#mo'))$('#mo').setAttribute('aria-expanded',!on)}
const spot=k=>{const p=parse(k);return p.t==='c'?map.f?.find(f=>f.id===p.id)?.pt:Store.get(k)?.ll||temp[k]?.ll};
function flyTo(k){const ll=spot(k),phone=innerWidth<900,h=$('#stage').clientHeight;if(ll)map.goTo(ll,phone?[0,$('#sheet').offsetHeight/2-20]:[200,0],k[0]==='c'?map.f.find(f=>f.id===parse(k).id)?.wide:18)}
// A country tapped where the panel opens would be hidden by it, so slide the map just enough.
function uncover(k){const ll=spot(k),p=ll&&map.at(ll);if(!p)return;const phone=innerWidth<900,r=$('#stage').getBoundingClientRect(),q=$('#sheet').getBoundingClientRect(),d=phone?[0,Math.min(0,q.top-r.top-96-p[1])]:[Math.min(0,q.left-r.left-60-p[0]),0];
  if(d[0]||d[1]){let l=0;map.anim(280,u=>{const e=d3.easeCubicOut(u);map.pan(d[0]*(e-l),d[1]*(e-l));l=e})}}
function back(){const f=from;closeSheet();f?.go()}
function closeSheet(){if(!cur)return;cur=null;from=null;map.sel=null;$('#sheet').hidden=true;document.body.classList.remove('open','peek');map.draw();trail()}
{ // drag the panel down to close it
  const el=$('#sheet');let y0=null,dy=0,t0=0;const mini=()=>document.body.classList.contains('peek');
  el.addEventListener('click',e=>{if(e.target.closest('.grab')&&innerWidth<900&&Math.abs(dy)<6)peek(!mini())});
  el.addEventListener('pointerdown',e=>{if(innerWidth>=900||!e.target.closest('.grab,header')||e.target.closest('button'))return;y0=e.clientY;dy=0;t0=performance.now();el.setPointerCapture(e.pointerId);el.style.transition='none'});
  el.addEventListener('pointermove',e=>{if(y0==null)return;dy=e.clientY-y0;el.style.transform=`translateY(${dy<0?(mini()?dy*.25:0):dy}px)`});
  for(const n of['pointerup','pointercancel'])el.addEventListener(n,()=>{if(y0==null)return;y0=null;el.style.transition='';if(mini()&&dy<-24){el.style.transform='';return peek(false)}if(dy>(mini()?70:110)||(dy>30&&dy/(performance.now()-t0)>.5))closeSheet();else el.style.transform=''});
}
const chips=(k,cls='')=>{const s=Store.get(k)?.s;return S().statuses.map(t=>`<button type="button" class="chip ${cls}" data-s="${esc(t.id)}" aria-pressed="${s===t.id}" style="${cvar(t)}"><i class="dot"></i>${esc(t.n)}</button>`).join('')};
function drawSheet(){
  const k=cur;if(!k)return;const p=parse(k),r=Store.get(k)||{},s=S(),d=s.details,c=C[p.cc]||{},st=status(r.s),el=$('#sheet');
  const R=rid(p.cc),nr=C[R]?.r||0,done=keysOf('r').filter(x=>x.startsWith('r:'+R+':')&&visited(x)).length;
  const nc=keysOf('t').filter(x=>rid(Store.get(x).cc)===R&&Store.get(x).s).length;
  const kind={terr:'Territory',part:'Partly recognised',obs:'UN observer',nation:'UK nation'}[c.k];
  const sub=p.t==='c'?[c.c,kind,c.cap&&'capital '+c.cap].filter(Boolean).join(', '):[p.t==='r'?'Region':'City',cname(p.cc)].join(' in ');
  const y=new Date().getFullYear();
  el.innerHTML=`<i class="grab"></i><div class="nav"><button type="button" class="back" id="sb">${BACK}<span>${esc(from?.label||'Back to '+view)}</span></button>${view==='map'?`<button type="button" class="link" id="mo" aria-expanded="false">${r.visits?.length||r.notes||r.rating||r.tags?.length?'Show details':'Add details'}</button>`:''}</div><header>${flag(p.cc)}<div><h2>${esc(pname(k))}</h2><p>${esc(sub)}</p></div><button type="button" class="x" id="sx" aria-label="Close">${X}</button></header>
  <div class="row" id="sc">${chips(k)}</div>
  ${p.t==='c'?`<div class="pair" id="sg">${nr?`<button type="button" class="btn" id="sr">Regions ${done} of ${nr}</button>`:''}<button type="button" class="btn" id="st">${nc?`Cities ${nc}`:'Add a city'}</button></div>`:''}
  ${view!=='map'?`<div class="pair"><button type="button" class="btn" id="sm">Show on map</button></div>`:''}
  <div class="more">
  ${d.wish&&st&&!st.counts?`<div class="pair"><label>Priority<select id="s-pri">${['Not set','Someday','Soon','Next trip'].map((n,i)=>`<option value="${i}"${(r.pri||0)===i?' selected':''}>${n}</option>`).join('')}</select></label><label>Target year<select id="s-ty"><option value="">Not set</option>${Array.from({length:12},(_,i)=>y+i).map(v=>`<option${r.ty===v?' selected':''}>${v}</option>`).join('')}</select></label></div>`:''}
  ${d.visits&&(!st||st.counts)?`<div class="part"><h3>Visits</h3><div id="sv">${(r.visits||[]).map((v,i)=>`<div class="visit" data-i="${i}"><input inputmode="numeric" maxlength="4" data-f="y" id="vy${i}" aria-label="Year" placeholder="Year" value="${esc(v.y||'')}"><select data-f="m" id="vm${i}" aria-label="Month"><option value="">Month</option>${MONTHS.map((m,j)=>`<option value="${j+1}"${v.m===j+1?' selected':''}>${m}</option>`).join('')}</select><input inputmode="numeric" maxlength="4" data-f="d" id="vd${i}" aria-label="Number of days" placeholder="Days" value="${esc(v.d||'')}"><button type="button" class="x" aria-label="Remove visit">${X}</button></div>`).join('')}</div><button type="button" class="btn" id="sva">Add a visit</button></div>`:''}
  ${d.rating&&(!st||st.counts)?`<div class="part"><h3>Rating</h3><div class="stars" style="--c:${pal.want}">${[1,2,3,4,5].map(i=>`<button type="button" data-r="${i}" class="${(r.rating||0)>=i?'on':''}" aria-label="${plural(i,'star')}">${STAR}</button>`).join('')}</div></div>`:''}
  ${s.fields.map(f=>{const v=r.cf?.[f.id],id='cf-'+f.id;return f.t==='check'?`<div class="opt part"><label for="${id}"><b>${esc(f.n)}</b></label><input type="checkbox" id="${id}" data-cf="${f.id}"${v?' checked':''}></div>`:`<div class="part"><label for="${id}">${esc(f.n)}</label><input id="${id}" data-cf="${f.id}" ${f.t==='date'?'type="date"':f.t==='number'?'type="number" inputmode="decimal"':''} value="${esc(v??'')}"></div>`}).join('')}
  ${d.tags?`<div class="part"><label for="s-tags">Tags</label><input id="s-tags" placeholder="beach, with friends" value="${esc((r.tags||[]).join(', '))}"></div>`:''}
  ${d.notes?`<div class="part"><label for="s-notes">Private notes</label><textarea id="s-notes" placeholder="Where you stayed, what to go back for">${esc(r.notes||'')}</textarea></div>`:''}</div>`;
  if($('#mo'))$('#mo').onclick=()=>peek(false);
  $('#sb').onclick=back;$('#sx').onclick=closeSheet;if($('#sm'))$('#sm').onclick=()=>{const t=k;go('map',false,true);openSheet(t,true)};
  $('#sc').onclick=e=>{const b=e.target.closest('[data-s]');if(b)setStatus(k,b.dataset.s)};
  if($('#sr'))$('#sr').onclick=()=>regionDialog(R);
  if($('#st'))$('#st').onclick=()=>{pl.kind='cities';pl.cc=R;pl.q='';pl.s='';pos.places=0;const v=view,c='c:'+p.cc;closeSheet();pl.from={label:'Back to '+cname(p.cc),go:()=>{pl.cc='';pl.kind='countries';if(view!==v)go(v);openSheet(c,true)}};go('places',false,true)};
  const on=(q,f)=>{const n=$(q);if(n)n.oninput=()=>f(n.value,n)};
  on('#s-pri',v=>edit(k,{pri:+v||null}));on('#s-ty',v=>edit(k,{ty:+v||null}));
  on('#s-notes',v=>edit(k,{notes:v}));on('#s-tags',v=>edit(k,{tags:v.split(',').map(x=>x.trim()).filter(Boolean)}));
  $$('[data-cf]',el).forEach(n=>n.oninput=()=>edit(k,{cf:{...Store.get(k)?.cf,[n.dataset.cf]:n.type==='checkbox'?n.checked||null:n.value||null}}));
  $$('[data-r]',el).forEach(b=>b.onclick=()=>{const v=+b.dataset.r;edit(k,{rating:Store.get(k)?.rating===v?null:v});drawSheet()});
  const vs=()=>(Store.get(k)?.visits||[]).map(v=>({...v}));
  if($('#sva'))$('#sva').onclick=()=>{const a=vs();a.push({y:y});edit(k,{visits:a,...(!Store.get(k)?.s&&status('been')?{s:'been'}:{})});drawSheet();$('#vy'+(a.length-1)).select()};
  $$('.visit',el).forEach(row=>{const i=+row.dataset.i;$$('[data-f]',row).forEach(n=>n.oninput=()=>{const a=vs(),f=n.dataset.f,v=+n.value||null,bad=n.value!==''&&(f==='y'?!(v>=1900&&v<=y+1):f==='d'&&!(v>0&&v%1===0));n.setAttribute('aria-invalid',bad);if(a[i]){a[i][f]=bad?null:v;edit(k,{visits:a})}});row.querySelector('.x').onclick=()=>{const a=vs(),old=Store.get(k);a.splice(i,1);edit(k,{visits:a});drawSheet();toast('Visit removed','Undo',()=>{Store.put(k,old);if(cur===k)drawSheet()})}});
}

/* ---------- dialogs ---------- */
const dlg=$('#dlg');
function show(html,wide){dlg.className=wide?'wide':'';dlg.innerHTML=`<div class="in">${html}</div>`;if(!dlg.open)dlg.showModal();for(const q of['#dx','#db'])if($(q))$(q).onclick=()=>dlg.close();trail()}
const dhead=(t,b)=>`${b?`<div class="nav"><button type="button" class="back" id="db">${BACK}<span>${esc(b)}</span></button></div>`:''}<header><h2>${esc(t)}</h2><button type="button" class="x" id="dx" aria-label="Close">${X}</button></header>`;
dlg.onclick=e=>{if(e.target===dlg)dlg.close()};
const ask=(t,m,yes)=>new Promise(res=>{show(`${dhead(t)}<p>${esc(m)}</p><div class="row" style="margin-top:18px"><button type="button" class="btn main" id="dy">${esc(yes)}</button><button type="button" class="btn" id="dn">Cancel</button></div>`);let ok=false;$('#dy').onclick=()=>{ok=true;dlg.close()};$('#dn').onclick=()=>dlg.close();dlg.addEventListener('close',()=>res(ok),{once:true})});

let brush='been';
async function regionDialog(cc){
  const bk='Back to '+(cur?cname(parse(cur).cc):view);show(dhead(cname(cc),bk)+'<p>Loading regions</p>');
  let t;try{t=await loadRegions(cc)}catch{return show(dhead(cname(cc),bk)+'<p>The regions could not be loaded. Check your connection and try again.</p>')}
  const fs=topojson.feature(t,t.objects.r).features,key=f=>`r:${cc}:${f.id}`;fs.sort((a,b)=>a.properties.n.localeCompare(b.properties.n));
  for(const f of fs)temp[key(f)]={n:f.properties.n,ll:f.properties.c};
  if(!status(brush))brush=S().statuses[0].id;
  show(`${dhead(cname(cc)+' regions',bk)}<p id="rc"></p><div class="row" id="rb" style="margin-top:10px"></div><svg id="rmap" role="img" aria-label="Map of regions in ${esc(cname(cc))}"><g></g></svg><div class="row" style="justify-content:flex-end"><button type="button" class="link" id="ra"></button></div><ul class="list" id="rl"></ul>`,true);
  const real=fs.filter(f=>f.geometry),fc={type:'FeatureCollection',features:real};
  const svg=d3.select('#rmap'),g=svg.select('g'),w=$('#rmap').clientWidth,h=$('#rmap').clientHeight;
  const pts=a=>({type:'Feature',geometry:{type:'MultiPoint',coordinates:a.map(f=>f.properties.c)}});
  const ce=d3.geoCentroid(real.length>fs.length/2?fc:pts(fs)),box=[[14,14],[w-14,h-14]],dist=f=>d3.geoDistance(f.properties.c,ce);
  // Fit the main landmass: remote islands stay reachable by panning and in the list.
  const near=fs.filter(f=>dist(f)<.01+2.6*d3.median(fs,dist)),fit=cc==='US'||near.length<2?fc:{type:'FeatureCollection',features:[...near.filter(f=>f.geometry),pts(near)]};
  const proj=(cc==='US'?d3.geoAlbersUsa():d3.geoAzimuthalEqualArea().rotate([-ce[0],-ce[1]])).fitExtent(box,fit);
  const path=d3.geoPath(proj);
  const nodes=g.selectAll('path').data(real).join('path').attr('d',path).attr('stroke',pal.line).on('click',(e,f)=>setStatus(key(f),brush));nodes.append('title').text(f=>f.properties.n);
  const dots=g.selectAll('circle').data(fs.filter(f=>{if(!proj(f.properties.c))return false;if(!f.geometry)return true;const b=path.bounds(f);return Math.max(b[1][0]-b[0][0],b[1][1]-b[0][1])<7})).join('circle').attr('r',5).attr('cx',f=>proj(f.properties.c)[0]).attr('cy',f=>proj(f.properties.c)[1]).attr('stroke',pal.line).on('click',(e,f)=>setStatus(key(f),brush));dots.append('title').text(f=>f.properties.n);
  svg.call(d3.zoom().scaleExtent([.5,30]).on('zoom',e=>{g.attr('transform',e.transform);dots.attr('r',5/e.transform.k)})).on('dblclick.zoom',null);
  const paint=()=>{
    if(!$('#rl'))return;const col=f=>scol(status(Store.get(key(f))?.s))||pal.land;nodes.attr('fill',col);dots.attr('fill',col);
    const n=fs.filter(f=>visited(key(f))).length;$('#rc').textContent=`${n} of ${fs.length} visited. Pick a status, then tap the map or the list.`;
    $('#rb').innerHTML=S().statuses.map(s=>`<button type="button" class="chip" data-b="${esc(s.id)}" aria-pressed="${s.id===brush}" style="${cvar(s)}"><i class="dot"></i>${esc(s.n)}</button>`).join('');
    const left=fs.filter(f=>!Store.get(key(f))?.s).length;$('#ra').textContent=left?`Mark ${left===fs.length?'all':'the other '+left} as ${status(brush).n}`:'Clear all regions';
    patch($('#rl'),fs.map(f=>{const k=key(f),st=status(Store.get(k)?.s);return[k,`<li><button type="button" class="open" data-o="${esc(k)}"><div><b>${esc(f.properties.n)}</b>${st?`<small>${esc(st.n)}</small>`:''}</div></button>${markBtn(k,st)}</li>`]}))};
  $('#ra').onclick=()=>{const left=fs.filter(f=>!Store.get(key(f))?.s),t=left.length?left:fs,old=t.map(f=>[key(f),Store.get(key(f))||null]),c='c:'+cc,add=left.length&&status(brush).counts&&S().autoMark&&!S().splitUK&&!visited(c);if(add)old.push([c,Store.get(c)||null]);
    Store.many([...t.map(f=>[key(f),{...temp[key(f)],...Store.get(key(f)),s:left.length?brush:null,at:Date.now()}]),...(add?[[c,{...Store.get(c),s:status('been')?'been':brush,at:Date.now()}]]:[])]);
    toast(left.length?`${plural(t.length,'region')} marked`:'Regions cleared','Undo',()=>Store.many(old))};
  paint();dlg._paint=paint;
  $('#rb').onclick=e=>{const b=e.target.closest('[data-b]');if(b){brush=b.dataset.b;paint()}};
  $('#rl').onclick=e=>{const m=e.target.closest('[data-m]'),o=e.target.closest('[data-o]');if(m)setStatus(m.dataset.m,brush);else if(o){const up=cur,f0=from;dlg.close();openSheet(o.dataset.o,true,{label:`Back to ${cname(cc)} regions`,go:()=>{if(up)openSheet(up,false,f0);regionDialog(cc)}})}};
}
dlg.addEventListener('close',()=>{dlg._paint=null;trail()});
// Redraw only the rows that changed, so long lists stay quick and keep the keyboard focus.
function patch(ul,rows,none=''){
  const old=ul._rows;if(old&&rows.length&&old.length===rows.length&&ul.children.length===rows.length&&rows.every((r,i)=>r[0]===old[i][0])){
    rows.forEach((r,i)=>{if(r[1]===old[i][1])return;const li=ul.children[i],a=document.activeElement,sel=li.contains(a)?(a.dataset.m?'[data-m]':'[data-o]'):null;li.outerHTML=r[1];if(sel)ul.children[i].querySelector(sel)?.focus({preventScroll:true})})}
  else ul.innerHTML=rows.map(r=>r[1]).join('')||none;
  ul._rows=rows}
/* ---------- find a place from the map ---------- */
function searchDialog(){
  show(`${dhead('Find a place','Back to '+view)}<div class="search">${LENS}<input id="fq" type="search" autocomplete="off" aria-label="Country or city" placeholder="Country or city"></div><ul class="list" id="fl"></ul>`);
  const q=$('#fq');q.focus();
  const run=()=>{if(!$('#fl'))return;const t=fold(q.value.trim()),rank=n=>fold(n).startsWith(t)?0:1;let rows=[];
    if(t){rows=markable().filter(i=>[cname(i),C[i].al||'',C[i].cap||''].some(n=>fold(n).includes(t))).sort((a,b)=>rank(cname(a))-rank(cname(b))||cname(a).localeCompare(cname(b))).slice(0,8).map(i=>['c:'+i,i,cname(i),C[i].c]);
      if(cityList)rows.push(...cityList.filter(c=>c.q.includes(t)).sort((a,b)=>rank(a[1])-rank(b[1])||b[6]-a[6]).slice(0,10).map(c=>{const k='t:'+c[0];temp[k]={n:c[1],cc:c[2],ll:[c[5],c[4]]};return[k,c[2],c[1],'City in '+cname(c[2])]}))}
    else rows=Object.keys(Store.all()).filter(k=>/^[ct]:/.test(k)&&(k[0]==='t'||C[parse(k).id])).sort((a,b)=>(Store.get(b).at||0)-(Store.get(a).at||0)).slice(0,6).map(k=>[k,parse(k).cc,pname(k),'Recently changed']);
    $('#fl').innerHTML=rows.map(([k,cc,n,sub])=>`<li><button type="button" class="open" data-o="${esc(k)}">${flag(cc)}<div><b>${esc(n)}</b><small>${esc(status(Store.get(k)?.s)?.n||sub)}</small></div></button></li>`).join('')||(t?'<li class="none">Nothing matches that name.</li>':'')};
  const pick=k=>{dlg.close();if(view!=='map')go('map');openSheet(k,true)};
  q.oninput=run;q.onkeydown=e=>{const f=$('#fl [data-o]');if(e.key==='Enter'&&f){e.preventDefault();pick(f.dataset.o)}};
  $('#fl').onclick=e=>{const o=e.target.closest('[data-o]');if(o)pick(o.dataset.o)};
  run();loadCities().then(run).catch(()=>{});
}
const markBtn=(k,st)=>`<button type="button" class="mark${st?' on':''}" data-m="${esc(k)}" aria-label="${st?'Clear':'Mark'} ${esc(pname(k))}" style="${st?cvar(st):''}"><i>${TICK}</i></button>`;

/* ---------- share picture ---------- */
let shape='portrait';
async function shareDialog(){
  show(`${dhead('Share your map','Back to '+view)}<div class="seg" id="shp">${[['portrait','Portrait'],['square','Square'],['wide','Wide']].map(([i,n])=>`<button type="button" data-p="${i}">${n}</button>`).join('')}</div><img id="shot" alt="Your travel map as a picture"><div class="row"><button type="button" class="btn main" id="shs">Save picture</button></div><p style="margin-top:10px;color:var(--soft)">You can also press and hold the picture to copy or save it. Notes and dates are never included.</p>`);
  let blob;const make=async()=>{$$('#shp button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===shape));const c=drawPicture(shape);blob=await new Promise(r=>c.toBlob(r,'image/png'));if($('#shot'))$('#shot').src=URL.createObjectURL(blob)};
  $('#shp').onclick=e=>{const b=e.target.closest('button');if(b){shape=b.dataset.p;make()}};$('#shs').onclick=()=>save('my-travel-map.png',blob);
  await document.fonts.ready;make();
}
function drawPicture(sh){
  const[w,h]={portrait:[1080,1350],square:[1080,1080],wide:[1920,1080]}[sh],c=Object.assign(document.createElement('canvas'),{width:w,height:h}),x=c.getContext('2d');
  const F=(z,b=700)=>{x.font=`${b} ${z}px Overpass,system-ui,sans-serif`},on=ink(pal.sea);
  x.fillStyle=pal.sea;x.fillRect(0,0,w,h);const pad=64,globe=S().view==='globe',top=sh==='wide'?210:300,mh=h-top-(sh==='portrait'?290:200);
  let pr;if(globe){pr=d3.geoOrthographic().rotate(map.rot).translate([w/2,top+mh/2]).scale(Math.min(w-pad*2,mh)/2).clipAngle(90)}
  else{pr=WorldMap.projection(S().projection==='mercator'?'natural':S().projection,w,mh,sh==='wide'?40:18);const t=pr.translate();pr.translate([t[0],t[1]+top])}
  const gp=d3.geoPath(pr,x);if(globe){x.beginPath();gp({type:'Sphere'});x.fillStyle=d3.interpolateRgb(pal.sea,'#fff')(.16);x.fill()}
  x.lineWidth=1;x.strokeStyle=pal.line;x.beginPath();gp(landRest);x.fillStyle=pal.land;x.fill();
  for(const f of map.f){const col=colorOf(f.id);x.beginPath();gp(f);x.fillStyle=col||pal.land;x.fill();x.stroke();if(col){const b=d3.geoPath(pr).bounds(f);if(Math.max(b[1][0]-b[0][0],b[1][1]-b[0][1])<9){const p=pr(f.pt);if(p&&(!globe||d3.geoDistance(f.pt,[-map.rot[0],-map.rot[1]])<1.5)){x.beginPath();x.arc(p[0],p[1],7,0,7);x.fill();x.stroke()}}}}
  const list=countable(),v=list.filter(i=>visited('c:'+i));x.fillStyle=on;x.textBaseline='alphabetic';F(190,850);x.fillText(v.length,pad,220);const nw=x.measureText(v.length).width;
  F(44,700);x.fillText(v.length===1?'country':'countries',pad+nw+24,160);F(34,500);x.fillText(`${Math.round(v.length/list.length*100)}% of the world`,pad+nw+24,212);
  if(S().name){F(36,650);x.textAlign='right';x.fillText(S().name,w-pad,h-(sh==='portrait'?58:46));x.textAlign='left'}
  let lx=pad;F(30,600);const ly=h-(sh==='portrait'?58:46);
  for(const s of S().statuses){const n=markable().filter(i=>Store.get('c:'+i)?.s===s.id).length;if(!n)continue;x.beginPath();x.arc(lx+12,ly-10,12,0,7);x.fillStyle=scol(s);x.fill();x.strokeStyle=on;x.lineWidth=2;x.stroke();x.fillStyle=on;const t=`${s.n} ${n}`;x.fillText(t,lx+34,ly);lx+=58+x.measureText(t).width}
  if(flagsImg&&v.length){const per=sh==='wide'?28:15,rows=sh==='portrait'?2:1,max=per*rows,gap=10,fw=(w-pad*2-gap*(per-1))/per,fh=fw*.75,all=v.filter(i=>C[i].f!=null);const more=all.length>max,sh_=all.slice(0,more?max-1:max);
    const fy=h-(sh==='portrait'?130:112)-fh*(Math.min(rows,Math.ceil(all.length/per)))-(rows>1&&all.length>per?gap:0);
    sh_.forEach((i,n)=>{const f=C[i].f;x.drawImage(flagsImg,f%16*80,(f/16|0)*60,80,60,pad+n%per*(fw+gap),fy+(n/per|0)*(fh+gap),fw,fh)});
    if(more){F(28,750);x.fillStyle=on;x.fillText('+'+(all.length-sh_.length),pad+(per-1)*(fw+gap)+4,fy+(rows-1)*(fh+gap)+fh*.72)}}
  return c;
}
let dl=null;
async function save(name,blob){
  try{
    if(window.claude?.use){dl??=await claude.use('downloads');if(!dl)return toast('Saving files is not available here');await dl.save({filename:name,data:blob});return true}
    const f=new File([blob],name,{type:blob.type});if(navigator.canShare?.({files:[f]})&&matchMedia('(pointer:coarse)').matches){await navigator.share({files:[f]});return true}
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();return true;
  }catch(e){if(e?.name!=='AbortError')toast('The file was not saved')}
  return false
}

/* ---------- places ---------- */
const pl={kind:'countries',q:'',s:'',c:'',cc:'',sort:'name',n:120};
function placesShell(){
  const s=S();
  $('#v-places').innerHTML=`${pl.from?`<div class="nav"><button type="button" class="back" id="pb">${BACK}<span>${esc(pl.from.label)}</span></button></div>`:''}<h1>Places</h1><div class="search">${LENS}<input id="q" type="search" autocomplete="off" aria-label="Search places" placeholder="Search" value="${esc(pl.q)}"></div>
  <div class="filters"><div class="seg" id="pk">${[['countries','Countries'],['cities','Cities']].map(([i,n])=>`<button type="button" data-k="${i}" aria-pressed="${pl.kind===i}">${n}</button>`).join('')}</div>
  ${pl.kind==='countries'?`<select id="pc" aria-label="Continent"><option value="">All continents</option>${CONT.map(c=>`<option${pl.c===c?' selected':''}>${c}</option>`).join('')}</select><select id="po" aria-label="Sort by">${[['name','By name'],['recent','Recently changed'],['rating','By rating'],['pri','By priority']].map(([i,n])=>`<option value="${i}"${pl.sort===i?' selected':''}>${n}</option>`).join('')}</select>`
  :`<select id="pcc" aria-label="Country"><option value="">All countries</option>${Object.keys(C).filter(i=>C[i].k!=='nation').sort((a,b)=>cname(a).localeCompare(cname(b))).map(i=>`<option value="${i}"${pl.cc===i?' selected':''}>${esc(cname(i))}</option>`).join('')}</select>`}</div>
  <div class="filters" id="ps">${[{id:'',n:'All'},...s.statuses,{id:'none',n:'Not marked'}].map(t=>`<button type="button" class="chip" data-s="${esc(t.id)}" aria-pressed="${pl.s===t.id}" style="${t.counts!=null?cvar(t):''}">${t.counts!=null?'<i class="dot"></i>':''}${esc(t.n)}</button>`).join('')}</div><ul class="list" id="plist"></ul><div id="pmore"></div>`;
  if($('#pb'))$('#pb').onclick=()=>{const f=pl.from;pl.from=null;f.go()};
  $('#q').oninput=e=>{pl.q=e.target.value;pl.n=120;placesList()};
  $('#pk').onclick=e=>{const b=e.target.closest('button');if(b){pl.kind=b.dataset.k;pl.n=120;pl.s='';placesShell()}};
  for(const[q,f]of[['#pc','c'],['#po','sort'],['#pcc','cc']])if($(q))$(q).onchange=e=>{pl[f]=e.target.value;pl.n=120;placesList()};
  $('#ps').onclick=e=>{const b=e.target.closest('button');if(b){pl.s=b.dataset.s;$$('#ps button').forEach(x=>x.setAttribute('aria-pressed',x===b));placesList()}};
  $('#plist').onclick=e=>{const m=e.target.closest('[data-m]'),o=e.target.closest('[data-o]');if(m){const k=m.dataset.m,s=Store.get(k)?.s;setStatus(k,s||(status(pl.s)?pl.s:S().statuses[0].id))}else if(o)openSheet(o.dataset.o,true)};
  placesList();
}
let pr=0;
const placeRows=()=>{const q=fold(pl.q.trim());
  const okS=k=>{const s=Store.get(k)?.s;return!pl.s||(pl.s==='none'?!s:s===pl.s)};
  let a=markable().filter(i=>(!pl.c||C[i].c===pl.c)&&okS('c:'+i)&&(!q||fold(cname(i)).includes(q)||fold(C[i].al||'').includes(q)||fold(C[i].cap||'').includes(q)));
  const R=i=>Store.get('c:'+i)||{};
  a.sort((x,y)=>(pl.sort==='recent'?(R(y).at||0)-(R(x).at||0):pl.sort==='rating'?(R(y).rating||0)-(R(x).rating||0):pl.sort==='pri'?(R(y).pri||0)-(R(x).pri||0):q?(fold(cname(y)).startsWith(q)-fold(cname(x)).startsWith(q)):0)||cname(x).localeCompare(cname(y)));
  return a};
const brief=k=>{const r=Store.get(k);if(!r)return'';const st=status(r.s),v=(r.visits||[]).filter(v=>v.y).map(v=>v.y);return[st?.n,v.length?[...new Set(v)].sort().join(', '):'',r.rating?r.rating+' of 5':'',st&&!st.counts&&r.pri?['','Someday','Soon','Next trip'][r.pri]:'',st&&!st.counts&&r.ty?r.ty:''].filter(Boolean).join(', ')};
async function placesList(){
  const me=++pr,ul=$('#plist');if(!ul)return;
  if(pl.kind==='countries'){
    const a=placeRows();patch(ul,a.map(i=>{const k='c:'+i;return[k,`<li><button type="button" class="open" data-o="${k}">${flag(i)}<div><b>${esc(cname(i))}</b><small>${esc(brief(k)||C[i].c+(C[i].k==='terr'?', territory':''))}</small></div></button>${markBtn(k,status(Store.get(k)?.s))}</li>`]}),`<li class="none">${pl.s&&!pl.q&&!pl.c?'Nothing here yet.':'No countries match. Clear the search or a filter to see more.'}</li>`);
    // Someone typing a city into the country search gets pointed to it.
    const q=fold(pl.q.trim()),more=$('#pmore');more.innerHTML='';if(q.length>2){try{await loadCities()}catch{return}if(me!==pr)return;const n=cityList.filter(c=>c.q.includes(q)).length;if(n){more.innerHTML=`<button type="button" class="btn" style="margin-top:14px">Show ${plural(n,'matching city','matching cities')}</button>`;more.firstChild.onclick=()=>{pl.kind='cities';pl.cc='';pl.s='';pl.n=120;placesShell()}}}
    return}
  if(!cityList){ul._rows=null;ul.innerHTML='<li class="none">Loading cities</li>';try{await loadCities()}catch{if(me===pr)ul.innerHTML='<li class="none">The city list could not be loaded. Check your connection and try again.</li>';return}if(me!==pr)return}
  const q=fold(pl.q.trim()),out=[];let total=0;
  const cs=cityList.filter(c=>{if(pl.cc&&c[2]!==pl.cc)return false;if(q&&!c.q.includes(q))return false;if(pl.s){const s=Store.get('t:'+c[0])?.s;return pl.s==='none'?!s:s===pl.s}return true});
  total=cs.length;if(!q&&!pl.s)cs.sort((a,b)=>!!Store.get('t:'+b[0])?.s-!!Store.get('t:'+a[0])?.s||b[6]-a[6]);
  for(const c of cs.slice(0,pl.n)){const k='t:'+c[0];temp[k]={n:c[1],cc:c[2],ll:[c[5],c[4]]};out.push([k,`<li><button type="button" class="open" data-o="${k}">${flag(c[2])}<div><b>${esc(c[1])}</b><small>${esc([c[3]!==c[1]&&c[3],cname(c[2]),brief(k)].filter(Boolean).join(', '))}</small></div></button>${markBtn(k,status(Store.get(k)?.s))}</li>`])}
  patch(ul,out,'<li class="none">No cities match. The list holds about 7,300 larger towns and cities worldwide.</li>');
  $('#pmore').innerHTML=total>pl.n?`<button type="button" class="btn" style="margin-top:14px">Show more of ${total.toLocaleString()}</button>`:'';if(total>pl.n)$('#pmore button').onclick=()=>{pl.n+=200;placesList()};
}
addEventListener('claude:export',e=>{if(!$('#plist')||pl.kind!=='countries')return;e.detail.setRows('#plist',markable().map(i=>{const r=Store.get('c:'+i)||{};return{Country:cname(i),Continent:C[i].c,Status:status(r.s)?.n||'',Visits:(r.visits||[]).map(v=>[v.y,v.m&&MONTHS[v.m-1]].filter(Boolean).join(' ')).join('; '),Rating:r.rating||'',Notes:r.notes||''}}))});

/* ---------- passport ---------- */
const hash=s=>{let h=7;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h};
// The outline on a stamp leaves out far-off specks, which would shrink the main shape.
const mainland=f=>{if(f.geometry.type==='Polygon')return f;const a=f.geometry.coordinates.map(c=>[d3.geoArea({type:'Polygon',coordinates:c}),c]),m=d3.max(a,x=>x[0]);return{type:'MultiPolygon',coordinates:a.filter(x=>x[0]>m*.08).map(x=>x[1])}};
const outline=new Map;
function stamp(id,v){
  const h=hash(id+(v?.y||'')),inks=pal.dark?['#ff9d8a','#8fd3ff','#8fe0b4','#e2b3ff','#ffd27a']:['#c2331f','#1d4e9e','#1b7a4b','#7a2a82','#8a5a00'],col=inks[h%5],shp=(h>>4)%4,f=map.f.find(f=>f.id===id);
  let d=outline.get(id)||'';if(f&&!d){const g=mainland(f),p=d3.geoAzimuthalEqualArea().rotate([-f.pt[0],-f.pt[1]]).fitExtent([[48,36],[102,88]],g);d=d3.geoPath(p).digits(1)(g)||'';outline.set(id,d)}
  const n=cname(id),fs=n.length>16?10:n.length>11?12:15;
  const edge=[`<circle cx="75" cy="75" r="68" stroke-width="3"/><circle cx="75" cy="75" r="61"/>`,`<rect x="9" y="17" width="132" height="116" rx="10" stroke-width="3"/><rect x="16" y="24" width="118" height="102" rx="5"/>`,`<ellipse cx="75" cy="75" rx="71" ry="60" stroke-width="3"/><ellipse cx="75" cy="75" rx="64" ry="53"/>`,`<path stroke-width="3" d="M40 11h70l34 64-34 64H40L6 75z"/><path d="M44 18h62l30 57-30 57H44L14 75z"/>`][shp];
  const date=v?.y?[v.m&&MONTHS[v.m-1],v.y].filter(Boolean).join(' '):'Visited';
  return`<button type="button" data-o="c:${id}" aria-label="${esc(n)}, ${date}"><svg viewBox="0 0 150 150" style="color:${col};--r:${h%15-7}deg;stroke-width:1.3">${edge}<path d="${d}" style="fill:currentColor;stroke:none;opacity:.82"/><text x="75" y="105" font-size="${fs}"${n.length>21?' textLength="112" lengthAdjust="spacingAndGlyphs"':''}>${esc(n)}</text><text x="75" y="120" font-size="11">${date}</text></svg></button>`}
function drawPassport(){
  const ids=markable().filter(i=>visited('c:'+i)),by={};
  for(const i of ids){const vs=(Store.get('c:'+i).visits||[]).filter(v=>v.y);if(vs.length)for(const v of vs)(by[v.y]??=[]).push([i,v]);else(by[0]??=[]).push([i,null])}
  const ys=Object.keys(by).sort((a,b)=>b-a);
  $('#v-passport').innerHTML=`<div class="cover">${I('<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.4" ry="10"/><path d="M2 12h20M3.6 6.8h16.8M3.6 17.2h16.8"/>')}<div><h1>${esc(S().name||'Passport')}</h1><p>${ids.length?`${plural(ids.length,'place')} stamped`:'No stamps yet'}</p></div></div>
  ${ids.length?ys.map(y=>`<h2>${y>0?y:'Date not added'}</h2><div class="stamps">${by[y].sort((a,b)=>(b[1]?.m||0)-(a[1]?.m||0)||cname(a[0]).localeCompare(cname(b[0]))).map(([i,v])=>stamp(i,v)).join('')}</div>`).join(''):'<p class="none">Mark a country as visited and its stamp appears here. Add a visit year to file it under the right page.</p><button type="button" class="btn main" id="pgo">Open the map</button>'}`;
  $('#v-passport').onclick=e=>{const o=e.target.closest('[data-o]');if(o)openSheet(o.dataset.o);if(e.target.id==='pgo')go('map')};
}

/* ---------- stats ---------- */
const CARDS={continents:'By continent',land:'Land covered',years:'Countries by year',top:'Favourites',wish:'Where next',extras:'Regions explored'};
function drawStats(){
  const s=S(),list=countable(),v=list.filter(i=>visited('c:'+i)),been=scol(s.statuses.find(x=>x.counts)||s.statuses[0]);
  const un=Object.keys(C).filter(i=>C[i].k==='un'),unv=un.filter(i=>visited('c:'+i)||(i==='GB'&&s.splitUK&&Object.keys(C).some(n=>C[n].k==='nation'&&visited('c:'+n)))).length;
  const terr=markable().filter(i=>!list.includes(i)&&visited('c:'+i)).length,reg=keysOf('r').filter(visited),cit=keysOf('t').filter(visited);
  const bar=(n,a,b,txt,at='')=>`<button type="button" class="bar" ${at} style="--c:${been};--w:${b?Math.max(a/b*100,a?1.5:0):0}%"><span>${n}</span><u><i></i></u><em>${txt}</em></button>`;
  const cn=new Set(v.map(i=>C[i].c)).size,by=c=>[v.filter(i=>C[i].c===c).length,list.filter(i=>C[i].c===c).length];
  const card={
    continents:()=>CONT.map(c=>[c,...by(c)]).filter(x=>x[2]).map(([c,a,b])=>bar(c,a,b,`${a} / ${b}`,`data-c="${c}"`)).join(''),
    land:()=>{const all=Object.keys(C).filter(i=>C[i].k!=='nation'),A=i=>C[i].a,t=d3.sum(all,A),seen=d3.sum(Object.keys(C).filter(i=>visited('c:'+i)&&(C[i].k==='nation'?s.splitUK:!(i==='GB'&&s.splitUK))),A);const pc=seen/t*100;return`<p>The countries you have visited make up about <b>${pc&&pc<1?pc.toFixed(1):Math.round(pc)}%</b> of the world's land.</p>${bar('Land area',seen,t,(seen/1e6).toFixed(1)+'M km²')}`},
    years:()=>{const y={};for(const i of markable())if(visited('c:'+i))for(const k of new Set((Store.get('c:'+i).visits||[]).map(v=>v.y).filter(Boolean)))y[k]=(y[k]||0)+1;const e=Object.entries(y).sort((a,b)=>b[0]-a[0]),m=d3.max(e,x=>x[1]);return e.map(([k,n])=>bar(k,n,m,n)).join('')||'<p>Add visit years to your countries to see this fill in.</p>'},
    top:()=>rows(markable().filter(i=>Store.get('c:'+i)?.rating).sort((a,b)=>Store.get('c:'+b).rating-Store.get('c:'+a).rating||cname(a).localeCompare(cname(b))).slice(0,8),i=>Store.get('c:'+i).rating+' of 5')||'<p>Rate a country to see your favourites.</p>',
    wish:()=>rows(markable().filter(i=>{const t=status(Store.get('c:'+i)?.s);return t&&!t.counts}).sort((a,b)=>{const x=Store.get('c:'+a),y=Store.get('c:'+b);return(y.pri||0)-(x.pri||0)||(x.ty||9999)-(y.ty||9999)||cname(a).localeCompare(cname(b))}).slice(0,12),i=>{const r=Store.get('c:'+i);return[['','Someday','Soon','Next trip'][r.pri||0],r.ty].filter(Boolean).join(', ')})||'<p>Mark countries you want to visit and they line up here.</p>',
    extras:()=>{const g={};for(const k of reg)g[parse(k).cc]=(g[parse(k).cc]||0)+1;return Object.entries(g).sort((a,b)=>b[1]/C[b[0]].r-a[1]/C[a[0]].r).map(([c,n])=>bar(esc(cname(c)),n,C[c].r,`${n} / ${C[c].r}`,`data-r="${c}"`)).join('')||'<p>Open a country and choose Regions to track states and provinces.</p>'}};
  const rows=(a,f)=>a.length?`<ul class="list">${a.map(i=>`<li><button type="button" class="open" data-o="c:${i}">${flag(i)}<div><b>${esc(cname(i))}</b></div><span>${esc(f(i))}</span></button></li>`).join('')}</ul>`:'';
  const fig=(n,t)=>`<span><b>${n}</b>${t}</span>`;
  $('#v-stats').innerHTML=`<div class="hero"><h1>${v.length}<span>${v.length===1?'country':'countries'}</span></h1><div class="figs">${fig(Math.round(v.length/list.length*100)+'%',`of ${list.length}`)}${fig(new Set(v.map(i=>C[i].c)).size,cn===1?'continent':'continents')}${s.count!=='un'?fig(`${unv}/193`,'UN members'):''}${terr?fig(terr,'territories'):''}${reg.length?fig(reg.length,reg.length===1?'region':'regions'):''}${cit.length?fig(cit.length,cit.length===1?'city':'cities'):''}</div></div>
  ${s.cards.filter(c=>CARDS[c]&&!s.hidden.includes(c)).map(c=>`<section class="card"><h2>${CARDS[c]}</h2>${card[c]()}</section>`).join('')}`;
  $('#v-stats').onclick=e=>{const o=e.target.closest('[data-o]'),c=e.target.closest('[data-c]'),r=e.target.closest('[data-r]');if(o)openSheet(o.dataset.o);if(r)regionDialog(r.dataset.r);if(c){Object.assign(pl,{kind:'countries',c:c.dataset.c,q:'',s:''});pos.places=0;go('places')}};
}

/* ---------- customise ---------- */
const mini=c=>`<svg viewBox="0 0 90 58"><rect width="90" height="58" fill="${c[0]}"/><path d="M8 14l16-6 14 5-3 12-10 4-3 12-7-10z" fill="${c[1]}"/><path d="M46 12l12-5 12 4-4 11-14 3z" fill="${c[2]}"/><path d="M48 28l14-1 5 9-8 14-7-8z" fill="${c[4]}"/><path d="M72 14l12 2-2 12-9 2-4-8z" fill="${c[3]}"/></svg>`;
const SYNC={local:'Saved in this browser only',connecting:'Connecting to your account',saving:'Saving to your account',synced:'Saved to your Claude account and synced across your devices',offline:'Saved on this device. It will sync when the connection returns',error:'Saved on this device, but syncing is not working. Reload the page to try again'};
function drawCustomise(){
  const s=S(),keepY=$('#v-customise').scrollTop,cu=s.custom||{sea:pal.sea,land:pal.land,been:pal.been,lived:pal.lived,want:pal.want};
  const sel=(id,v,o)=>`<select id="${id}">${o.map(([i,n])=>`<option value="${i}"${v===i?' selected':''}>${n}</option>`).join('')}</select>`;
  const tog=(id,v,n,sm='')=>`<label class="opt"><span>${n}${sm?`<small>${sm}</small>`:''}</span><input type="checkbox" id="${id}"${v?' checked':''}></label>`;
  const mv=(i,n)=>`<button type="button" class="x" data-up="${i}" aria-label="Move up"${i?'':' disabled style="opacity:.3"'}>${I('<path d="M6 14l6-6 6 6"/>')}</button>`;
  $('#v-customise').innerHTML=`<h1>Customise</h1>
  <div class="set"><h2>Map colours</h2><div class="themes">${Object.entries(THEMES).map(([i,t])=>`<button type="button" data-th="${i}" aria-pressed="${s.theme===i}">${mini(pal.dark?[t[6],t[7],t[3],t[4],t[5]]:t.slice(1))}${t[0]}</button>`).join('')}<button type="button" data-th="custom" aria-pressed="${s.theme==='custom'}">${mini([cu.sea,cu.land,cu.been,cu.lived,cu.want])}Your own</button></div>${s.statuses.some(t=>THEMES.lagoon&&pal[t.id]&&t.col)?'<button type="button" class="link" id="tcol">Use the theme\'s status colours</button>':''}
  ${s.theme==='custom'?`<div class="row">${[['sea','Sea'],['land','Land'],['been','Been'],['lived','Lived'],['want','Want']].map(([i,n])=>`<label class="row"><input type="color" id="cu-${i}" data-cu="${i}" value="${d3.color(cu[i]).formatHex()}">${n}</label>`).join('')}</div>`:''}</div>
  <div class="set"><h2>Display</h2><label class="opt"><span>Appearance</span>${sel('o-mode',s.mode,[['auto','Match device'],['light','Light'],['dark','Dark']])}</label><label class="opt"><span>Flat map shape</span>${sel('o-projection',s.projection,[['natural','Natural Earth'],['equal','Equal area'],['mercator','Mercator']])}</label>
  ${tog('o-labels',s.labels,'Country names on the map')}${tog('o-dots',s.dots,'Dots for tiny countries')}${tog('o-cityDots',s.cityDots,'City markers')}</div>
  <div class="set"><h2>Statuses</h2><p>Rename them, change a colour, or add your own, such as Airport only or Going back.</p>${s.statuses.map((t,i)=>`<div class="stat"><input type="color" id="sc${i}" data-sc="${i}" aria-label="Colour of ${esc(t.n)}" value="${d3.color(scol(t)).formatHex()}"><input id="sn${i}" data-sn="${i}" aria-label="Name" maxlength="24" value="${esc(t.n)}"><label><input type="checkbox" id="sk${i}" data-sk="${i}"${t.counts?' checked':''}>Counts</label><button type="button" class="x" data-sd="${i}" aria-label="Delete ${esc(t.n)}"${s.statuses.length<2?' disabled style="opacity:.3"':''}>${X}</button></div>`).join('')}<button type="button" class="btn" id="sadd" style="margin-top:12px">Add a status</button></div>
  <div class="set"><h2>Counting</h2><label class="opt"><span>What counts as a country</span>${sel('o-count',s.count,[['un','UN members, 193'],['obs','With observers, 195'],['part','With Taiwan and Kosovo, 197'],['all','With all territories']])}</label>${tog('o-splitUK',s.splitUK,'Count UK nations separately','England, Scotland, Wales and Northern Ireland')}${tog('o-autoMark',s.autoMark,'Mark the country too','When you mark one of its regions or cities as visited')}</div>
  <div class="set"><h2>Place details</h2><p>Choose what you record for each place, and add fields of your own.</p>${[['visits','Visits'],['rating','Rating'],['tags','Tags'],['notes','Private notes'],['wish','Priority and target year']].map(([i,n])=>tog('d-'+i,s.details[i],n)).join('')}
  ${s.fields.map((f,i)=>`<div class="stat"><input id="fn${i}" data-fn="${i}" aria-label="Field name" maxlength="40" value="${esc(f.n)}"><select id="ft${i}" data-ft="${i}" aria-label="Field type" style="width:auto">${[['text','Text'],['number','Number'],['date','Date'],['check','Yes or no']].map(([v,n])=>`<option value="${v}"${f.t===v?' selected':''}>${n}</option>`).join('')}</select><button type="button" class="x" data-fd="${i}" aria-label="Delete ${esc(f.n)}">${X}</button></div>`).join('')}<button type="button" class="btn" id="fadd" style="margin-top:12px">Add a field</button></div>
  <div class="set"><h2>Stats page</h2>${s.cards.map((c,i)=>`<div class="opt"><label for="k-${c}" style="flex:1">${CARDS[c]}</label>${mv(i)}<input type="checkbox" id="k-${c}" data-k="${c}"${s.hidden.includes(c)?'':' checked'}></div>`).join('')}</div>
  <div class="set"><h2>Passport name</h2><input id="o-name" maxlength="40" aria-label="Passport name" placeholder="Shown on your passport and shared picture" value="${esc(s.name)}"></div>
  ${syncCard()}${appCard()}<div class="set"><h2>Your data</h2><p id="sy">${savedText()}</p><div class="row"><button type="button" class="btn" id="bx">Save a backup</button><button type="button" class="btn" id="bi">Restore a backup</button><button type="button" class="btn" id="br">Reset customisation</button><button type="button" class="btn warn" id="bw">Clear all places</button></div></div>
  <div class="row"><claude-share></claude-share></div>
  <p style="color:var(--soft);font-size:14px;margin-top:20px">Map data from Natural Earth. Borders and names follow that dataset and are not a political statement. Flags from flag-icons.</p>`;
  const el=$('#v-customise');el.scrollTop=keepY;wireSync();
  const st=()=>S().statuses.map(x=>({...x})),fl=()=>S().fields.map(x=>({...x}));
  $$('[data-th]',el).forEach(b=>b.onclick=()=>Store.set({theme:b.dataset.th,...(b.dataset.th==='custom'&&!s.custom?{custom:cu}:{})}));
  $$('[data-cu]',el).forEach(n=>n.onchange=()=>Store.set({custom:{...S().custom,[n.dataset.cu]:n.value}}));
  for(const i of['mode','projection','count'])$('#o-'+i).onchange=e=>Store.set({[i]:e.target.value});
  for(const i of['labels','dots','cityDots','autoMark'])$('#o-'+i).onchange=e=>Store.set({[i]:e.target.checked});
  $('#o-splitUK').onchange=e=>{const on=e.target.checked;Store.set({splitUK:on});if(on&&visited('c:GB'))toast('Now mark each UK nation you have visited')};
  $$('[id^="d-"]',el).forEach(n=>n.onchange=()=>Store.set({details:{...S().details,[n.id.slice(2)]:n.checked}}));
  $('#o-name').oninput=e=>Store.set({name:e.target.value});
  $$('[data-sc]',el).forEach(n=>n.onchange=()=>{const a=st();a[n.dataset.sc].col=n.value;Store.set({statuses:a})});
  $$('[data-sn]',el).forEach(n=>n.oninput=()=>{const a=st();if(n.value.trim()){a[n.dataset.sn].n=n.value;Store.set({statuses:a})}});
  $$('[data-sk]',el).forEach(n=>n.onchange=()=>{const a=st();a[n.dataset.sk].counts=n.checked;Store.set({statuses:a})});
  $$('[data-sd]',el).forEach(n=>n.onclick=async()=>{const a=st(),d=a.splice(+n.dataset.sd,1)[0],use=Object.keys(Store.all()).filter(k=>k!=='settings'&&Store.get(k).s===d.id);
    if(use.length&&!await ask(`Delete ${d.n}?`,`${plural(use.length,'place uses','places use')} this status and will change to ${a[0].n}.`,'Delete status'))return;for(const k of use)edit(k,{s:a[0].id},true);Store.set({statuses:a})});
  const uid=()=>'x'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
  $('#sadd').onclick=()=>{const a=st(),cs=['#12a5c9','#8b5cf6','#2fa866','#e65f9c','#a0642a'];a.push({id:uid(),n:'New status',col:cs[a.length%5],counts:false});Store.set({statuses:a});$('#sn'+(a.length-1))?.select()};
  $('#fadd').onclick=()=>{const a=fl();a.push({id:uid(),n:'New field',t:'text'});Store.set({fields:a});$('#fn'+(a.length-1))?.select()};
  $$('[data-fn]',el).forEach(n=>n.oninput=()=>{const a=fl();a[n.dataset.fn].n=n.value||'Field';Store.set({fields:a})});
  $$('[data-ft]',el).forEach(n=>n.onchange=()=>{const a=fl();a[n.dataset.ft].t=n.value;Store.set({fields:a})});
  $$('[data-fd]',el).forEach(n=>n.onclick=()=>{const a=fl(),old=fl();a.splice(+n.dataset.fd,1);Store.set({fields:a});toast('Field deleted','Undo',()=>Store.set({fields:old}))});
  $$('[data-k]',el).forEach(n=>n.onchange=()=>Store.set({hidden:n.checked?S().hidden.filter(x=>x!==n.dataset.k):[...S().hidden,n.dataset.k]}));
  $$('[data-up]',el).forEach(n=>n.onclick=()=>{const i=+n.dataset.up,a=[...S().cards];[a[i-1],a[i]]=[a[i],a[i-1]];Store.set({cards:a})});
  $('#bx').onclick=async()=>{if(await save('stamped-backup.json',new Blob([JSON.stringify(Store.dump(),null,1)],{type:'application/json'}))){try{localStorage.setItem('stamped.backup',Date.now())}catch{}$('#sy').textContent=savedText()}};
  if($('#inst'))$('#inst').onclick=async()=>{const e=prompt_;prompt_=null;await e.prompt();drawCustomise()};
  if($('#tcol'))$('#tcol').onclick=()=>Store.set({statuses:st().map(t=>pal[t.id]?{...t,col:null}:t)});
  $('#br').onclick=()=>{const old=S();Store.set({...DEFAULTS,view:old.view,name:old.name,fields:old.fields,statuses:st().map(t=>{const d=DEFAULTS.statuses.find(x=>x.id===t.id);return d?{...d}:t})});toast('Customisation reset','Undo',()=>Store.set(old))};
  $('#bi').onclick=()=>$('#file').click();
  $('#bw').onclick=async()=>{const n=Object.keys(Store.all()).filter(k=>k!=='settings').length;if(n&&await ask('Clear all places?',`This removes ${plural(n,'saved place')} with their visits, ratings and notes on every device. Your settings stay. Save a backup first if you may want them back.`,'Clear all places')){const old=Object.entries(Store.dump().records);Store.wipe();closeSheet();toast('All places cleared','Undo',()=>Store.many(old))}};
}
$('#file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const was=Store.dump().records,o=JSON.parse(await f.text()),n=Store.load(o);toast(`Restored ${plural(n,'record')}`,'Undo',()=>Store.many(Object.keys(o.records).map(k=>[k,was[k]||(k==='settings'?DEFAULTS:null)])))}catch{toast('That file is not a Stamped backup')}};

/* ---------- navigation and refresh ---------- */
const TABS=[['map','Map','<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5L15 20l-6-2.5L3 20zM9 4v13.5M15 6.5V20"/>'],['places','Places','<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>'],['passport','Passport','<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10.5" r="3.5"/><path d="M9 17.5h6"/>'],['stats','Stats','<path d="M5 20v-7M12 20V4M19 20v-10"/>'],['customise','Customise','<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/>']];
const DRAW={map:drawMap,places:placesShell,passport:drawPassport,stats:drawStats,customise:drawCustomise};
let view='map',ready=false;
$('#tabs').innerHTML=TABS.map(([i,n,p])=>`<button type="button" data-v="${i}">${I(p)}${n}</button>`).join('');
$('#tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;const v=b.dataset.v;if(v!==view)return go(v);if(v==='map')map.reset();else $('#v-'+v).scrollTo({top:0,behavior:calm()?'auto':'smooth'})};
function go(v,quiet,keep){if(!keep)pl.from=null;if(v!=='map')document.body.classList.remove('peek');pos[view]=quiet?0:$('#v-'+view).scrollTop;view=v;for(const[i]of TABS)$('#v-'+i).hidden=i!==v;$$('#tabs button').forEach(b=>b.dataset.v===v?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  if(!quiet&&!keep&&cur&&v!=='places')closeSheet();if(!quiet&&location.hash!=='#'+v)history.replaceState(null,'','#'+v);if(ready){DRAW[v]();if(v==='map')map.resize();else $('#v-'+v).scrollTop=pos[v]||0}trail()}
/* ---------- running as its own app (not inside Claude) ---------- */
const OWN=window.top===window&&!window.claude;
// The phone's own back button or swipe steps out of a panel, then to the map, before leaving the app.
let held=false,skip=false,tq=0;
const inside=()=>dlg.open||!!cur||view!=='map';
function trail(){if(!OWN)return;clearTimeout(tq);tq=setTimeout(()=>{if(skip)return;if(inside()&&!held){held=true;history.replaceState({base:1},'',location.hash||'#map');history.pushState(null,'','#'+view)}else if(!inside()&&held){held=false;skip=true;history.back()}},0)}
if(OWN)addEventListener('popstate',e=>{if(!skip&&!(held&&e.state?.base))return; // a link to a tab, handled by hashchange
  history.replaceState(null,'','#'+view);if(skip){skip=false;return trail()}held=false;if(dlg.open)dlg.close();else if(cur)back();else if(pl.from&&view==='places')$('#pb').click();else if(view!=='map')go('map');trail()});
let prompt_=null,offline=false;const installed=()=>matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;
if(OWN&&'serviceWorker'in navigator){
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt_=e;if(ready&&view==='customise')drawCustomise()});
  const had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)toast('A new version is ready','Reload',()=>location.reload())});
  navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{offline=true;if(ready&&view==='customise')drawCustomise()}).catch(()=>{});
  navigator.storage?.persist?.().catch(()=>{}); // ask the browser not to clear saved places
}
const appCard=()=>{if(!OWN)return'';const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  return`<div class="set"><h2>Offline app</h2><p id="offs">${offline?'Ready. The whole app is stored on this device and opens without a connection.':'Storing the app on this device. Keep it open for a moment while connected.'}</p>${installed()?'':prompt_?'<button type="button" class="btn main" id="inst">Install app</button>':`<p>${ios?'To install it, open this page in Safari, tap Share, then Add to Home Screen. Do this before adding places, because the installed app keeps its own data.':'To install it, open your browser menu and choose Install app or Add to Home screen.'}</p>`}<p>Coming from the version inside Claude? It does not sync with this app. Save a backup there, then restore it here.</p></div>`};
const LINK={connecting:'Connecting',saving:'Saving your changes',synced:'Up to date on all your signed-in devices',offline:'Offline. Changes are kept here and sync when you are back online',error:'Not syncing. Your changes are safe on this device. Close and reopen the app to try again',local:''};
const syncCard=()=>{const st=Cloud.state();if(!OWN||st==='off')return'';
  return`<div class="set" id="sync"><h2>Sync</h2>${st==='loading'?'<p>Loading</p>':st==='failed'?'<p>Sync could not load. Open the app again while connected.</p>':st==='in'?`<p id="sl">${LINK[Store.sync()]}</p><p>Signed in as ${esc(Cloud.email())}</p><button type="button" class="btn" id="so">Sign out</button>`
  :`<p>Sign in on each device to keep your places the same on all of them. Everything still works without signing in.</p><form id="sf"><label for="se">Email</label><input id="se" type="email" autocomplete="username" autocapitalize="none" required><label for="sp">Password</label><input id="sp" type="password" autocomplete="current-password" required><p id="sw" role="alert"></p><div class="row"><button class="btn main" id="sgo">Sign in</button><button type="button" class="link" id="sfp">Forgot password</button></div></form>`}</div>`};
function wireSync(){
  if($('#so'))$('#so').onclick=async()=>{const m=await Cloud.signOut();toast(m||'Signed out. Your places stay on this device')};
  const f=$('#sf');if(!f)return;const say=m=>{if($('#sw'))$('#sw').textContent=m};
  f.onsubmit=async e=>{e.preventDefault();$('#sgo').disabled=true;say('Signing in');const m=await Cloud.signIn($('#se').value.trim(),$('#sp').value);if($('#sgo'))$('#sgo').disabled=false;say(m)};
  $('#sfp').onclick=async()=>{const e=$('#se').value.trim();if(!e)return say('Enter your email first.');say(await Cloud.reset(e)||'If that account exists, a reset email is on its way.')};
}
const savedText=()=>{if(OWN&&Cloud.state()==='in')return'Saved on this device and in your Firebase project. A backup file is still a good spare copy.';if(!OWN)return SYNC[Store.sync()];let d;try{d=localStorage.getItem('stamped.backup')}catch{}return`Saved on this device only, so keep a backup. ${d?'Last backup: '+new Date(+d).toLocaleDateString(undefined,{day:'numeric',month:'long',year:'numeric'})+'.':'You have not saved one here yet.'}`};
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(DRAW[h]&&h!==view)go(h)});
const typing=r=>{const a=document.activeElement;return a&&r.contains(a)&&/^(INPUT|TEXTAREA)$/.test(a.tagName)&&!/checkbox|color/.test(a.type)};
let split=null,lastSheet='';
function refresh(why,key){
  if(!ready)return;
  if(why==='sync'){const y=$('#sy');if(y)y.textContent=savedText();const l=$('#sl');if(l)l.textContent=LINK[Store.sync()];if(Store.sync()==='error')toast('Saved on this device, but not syncing. Reload to try again');return}
  paintTheme();const s=S();
  if(split!==s.splitUK){split=s.splitUK;map.data(mapFeats(),borders(),landRest)}
  setCache=null;if(view==='map')drawMap();
  if(cur&&!typing($('#sheet'))){const k=cur,sg=JSON.stringify([k,Store.get(k)?.s,s.statuses,s.details,s.fields,s.splitUK,why==='remote'&&Store.get(k),keysOf('r').length,keysOf('t').length]);if(sg!==lastSheet||why==='remote'){const y=$('#sheet').scrollTop;drawSheet();$('#sheet').scrollTop=y}lastSheet=sg}
  if(dlg.open)dlg._paint?.();
  if(view==='places')placesList();
  else if(view!=='map'&&!typing($('#v-'+view)))DRAW[view]();
}
Store.sub(refresh);
new MutationObserver(()=>refresh('theme')).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>refresh('theme'));
addEventListener('keydown',e=>{if(e.key==='Escape'&&cur&&!dlg.open)back();if(e.key==='/'&&ready&&!dlg.open&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)){e.preventDefault();searchDialog()}});

(async()=>{
  paintTheme();const h=location.hash.slice(1);go(DRAW[h]?h:'map',true);
  Store.connect();
  try{
    [C,world]=await Promise.all([get('data/countries.json'),get('data/world.json')]);
  }catch{$('#load').textContent='The map could not be loaded. Check your connection and reload.';return}
  const all=topojson.feature(world,world.objects.world).features,prep=f=>{const c=C[f.id];f.pt=[c.x,c.y];f.deg=2*Math.sqrt(c.a/Math.PI)/111;return f};
  feats=all.filter(f=>C[f.id]).map(prep);nations=topojson.feature(world,world.objects.nations).features.map(prep);
  landRest={type:'FeatureCollection',features:all.filter(f=>!C[f.id])};
  // Large countries first, so small ones inside or beside them stay on top.
  feats.sort((a,b)=>C[b.id].a-C[a.id].a);
  split=S().splitUK;const st=S();map.view=st.view;map.projName=st.projection;map.data(mapFeats(),borders(),landRest);map.setView(S().view,S().projection);
  $('#load').hidden=true;ready=true;go(view,true);
  Cloud.start(()=>{if(view==='customise')drawCustomise()});
  get('data/flags.webp','blob').then(async b=>{document.documentElement.style.setProperty('--flags',`url(${URL.createObjectURL(b)})`);flagsImg=await createImageBitmap(b)}).catch(()=>{});
  document.fonts?.ready.then(()=>{for(const f of map.f)f.tw=undefined;map.draw()});
})();
}
