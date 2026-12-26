/* Front-page dashboard: pulls real figures and records from site/data/*.json only.
   No ratings, rankings of people, or judging words. Renders all text with textContent. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const num=n=>Math.round(Number(n)).toLocaleString('en-US');
const usd=n=>'$'+num(n);
const mil=n=>n>=1e6?'$'+(n/1e6).toFixed(n>=1e7?1:2)+' million':usd(n);
const day=d=>{
 if(!d)return'';
 const dt=new Date(d+'T12:00');
 return isNaN(dt)?d:dt.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
};
const el=(t,c,txt)=>{const n=document.createElement(t);if(c)n.className=c;if(txt!=null)n.textContent=String(txt);return n};
const J=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(u);return r.json()});

function addItem(ul,topic,title,primary,sub){
 const li=el('li','dc-li');
 li.dataset.topic=topic;
 li.dataset.title=title;
 li.appendChild(el('strong',null,primary));
 if(sub)li.appendChild(el('span','dc-sub',sub));
 ul.appendChild(li);
}

function setAsOf(id,text){const n=$(id);if(n)n.textContent=text}

function slugify(s){
 return String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,48)||'item';
}

function addOutsideItem(ul,key,item,idx){
 const li=el('li','dc-li');
 li.dataset.topic=`outside:${key}:${slugify(item.title||idx)}`;
 li.dataset.title=item.title||'Outside record';
 const st=el('strong');
 if(typeof item.url==='string'&&item.url.startsWith('https://')){
  const a=el('a',null,item.title);
  a.href=item.url;
  a.target='_blank';
  a.rel='noopener noreferrer';
  st.appendChild(a);
 }else{
  st.textContent=item.title||'';
 }
 li.appendChild(st);
 if(item.blurb)li.appendChild(el('span','dc-sub',item.blurb));
 const meta=[item.source,item.date?day(item.date):''].filter(Boolean).join(' · ');
 if(meta)li.appendChild(el('span','dc-sub',meta));
 ul.appendChild(li);
}

Promise.allSettled([
 J('data/votes.json'),
 J('data/records.json'),
 J('data/money.json'),
 J('data/growth.json'),
 J('data/outside.json')
]).then(([vRes,rRes,mRes,gRes,oRes])=>{
 /* 1. How leaders voted */
 if(vRes.status==='fulfilled'&&Array.isArray(vRes.value)){
  const V=vRes.value;
  const city=V.filter(v=>v.g==='city').length,county=V.filter(v=>v.g==='county').length;
  const failed=V.filter(v=>v.r==='failed').length;
  const dates=V.map(v=>v.d).filter(Boolean).sort();
  const latestDate=dates[dates.length-1]||'';
  const box=$('dc-votes');
  if(box){
   box.textContent='';
   box.appendChild(el('p','dc-fig',`${num(V.length)} recorded votes`));
   box.appendChild(el('p','dc-sub',`${num(city)} city · ${num(county)} county · ${num(failed)} failed`));
   const ul=el('ul','dc-list');
   const recent=V.filter(v=>v.d&&v.t).slice().sort((a,b)=>b.d.localeCompare(a.d)||b.i-a.i).slice(0,3);
   for(const v of recent){
    const res=v.r==='passed'?'Passed':v.r==='failed'?'Failed':v.r||'Recorded';
    const tally=v.vy!=null?` ${v.vy}-${v.vn}`:'';
    addItem(ul,`vote:${v.i}`,v.t,v.t,`${v.b} · ${day(v.d)} · ${res}${tally}`);
   }
   box.appendChild(ul);
  }
  setAsOf('dc-votes-asof',latestDate?`As of ${day(latestDate)}`:'');
 }

 /* 2. Coming meetings */
 if(rRes.status==='fulfilled'&&Array.isArray(rRes.value)){
  const R=rRes.value;
  const today=new Date().toISOString().slice(0,10);
  let up=R.filter(r=>r.k==='Agenda'&&r.d&&r.d>=today).sort((a,b)=>a.d.localeCompare(b.d));
  const upcomingMode=up.length>0;
  if(!up.length)up=R.filter(r=>r.k==='Agenda'&&r.d).sort((a,b)=>b.d.localeCompare(a.d)).slice(0,3);
  const dates=R.map(r=>r.d).filter(Boolean).sort();
  const latestRec=dates[dates.length-1]||'';
  const box=$('dc-meetings');
  if(box){
   box.textContent='';
   box.appendChild(el('p','dc-fig',upcomingMode?`${num(up.length)} posted agenda${up.length===1?'':'s'} ahead`:'Latest posted agendas'));
   const ul=el('ul','dc-list');
   for(const r of up.slice(0,4)){
    addItem(ul,`meeting:${r.i}`,`${r.b} (${day(r.d)})`,`${day(r.d)} — ${r.b}`,r.g==='city'?'City of Manchester':'Coffee County');
   }
   box.appendChild(ul);
  }
  setAsOf('dc-meetings-asof',latestRec?`Records through ${day(latestRec)}`:'');
 }

 /* 3. Money */
 if(mRes.status==='fulfilled'&&mRes.value){
  const M=mRes.value;
  const poor=Array.isArray(M.bridges)?M.bridges.filter(b=>b[5]==='poor').length:0;
  const bDateMatch=M.county&&M.county.page&&M.county.page.match(/(\d{4}-\d{2}-\d{2})/);
  const bDate=bDateMatch?bDateMatch[1]:'';
  const box=$('dc-money');
  if(box){
   box.textContent='';
   if(M.county&&M.county.total)box.appendChild(el('p','dc-fig',`${mil(M.county.total)} county budget`));
   const ul=el('ul','dc-list');
   if(M.county&&M.county.total){
    addItem(ul,'budget:county:fy2027','Coffee County FY 2026-27 budget',`County budget: ${mil(M.county.total)}`,`Expected revenue ${mil(M.county.revenue)}; FY 2026-27`);
   }
   if(M.tax&&M.county&&M.county.rate){
    addItem(ul,'budget:tax-rates','Manchester and Coffee County property tax rates',`Property tax rates: $${M.tax.rate} city / $${M.county.rate.manchester} county`,`Per $100 of assessed value in Manchester ($${M.county.rate.rural} rural county)`);
   }
   if(Array.isArray(M.roads)&&Array.isArray(M.bridges)){
    addItem(ul,'road:county-overview','Coffee County roads and bridges',`${num(M.roads.length)} county roads · ${num(M.bridges.length)} bridges`,`${num(poor)} bridges rated poor in federal inspection data`);
   }
   box.appendChild(ul);
  }
  setAsOf('dc-money-asof',bDate?`FY 2026-27 budget adopted ${day(bDate)}`:'FY 2026-27');

  /* 5. Schools (from data/money.json) */
  const S=M.schools;
  const sBox=$('dc-schools');
  if(S&&sBox){
   sBox.textContent='';
   const tot=(S.students['Coffee County']||0)+(S.students.Manchester||0)+(S.students.Tullahoma||0);
   sBox.appendChild(el('p','dc-fig',`${num(tot)} students across 3 systems`));
   const ul=el('ul','dc-list');
   for(const [k,label,tkey] of [
    ['Coffee County','Coffee County Schools','school:countyschools'],
    ['Manchester','Manchester City Schools','school:cityschools'],
    ['Tullahoma','Tullahoma City Schools','school:tullahoma']
   ]){
    if(S.students[k]!=null){
     addItem(ul,tkey,label,label,`${num(S.students[k])} students · ${usd(S.each[k])} spent per student`);
    }
   }
   sBox.appendChild(ul);
   setAsOf('dc-schools-asof',S.year?`As of ${S.year} school year (TN Dept. of Education)`:'');
  }
 }

 /* 4. Growth and zoning */
 if(gRes.status==='fulfilled'&&gRes.value){
  const G=gRes.value;
  const box=$('dc-growth');
  if(box){
   box.textContent='';
   if(G.sum)box.appendChild(el('p','dc-fig',`${num(G.sum.new)} homes built (2021-2025)`));
   const ul=el('ul','dc-list');
   if(G.sum){
    addItem(ul,'project:growth:homes','New homes in Coffee County (2021-2025)',`${num(G.sum.city)} inside Manchester, ${num(G.sum.new-G.sum.city)} outside`,`${num(G.sum.rezoned)} built on recently rezoned or annexed city land`);
   }
   if(Array.isArray(G.changes)){
    addItem(ul,'project:growth:rezoning','Rezoning and annexation changes',`${num(G.changes.length)} zoning map changes`,`${num(G.sum?G.sum.dense:0)} acres opened to apartments/townhomes · ${num((G.no||[]).length)} requests voted down`);
   }
   box.appendChild(ul);
  }
  const parts=[];
  if(G.edited)parts.push(`City zoning ${day(G.edited)}`);
  if(G.homes_asof)parts.push(`homes ${day(G.homes_asof)}`);
  setAsOf('dc-growth-asof',parts.length?`As of ${parts.join(' · ')}`:'');
 }

 /* 6-9. Outside sources: state, federal, utilities, news */
 if(oRes.status==='fulfilled'&&oRes.value){
  const O=oRes.value;
  const checkedText=O.checked?`Checked ${day(O.checked)}`:'';
  const tried=O.tried||{};
  for(const key of ['legal','state','federal','utilities','news']){
   const box=$(`dc-${key}`);
   if(!box)continue;
   box.textContent='';
   const list=Array.isArray(O[key])?O[key]:[];
   if(!list.length){
    box.appendChild(el('p','dc-sub','Nothing we can collect yet'));
    if(tried[key])box.appendChild(el('p','dc-sub',tried[key]));
   }else{
    const ul=el('ul','dc-list');
    list.slice(0,key==='legal'?8:5).forEach((item,idx)=>addOutsideItem(ul,key,item,idx));
    box.appendChild(ul);
   }
   setAsOf(`dc-${key}-asof`,checkedText);
  }
 }
});
})();

fetch('data/comment.json').then(r=>r.json()).then(d=>{const box=document.getElementById('dc-comment'),now=new Date();
 const add=(p,t,x,c)=>{const e=document.createElement(t);e.textContent=x;if(c)e.className=c;p.appendChild(e);return e};
 for(const o of d.open){if(now>new Date(o.closes+'T23:59:00-05:00'))continue;
  const a=add(box,'article','','dc');a.style.marginBottom='40px';a.style.alignItems='flex-start';a.style.display='flex';a.style.flexDirection='column';a.dataset.topic=o.key;a.dataset.title=o.title;
  add(a,'h3','Open for public comment until '+new Date(o.closes+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'}));
  add(a,'p',o.title,'dc-num');add(a,'p',o.blurb);add(a,'p',o.how);const l=add(a,'a',o.source+', checked '+d.checked);l.href=o.url;l.rel='noopener';l.target='_blank';add(a,'div','')}}).catch(()=>{});
