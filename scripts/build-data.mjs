// Turns Natural Earth GeoJSON into the small files the app loads.
// Usage: node build-data.mjs <dir with ne_*.json> <node_modules dir>
import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
const [,,SRC,MODS]=process.argv,req=createRequire(path.resolve(MODS)+'/x.js');
const mapshaper=req('mapshaper'),d3=await import(path.resolve(MODS)+'/d3/dist/d3.mjs').catch(()=>import(path.resolve(MODS)+'/d3/src/index.js'));
const topo=req('topojson-client');
const OUT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'../data');
const read=f=>JSON.parse(fs.readFileSync(path.join(SRC,f+'.json'))).features;
const run=async(files,cmd)=>mapshaper.applyCommands(cmd,files);
const size=f=>console.log(f,(fs.statSync(path.join(OUT,f)).size/1024|0)+' KB');
const save=(f,s)=>{fs.writeFileSync(path.join(OUT,f),s);size(f)};

const TERR='GL FO GI AI BM VG KY MS TC FK SH PN GS IO MP VI GU AS PR NU CK PM WF MF BL PF NC TF NF JE GG IM AW CW SX AX MO HK GF GP MQ RE YT SJ BQ CX CC AQ EH'.split(' ');
const PART=['TW','XK','SOL','CYN'];           // partly recognised
const OBS=['VA','PS'];                        // UN observers
const SKIP=['KAS','ATC','HMD'];
const PARENT={SOL:'SO',CYN:'CY'};
const NAME={US:'United States',GB:'United Kingdom',SZ:'Eswatini',CZ:'Czechia',CG:'Republic of the Congo',CD:'DR Congo',CI:"Côte d'Ivoire",FM:'Micronesia',MM:'Myanmar',KP:'North Korea',KR:'South Korea',LA:'Laos',RU:'Russia',BN:'Brunei',GM:'The Gambia',BS:'The Bahamas',MO:'Macau',HK:'Hong Kong',CN:'China',FK:'Falkland Islands',TF:'French Southern Lands',VA:'Vatican City',PS:'Palestine',CYN:'Northern Cyprus',SOL:'Somaliland',AX:'Åland',VI:'US Virgin Islands',MF:'Saint Martin',BL:'Saint Barthélemy',CV:'Cape Verde',ST:'São Tomé and Príncipe',TL:'Timor-Leste',IE:'Ireland',SH:'Saint Helena',GS:'South Georgia',TR:'Türkiye'};
const ALIAS={TR:'Turkey',CZ:'Czech Republic',CI:'Ivory Coast',MM:'Burma',GB:'UK Great Britain',US:'USA America',AE:'UAE',NL:'Holland',CD:'Congo Kinshasa',CG:'Congo Brazzaville',SZ:'Swaziland',MK:'Macedonia',TL:'East Timor',VA:'Holy See',CV:'Cabo Verde'};
// Overseas parts that Natural Earth folds into the parent country.
const SPLIT={
 FR:([x,y])=>x<-58&&y<16?'MQ':x<-58?'GP':x<-48?'GF':x>50?'RE':x>40?'YT':null,
 NO:([x,y])=>y>73.5||x<0?'SJ':null,
 NL:([x])=>x<-50?'BQ':null,
 AU:([x,y])=>x>104&&x<107?'CX':x<98&&x>95?'CC':null};
const SPLITINFO={GF:['French Guiana','South America'],GP:['Guadeloupe','North America'],MQ:['Martinique','North America'],RE:['Réunion','Africa'],YT:['Mayotte','Africa'],SJ:['Svalbard and Jan Mayen','Europe'],BQ:['Caribbean Netherlands','North America'],CX:['Christmas Island','Asia'],CC:['Cocos (Keeling) Islands','Asia']};
const SEAS={MV:'Asia',IO:'Asia',MU:'Africa',SC:'Africa',SH:'Africa',GS:'Antarctica',TF:'Antarctica'};
const polys=g=>g.type==='Polygon'?[g.coordinates]:g.coordinates;
const centre=p=>{let r=p[0],x=0,y=0;for(const c of r){x+=c[0];y+=c[1]}return[x/r.length,y/r.length]};
const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

/* countries */
const byA3={},feats={},meta={};
const add=(id,ps,m)=>{(feats[id]??=[]).push(...ps);meta[id]??=m};
const raw=read('ne_50m_admin_0_countries');
raw.push(...read('ne_10m_admin_0_countries').filter(f=>f.properties.ADM0_A3==='GIB'));
const land=[];
for(const f of raw){const p=f.properties,a3=p.ADM0_A3;
 if(SKIP.includes(a3)){land.push(...polys(f.geometry));continue}
 const id=a3==='IOA'?'AU':p.ISO_A2_EH==='-99'?a3:p.ISO_A2_EH;byA3[a3]=id;
 const m={n:NAME[id]||p.NAME_EN||p.NAME_LONG,c:SEAS[id]||p.CONTINENT,s:p.SUBREGION,pop:p.POP_EST};
 for(const poly of polys(f.geometry)){const to=SPLIT[id]?.(centre(poly));
  if(to)add(to,[poly],{n:SPLITINFO[to][0],c:SPLITINFO[to][1]});else add(id,[poly],a3==='IOA'?undefined:m)}}
byA3.IOA='AU';
/* UK nations, from the regional file */
const adm=read('ne_10m_admin_1_states_provinces');
const NAT={England:'GB-ENG',Scotland:'GB-SCT',Wales:'GB-WLS','Northern Ireland':'GB-NIR'};
for(const f of adm)if(f.properties.adm0_a3==='GBR'){const n=f.properties.geonunit;f.properties.nat=n;}
const uk=JSON.parse((await run({'uk.json':JSON.stringify({type:'FeatureCollection',features:adm.filter(f=>f.properties.nat)})},'-i uk.json -dissolve2 nat -o out.json format=geojson'))['out.json']);
for(const f of uk.features)add(NAT[f.properties.nat],polys(f.geometry),{n:f.properties.nat,c:'Europe'});

const places=read('ne_10m_populated_places');
const cityOf=p=>{let id=byA3[p.ADM0_A3]||(p.ISO_A2!=='-99'&&p.ISO_A2);return (id&&SPLIT[id]?.([p.LONGITUDE,p.LATITUDE]))||id};
const caps={};for(const {properties:p} of places)if(p.ADM0CAP){(caps[cityOf(p)]??=[]).push(p.NAME)}
const info={};
for(const id of Object.keys(feats)){const m=meta[id];
 const k=id.startsWith('GB-')?'nation':OBS.includes(id)?'obs':PART.includes(id)?'part':TERR.includes(id)?'terr':'un';
 const g={type:'MultiPolygon',coordinates:feats[id]};let area=0;for(const p of feats[id]){let a=d3.geoArea({type:'Polygon',coordinates:p});if(a>2*Math.PI)a=4*Math.PI-a;area+=a}
 const km=area*6371**2;let big=feats[id][0],ba=-1;for(const p of feats[id]){let a=Math.abs(d3.polygonArea(p[0]));if(a>ba)ba=a,big=p}
 const c=centre(big);
 info[id]={n:m.n,c:m.c,k,a:Math.round(km),x:+c[0].toFixed(2),y:+c[1].toFixed(2)};
 if(caps[id])info[id].cap=caps[id].slice(0,3).join(', ');if(ALIAS[id])info[id].al=ALIAS[id];if(PARENT[id])info[id].p=PARENT[id];if(k==='nation')info[id].p='GB'}
const cnt={};for(const i of Object.values(info))cnt[i.k]=(cnt[i.k]||0)+1;console.log(cnt);
if(cnt.un!==193)console.log('UN list wrong',Object.entries(info).filter(x=>x[1].k==='un').map(x=>x[0]+' '+x[1].n).join(', '));
const fc=(ids)=>JSON.stringify({type:'FeatureCollection',features:ids.map(id=>({type:'Feature',properties:{id},geometry:{type:'MultiPolygon',coordinates:id?feats[id]:land}}))});
const ids=Object.keys(feats).filter(i=>!i.startsWith('GB-'));
let out=await run({'world.json':fc([...ids,'']),'nations.json':fc(Object.values(NAT))},'-i world.json nations.json combine-files snap -simplify target=nations visvalingam weighted 30% keep-shapes -o w.json target=* format=topojson quantization=60000 id-field=id');
save('world.json',out['w.json']);save('countries.json',JSON.stringify(info));

/* regions, grouped by continent so a phone fetches only what it needs */
const byRegion=new Set('SVN LVA PHL UGA ITA FRA AZE HUN BFA GIN KOS ESP MLT MKD'.split(' '));
const RN={'Foral de Navarra':'Navarre','Canary Is.':'Canary Islands','Islas Baleares':'Balearic Islands','Greater Skopje':'Skopje',Valenciana:'Valencian Community'};
const MK={Strumitsa:'Southeastern',Bosilovo:'Southeastern',Gevgelija:'Southeastern',Jegunovce:'Polog',Tearce:'Polog',Tetovo:'Polog','Vrapcište':'Polog','Staro Nagoričane':'Northeastern',Oslomej:'Southwestern',Drugovo:'Southwestern',Plasnica:'Southwestern',Mogila:'Pelagonia',Rosoman:'Vardar',Zrnovci:'Eastern'};
const groups={},regions={};
for(const f of adm){const p=f.properties,a3=p.adm0_a3;let id=byA3[a3];if(!id||!f.geometry)continue;
 const s=SPLIT[id]?.(centre(polys(f.geometry)[0]));if(s)continue;
 let n=p.name,rid=(p.adm1_code||'').replace(/[^\w.+-]/g,'x');   // ids double as database keys
 if(a3==='GBR'){n=p.geonunit==='England'?p.region:p.geonunit}
 else if(byRegion.has(a3))n=p.region||p.name;
 if(!n)continue;
 if(a3==='GBR'&&n==='East')n='East of England';if(a3==='MKD')n=MK[p.name]||n;
 if(a3==='GBR'||a3==='ESP'||a3==='MKD')n=RN[n]||n;if(a3==='PHL')n=n.replace(/ \(.*\)/,'').replace('Autonomous Region in Muslim Mindanao','Bangsamoro');
 if(a3==='UGA')n+=' Region';
 if(a3==='GBR'||byRegion.has(a3))rid=id+'-'+slug(n);
 (groups[id]??=[]).push({type:'Feature',properties:{id:rid,n},geometry:f.geometry})}
const bucket={};
for(const [id,fs_] of Object.entries(groups)){if(new Set(fs_.map(f=>f.properties.id)).size<2)continue;(bucket[slug(info[id].c)]??={})[id]=fs_}
for(const [b,cs] of Object.entries(bucket)){const merged={};
 for(const [id,fs_] of Object.entries(cs)){
  // Detail follows the country's size on screen: about 1/700 of its width.
  const bb=d3.geoBounds({type:'FeatureCollection',features:fs_});let w=bb[1][0]-bb[0][0];if(w<0)w+=360;const span=Math.max(w*Math.cos((bb[0][1]+bb[1][1])/2*Math.PI/180),bb[1][1]-bb[0][1]);
  const iv=Math.max(span*111000/450,60)|0;
  const o=await run({'r.json':JSON.stringify({type:'FeatureCollection',features:fs_})},`-i r.json snap -dissolve2 id copy-fields=n -simplify visvalingam interval=${iv} keep-shapes -filter-islands min-area=${(iv*iv*6)|0} -o o.json format=topojson quantization=8000 id-field=id`);
  const t=JSON.parse(o['o.json']);const k=Object.keys(t.objects)[0];
  t.objects={r:t.objects[k]};delete t.bbox;const back=Object.fromEntries(topo.feature(t,t.objects.r).features.map(f=>[f.id,f]));
  for(const g of t.objects.r.geometries){const f0=back[g.id];let c;
   if(!f0.geometry||d3.geoArea(f0)>6){g.type=null;delete g.arcs}   // too small to draw: the app shows a dot
   {let best=null,ba=-1;for(const f of fs_)if(f.properties.id===g.id)for(const p of polys(f.geometry)){const a=Math.abs(d3.polygonArea(p[0]));if(a>ba)ba=a,best=p}c=d3.polygonCentroid(best[0]);if(!isFinite(c[0]))c=best[0][0]}
   g.properties={n:g.properties.n,c:c.map(v=>+v.toFixed(3))}}
  merged[id]=t;regions[id]=t.objects.r.geometries.map(g=>[g.id,g.properties.n])}
 save(`regions-${b}.json`,JSON.stringify(merged))}
for(const [id,r] of Object.entries(regions))info[id].r=r.length;
save('countries.json',JSON.stringify(info));

/* cities */
const cities=places.map(({properties:p})=>[p.NE_ID,p.NAME,cityOf(p),cityOf(p)==='GF'?'':p.ADM1NAME||'',+p.LATITUDE.toFixed(3),+p.LONGITUDE.toFixed(3),Math.max(p.POP_MAX,0),p.ADM0CAP?1:0]).filter(c=>info[c[2]]).sort((a,b)=>b[6]-a[6]);
save('cities.json','[\n'+cities.map(c=>JSON.stringify(c)).join(',\n')+'\n]');
console.log(cities.length,'cities;',places.length-cities.length,'dropped;',Object.keys(regions).length,'countries with regions,',Object.values(regions).flat().length,'regions');
console.log('big',Object.entries(regions).filter(x=>x[1].length>60).map(x=>x[0]+x[1].length).join(' '),'| continents',[...new Set(Object.values(info).map(i=>i.c))]);
