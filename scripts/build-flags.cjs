const {chromium}=require('playwright'),fs=require('fs');(async()=>{
const info=JSON.parse(fs.readFileSync('data/countries.json')),dir=process.argv[2]+'/flag-icons/flags/4x3/';
const ids=Object.keys(info).filter(i=>fs.existsSync(dir+i.toLowerCase()+'.svg'));console.log('noflag',Object.keys(info).filter(i=>!ids.includes(i)));
const b=await chromium.launch(),p=await b.newPage();await p.setContent('<canvas id=c></canvas>');
const srcs=ids.map(i=>'data:image/svg+xml;base64,'+fs.readFileSync(dir+i.toLowerCase()+'.svg').toString('base64'));
const u=await p.evaluate(async s=>{const W=80,H=60,N=16;c.width=W*N;c.height=H*Math.ceil(s.length/N);const x=c.getContext('2d');for(let i=0;i<s.length;i++){const m=new Image;m.src=s[i];await m.decode();x.drawImage(m,i%N*W,(i/N|0)*H,W,H)}return c.toDataURL('image/webp',.86)},srcs);
fs.writeFileSync('data/flags.webp',Buffer.from(u.split(',')[1],'base64'));
ids.forEach((i,n)=>info[i].f=n);fs.writeFileSync('data/countries.json','{\n'+Object.entries(info).map(([k,v])=>JSON.stringify(k)+':'+JSON.stringify(v)).join(',\n')+'\n}');
await b.close()})()
