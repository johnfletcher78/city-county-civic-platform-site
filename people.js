/* Manchester Now: the Officials tab.
   Loaded after views.js. Plain browser code, no build step. */
(function(){
"use strict";
const $=i=>document.getElementById(i);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
let C=null,OFF=null,PEO=null,byName={},ready=false,mine=false,cur=null,vshown=10,more=false;

function style(){
 if(document.getElementById('plcss'))return;
 const s=document.createElement('style');s.id='plcss';
 s.textContent=`
 #pane .grp{font-size:14px;font-weight:600;margin:16px 0 8px;color:var(--ink)}
 #pane .grp:first-of-type{margin-top:6px}
 #pane .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
 #pane .drow{display:grid;grid-template-columns:44px 1fr 1fr;gap:6px;margin-bottom:6px}
 #pane .dist{display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:700;color:var(--soft)}
 .plate{display:flex;flex-direction:column;justify-content:center;gap:2px;min-height:58px;background:var(--tile);border:1px solid var(--line);border-radius:var(--r);padding:8px 10px}
 .plate.wide{width:100%}
 .plate:hover{border-color:var(--ink)}
 .plate .pn{font-size:15px;font-weight:700;line-height:1.15}
 .plate .ps{font-size:13px;color:var(--soft);line-height:1.15}
 #pane .note{font-size:14px;color:var(--soft);margin-top:18px;line-height:1.5}
 #pane .seats{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0 4px}
 #pane .noq{display:block;width:100%;text-align:left;background:none;border-bottom:1px solid var(--line);padding:12px 0}
 #pane .noq:hover .nq{color:var(--hov)}
 #pane .nd{display:block;font-size:13px;color:var(--soft);margin-bottom:4px}
 #pane .nq{display:block;font-size:15px;line-height:1.5}
 #pane .srcs{overflow-wrap:anywhere}
 .seat{width:14px;height:14px;min-height:14px;border-radius:var(--r);border:1px solid var(--line);background:var(--tile);padding:0;font-size:14px}
 .seat.here{background:var(--ink);border-color:var(--ink)}
 .seat.absent{background:none;border:1px solid var(--red)}
 .seat.dim{background:var(--tile);border:1px dashed var(--soft)}
 .seatkey{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;font-size:13px;color:var(--soft)}
 .seatkey .seat+.x,.seatkey .seat:not(:first-child){margin-left:10px}
 `;
 document.head.append(s);
}
async function load(){
 try{
  const [a,b]=await Promise.all([
   fetch('data/officials.json').then(r=>{if(!r.ok)throw Error('officials.json');return r.json()}),
   fetch('data/people.json').then(r=>{if(!r.ok)throw Error('people.json');return r.json()})
  ]);
  OFF=a;PEO=b;byName={};for(const p of PEO)byName[p.name]=p;ready=true;
  if(mine&&active())renderList();
 }catch(e){console.error(e);if(active())$('pane').innerHTML='<p class="note">The officials list did not load. Refresh to try again.</p>'}
}
const active=()=>mine;
function init(c){C=c;style();load()}
function show(t){
 if(t!=='people'){mine=false;return false}
 mine=true;cur=null;vshown=10;
 if(ready)renderList();else $('pane').innerHTML='<p class="note">Loading the officials list</p>';
 return true;
}
function plate(o,wide){
 return `<button class="plate${wide?' wide':''}" data-person="${esc(o.name)}"><span class="pn">${esc(o.name)}</span><span class="ps">${esc(o.seat)}</span></button>`;
}
/* a city person stands at City Hall, a county person at the courthouse */
const CITY={x:45.2,z:48.6},COURT={x:46.26,z:45.11};
function open(name){
 const o=OFF.o.find(x=>x.name===name);if(!o)return;cur=name;vshown=10;
 renderPerson();
 if(o.g==='city'){C.api&&C.api.fly&&C.api.fly(CITY.x,CITY.z)}else{C.api&&C.api.fly&&C.api.fly(COURT.x,COURT.z)}
}
function renderPerson(){
 const o=OFF.o.find(x=>x.name===cur);if(!o)return;
 const p=byName[cur];
 const ends=o.ends?'Term ends '+o.ends+'.':'Term date not found yet.';
 let h=`<button class="back" data-tab="people">Back to officials</button><h2 class="lk">${esc(o.name)}</h2>`;
 h+=`<p class="lead">${esc(o.seat)}, ${esc(o.body)}. ${esc(ends)}</p>`;
 h+=`<p><a class="read" href="talk.html#ask=${encodeURIComponent(o.name)}">Ask a question</a></p>`;
 if((o.committees||[]).length)h+=`<p>Committees: ${esc(o.committees.join(', '))}.</p>`;
 /* at meetings: one small square per meeting the minutes cover, oldest to newest */
 const meet=((p&&p.meet)||[]).slice().sort((a,b)=>(a.d||'').localeCompare(b.d||''));
 h+=`<h3>At meetings</h3>`;
 if(meet.length){
  const here=meet.filter(m=>m.s==='here').length,gone=meet.filter(m=>m.s==='absent').length,un=meet.length-here-gone;
  h+=`<p>Present at ${here}. Absent from ${gone}.${un?` For ${un} meeting${un>1?'s':''} the minutes don't say.`:''}</p><div class="seats">`;
  h+=meet.map(m=>{const w=m.s==='here'?'listed present':m.s==='absent'?'listed absent':'the minutes do not say';const c=m.s==='here'?'here':m.s==='absent'?'absent':'dim';return `<button class="seat ${c}" data-r="${m.i}" aria-label="${esc((C.day?C.day(m.d):m.d))}, ${w}"></button>`}).join('');
  h+=`</div><p class="seatkey"><span class="seat here"></span>Present<span class="seat absent"></span>Absent${un?`<span class="seat dim"></span>Minutes don't say`:''}</p><p class="note" style="margin-top:4px">Meetings since ${esc(p.since&&p.since>'2022-09-01'?(C.day?C.day(p.since):p.since):'September 2022')} whose minutes we could read.</p>`;
 }else h+=`<p>We could not read the minutes of a meeting for this office.</p>`;
 /* voted no: only the votes the minutes name person by person */
 const no=(p&&p.no)||[];
 h+=`<h3>Voted no</h3><p>Since September 2022. Only votes where the minutes name them. Minutes often give just a count.</p>`;
 h+=no.length?no.map(entryRow).join(''):`<p>The minutes we have do not name them in a no vote.</p>`;
 /* motions they made: newest ten, then a button for more */
 const mot=((p&&p.motions)||[]).slice().sort((a,b)=>(b.d||'').localeCompare(a.d||''));
 h+=`<h3>Motions they made</h3>`;
 if(mot.length){h+=mot.slice(0,vshown).map(entryRow).join('');if(mot.length>vshown)h+=`<button class="more" data-pmore>Show more motions</button>`}
 else h+=`<p>The minutes we have do not name a motion by them.</p>`;
 /* what this is and where it came from */
 h+=`<p class="note">Read from scanned minutes by computer. See something wrong? Open the record and check.</p>`;
 if((o.src||[]).length)h+=`<p class="note srcs">${o.src.map(u=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a>`).join('<br>')}</p>`;
 const pane=$('pane'),top=pane.scrollTop;pane.innerHTML=h;pane.scrollTop=more?top:0;more=false;
}
function entryRow(e){
 return `<button class="noq" data-r="${e.i}"><span class="nd">${esc(C.day?C.day(e.d):e.d)}</span><span class="nq">${esc(e.q)}</span></button>`;
}
document.addEventListener('click',e=>{
 const m=e.target.closest('[data-pmore]');if(m){more=true;vshown+=10;renderPerson();return}
 const b=e.target.closest('[data-person]');if(!b)return;open(b.dataset.person);
});
function renderList(){
 mine=true;
 const city=OFF.o.filter(o=>o.g==='city'),mayor=city.find(o=>o.seat==='Mayor'),aldermen=city.filter(o=>o!==mayor);
 const comm=OFF.o.filter(o=>o.body==='County Commission'),offs=OFF.o.filter(o=>o.body==='County offices');
 const districts=[...new Set(comm.map(o=>o.district))].sort((a,b)=>a-b);
 const check=C.day?C.day(OFF.checked):OFF.checked;
 let h=`${LOOK.crumb('both','Your officials')}<h2 class="lk">Your officials</h2><p class="lead">Who speaks for you, how to ask them something, and how they voted when the minutes say.</p>`;
 h+=`<p class="grp">City of Manchester</p>`;
 if(mayor)h+=plate(mayor,true);
 h+=`<div class="two">${aldermen.map(o=>plate(o)).join('')}</div>`;
 h+=`<p class="grp">Coffee County Commission</p>`;
 h+=districts.map(d=>`<div class="drow"><span class="dist">${d}</span>${comm.filter(o=>o.district===d).map(o=>plate(o)).join('')}</div>`).join('');
 h+=`<p class="grp">Countywide offices</p>`;
 h+=offs.map(o=>plate(o,true)).join('');
 const miss=(OFF.missing||[]).join(', ');
 h+=`<p class="note">Missing: ${esc(miss)}. List checked ${esc(check)}.</p>`;
 $('pane').innerHTML=h;$('pane').scrollTop=0;
}
window.MNPeople={init,show};
})();
