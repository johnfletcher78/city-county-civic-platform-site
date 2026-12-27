/* Manchester Now: Whole town reset, sky arrows, Passed tab, Connections in the town.
   Loaded after stories.js. Plain browser code, no build step. */
(function(){
"use strict";
const DK=window.LOOK?LOOK.dark:false;
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const money=n=>n==null?'':'$'+Math.round(n).toLocaleString('en-US');
const fmtMonth=m=>new Date(m+'-02T12:00').toLocaleDateString('en-US',{month:'long',year:'numeric'});
const RW={passed:'Passed',failed:'Failed',tabled:'Tabled',posted:'Posted, passing date not shown'};
const resultWord=v=>RW[v.r]||'Result not posted';

/* state */
let C=null,R=[],VT=[],LK={n:{},l:[]},H={},api={},flt={};
let months=[],pv={rf:'',dep:'',mi:0},vshown=60,pvlist=[];
let sel=null,tab='stories';
let linksSel=null,trail=[],vdetail=null;
let beamGroup=null,bob=null,beamBase=0,tt=0;
let arcGroup=null,arcMat=null,arcs=[],labels=[];
let arrowEls=[],shownArrows=0;

function init(c){
 C=c;R=c.R||[];VT=c.VT||[];LK=(c.LK&&c.LK.n)?c.LK:{n:{},l:[]};H=c.H||{};api=c.api||{};flt=c.flt||{};
 months=monthsOf(VT);
 if(api.scene){arcGroup=new THREE.Group();api.scene.add(arcGroup);arcMat=new THREE.MeshBasicMaterial({color:DK?'#7fb0ff':'#1a56c4'});buildBeam()}
 api.onLay=lay;api.onFrame=frame;api.busy=busy;
}
function monthsOf(v){const s=new Set;for(const x of v)if(x.d)s.add(x.d.slice(0,7));return [...s].sort()}

/* ---------- 3D beam + bobbing arrow ---------- */
function buildBeam(){
 beamGroup=new THREE.Group();beamGroup.visible=false;
 const beam=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,26,8,1,true),new THREE.MeshBasicMaterial({color:DK?'#f5b335':'#f2a900',transparent:true,opacity:.5,side:2}));
 beam.position.y=12;beamGroup.add(beam);
 bob=new THREE.Mesh(new THREE.ConeGeometry(1.1,2.2,4),new THREE.MeshBasicMaterial({color:DK?'#f5b335':'#f2a900'}));
 bob.position.y=27;bob.rotation.x=Math.PI;beamGroup.add(bob);
 api.scene.add(beamGroup);
}
function showBeam(){
 if(!beamGroup)return;const on=!!(sel&&sel.type==='street');beamGroup.visible=on;if(!on)return;
 const p=api.spot&&api.spot(sel.name);if(!p)return;const x=p[0]/10,z=p[1]/10;beamBase=api.hy(x,z);
 beamGroup.position.set(x-api.cx,beamBase,z-api.cz);
}
function frame(dt){townFrame(dt);if(!beamGroup||!beamGroup.visible||C.calm)return;tt+=dt;bob.position.y=27+Math.sin(tt*2.4)*.8;bob.rotation.y+=dt*.8}
function busy(){return townBusy()||!!(beamGroup&&beamGroup.visible)}

/* ---------- selection bar ---------- */
function select(o){sel=o;updateBar();showBeam();updateArrows();laySky();api.mark&&api.mark()}
function updateBar(){const bar=$('bar');const none=!sel||!sel.name;document.body.classList.toggle('picked',!none);if(none){bar.hidden=true;return}
 $('bname').textContent=sel.name;$('bcount').textContent=(sel.count||0).toLocaleString()+' record'+((sel.count===1)?'':'s');bar.hidden=false}
function reset(){sel=null;pv={rf:'',dep:'',mi:0};vshown=60;linksSel=null;trail=[];vdetail=null;updateBar();showBeam();updateArrows()}

/* ---------- sky arrows ---------- */
function busyStreets(){return Object.entries(H).map(([k,h])=>[k,Object.values(h.y).reduce((a,b)=>a+b,0)]).filter(x=>x[1]>0&&x[0]!==(sel&&sel.name)).sort((a,b)=>b[1]-a[1]).map(([name,count])=>({name,count}))}
function allBusy(){return Object.entries(H).map(([k,h])=>[k,Object.values(h.y).reduce((a,b)=>a+b,0)]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).map(x=>x[0])}
function stepBusy(dir){const a=allBusy();if(!a.length)return;let i=sel&&sel.name?a.indexOf(sel.name):-1;if(i<0)i=dir>0?-1:0;C.place(a[(i+dir+a.length)%a.length])}
function updateArrows(){
 const on=tab!=='links'&&!!((sel&&sel.type==='street')||(api.zoom&&api.zoom()<26));
 if(!on){shownArrows=0;arrowEls.forEach(e=>e.style.display='none');return}
 const t=$('town').getBoundingClientRect(),hd=document.querySelector('header').getBoundingClientRect(),tb=$('time').getBoundingClientRect();
 const small=C.mob(),pad=small?14:24,hw=small?Math.min(92,(t.width-38)/4):96,hh=22,x0=t.left+pad+hw,x1=t.right-pad-hw,y0=Math.max(t.top+pad,hd.bottom+8)+hh,y1=Math.min(t.bottom-pad,tb.top-8)-hh;
 const list=busyStreets().slice(0,small?2:4);
 while(arrowEls.length<list.length){const b=document.createElement('button');b.className='arrow';b.innerHTML='<i>\u25B2</i><b></b><span></span>';$('arrows').append(b);arrowEls.push(b)}
 const pts=[];
 list.forEach((s,i)=>{
  const p=api.spot(s.name);let tx=t.left+t.width/2,ty=t.top+t.height/2;
  if(p&&api.cam){const v=new THREE.Vector3(p[0]/10-api.cx,api.hy(p[0]/10,p[1]/10),p[1]/10-api.cz).project(api.cam);tx=(v.x+1)/2*t.width+t.left;ty=(1-v.y)/2*t.height+t.top}
  const ang=Math.atan2(ty-(y0+y1)/2,tx-(x0+x1)/2);
  pts.push({s,i,ang,x:Math.max(x0,Math.min(x1,(x0+x1)/2+Math.cos(ang)*(x1-x0)/2)),y:Math.max(y0,Math.min(y1,(y0+y1)/2+Math.sin(ang)*(y1-y0)/2))});
 });
 for(let it=0;it<8;it++)for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){const a=pts[i],b=pts[j];let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||.01;if(d<150){const f=(150-d)/d/2;a.x-=dx*f;a.y-=dy*f;b.x+=dx*f;b.y+=dy*f;a.x=Math.max(x0,Math.min(x1,a.x));a.y=Math.max(y0,Math.min(y1,a.y));b.x=Math.max(x0,Math.min(x1,b.x));b.y=Math.max(y0,Math.min(y1,b.y))}}
 if(small&&pts.length===2){const[a,b]=pts[0].x<=pts[1].x?pts:[pts[1],pts[0]];a.x=t.left+pad+hw;b.x=t.right-pad-hw;a.y=b.y=y1}
 pts.forEach(p=>{const e=arrowEls[p.i];e.querySelector('i').style.transform=`rotate(${p.ang+Math.PI/2}rad)`;e.dataset.fly=p.s.name;e.setAttribute('aria-label','Fly to '+p.s.name+', '+p.s.count+' records');e.querySelector('b').textContent=p.s.name.replace(/ Street$/,' St').replace(/ Highway$/,' Hwy').replace(/ Road$/,' Rd').replace(/ Avenue$/,' Ave').replace(/ Drive$/,' Dr').replace(/ Boulevard$/,' Blvd');e.querySelector('span').textContent=p.s.count.toLocaleString();e.style.left=p.x+'px';e.style.top=p.y+'px';e.style.display=''});
 arrowEls.forEach((e,i)=>{if(i>=pts.length)e.style.display='none'});
 shownArrows=pts.length;
}
function arrowCount(){return shownArrows}

/* ---------- Passed tab ---------- */
function monthCounts(){const c=Array(months.length).fill(0);for(const v of VT)if(v.d){const i=months.indexOf(v.d.slice(0,7));if(i>=0)c[i]++}return c}
function votesList(){const mo=pv.mi?months[pv.mi-1]:null;
 const l=VT.filter(v=>(!mo||(v.d&&v.d.slice(0,7)===mo))&&(!pv.rf||v.r===pv.rf)&&(!pv.dep||(v.dp||[]).includes(pv.dep)));
 l.sort((a,b)=>(b.d||'').localeCompare(a.d||'')||(b.i-a.i));return l}
function tally(v){return v.vy==null?'':`${v.vy} to ${v.vn}${v.bd&&v.bd.ab.length?`, ${v.bd.ab.length} abstained`:''}`}
const rec=v=>v.pt&&v.pt!==v.t?`<span class="m rec" style="display:block">Recorded as: ${esc(v.t)}</span>`:'';
function voteRow(v){const votes=tally(v);
 return `<button class="rc" data-v="${VT.indexOf(v)}"><b>${esc(v.pt||v.t||'(no title in the file)')}</b>${rec(v)}<span class="m">${esc(v.b||'')}</span><span class="vt2"><em class="${v.r==='failed'?'no':''}">${esc(resultWord(v))}</em>${votes?`<em>${esc(votes)}</em>`:''}${v.a!=null?`<em>${esc(money(v.a))}</em>`:''}</span></button>`}
function renderPassed(){
 const mc=monthCounts(),mx=Math.max(1,...mc);
 const bars=months.map((m,i)=>`<button data-b="${i+1}" aria-label="${esc(fmtMonth(m))}, ${mc[i]} votes"><i class="${pv.mi===i+1?'on':''}" style="height:${Math.max(3,Math.round(mc[i]/mx*100))}%"></i></button>`).join('');
 const res=[['','All'],['passed','Passed'],['failed','Failed'],['tabled','Tabled']].map(([k,t])=>`<button data-rf="${k}" aria-pressed="${pv.rf===k}">${t}</button>`).join('');
 const deps=[...new Set(VT.flatMap(v=>v.dp||[]))].sort((a,b)=>C.depName(a).localeCompare(C.depName(b)));
 const dop=`<select data-vdep aria-label="Every department"><option value="">Every department</option>${deps.map(d=>`<option ${pv.dep===d?'selected':''} value="${esc(d)}">${esc(C.depName(d))}</option>`).join('')}</select>`;
 const top=months.length+1;
 $('pane').innerHTML=`${LOOK.crumb('both','How they voted')}<h2 class="lk">How they voted</h2><p class="lead">Every vote we found since 2014, and what happened: passed, failed or put off.</p><div id="mo"></div><div class="chart" role="group" aria-label="Votes each month">${bars}</div><input id="ms" type="range" min="1" max="${top}" value="${pv.mi||top}" step="1" aria-label="Month"><div class="span"><span>${esc(months.length?fmtMonth(months[0]):'')}</span><span>All months</span></div><div class="rf">${res}</div>${dop.replace('<select ','<select class="rfs" ')}<div id="plist"></div>`;
 $('pane').scrollTop=0;passedList();
}
/* only the list, the month name and the lit bar change, so the slider keeps hold of the finger */
function passedList(){
 const l=votesList();pvlist=l;const t=pv.mi?fmtMonth(months[pv.mi-1]):'All months';$('mo').textContent=t;
 const ms=$('ms');ms.value=pv.mi||months.length+1;ms.setAttribute('aria-valuetext',t);
 document.querySelectorAll('.chart i').forEach((e,i)=>e.classList.toggle('on',pv.mi===i+1));
 let h=`<p class="m" style="margin:16px 0 0">${l.length.toLocaleString()} vote${l.length===1?'':'s'}, newest first</p>`,last='';
 for(const v of l.slice(0,vshown)){const d=C.day(v.d);if(d!==last)h+=`<div class="day">${d}</div>`,last=d;h+=voteRow(v)}
 if(!l.length)h+='<p style="margin-top:16px">Nothing matches. Try another month or result.</p>';
 if(l.length>vshown)h+=`<button class="more" data-vmore>Show older votes</button>`;
 $('plist').innerHTML=h;
}
function voteDetail(i){const v=VT[i];if(!v)return;const p=$('pane');
 let h=`<button class="back" data-vp>Back to votes</button><h2>${esc(v.pt||v.t||'(no title in the file)')}</h2>${v.pt&&v.pt!==v.t?`<p class="m">Recorded as: ${esc(v.t)}</p>`:''}<p class="m">${esc(v.b||'')}, ${esc(resultWord(v))}${v.vy!=null?', '+tally(v):''}${v.a!=null?', '+esc(money(v.a)):''}</p>`;
 if(v.bd){const b=v.bd,w=[b.no.length?`Voted no: ${b.no.join(', ')}.`:'',b.ab.length?`Abstained: ${b.ab.join(', ')}.`:'',b.gone.length?`Absent: ${b.gone.join(', ')}.`:''].filter(Boolean).join(' ')||'Everyone voted yes.';h+=`<h3>${v.e==='roll call'?'How each member voted':'On the voting board'}</h3><p>${esc(w)}${b.need?` It needed ${b.need} yes votes, more than half of all 18 seats.`.replace(/, more.*/,b.need===10?', more than half of all 18 seats.':', two thirds of all 18 seats.'):''}</p>${b.mins?`<p class="m">The minutes say ${esc(b.mins)}. The board on screen says ${esc(tally(v))}.</p>`:''}`}
 if(v.q)h+=`<h3>From the record</h3><div class="rtext">${esc(v.q)}</div>`;
 if((v.dp||[]).length)h+=`<h3>Departments</h3><div class="vt">${v.dp.map(d=>`<button data-vdep2="${esc(d)}"><span>${esc(C.depName(d))}</span></button>`).join('')}</div>`;
 h+=`<div class="btnrow"><button data-r="${v.i}">Open the full record</button>${v.v?`<a class="back" href="https://www.youtube.com/watch?v=${esc(v.v)}${v.bd?`&t=${v.bd.at}s`:''}" target="_blank" rel="noopener">Watch the meeting</a>`:''}</div><div data-topic="vote:${v.i}" data-title="${esc(v.pt||v.t||'Vote')}"></div>`;
 p.innerHTML=h;p.scrollTop=0;
 const r=R.find(x=>x.i===v.i);if(r&&(r.s||[]).length===1){const sp=api.spot&&api.spot(r.s[0]);if(sp&&api.fly)api.fly(sp[0]/10,sp[1]/10)}
}
function voteCount(){return pvlist.length}

/* ---------- Connections: departments are pieces standing in the town, joined by hanging wires ---------- */
const PCOL=DK?{ink:'#f4efe6',dim:'#8a7e6e',on:'#f5b335',dark:'#1a1917'}:{ink:'#ffffff',dim:'#d3d8cf',on:'#f2a900',dark:'#8b9891'};
let pieces={},wires=[],coPieces=[],beads=[],rise=0,wyear=0;
const depKeys=()=>Object.keys(LK.n).filter(k=>LK.n[k].k==='dep');
const isCo=k=>String(k).startsWith('co:');
const isGov=k=>k==='cityhall'||k==='county';
const nm=k=>(LK.n[k]&&LK.n[k].t)||k;
const plural=(n,w)=>`${n.toLocaleString()} ${w}${n===1?'':'s'}`;
/* shared votes on one wire, for the year on the slider */
function weigh(e){if(!wyear)return e[2];let c=0;for(const i of e[3])if(VT[i]&&+VT[i].y===wyear)c++;return c}
function wiresOf(k){return LK.l.filter(([a,b])=>a!==b&&(a===k||b===k)).map(e=>({k:e[0]===k?e[1]:e[0],c:weigh(e)})).filter(x=>x.c>0).sort((a,b)=>b.c-a.c)}
function split(k){const o={cityhall:0,county:0};for(const w of wiresOf(k))if(isGov(w.k))o[w.k]=w.c;return o}

/* the map's second set: 12 schools, from the same file as the Schools page */
let SCH=[],mapSet='offices',lit='';const isSch=k=>String(k).startsWith('s:');
async function getSchools(){if(SCH.length)return;const d=await fetch('data/place/schools.json').then(r=>r.json());SCH=d.systems.flatMap(y=>y.schools.map(s=>({...s,id:'s:'+s.k,sys:y.k,sysName:y.t})))}
async function showSet(set,k){try{if(set==='schools')await getSchools()}catch(e){console.error(e);set='offices'}if(tab!=='links')return;closeTown();mapSet=set;document.body.classList.toggle('schools',set==='schools');lit=k?'s:'+k:'';trail=[];linksSel=null;renderLinks();aim()}
/* each office stands at its own address (tools/offices.py) */
function spotOf(k){const n=LK.n[k]||SCH.find(s=>s.id===k);return n&&n.x!=null?n:{x:46,z:46}}
const GOV={city:'City of Manchester',county:'Coffee County',both:'Serves both'};
function buildPiece(k){
 const g=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:PCOL.ink,flatShading:true,roughness:.8}),dk=new THREE.MeshStandardMaterial({color:PCOL.dark,flatShading:true,roughness:.9});
 const add=(geo,x,y,z,m)=>{const o=new THREE.Mesh(geo,m||mat);o.position.set(x,y,z);o.castShadow=true;g.add(o);return o};
 const box=(w,h,d,x,y,z,m)=>add(new THREE.BoxGeometry(w,h,d),x,y+h/2,z,m),cyl=(a,b,h,x,y,z,s=10,m)=>add(new THREE.CylinderGeometry(a,b,h,s),x,y+h/2,z,m);
 const roof=(w,h,d,x,y,z)=>{const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(0,h);return add(new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:false}),x,y,z-d/2)};
 const co=isSch(k)&&spotOf(k).sys==='countyschools';
 cyl(1.18,1.22,.1,0,.02,0,32,new THREE.MeshStandardMaterial({color:co?(DK?'#f4efe6':'#1b211d'):DK?'#7fb0ff':'#1a56c4',roughness:.8,transparent:true,opacity:.6})).castShadow=false;
 const M={
  cityhall(){box(2.1,.9,1.2,0,.14,0);box(.6,2,.6,0,.14,0);add(new THREE.ConeGeometry(.5,.7,4),0,2.49,0).rotation.y=Math.PI/4;for(const x of[-.8,-.4,.4,.8])box(.14,.5,.06,x,.3,.61,dk)},
  county(){box(2,.8,1,0,.14,-.1);for(const x of[-.6,-.2,.2,.6])cyl(.08,.08,.8,x,.14,.6,8);roof(1.6,.4,.9,0,.94,.3);cyl(.36,.4,.5,0,.94,-.2,12);add(new THREE.SphereGeometry(.4,12,8),0,1.5,-.2);cyl(.03,.03,.5,0,1.8,-.2,5)},
  police(n=5){box(1.9,.7,1.1,0,.14,0);for(const x of[-.6,.6])box(.36,.3,.06,x,.36,.56,dk);const s=new THREE.Shape();for(let i=0;i<n*2;i++){const a=i*Math.PI/n+Math.PI/2,r=i%2?(n>5?.42:.3):.72;s[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}add(new THREE.ExtrudeGeometry(s,{depth:.16,bevelEnabled:false}),0,1.48,-.08)},
  fire(){box(1.7,.9,1.2,-.2,.14,0);for(const x of[-.65,.2])box(.6,.6,.06,x,.16,.61,dk);box(.5,2.1,.5,.95,.14,-.2);box(.62,.12,.62,.95,2.24,-.2)},
  sheriff(){M.police(6);box(.5,.5,1.1,-1.2,.14,0)},
  industry(){box(2,.7,1.1,0,.14,0);for(const x of[-.7,0,.7])roof(.66,.4,1.1,x,.84,0);cyl(.12,.16,1.7,1.15,.14,-.2,8)},
  waste(){box(1.7,.9,1,0,.14,0);const o=box(1.9,.1,1.15,0,1.1,0);o.rotation.z=.12;for(const x of[-.55,0,.55])box(.08,.7,.06,x,.24,.52,dk)},
  plan(){M.codes()},cplan(){M.codes()},cmoney(){M.money()},highway(){M.streets()},cschools(){M.schools()},ems(){M.health()},
  codes(){for(const x of[-.8,.8])for(const z of[-.6,0,.6])box(.1,1,.1,x,.14,z);for(const z of[-.6,0,.6]){for(const s of[-1,1]){const o=box(1.1,.1,.1,s*.42,1.4,z);o.rotation.z=-s*.66}box(1.7,.1,.1,0,1.1,z)}box(.1,.1,1.3,0,1.76,0)},
  land(){box(1.2,.14,1,-.55,.14,-.4);box(.9,.3,1,.6,.14,-.4);box(2.1,.08,.8,0,.14,.6);cyl(.04,.04,1.8,.1,.14,.1,6);const s=new THREE.Shape();s.moveTo(0,0);s.lineTo(.8,.27);s.lineTo(0,.54);add(new THREE.ExtrudeGeometry(s,{depth:.05,bevelEnabled:false}),.12,1.38,.08)},
  money(){[[-.6,.1,6],[.2,-.3,10],[.6,.55,4]].forEach(([x,z,n])=>{for(let i=0;i<n;i++)cyl(.44,.44,.15,x+(i%2)*.04,.14+i*.19,z,14)})},
  water(){for(const[x,z]of[[-.5,-.5],[.5,-.5],[-.5,.5],[.5,.5]])cyl(.05,.07,1.5,x,.14,z,6);cyl(.82,.7,.8,0,1.55,0,14);add(new THREE.ConeGeometry(.92,.5,14),0,2.6,0);cyl(.09,.09,1.5,0,.14,0,6)},
  electric(){for(const x of[-.75,.75]){cyl(.06,.09,2.6,x,.14,0,6);box(.1,.1,1.4,x,2.3,0);box(.1,.1,1,x,1.9,0)}},
  streets(){cyl(.05,.05,1.5,0,.14,0,6);const o=box(1,1,.08,0,1.3,.02);o.rotation.z=Math.PI/4;for(const x of[-.85,.85]){add(new THREE.ConeGeometry(.22,.6,8),x,.5,.4);box(.5,.06,.5,x,.14,.4)}},
  parks(){[[-.6,.3,1],[.55,-.2,1.35],[.35,.8,.7]].forEach(([x,z,s])=>{cyl(.08,.1,.4*s,x,.14,z,6);add(new THREE.ConeGeometry(.55*s,1.1*s,7),x,.14+.9*s,z);add(new THREE.ConeGeometry(.4*s,.8*s,7),x,.14+1.45*s,z)})},
  schools(){box(2.2,.7,1,0,.14,-.1);box(.8,.9,1.2,0,.14,0);roof(1,.45,1.3,0,1.04,0);box(.3,.4,.3,0,1.4,0);cyl(.03,.03,1.9,-1.05,.14,.75,5);box(.5,.3,.04,-.78,1.7,.75);for(const x of[-.8,.8])box(.36,.26,.05,x,.36,.41,dk)},
  tourism(){const w=add(new THREE.TorusGeometry(.95,.07,6,18),0,1.45,0);for(let i=0;i<4;i++){const o=box(1.9,.05,.05,0,1.43,0);o.rotation.z=i*Math.PI/4}for(let i=0;i<8;i++){const a=i*Math.PI/4;box(.2,.2,.24,Math.cos(a)*.95,1.35+Math.sin(a)*.95,0)}for(const s of[-1,1]){const o=box(.1,1.5,.1,s*.33,.1,0);o.rotation.z=s*.44}return w},
  library(){[[2,.34,1.3,.1],[1.7,.3,1.2,-.16],[1.85,.38,1.1,.22],[1.4,.28,1,-.1]].reduce((y,[w,h,d,r])=>{const o=box(w,h,d,0,y,0);o.rotation.y=r;const p=box(w-.12,h-.12,.05,0,y+.06,d/2,dk);p.position.applyAxisAngle(new THREE.Vector3(0,1,0),r);p.rotation.y=r;return y+h+.02},.14)},
  health(){box(1.8,.8,1.1,0,.14,0);box(.36,1.2,.3,0,1.04,0);box(1.2,.36,.3,0,1.46,0);for(const x of[-.55,.55])box(.34,.3,.06,x,.4,.56,dk)}
 };
 if(isCo(k)){for(const x of[-.55,.55])cyl(.05,.05,1.1,x,.14,0,6);box(1.7,.75,.1,0,1.1,0);box(1.5,.08,.04,0,1.55,.06,dk);box(1.1,.08,.04,-.2,1.32,.06,dk)}
 else(isSch(k)?M.schools:M[k]||M.codes)();
 g.scale.setScalar(isCo(k)?.34:isGov(k)?.56:.46);g.userData={k,mat,s:g.scale.x};return g;
}
function putPiece(g,x,z){const y=api.hy(x,z);g.position.set(x-api.cx,y+.12,z-api.cz);g.rotation.y=-.35;arcGroup.add(g)}
function openTown(){
 document.body.classList.add('wired');if(!arcGroup||!api.hy||Object.keys(pieces).length)return;
 api.quiet=true;api.heat();(api.poles||[]).forEach(p=>p.visible=false);
 if(mapSet==='schools'){for(const n of SCH){const g=buildPiece(n.id);putPiece(g,n.x,n.z);pieces[n.id]=g;if(n.id===lit)g.userData.mat.color.set(PCOL.on);const a=document.createElement('a');a.className='sign'+(n.id===lit?' on':'');a.href='place.html#'+n.k;a.textContent=n.t.replace('Coffee County Middle','County Middle').replace('Coffee County ','').replace(/(?<!Westwood) Elementary/,'');a.title='Open '+n.t;$('pins').append(a);labels.push([a,n.id])}rise=9;api.mark();return}
 for(const k of['cityhall','county',...depKeys()]){if(!LK.n[k])continue;const g=buildPiece(k),p=spotOf(k);putPiece(g,p.x,p.z);pieces[k]=g;sign(k)}
 rise=C.calm?9:0;
}
function sign(k){const b=document.createElement('button');b.className='sign'+(isCo(k)?' co':'');b.dataset.g=k;b.textContent=nm(k);$('pins').append(b);labels.push([b,k])}
function top(k){const g=pieces[k];return g?new THREE.Vector3(g.position.x,g.position.y+(isCo(k)?.6:1),g.position.z):null}
function clearWires(){for(const w of wires){w.geometry.dispose();arcGroup.remove(w)}wires=[];arcs.length=0;for(const b of beads)arcGroup.remove(b.m);beads=[];
 for(const k of coPieces){arcGroup.remove(pieces[k]);drop(pieces[k]);delete pieces[k]}coPieces=[];labels=labels.filter(([e,k])=>{if(!isCo(k))return true;e.remove();return false})}
function drop(g){g.traverse(o=>{if(o.geometry)o.geometry.dispose()})}
/* a wire that sags between two roofs; thicker means more shared votes */
function string(a,b,c,lit){const A=top(a),B=top(b);if(!A||!B)return;const L=A.distanceTo(B),mid=A.clone().lerp(B,.5);mid.y+=lit?.9+Math.min(9,L*.16):-Math.min(1.1,L*.09);
 const q=new THREE.QuadraticBezierCurve3(A,mid,B),m=new THREE.Mesh(new THREE.TubeGeometry(q,26,thick*(lit?.026+Math.min(.04,Math.sqrt(c)*.003):.016+Math.min(.016,Math.sqrt(c)*.0012)),6,false),lit?arcMat:wireMat());
 arcGroup.add(m);wires.push(m);if(lit){arcs.push(m);if(!C.calm){const n=Math.min(4,1+Math.floor(Math.sqrt(c)/5));for(let i=0;i<n;i++){const s=new THREE.Mesh(beadGeo(),beadMat());arcGroup.add(s);beads.push({m:s,q,t:i/n,v:3.4/L})}}}}
let wm,bg,bm;const wireMat=()=>wm||(wm=new THREE.MeshBasicMaterial({color:DK?'#5f7fb5':'#5b84cf'})),beadGeo=()=>bg||(bg=new THREE.BoxGeometry(.16,.16,.16)),beadMat=()=>bm||(bm=new THREE.MeshBasicMaterial({color:DK?'#dbe8ff':'#0d3687'}));
let thick=1;
function drawWires(){
 if(mapSet==='schools')return;
 thick=Math.max(1,Math.min(3.2,frame().d/34));
 if(!arcGroup||!api.hy)return;clearWires();const k=linksSel,near=k?wiresOf(k):[];
 if(k){
  const cos=near.filter(w=>isCo(w.k)).slice(0,5),host=isCo(k)?null:spotOf(k);
  if(isCo(k)){const f=near[0]&&spotOf(near[0].k)||{x:46,z:46};cos.length=0;stand(k,f,0,1)}
  else cos.forEach((w,i)=>stand(w.k,host,i,cos.length));
  for(const w of near)if(pieces[w.k])string(k,w.k,w.c,true);
 }else for(const e of LK.l){const[a,b]=e;if(a===b||isCo(a)||isCo(b)||!(isGov(a)||isGov(b)))continue;const c=weigh(e);if(c)string(a,b,c,false)}
 const linked=new Set(near.map(w=>w.k));
 for(const[p,g]of Object.entries(pieces))g.userData.mat.color.set(p===k?PCOL.on:!k||linked.has(p)?PCOL.ink:PCOL.dim);
 for(const[e,p]of labels){e.classList.toggle('on',p===k);e.classList.toggle('far',!!k&&p!==k&&!linked.has(p))}
 api.mark();
}
/* company signs stand outside their department, away from the middle of town */
function stand(k,h,i,n){const out=Math.atan2(h.z-52,h.x-48),a=out+(i-(n-1)/2)*.62,g=buildPiece(k);putPiece(g,h.x+Math.cos(a)*2.9,h.z+Math.sin(a)*2.9);pieces[k]=g;coPieces.push(k);sign(k)}
/* the closest view that shows all 12 schools clear of the search box and the panel */
function fitSchools(t){const W=t.clientWidth,H=t.clientHeight,r=t.getBoundingClientRect(),side=$('side').getBoundingClientRect(),hd=document.querySelector('header').getBoundingClientRect(),low=matchMedia('(max-width:860px)').matches?side.top-r.top:H,
 L=62,R=W-62,T=Math.max(0,hd.bottom-r.top)+46,B=Math.min(H,low)-26,c=new THREE.PerspectiveCamera(38,W/H,1,3000),A=-.35,P=.8,g={x:50,z:20,d:300},
 pts=SCH.map(s=>new THREE.Vector3(s.x,api.hy(s.x,s.z),s.z)),see=()=>{const q=new THREE.Vector3(g.x,1.5,g.z);c.position.set(q.x+Math.sin(A)*Math.sin(P)*g.d,q.y+Math.cos(P)*g.d,q.z+Math.cos(A)*Math.sin(P)*g.d);c.lookAt(q);c.updateMatrixWorld();
  const S=pts.map(p=>{const v=p.clone().project(c);return[(v.x+1)/2*W,(1-v.y)/2*H]}),X=S.map(p=>p[0]),Y=S.map(p=>p[1]);return[Math.min(...X),Math.max(...X),Math.min(...Y),Math.max(...Y)]};
 for(let i=0;i<40;i++){const b=see(),k=Math.max((b[1]-b[0])/(R-L),(b[3]-b[2])/(B-T)),u=2*g.d*Math.tan(19*Math.PI/180)/H,dx=((b[0]+b[1])/2-(L+R)/2)*u,dz=((b[2]+b[3])/2-(T+B)/2)*u/Math.cos(P);
  g.x+=(dx*Math.cos(A)+dz*Math.sin(A))*.7;g.z+=(-dx*Math.sin(A)+dz*Math.cos(A))*.7;g.d*=1+(k-1)*.5}
 return g}
/* the view that holds these offices with room for their names */
function frame(){const t=$('town'),a=t.clientWidth/Math.max(1,t.clientHeight);
 if(mapSet==='schools'){const n=lit&&spotOf(lit);if(n)return{x:n.x,z:n.z,d:42};return fitSchools(t)}
 const k=isCo(linksSel)?(wiresOf(linksSel)[0]||{}).k:linksSel;
 let ks=['cityhall','county'].concat(depKeys().filter(d=>{const p=spotOf(d);return p.x>34&&p.x<70&&p.z>30&&p.z<80}));
 if(k&&!isGov(k)){const g=wiresOf(k).filter(w=>isGov(w.k)).map(w=>w.k);ks=[k,...g]}
 const xs=ks.map(q=>spotOf(q).x),zs=ks.map(q=>spotOf(q).z),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs),d=Math.max(18,(x1-x0+4)/(.688*a*.74),(z1-z0+4)*1.55);
 return{x:(x0+x1)/2,z:(z0+z1)/2+d*.05,d}}
function aim(){if(!api.look)return;const f=frame();api.look(f.x,f.z,f.d,.8)}

/* the panel */
const WHO={cityhall:'City Hall',county:'the County Commission'};
function renderLinks(){
 openTown();const p=$('pane'),k=linksSel,yr=wyear?` in ${wyear}`:'';let h='';
 const pick=`<div class="two" role="group" aria-label="What the map shows">${[['offices','Offices'],['schools','Schools']].map(([v,t])=>`<button data-set="${v}" aria-pressed="${mapSet===v}">${t}</button>`).join('')}</div>`;
 if(mapSet==='schools'){h=`<h2 class="lk">Map</h2>${pick}<p class="lead">All 12 schools at their addresses. Tap one to open its page. <a href="growth.html">See school zones and new homes</a></p>`;
  for(const y of[...new Set(SCH.map(s=>s.sys))]){const L=SCH.filter(s=>s.sys===y);h+=`<h3 class="gv"><i class="dot ${y}"></i>${esc(L[0].sysName)}</h3>`+L.map(s=>`<a class="tug${s.id===lit?' lit':''}" href="place.html#${s.k}"><b>${esc(s.t)}</b><span class="m">${esc(s.a)}</span></a>`).join('')}
  p.innerHTML=h+'<p class="m" style="margin-top:18px">Tullahoma schools and private schools are not shown.</p>';p.scrollTop=0;return}
 if(!k){
  const rows=depKeys().map(d=>({d,n:LK.n[d],c:LK.l.filter(e=>(e[0]===d&&isGov(e[1]))||(e[1]===d&&isGov(e[0]))).reduce((t,e)=>t+weigh(e),0)})).sort((a,b)=>b.c-a.c),mx=Math.max(1,...rows.map(r=>r.c));
  h=`<h2 class="lk">Map</h2>${pick}<p class="lead">Every office at its real address, and the votes that name it${yr}. City and county offices are separate. Tap one to follow its lines. <a href="growth.html">See where it's growing</a></p>`;
  for(const g of['city','county','both']){const top=g==='city'?'cityhall':g==='county'?'county':'';
   h+=`<h3 class="gv">${GOV[g]}</h3>`+(top?`<button class="tug" data-g="${top}"><b>${esc(nm(top))}</b><span class="m">${esc(LK.n[top].a)}</span></button>`:'')+rows.filter(r=>r.n.g===g).map(r=>`<button class="tug" data-g="${r.d}" aria-label="${esc(r.n.t)}: ${r.c} votes"><b>${esc(r.n.t)}</b><span class="m">${esc(r.n.a)}</span><span class="rope"><i style="width:${r.c/mx*100}%"></i></span><span class="nums"><span>${r.c?plural(r.c,'vote'):`No votes found${yr}`}</span></span></button>`).join('')}
  h+=`<p class="m" style="margin-top:18px">Counted from the votes we could read, by the words in them, so some are missed. One vote can name two offices. Offices that share a building stand side by side.</p>`;
 }else{
  const near=wiresOf(k),gov=near.filter(w=>!isCo(w.k)),cos=near.filter(w=>isCo(w.k)),mx=Math.max(1,...near.map(w=>w.c));
  const ids=new Set;for(const e of LK.l)if((e[0]===k||e[1]===k)&&e[0]!==e[1])for(const i of e[3])if(VT[i]&&(!wyear||+VT[i].y===wyear))ids.add(i);
  const latest=[...ids].map(i=>VT[i]).filter(v=>v.d).sort((a,b)=>a.d<b.d?1:-1)[0],s=split(k),t=s.cityhall+s.county;let lead;
  if(isCo(k))lead=`Named in ${plural(ids.size,'vote')}${yr}.`;
  else if(isGov(k)){const a=gov.filter(w=>!isGov(w.k)).slice(0,2).map(w=>nm(w.k));lead=a.length?`Votes most on ${esc(a.join(' and '))}${yr}.`:`No connected votes${yr}.`}
  else if(!t)lead=`No city or county votes name this office${yr}.`;
  else{const a=[];if(s.cityhall)a.push(`City Hall cast ${plural(s.cityhall,'vote')}`);if(s.county)a.push(`the county cast ${plural(s.county,'vote')}`);lead=a.join(' and ').replace(/^t/,'T')+` that name this office${yr}.`}
  const row=w=>`<div class="wire"><button data-g="${esc(w.k)}">${esc(nm(w.k))}</button><svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0 5Q50 25 100 5" vector-effect="non-scaling-stroke" style="stroke-width:${(1+Math.sqrt(w.c/mx)*2.5).toFixed(1)}px"/></svg><button class="see" data-votes="${esc([k,w.k].sort().join('|'))}">${plural(w.c,'vote')}</button></div>`;
  h=`<div class="hop">${trail.length>1?`<button data-gback>Back to ${esc(nm(trail[trail.length-2]))}</button>`:''}<button data-greset>Start over</button></div><h2 class="lk">${esc(nm(k))}</h2>${isCo(k)?"":`<p class="m">${esc(GOV[LK.n[k].g])}, ${esc(LK.n[k].a)}</p>`}<p class="lead">${lead}</p>${isCo(k)?"":`<p><a href="place.html#${({cityhall:"city",schools:"cityschools",cschools:"countyschools"})[k]||k}">Everything about it</a></p>`}`;
  if(latest)h+=`<button class="last" data-v="${VT.indexOf(latest)}"><span>${esc(C.day(latest.d))}</span><b>${esc(latest.t||'Untitled vote')}</b><span class="${latest.r==='failed'?'no':''}">${esc(resultWord(latest))}</span></button>`;
  if(gov.length)h+=`<h3>${isCo(k)?'Who voted':'Tied to'}</h3>${gov.map(row).join('')}`;
  if(cos.length)h+=`<h3>Companies named in the votes</h3>${cos.map(row).join('')}<p class="m">Being named in a vote does not mean a company was paid.</p>`;
 }
 p.innerHTML=h;p.scrollTop=0;drawWires();
}
function gwalk(k){if(!LK.n[k])return;if(mapSet!=='offices'){closeTown();mapSet='offices';document.body.classList.remove('schools')}if(linksSel!==k){trail.push(k);if(trail.length>12)trail.shift()}linksSel=k;renderLinks();aim()}
function gback(){trail.pop();linksSel=trail[trail.length-1]||null;renderLinks();aim()}
function greset(){trail=[];linksSel=null;renderLinks();aim()}
function showProof(pair){const [a,b]=pair.split('|');const e=LK.l.find(([x,y])=>(x===a&&y===b)||(x===b&&y===a));if(!e)return;
 const list=e[3].map(i=>VT[i]).filter(v=>v&&(!wyear||+v.y===wyear)).sort((x,y)=>(x.d||'')<(y.d||'')?1:-1),p=$('pane');
 p.innerHTML=`<button class="back" data-gproofback>Back to ${esc(linksSel?nm(linksSel):"who's involved")}</button><h2>${esc(nm(a))} and ${esc(nm(b))}</h2><p class="m">${plural(list.length,'shared vote')}, newest first${list.length>80?'. Showing the latest 80':''}</p>`+list.slice(0,80).map(v=>`<div class="day">${C.day(v.d)}</div>`+voteRow(v)).join('');
 p.scrollTop=0;
}
function setYear(y){wyear=y;if(tab==='links'&&mapSet==='offices')renderLinks()}
/* a tap on the model picks a piece */
function tapPiece(rc){if(tab!=='links')return false;const h=rc.intersectObjects(Object.values(pieces),true)[0];if(h){let o=h.object;while(o&&!o.userData.k)o=o.parent;if(o){if(isSch(o.userData.k))location.href='place.html#'+o.userData.k.slice(2);else gwalk(o.userData.k)}}return true}
function closeTown(){document.body.classList.remove('wired');if(!Object.keys(pieces).length)return;clearWires();for(const k in pieces){arcGroup.remove(pieces[k]);drop(pieces[k])}pieces={};for(const[e]of labels)e.remove();labels.length=0;api.quiet=false;api.home&&api.home();(api.poles||[]).forEach(p=>p.visible=true);api.heat();api.mark()}
function arcCount(){return arcs.length}
function townFrame(dt){if(rise<1.6){rise+=dt;Object.values(pieces).forEach((g,i)=>{const t=Math.max(0,Math.min(1,(rise-i*.05)/.5)),e=1-(1-t)**3;g.scale.set(g.userData.s,Math.max(.01,g.userData.s*e),g.userData.s)})}
 for(const b of beads){b.t=(b.t+dt*b.v)%1;b.q.getPoint(b.t,b.m.position)}}
function townBusy(){return tab==='links'&&(rise<1.6||beads.length>0)}
/* names over the pieces: the picked one first, then its strongest wires; a name that would touch another is hidden */
function laySky(){if(!labels.length||!api.hy)return;const el=$('town'),r=el.getBoundingClientRect(),W=el.clientWidth,Hh=el.clientHeight,used=[document.querySelector('header'),$('time')].map(e=>{const b=e.getBoundingClientRect();return[b.left-r.left,b.top-r.top,b.right-r.left,b.bottom-r.top]});
 if(mapSet==='schools'){const D=api.cam.position.distanceTo(api.tgt||new THREE.Vector3()),z=.46*Math.max(1,D/46);for(const g of Object.values(pieces)){g.userData.s=z;g.scale.setScalar(z)}laySchools(W,Hh,used);return}
 const order=[linksSel,...(linksSel?wiresOf(linksSel).map(w=>w.k):[]),'cityhall','county',...depKeys()],rank=k=>{const i=order.indexOf(k);return i<0?99:i};
 for(const[e,k]of[...labels].sort((a,b)=>rank(a[1])-rank(b[1]))){const g=pieces[k];if(!g){e.style.visibility='hidden';continue}
  const v=new THREE.Vector3(g.position.x,g.position.y+(isCo(k)?.75:1.55),g.position.z),w=e.offsetWidth||80,h=e.offsetHeight||30;let x,y,b;
  /* an office outside this view keeps its name at the edge, on the way to it */
  const T0=api.tgt||new THREE.Vector3(),P=v.clone(),fits=()=>{const q=v.clone().project(api.cam);x=(q.x+1)/2*W-w/2;y=(1-q.y)/2*Hh-h;b=[x,y,x+w,y+h];return q.z<1&&x>4&&x+w<W-4&&y>4&&y+h<Hh-4},clear=()=>!used.some(u=>b[0]<u[2]+4&&b[2]>u[0]-4&&b[1]<u[3]+3&&b[3]>u[1]-3);
  let ok=fits(),edge=false;if(!ok&&LK.n[k]&&!isCo(k)&&(!linksSel||k===linksSel||wiresOf(linksSel).some(w=>w.k===k))){let left=8;for(let f=.99;f>.1&&left;f-=.01){v.lerpVectors(T0,P,f);if(fits()){left--;if(clear()){ok=edge=true;break}}}}
  ok=ok&&clear();e.classList.toggle('edge',edge&&ok);e.title=edge&&ok?'Outside this view':'';
  if(ok)used.push(b);e.style.transform=`translate(${x}px,${y}px)`;e.style.visibility=ok?'visible':'hidden'}}
function laySchools(W,Hh,used){const at=g=>{const q=new THREE.Vector3(g.position.x,g.position.y+g.userData.s*.8,g.position.z).project(api.cam);return q.z<1?[(q.x+1)/2*W,(1-q.y)/2*Hh]:null},P=labels.map(([e,k])=>[e,k,at(pieces[k])]);
 for(const[,,c]of P)if(c)used.push([c[0]-9,c[1]-9,c[0]+9,c[1]+9]);
 for(const[e,k,c]of P.sort((a,b)=>(b[1]===lit)-(a[1]===lit))){let ok=false,x=0,y=0;const w=e.offsetWidth||80,h=e.offsetHeight||26,gap=(p,b)=>Math.hypot(Math.max(b[0]-p[0],0,p[0]-b[2]),Math.max(b[1]-p[1],0,p[1]-b[3])),mine=b=>P.every(o=>!o[2]||o[1]===k||Math.hypot(o[2][0]-c[0],o[2][1]-c[1])<26||gap(o[2],b)>gap(c,b)+10);
  if(c)for(const[dx,dy]of[[-w/2,-h-13],[14,-h/2],[-w-14,-h/2],[-w/2,13],[14,-h-4],[-w-14,-h-4],[14,5],[-w-14,5],[14,15],[-w-14,15],[14,-h-15],[-w-14,-h-15],[14,30],[-w-14,30],[14,-h-30],[-w-14,-h-30]]){x=c[0]+dx;y=c[1]+dy;const b=[x,y,x+w,y+h];if(x>4&&b[2]<W-4&&y>4&&b[3]<Hh-4&&mine(b)&&!used.some(u=>b[0]<u[2]+1&&b[2]>u[0]-1&&b[1]<u[3]&&b[3]>u[1])){ok=true;used.push(b);break}}
  e.style.transform=`translate(${x}px,${y}px)`;e.style.visibility=ok?'visible':'hidden'}}
function lay(){updateArrows();laySky()}

/* ---------- tab routing ---------- */
function show(t){tab=t;
 if(t!=='links'){closeTown();mapSet='offices';document.body.classList.remove('schools')}
 if(sel&&sel.type==='story'&&t!=='stories'){sel=null;updateBar()}
 if(t==='passed'){renderPassed();return true}
 if(t==='links'){sel=null;updateBar();showBeam();renderLinks();aim();updateArrows();return true}
 return false;
}
function filterChanged(f){if(f==='dep'){if(flt.dep)select({type:'dep',name:C.depName(flt.dep),count:C.list?C.list().length:0});else if(sel&&sel.type==='dep'){sel=null;updateBar();showBeam()}}}

/* plain click routing for this file */
document.addEventListener('click',e=>{
 const a=e.target.closest('.arrow');if(a&&a.dataset.fly){C.place(a.dataset.fly);return}
 const sb=e.target.closest('[data-step]');if(sb){stepBusy(+sb.dataset.step);return}
 const b=e.target.closest('[data-v],[data-vp],[data-vdep2],[data-b],[data-rf],[data-vmore],[data-g],[data-gback],[data-greset],[data-votes],[data-gproofback],[data-set]');if(!b)return;const d=b.dataset;
 if(d.v)return voteDetail(+d.v);
 if('vp'in d)return renderPassed();
 if('gproofback'in d)return renderLinks();
 if(d.vdep2!==undefined&&d.vdep2!==''){pv.dep=d.vdep2;return renderPassed()}
 if(d.b){pv.mi=pv.mi===+d.b?0:+d.b;vshown=60;return passedList()}
 if('rf'in d)return (pv.rf=d.rf,renderPassed());
 if('vmore'in d)return (vshown+=100,passedList());
 if(d.set)return void showSet(d.set);
 if('gback'in d)return gback();
 if('greset'in d)return greset();
 if(d.g)return gwalk(d.g);
 if(d.votes)return showProof(d.votes);
});
document.addEventListener('input',e=>{if(e.target.id==='ms'){const v=+e.target.value;pv.mi=v>months.length?0:v;vshown=60;passedList()}});
document.addEventListener('change',e=>{const d=e.target.dataset;if(d&&'vdep'in d){pv.dep=e.target.value;renderPassed()}});

window.MNView={init,show,select,reset,updateBar,arrowCount,arcCount,voteCount,voteDetail,filterChanged,renderPassed,renderLinks,busy,tap:tapPiece,year:setYear,walk:gwalk,set:showSet,spots:()=>Object.entries(pieces).map(([k,g])=>{const v=new THREE.Vector3(g.position.x,g.position.y+g.userData.s*.8,g.position.z).project(api.cam),b=$('town').getBoundingClientRect();return[k,b.left+(v.x+1)/2*b.width,b.top+(1-v.y)/2*b.height]})};
})();
