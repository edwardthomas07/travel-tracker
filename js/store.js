/* Saved data. Every change goes to localStorage at once. When the page runs on
   claude.ai it also syncs to the viewer's private area of the page's database.
   Keys: "c:FR" country, "r:FR:<region id>" region, "t:<city id>" city, "settings". */
const DEFAULTS={
  v:1,mode:'auto',theme:'lagoon',custom:null,projection:'natural',view:'flat',
  dots:true,labels:true,cityDots:true,
  count:'obs',splitUK:false,autoMark:true,name:'',
  statuses:[{id:'been',n:'Been',col:null,counts:true},{id:'lived',n:'Lived',col:null,counts:true},{id:'want',n:'Want to go',col:null,counts:false}],
  details:{visits:true,rating:true,tags:true,notes:true,wish:true},
  fields:[],
  cards:['continents','land','years','top','wish','extras'],hidden:[]
};
const Store=(()=>{
  const K='stamped.v1';
  let recs={},dirty={},uid=null,rev=1,col=null,busy=false,again=0,sync='local',off=null,late=0,gen=0;
  const subs=new Set(),plain=x=>JSON.parse(JSON.stringify(x));
  try{const o=JSON.parse(localStorage.getItem(K)||'null');if(o){recs=o.recs||{};dirty=o.dirty||{};uid=o.uid||null;rev=o.rev||1}}catch{}
  const keep=()=>{try{localStorage.setItem(K,JSON.stringify({recs,dirty,uid,rev}))}catch{}};
  const tell=(why,key)=>subs.forEach(f=>f(why,key));
  const setSync=s=>{if(s!==sync){sync=s;tell('sync')}};
  const settings=()=>{const s=recs.settings||{};return{...DEFAULTS,...s,details:{...DEFAULTS.details,...s.details}}};
  const empty=r=>!r||!Object.entries(r).some(([k,v])=>!['n','cc','ll','at'].includes(k)&&v!=null&&v!==''&&v!==0&&!(typeof v==='object'&&!Object.keys(v).length));

  function put(key,val,quiet){
    if(key!=='settings'&&empty(val))val=null;
    if(val)recs[key]=plain(val);else delete recs[key];
    dirty[key]=++rev;if(quiet)return;keep();tell('data',key);later();
  }
  // Typing changes a record many times a second: send it once it settles, or when the page is left.
  let timer=0;const later=()=>{if(col)setSync('saving');clearTimeout(timer);timer=setTimeout(flush,500)};
  addEventListener('pagehide',()=>flush());document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
  function many(list){for(const[k,v]of list)put(k,v,true);keep();tell('data');later()}
  async function flush(){
    clearTimeout(timer);
    if(!col||busy)return;if(!navigator.onLine)return setSync('offline');busy=true;const g=gen;clearTimeout(again);
    let wait=0;
    while(Object.keys(dirty).length&&!wait){
      setSync('saving');
      await Promise.all(Object.keys(dirty).slice(0,5).map(async key=>{
        const at=dirty[key],doc=col.doc(key);
        try{
          if(recs[key])await doc.set(plain(recs[key]));else await doc.delete();
          if(dirty[key]===at)delete dirty[key];
        }catch(e){
          if(['revoked','not_granted','capability_disabled','invalid_argument','quota_exceeded','permission-denied','unauthenticated','invalid-argument'].includes(e?.code))wait=-1;
          else wait=wait||4000;
        }
      }));
      keep();if(g!==gen)return; // signed out meanwhile
    }
    busy=false;
    if(wait<0)setSync('error');
    else if(wait){setSync('offline');again=setTimeout(flush,wait)}
    else setSync('synced');
    if(!wait&&Object.keys(dirty).length)later();
  }
  async function connect(){
    if(!window.claude?.use)return;
    setSync('connecting');
    let db,user,id;
    try{[db,user]=await Promise.all([claude.use('db'),claude.use('user')]);id=await user?.id()}catch{}
    if(!db||!id)return setSync('local');
    attach(db.collection('data/users/'+id),id);
  }
  // Firebase and the Claude database share the calls used here: doc().set, doc().delete and onSnapshot.
  function detach(){gen++;busy=false;off?.();off=null;clearTimeout(late);clearTimeout(timer);clearTimeout(again);col=null;setSync('local')}
  function attach(c,id){
    if(uid&&uid!==id){recs={};dirty={};uid=null;keep();tell('data')}   // another account used this browser
    setSync(navigator.onLine?'connecting':'offline');
    late=setTimeout(()=>setSync('offline'),10000);
    off=c.onSnapshot(s=>{
      if(s.metadata.fromCache)return;
      clearTimeout(late);
      // The server copy wins, except for changes made here that it has not seen yet.
      if(!uid)join(new Map(s.docs.map(d=>[d.id,d.data()])));uid=id;
      const next={};let changed=false;
      for(const d of s.docs)if(!(d.id in dirty))next[d.id]=d.data();
      for(const k in dirty)if(recs[k])next[k]=recs[k];
      const a=JSON.stringify(Object.entries(recs).sort()),b=JSON.stringify(Object.entries(next).sort());
      if(a!==b){recs=plain(next);changed=true}keep();
      const first=!col;col=c;
      if(changed)tell('remote');
      if(first)flush();else if(!Object.keys(dirty).length)setSync('synced');
    },()=>{clearTimeout(late);col=null;setSync('error')});
  }
  // First time this device meets the account: nothing already in the cloud may be lost. Cloud details
  // win, gaps are filled from this device, and places only this device has are added.
  function join(cloud){for(const k of Object.keys(dirty)){const mine=recs[k],theirs=cloud.get(k);if(!theirs)continue;
    if(!mine||k==='settings'){delete dirty[k];continue}
    const m={...mine};for(const[f,v]of Object.entries(theirs))if(v!=null&&v!==''&&!(typeof v==='object'&&!Object.keys(v).length))m[f]=v;recs[k]=plain(m)}}
  addEventListener('online',()=>{if(col)flush()});addEventListener('offline',()=>{if(off)setSync('offline')});
  return{
    attach,detach,get:k=>recs[k],all:()=>recs,put,connect,settings,
    set:(patch)=>put('settings',{...settings(),...patch}),
    sub:f=>subs.add(f),sync:()=>sync,
    dump:()=>({app:'stamped',version:1,saved:new Date().toISOString(),records:plain(recs)}),
    load(o){
      if(o?.app!=='stamped'||!o.records||typeof o.records!=='object')throw Error('not a backup');
      const l=[];for(const[k,v]of Object.entries(o.records))if((k==='settings'||/^(c:[A-Z-]+|r:[A-Z]+:[\w.~:@+-]+|t:\d+)$/.test(k))&&v&&typeof v==='object'&&!Array.isArray(v))l.push([k,v]);
      many(l);return l.length},
    many,
    wipe(){many(Object.keys(recs).filter(k=>k!=='settings').map(k=>[k,null]))}
  };
})();
