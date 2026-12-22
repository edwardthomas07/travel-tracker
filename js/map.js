/* The world map: one canvas, drawn flat or as a globe.
   Shapes are turned into plain number arrays once. Each frame then only moves,
   culls and thins those points, which keeps dragging smooth on a phone. */
const RAD=Math.PI/180,calm=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
class WorldMap{
  constructor(canvas,opt){
    this.c=canvas;this.x=canvas.getContext('2d',{alpha:false});this.o=opt;this.view='flat';this.projName='natural';
    this.rot=[-12,-28,0];this.gk=1;this.t={k:1,x:0,y:0};this.sel=null;this.ptr=new Map;this.zq=0;this.run=0;this.cols=new Map;
    const on=(n,f,o)=>canvas.addEventListener(n,f,o);
    on('pointerdown',e=>this.down(e));on('pointermove',e=>this.move(e));
    for(const n of['pointerup','pointercancel'])on(n,e=>this.up(e));
    on('pointerleave',()=>this.o.hover(null));
    on('click',e=>this.tap(e));
    on('wheel',e=>{e.preventDefault();this.zoomSoft(-e.deltaY*(e.deltaMode?18:1)*(e.ctrlKey?.012:.0022),this.xy(e))},{passive:false});
    on('keydown',e=>this.key(e));
    this.ro=new ResizeObserver(()=>this.resize());this.ro.observe(canvas.parentElement);
  }
  /* ---- shapes ---- */
  data(feats,borders,rest){
    this.f=feats;this.border=borders;this.rest=rest;
    for(const f of feats){f.bb??=d3.geoBounds(f);f.g3??=WorldMap.rings3(f)}
    this.b3=WorldMap.lines3(borders);this.r3=rest.features.flatMap(WorldMap.rings3);this.grid3??=WorldMap.lines3(d3.geoGraticule10());
    this.recolor();this.resize(true);
  }
  static vec(coords){ // lon/lat list to unit vectors, with long edges split so they bend with the globe
    const a=[],put=(l,p)=>{const c=Math.cos(p*RAD);a.push(c*Math.cos(l*RAD),c*Math.sin(l*RAD),Math.sin(p*RAD))};
    for(let i=0;i<coords.length;i++){const q=coords[i];if(i){const p=coords[i-1];let dl=Math.abs(q[0]-p[0]);if(dl>180)dl=360-dl;const n=Math.ceil(Math.max(dl*Math.cos(q[1]*RAD),Math.abs(q[1]-p[1]))/2.5);if(n>1){const f=d3.geoInterpolate(p,q);for(let j=1;j<n;j++)put(...f(j/n))}}put(q[0],q[1])}
    const v=new Float32Array(a),n=v.length;let x=0,y=0,z=0;for(let i=0;i<n;i+=3){x+=v[i];y+=v[i+1];z+=v[i+2]}
    const h=Math.hypot(x,y,z)||1;x/=h;y/=h;z/=h;let m=1;for(let i=0;i<n;i+=3)m=Math.min(m,v[i]*x+v[i+1]*y+v[i+2]*z);
    // A coarser copy, about half a degree between points, for moving the whole globe.
    const o=[v[0],v[1],v[2]];let l=0;for(let i=3;i<n;i+=3)if(i===n-3||Math.hypot(v[i]-v[l],v[i+1]-v[l+1],v[i+2]-v[l+2])>.009){o.push(v[i],v[i+1],v[i+2]);l=i}
    return{v,lo:new Float32Array(o),c:[x,y,z],r:Math.acos(clamp(m,-1,1))};
  }
  static rings3(f){const g=f.geometry;return(g.type==='Polygon'?[g.coordinates]:g.coordinates).flatMap(p=>p.map(WorldMap.vec))}
  static lines3(g){return(g.type==='LineString'?[g.coordinates]:g.coordinates).map(WorldMap.vec)}
  flatten(o){ // run d3's projection once and keep the points it draws
    const out=[];let cur=[];const end=()=>{if(cur.length>2){const v=new Float32Array(cur);let a=1e9,b=1e9,c=-1e9,d=-1e9;for(let i=0;i<v.length;i+=2){a=Math.min(a,v[i]);c=Math.max(c,v[i]);b=Math.min(b,v[i+1]);d=Math.max(d,v[i+1])}out.push({v,a,b,c,d})}cur=[]};
    d3.geoPath(this.proj,{moveTo(x,y){end();cur.push(x,y)},lineTo(x,y){cur.push(x,y)},closePath(){if(cur.length)cur.push(cur[0],cur[1])},arc(){},beginPath(){}})(o);end();return out;
  }
  recolor(){this.cols=new Map(this.f?.map(f=>[f.id,this.o.color(f.id)]));this.draw()}
  /* ---- size and view ---- */
  setView(v,proj){const ch=v!==this.view||proj!==this.projName;if(!ch&&this.ready)return;this.stop();this.view=v;this.projName=proj;this.ready=true;this.resize(true)}
  resize(rebuild){
    if(rebuild)this.stale=true; // rebuilt when next visible if the map tab is hidden now
    const r=this.c.parentElement.getBoundingClientRect(),w=r.width,h=r.height;if(!w||!h||!this.f)return;
    if(w===this.w&&h===this.h&&!this.stale)return;
    const at=this.w&&this.shown===this.view?this.where():this.o.saved?.(this.view)||null;
    this.w=w;this.h=h;this.d=Math.min(devicePixelRatio||1,2);this.c.width=Math.round(w*this.d);this.c.height=Math.round(h*this.d);this.c.style.width=w+'px';this.c.style.height=h+'px';
    if(this.view==='flat'){
      const key=[this.projName,w,h].join();
      this.proj=WorldMap.projection(this.projName,w,h);
      if(key!==this.pk||this.stale)for(const f of this.f)if(f.pk!==key){
        f.g2=this.flatten(f);f.pk=key;f.size=0;f.wide=0;let a=1e9,b=1e9,c=-1e9,d=-1e9;
        for(const g of f.g2){f.wide=Math.max(f.wide,g.c-g.a);a=Math.min(a,g.a);b=Math.min(b,g.b);c=Math.max(c,g.c);d=Math.max(d,g.d)}f.size=Math.max(c-a,d-b)}
      this.b2=this.flatten(this.border);this.r2=this.rest.features.flatMap(f=>this.flatten(f));this.pk=key;
      const b=d3.geoPath(this.proj).bounds({type:'Sphere'});this.box=[b[0][0],b[0][1],b[1][0],b[1][1]];
    }
    this.stale=false;this.shown=this.view;this.ly=null;
    this.put(at&&isFinite(at.k)?at:this.home());
  }
  home(){if(this.view==='globe')return{ll:[12,28],k:1};const k=clamp(this.h*.74/(this.box[3]-this.box[1]),1,6);return{ll:k>1.25?[14,30]:[8,10],k}}
  where(){if(this.view==='globe')return{ll:[-this.rot[0],-this.rot[1]],k:this.gk};const c=this.proj?.invert([(this.w/2-this.t.x)/this.t.k,(this.h/2-this.t.y)/this.t.k]);return c&&isFinite(c[0])?{ll:c,k:this.t.k}:null}
  put({ll,k}){if(this.view==='globe'){this.rot=[-ll[0],clamp(-ll[1],-85,85),0];this.gk=clamp(k,.7,24)}else{const p=this.proj(ll);k=clamp(k,1,40);this.t={k,x:this.w/2-p[0]*k,y:this.h/2-p[1]*k};this.bound()}this.draw()}
  bound(){const{t,w,h,box:b}=this;t.x=clamp(t.x,w/2-b[2]*t.k,w/2-b[0]*t.k);t.y=clamp(t.y,h/2-b[3]*t.k,h/2-b[1]*t.k)} // the screen centre stays on the world
  static projection(name,w,h,pad=0){
    const p=name==='mercator'?d3.geoMercator():name==='equal'?d3.geoEqualEarth():d3.geoNaturalEarth1();
    p.rotate([-11,0]).precision(.2);
    if(name==='mercator'){p.fitWidth(w-pad*2,{type:'Sphere'}).translate([w/2,h/2+h*.08]);const s=p.scale();p.clipExtent([[pad,h/2+h*.08-s*2.6],[w-pad,h/2+h*.08+s*1.75]])}
    else p.fitExtent([[pad,pad],[w-pad,h-pad]],{type:'Sphere'});
    return p;
  }
  get gs(){return Math.min(this.w,this.h)*.44*this.gk}
  /* ---- movement ---- */
  stop(){this.run++;this.zq=0;this.zooming=this.gliding=this.flying=false}
  anim(ms,step,done){this.stop();const id=this.run,t0=performance.now();if(calm()||ms<=0){step(1);this.draw();done?.();return}
    this.flying=true;const go=now=>{if(id!==this.run)return;const u=clamp((now-t0)/ms,0,1);step(u);if(u===1)this.flying=false;this.draw();u<1?requestAnimationFrame(go):done?.()};requestAnimationFrame(go)}
  pan(dx,dy){
    if(this.view==='globe'){const s=1/(this.gs*RAD),c=Math.max(.35,Math.cos(this.rot[1]*RAD));this.rot=[((this.rot[0]+dx*s/c+540)%360+360)%360-180,clamp(this.rot[1]-dy*s,-85,85),0]}
    else{this.t.x+=dx;this.t.y+=dy;this.bound()}
    this.draw()}
  zoomAt(f,[px,py]){
    if(this.view==='globe'){const p=[px,py],a=this.inv(p);this.gk=clamp(this.gk*f,.7,24);const b=a&&this.inv(p);if(a&&b){let d=b[0]-a[0];d-=Math.round(d/360)*360;if(Math.abs(d)<40){this.rot=[this.rot[0]+d,clamp(this.rot[1]+b[1]-a[1],-85,85),0]}}}
    else{const t=this.t,k=clamp(t.k*f,1,40),r=k/t.k;t.x=px-(px-t.x)*r;t.y=py-(py-t.y)*r;t.k=k;this.bound()}
    this.draw()}
  zoomSoft(z,at){ // wheel steps and button presses add up and glide
    if(!this.zooming){this.stop();this.zooming=true;const id=this.run,go=()=>{if(id!==this.run)return;const s=calm()?this.zq:this.zq*.28;this.zq-=s;this.zoomAt(Math.exp(s),this.za);if(Math.abs(this.zq)>.002)requestAnimationFrame(go);else{this.zooming=false;this.zq=0}};requestAnimationFrame(go)}
    this.zq=clamp(this.zq+z,-3,3);this.za=at}
  by(f){this.zoomSoft(Math.log(f),[this.w/2,this.h/2])}
  reset(){this.fly(this.home(),500)}
  fly(to,ms=650){
    const from=this.where();if(!from)return this.put(to);
    if(this.view==='globe'){const f=d3.geoInterpolate(from.ll,to.ll),a=Math.log(from.k),b=Math.log(to.k);return this.anim(ms,u=>{const e=d3.easeCubicInOut(u);this.put({ll:f(e),k:Math.exp(a+(b-a)*e)})})}
    const p=this.proj(from.ll),q=this.proj(to.ll),i=d3.interpolateZoom([...p,this.w/from.k],[...q,this.w/to.k]);
    this.anim(ms,u=>{const[x,y,z]=i(d3.easeCubicInOut(u)),k=this.w/z;this.t={k,x:this.w/2-x*k,y:this.h/2-y*k};this.bound()});
  }
  goTo(ll,off=[0,0],size){ // off: pixels to shift the target so that it clears the details panel
    if(!this.f||!this.w)return;
    if(this.view==='globe'){const k=Math.max(this.gk,1),s=1/(Math.min(this.w,this.h)*.44*k*RAD);return this.fly({ll:[ll[0]+off[0]*s,clamp(ll[1]-off[1]*s,-80,80)],k})}
    const k=Math.max(this.t.k,Math.min(12,(this.w*.45)/Math.max(size||30,this.w*.03))),p=this.proj(ll),c=this.proj.invert([p[0]+off[0]/k,p[1]+off[1]/k]);
    this.fly({ll:c&&isFinite(c[0])?c:ll,k});
  }
  /* ---- gestures ---- */
  xy(e){const r=this.c.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]}
  down(e){
    if(e.button)return;const still=!this.ptr.size;if(still){this.moved=0;this.v=[]}
    if(this.gliding){this.moved=99;this.gliding=false} // a touch that stops a glide is not a tap
    this.stop();try{this.c.setPointerCapture(e.pointerId)}catch{}
    this.ptr.set(e.pointerId,this.xy(e));if(this.ptr.size>1)this.moved=99;this.o.hover(null)}
  move(e){
    const b=this.xy(e),a=this.ptr.get(e.pointerId);
    if(!a){if(e.pointerType==='mouse'&&!e.buttons){this.hp=b;this.hq??=requestAnimationFrame(()=>{this.hq=null;if(!this.ptr.size)this.o.hover(this.hit(this.hp),this.hp)})}return}
    if(this.ptr.size===1){
      const dx=b[0]-a[0],dy=b[1]-a[1];this.moved+=Math.hypot(dx,dy);this.ptr.set(e.pointerId,b);
      if(this.moved<5&&e.pointerType!=='mouse')return;
      this.pan(dx,dy);const n=performance.now();this.v.push([n,dx,dy]);while(this.v[0][0]<n-90)this.v.shift();
    }else{
      const o=[...this.ptr].find(([i])=>i!==e.pointerId)[1],d=p=>Math.max(20,Math.hypot(p[0]-o[0],p[1]-o[1]));
      this.ptr.set(e.pointerId,b);this.pan((b[0]-a[0])/2,(b[1]-a[1])/2);this.zoomAt(d(b)/d(a),[(b[0]+o[0])/2,(b[1]+o[1])/2]);this.v=[];
    }}
  up(e){
    if(!this.ptr.delete(e.pointerId)||this.ptr.size||e.type==='pointercancel')return;
    const n=performance.now(),v=(this.v||[]).filter(s=>s[0]>n-90);if(this.moved<8||v.length<2||n-v.at(-1)[0]>50||calm())return this.draw();
    const ms=Math.max(n-v[0][0],16);let vx=clamp(d3.sum(v,s=>s[1])/ms,-4,4),vy=clamp(d3.sum(v,s=>s[2])/ms,-4,4);if(Math.hypot(vx,vy)<.08)return this.draw();
    this.stop();const id=this.run;let l=n;this.gliding=true;
    const go=now=>{if(id!==this.run)return;const dt=clamp(now-l,1,48);l=now;this.pan(vx*dt,vy*dt);const q=Math.exp(-dt/300);vx*=q;vy*=q;if(Math.hypot(vx,vy)>.015)requestAnimationFrame(go);else{this.gliding=false;this.draw()}};requestAnimationFrame(go);
  }
  key(e){const s=70,m={ArrowLeft:[s,0],ArrowRight:[-s,0],ArrowUp:[0,s],ArrowDown:[0,-s]}[e.key];
    if(m){let l=0;this.anim(160,u=>{this.pan(m[0]*(u-l),m[1]*(u-l));l=u})}else if(e.key==='+'||e.key==='=')this.by(1.6);else if(e.key==='-')this.by(1/1.6);else if(e.key==='0')this.reset();else return;e.preventDefault()}
  tap(e){
    if(this.moved>8)return;const m=this.xy(e),n=performance.now();
    if(this.lt&&n-this.lt[0]<320&&Math.hypot(m[0]-this.lt[1][0],m[1]-this.lt[1][1])<28){this.lt=null;return this.zoomSoft(Math.log(2.2),m)}
    this.lt=[n,m];this.o.pick(this.hit(m))}
  /* ---- positions ---- */
  inv(m){if(this.view==='globe'){const s=this.gs;if(Math.hypot(m[0]-this.w/2,m[1]-this.h/2)>=s)return null;return d3.geoOrthographic().rotate(this.rot).translate([this.w/2,this.h/2]).scale(s).invert(m)}
    const t=this.t;return this.proj.invert([(m[0]-t.x)/t.k,(m[1]-t.y)/t.k])}
  basis(){const l=-this.rot[0]*RAD,p=-this.rot[1]*RAD,sl=Math.sin(l),cl=Math.cos(l),sp=Math.sin(p),cp=Math.cos(p);return[-sl,cl,-sp*cl,-sp*sl,cp,cp*cl,cp*sl,sp]}
  at(ll){ // lon/lat to screen, or null when behind the globe
    if(this.view==='globe'){const B=this.B||this.basis(),c=Math.cos(ll[1]*RAD),x=c*Math.cos(ll[0]*RAD),y=c*Math.sin(ll[0]*RAD),z=Math.sin(ll[1]*RAD);if(x*B[5]+y*B[6]+z*B[7]<.07)return null;const s=this.gs;return[this.w/2+s*(x*B[0]+y*B[1]),this.h/2-s*(x*B[2]+y*B[3]+z*B[4])]}
    const p=this.proj(ll),t=this.t;return p&&[p[0]*t.k+t.x,p[1]*t.k+t.y]}
  hit(m){
    if(!this.f||!this.w||this.stale)return null;let best=null,bd=16;
    const near=(ll,id,lim)=>{const p=this.at(ll);if(!p)return;const d=Math.hypot(p[0]-m[0],p[1]-m[1]);if(d<Math.min(bd,lim)){bd=d;best=id}};
    for(const c of this.o.cities())near(c.ll,c.key,12);
    for(const f of this.f)if(f.small)near(f.pt,'c:'+f.id,16);
    if(best)return best;
    const ll=this.inv(m);if(!ll||!isFinite(ll[0]))return null;
    for(const f of this.f){const[[a,b],[c,d]]=f.bb;if(ll[1]<b-.1||ll[1]>d+.1)continue;if(a<=c?(ll[0]<a-.1||ll[0]>c+.1):(ll[0]<a-.1&&ll[0]>c+.1))continue;if(d3.geoContains(f,ll))return'c:'+f.id}
    return null}
  /* ---- drawing ---- */
  draw(){if(this.q||!this.f||!this.w||this.stale)return;this.q=requestAnimationFrame(()=>{this.q=0;if(!this.stale)this.paint()})}
  trace2(x,gs,close){ // flat: skip what is off screen, thin what is under a pixel
    const{L,T,R,B,k}=this.win,e=this.tol/k,tiny=.5/k;
    for(const g of gs){if(g.c<L||g.a>R||g.d<T||g.b>B||(g.c-g.a<tiny&&g.d-g.b<tiny))continue;
      const v=g.v,n=v.length;let px=v[0],py=v[1];x.moveTo(px,py);
      for(let i=2;i<n-2;i+=2){const a=v[i],b=v[i+1];if(Math.abs(a-px)+Math.abs(b-py)<e)continue;x.lineTo(px=a,py=b)}
      close?x.closePath():x.lineTo(v[n-2],v[n-1])}}
  trace3(x,gs,close){ // globe: turn each point; points behind it slide to the rim
    const{B,w,h}=this,s=this.gs,cx=w/2,cy=h/2,[a0,a1,b0,b1,b2,c0,c1,c2]=B,e=this.tol,lo=s*.009<e*1.4,least=e>1?1.8:.35;
    for(const g of gs){
      const c=g.c,z=c[0]*c0+c[1]*c1+c[2]*c2;if(g.r*s<least)continue;
      if(z<0&&Math.asin(Math.min(1,-z))>g.r)continue;
      const ex=g.r*s+2,X0=cx+s*(c[0]*a0+c[1]*a1),Y0=cy-s*(c[0]*b0+c[1]*b1+c[2]*b2);if(X0+ex<0||X0-ex>w||Y0+ex<0||Y0-ex>h)continue;
      const v=lo?g.lo:g.v,n=v.length;let px=1e9,py=1e9,pen=false,hid=false;
      for(let i=0;i<n;i+=3){
        const p=v[i],q=v[i+1],r=v[i+2];let X=p*a0+q*a1,Y=p*b0+q*b1+r*b2;const back=p*c0+q*c1+r*c2<0;
        if(back){if(!close){pen=false;continue}const m=1/(Math.hypot(X,Y)||1);X*=m;Y*=m}
        const sx=cx+s*X,sy=cy-s*Y;
        if(!pen){x.moveTo(sx,sy);pen=true}
        else{const d=Math.abs(sx-px)+Math.abs(sy-py);if(d<e&&i<n-3&&back===hid)continue;
          if(back&&hid&&d>s*.1){const A=Math.atan2(py-cy,px-cx),Z=Math.atan2(sy-cy,sx-cx);let dd=Z-A;dd-=Math.round(dd/(2*Math.PI))*2*Math.PI;x.arc(cx,cy,s,A,A+dd,dd<0)}else x.lineTo(sx,sy)}
        px=sx;py=sy;hid=back}
      if(close)x.closePath()}}
  // Countries, borders and the selected outline. One fill per colour rather than one per country.
  shapes(x,P,lw){
    const globe=this.view==='globe',G=globe?'g3':'g2',trace=(g,c)=>globe?this.trace3(x,g,c):this.trace2(x,g,c),by=new Map;let sel=null;
    for(const f of this.f){const c=this.cols.get(f.id)||P.land;(by.get(c)||by.set(c,[]).get(c)).push(f);if(this.sel==='c:'+f.id)sel=f}
    x.beginPath();trace(globe?this.r3:this.r2,true);for(const f of by.get(P.land)||[])trace(f[G],true);x.fillStyle=P.land;x.fill();
    for(const[c,fs]of by)if(c!==P.land){x.beginPath();for(const f of fs)trace(f[G],true);x.fillStyle=c;x.fill()}
    x.lineJoin='bevel';x.beginPath();trace(globe?this.b3:this.b2,false);x.strokeStyle=P.line;x.lineWidth=.7*lw;x.stroke();
    if(sel){x.lineJoin='round';x.beginPath();trace(sel[G],true);x.strokeStyle=P.ink;x.lineWidth=2*lw;x.stroke()}
  }
  // The flat map is drawn once onto a larger hidden canvas, which is then slid and scaled while moving.
  layer(P,busy){
    const{w,h,d,t,box:b}=this,l=this.ly,q=l&&t.k/l.k,L=-t.x/t.k,T=-t.y/t.k,R=L+w/t.k,B=T+h/t.k,cx=v=>clamp(v,b[0],b[2]),cy=v=>clamp(v,b[1],b[3]);
    const same=l&&l.cols===this.cols&&l.sel===this.sel&&l.P===P&&l.pk===this.pk&&l.d===d;
    if(same&&(busy?q>.62&&q<2&&l.L<=cx(L)+.01&&l.R>=cx(R)-.01&&l.T<=cy(T)+.01&&l.B>=cy(B)-.01:q===1&&!l.rough&&Math.abs(l.at[0]-L)<w*.2/t.k&&Math.abs(l.at[1]-T)<h*.2/t.k))return l;
    const mx=w*.7/t.k,my=h*.4/t.k,n={k:t.k,L:cx(L-mx),R:cx(R+mx),T:cy(T-my),B:cy(B+my),cols:this.cols,sel:this.sel,P,pk:this.pk,d,at:[L,T],rough:busy,c:l?.c||document.createElement('canvas')};
    const W=Math.max(1,Math.ceil((n.R-n.L)*t.k*d)),H=Math.max(1,Math.ceil((n.B-n.T)*t.k*d));if(n.c.width!==W)n.c.width=W;if(n.c.height!==H)n.c.height=H;n.W=W/d/t.k;n.H=H/d/t.k;
    const x=n.c.getContext('2d',{alpha:false});x.setTransform(1,0,0,1,0,0);x.fillStyle=P.sea;x.fillRect(0,0,W,H);x.setTransform(d*t.k,0,0,d*t.k,-n.L*t.k*d,-n.T*t.k*d);
    this.win=n;this.shapes(x,P,1/t.k);return this.ly=n;
  }
  // If frames arrive late during a move, step down in detail; full detail returns at rest.
  pace(now){const g=Math.min(now-(this.last||0),200),was=this.moving;this.last=now;
    // Judged by the gesture, never by the gap: a slow frame must not look like a rest and bring back full detail.
    const settle=this.settle;this.settle=false;this.moving=!settle&&(this.ptr.size>0&&this.moved>4||!!this.gliding||!!this.zooming||!!this.flying);this.cheap??=0;
    if(!this.moving||!was){this.lag=0;return this.moving}
    this.lag=(this.lag||0)*.8+(g>24?g:0)*.2;if(this.lag>18&&this.cheap<3){this.cheap++;this.lag=0}return true}
  paint(){
    const{x,w,h,cols}=this,P=this.o.palette(),globe=this.view==='globe',k=globe?this.gk:this.t.k,S=this.o.settings();
    const busy=this.pace(performance.now()),low=busy&&globe?this.cheap:0;this.tol=globe?(busy?[1.2,1.8,2.4,3][low]:.7):(busy?1.2:.7);
    clearTimeout(this.rest_);this.rest_=setTimeout(()=>{if(busy){this.settle=true;this.draw()}const v=this.w&&this.shown===this.view&&this.where();if(v)this.o.moved(this.view,v)},180);
    const full=Math.min(devicePixelRatio||1,2),d=Math.min(full,[full,1.6,1.3,1][low]);if(d!==this.d){this.d=d;this.c.width=Math.round(w*d);this.c.height=Math.round(h*d)}
    x.setTransform(d,0,0,d,0,0);x.fillStyle=globe?P.space:P.sea;x.fillRect(0,0,w,h);
    if(globe){this.B=this.basis();x.beginPath();x.arc(w/2,h/2,this.gs,0,7);x.fillStyle=P.sea;x.fill();if(low<2){x.beginPath();this.trace3(x,this.grid3,false);x.strokeStyle=P.grid;x.lineWidth=.6;x.stroke()}this.shapes(x,P,1)}
    else{const l=this.layer(P,busy),q=l.k===k,sn=v=>q?Math.round(v*d)/d:v;x.drawImage(l.c,sn(this.t.x+l.L*k),sn(this.t.y+l.T*k),l.W*k,l.H*k)}
    x.setTransform(d,0,0,d,0,0);
    const off=p=>!p||p[0]<-9||p[1]<-9||p[0]>w+9||p[1]>h+9;
    const circle=(p,r,fill,ring,l)=>{x.beginPath();x.arc(p[0],p[1],r,0,7);x.fillStyle=fill;x.fill();x.strokeStyle=ring;x.lineWidth=l;x.stroke()};
    for(const f of this.f){
      const px=globe?f.deg*this.gs*RAD:f.size*k,on=cols.get(f.id);f.small=S.dots&&px<9;if(!f.small||(!on&&k<2.6))continue;
      const p=this.at(f.pt);if(off(p))continue;const s=this.sel==='c:'+f.id;circle(p,on?4.5:3.2,on||P.land,s?P.ink:P.line,s?2:1.2)}
    x.font='600 12px Overpass,system-ui,sans-serif';x.textBaseline='middle';
    if(S.labels){x.textAlign='center';x.globalAlpha=.86;const used=[];
      for(const f of this.f){
        const wide=globe?Math.min(f.deg,40)*this.gs*RAD:f.wide*k;if(wide<34)continue;
        const p=this.at(f.pt);if(off(p))continue;const n=this.o.name(f.id);f.tw??=x.measureText(n).width;if(f.tw>wide*.82)continue;
        if(used.some(u=>Math.abs(u[0]-p[0])<(u[2]+f.tw)/2+4&&Math.abs(u[1]-p[1])<14))continue;used.push([p[0],p[1],f.tw]); // larger countries win
        x.fillStyle=ink(cols.get(f.id)||P.land);x.fillText(n,p[0],p[1])}x.globalAlpha=1}
    if(S.cityDots)for(const c of this.o.cities()){
      const p=this.at(c.ll);if(off(p))continue;circle(p,this.sel===c.key?6:4,c.col,P.ring,1.8);
      if(k>4){x.textAlign='left';x.lineWidth=3;x.strokeStyle=P.ring;x.strokeText(c.n,p[0]+8,p[1]+1);x.fillStyle=ink(P.ring);x.fillText(c.n,p[0]+8,p[1]+1)}}
  }
}
const lum=c=>{const r=d3.rgb(c),f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r.r)+.7152*f(r.g)+.0722*f(r.b)};
const inks=new Map,ink=c=>{let v=inks.get(c);if(!v){v=lum(c)>.3?'#10272b':'#ffffff';inks.set(c,v)}return v};
