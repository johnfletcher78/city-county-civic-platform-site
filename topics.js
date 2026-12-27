/* Topics: adds a "Discuss" button to any [data-topic] item and runs the topic view on talk.html.
   Plain browser JS. Shows all API and user text with textContent only. */
(function(){
"use strict";

const CSS=`
.tp-btn{display:inline-flex;align-items:center;min-height:44px;margin:0;padding:0;border:0;background:none;color:var(--ink);font:600 15px/1.2 "Public Sans","Helvetica Neue",sans-serif;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px;cursor:pointer;vertical-align:baseline}
.tp-btn:hover{color:var(--hov)}
a:has(+.tp-btn){margin-right:22px}
td .tp-btn{margin-left:14px}
span.m+.tp-btn{display:flex}
.tp-dlg{position:fixed;inset:0;z-index:50;background:rgba(0,0,0,.48);display:grid;place-items:center;padding:20px}
.tp-box{background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:var(--r);max-width:520px;width:100%;max-height:85vh;overflow:auto;padding:24px}
.tp-box h3{margin:0 0 10px;font-size:21px;line-height:1.2}
.tp-box p{margin:0 0 14px;font-size:16px}
.tp-sim{list-style:none;margin:0 0 18px;padding:0;border-top:1px solid var(--line)}
.tp-sim li{border-bottom:1px solid var(--line);padding:10px 0}
.tp-sim a{display:block;text-decoration:none}
.tp-sim strong{display:block;font-weight:600;text-decoration:underline;text-underline-offset:3px}
.tp-sim span{display:block;color:var(--soft);font-size:14px;margin-top:2px}
.tp-act{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.tp-sec{border:1px solid var(--line);border-radius:var(--r);background:none;color:var(--ink);min-height:44px;padding:0 16px;font:600 15px/1 inherit;cursor:pointer}
.tp-sec:hover{border-color:var(--ink);color:var(--hov)}
.tp-list{list-style:none;margin:16px 0 0;padding:0;border-top:1px solid var(--line)}
.tp-list li{border-bottom:1px solid var(--line)}
.tp-list a{display:grid;grid-template-columns:1fr auto;gap:4px 20px;align-items:baseline;padding:14px 0;text-decoration:none}
.tp-list strong{font-size:18px;font-weight:600;line-height:1.3}
.tp-list a:hover strong{color:var(--hov)}
.tp-meta{color:var(--soft);font-size:15px;font-variant-numeric:tabular-nums}
.tp-ready{display:inline-block;margin:8px 0 0;padding:4px 10px;background:var(--y);color:#121110;font-size:14px;font-weight:700;border-radius:var(--r)}
.tp-bar{display:flex;flex-wrap:wrap;gap:14px 18px;align-items:center;margin:20px 0 28px;padding:16px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.tp-posts{list-style:none;margin:18px 0 28px;padding:0;border-top:1px solid var(--line)}
.tp-posts li{border-bottom:1px solid var(--line);padding:14px 0}
.tp-posts b{font-weight:600}
.tp-posts p{margin:6px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}
.tp-err{color:var(--red);font-weight:600;margin:10px 0 0}
`;

function injectStyle(){
 if(document.getElementById('tp-style'))return;
 const s=document.createElement('style');s.id='tp-style';s.textContent=CSS;document.head.appendChild(s);
}

function el(tag,cls,text){
 const n=document.createElement(tag);
 if(cls)n.className=cls;
 if(text!=null)n.textContent=String(text);
 return n;
}

function safePath(u){
 if(typeof u!=='string'||!u.startsWith('/')||u.startsWith('//')||u.includes('://')||u.includes('\\'))return 'index.html';
 return u;
}

function voterId(){
 const k='mnow-voter';
 try{
  let v=localStorage.getItem(k);
  if(v&&v.length>=16)return v;
  const b=new Uint8Array(12);
  if(window.crypto&&crypto.getRandomValues)crypto.getRandomValues(b);
  else for(let i=0;i<b.length;i++)b[i]=Math.floor(Math.random()*256);
  v=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
  localStorage.setItem(k,v);
  return v;
 }catch{
  return 'v'+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2);
 }
}

async function apiJson(url,opts){
 const r=await fetch(url,opts);
 const ct=r.headers.get('content-type')||'';
 if(!ct.includes('application/json'))throw new Error('NO_API');
 const d=await r.json();
 return{ok:r.ok,status:r.status,data:d};
}

function openDialog(build){
 const prev=document.getElementById('tp-dlg');if(prev)prev.remove();
 const wrap=el('div','tp-dlg');wrap.id='tp-dlg';wrap.setAttribute('role','dialog');wrap.setAttribute('aria-modal','true');
 const box=el('div','tp-box');wrap.appendChild(box);
 const close=()=>{wrap.remove();document.removeEventListener('keydown',onKey)};
 const onKey=e=>{if(e.key==='Escape')close()};
 wrap.addEventListener('click',e=>{if(e.target===wrap)close()});
 document.addEventListener('keydown',onKey);
 build(box,close);
 document.body.appendChild(wrap);
 const f=box.querySelector('button,a');if(f)f.focus();
}

function showOffline(){
 openDialog((box,close)=>{
  box.appendChild(el('h3',null,'Topics'));
  box.appendChild(el('p',null,'Topics are not switched on yet.'));
  const act=el('div','tp-act');
  const b=el('button','tp-sec','Close');b.type='button';b.onclick=close;
  act.appendChild(b);box.appendChild(act);
 });
}

async function startTopic(item,title,url,errNode){
 try{
  const res=await apiJson('/api/topics',{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({item,title,url})
  });
  if(res.ok&&res.data&&res.data.topic){
   location.href='talk.html?topic='+encodeURIComponent(res.data.topic.id);
   return;
  }
  const msg=(res.data&&res.data.say)||'Could not start this topic.';
  if(errNode)errNode.textContent=msg;
  else openDialog((box,close)=>{
   box.appendChild(el('h3',null,'Could not start topic'));
   box.appendChild(el('p',null,msg));
   const b=el('button','tp-sec','Close');b.type='button';b.onclick=close;box.appendChild(b);
  });
 }catch{
  showOffline();
 }
}

async function handleDiscuss(item,title,btn){
 const url=(location.pathname.startsWith('/')?location.pathname:'/'+location.pathname)+location.hash;
 btn.disabled=true;
 try{
  const q='/api/topics?item='+encodeURIComponent(item)+'&title='+encodeURIComponent(title);
  const res=await apiJson(q);
  if(!res.ok)throw new Error('NO_API');
  const d=res.data;
  if(d.topic&&d.topic.id){
   location.href='talk.html?topic='+encodeURIComponent(d.topic.id);
   return;
  }
  if(d.similar&&d.similar.length){
   openDialog((box,close)=>{
    box.appendChild(el('h3',null,'Similar topics already open'));
    box.appendChild(el('p',null,'Join one of these, or start a new topic for: '+title));
    const ul=el('ul','tp-sim');
    for(const t of d.similar){
     const li=el('li');
     const a=el('a');a.href='talk.html?topic='+encodeURIComponent(t.id);
     a.appendChild(el('strong',null,t.title));
     a.appendChild(el('span',null,`${t.backers} ${t.backers===1?'resident says':'residents say'} this matters · ${t.replies} ${t.replies===1?'reply':'replies'}`));
     li.appendChild(a);ul.appendChild(li);
    }
    box.appendChild(ul);
    const err=el('p','tp-err');
    const act=el('div','tp-act');
    const mk=el('button','read','Start a new topic');mk.type='button';
    mk.onclick=()=>{mk.disabled=true;startTopic(item,title,url,err)};
    const cl=el('button','tp-sec','Cancel');cl.type='button';cl.onclick=close;
    act.append(mk,cl);box.append(act,err);
   });
   return;
  }
  await startTopic(item,title,url);
 }catch{
  showOffline();
 }finally{
  btn.disabled=false;
 }
}

function attachOne(node){
 if(!(node instanceof Element))return;
 const item=node.dataset.topic;
 if(!item||node.dataset.topicBound)return;
 node.dataset.topicBound='1';
 const title=node.dataset.title||item;
 const btn=el('button','tp-btn','Discuss');
 btn.type='button';
 btn.setAttribute('aria-label','Discuss: '+title);
 btn.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();handleDiscuss(item,title,btn)});
 if(node.tagName==='TR'){
  const cell=node.lastElementChild||node.firstElementChild;
  if(cell)cell.appendChild(btn);
 }else if(node.tagName==='A'||node.tagName==='BUTTON'){
  node.insertAdjacentElement('afterend',btn);
 }else{
  const x=node.querySelector(':scope > .x');
  (x||node).appendChild(btn);
 }
}

function scan(root){
 if(!(root instanceof Element||root instanceof Document))return;
 if(root instanceof Element&&root.hasAttribute('data-topic'))attachOne(root);
 root.querySelectorAll('[data-topic]').forEach(attachOne);
}

function fmtDate(iso){
 if(!iso)return '';
 const d=new Date(iso);
 if(isNaN(d))return iso;
 return d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
}

function renderTopicPage(root,id){
 root.textContent='';
 const back=el('p');
 const bl=el('a',null,'All topics');bl.href='talk.html';back.appendChild(bl);
 root.appendChild(back);
 const status=el('p','m','Loading topic...');root.appendChild(status);

 apiJson('/api/topics/'+encodeURIComponent(id)).then(res=>{
  status.remove();
  if(res.status===404){root.appendChild(el('p',null,'Topic not found.'));return}
  if(!res.ok||!res.data||!res.data.topic){root.appendChild(el('p',null,'Topics are not switched on yet.'));return}
  const t=res.data.topic,posts=res.data.posts||[];

  root.appendChild(el('h2',null,t.title));
  const srcP=el('p','m');
  const srcA=el('a',null,'Back to the item');srcA.href=safePath(t.url);
  srcP.appendChild(srcA);root.appendChild(srcP);

  const bar=el('div','tp-bar');
  const bBtn=el('button','read','This matters to me');bBtn.type='button';
  const bCnt=el('span','tp-meta');
  const ready=el('span','tp-ready','Ready to put to officials');
  const readyNote=el('span','m',' (nothing is sent automatically)');
  const readyWrap=el('div');readyWrap.append(ready,readyNote);

  const setBackers=n=>{
   bCnt.textContent=`${n} ${n===1?'person says':'people say'} this matters`;
   readyWrap.hidden=n<25;
  };
  setBackers(t.backers||0);

  const bErr=el('p','tp-err');
  bBtn.onclick=async()=>{
   bBtn.disabled=true;bErr.textContent='';
   try{
    const r=await apiJson('/api/topics/'+encodeURIComponent(t.id)+'/back',{
     method:'POST',
     headers:{'Content-Type':'application/json'},
     body:JSON.stringify({voter:voterId()})
    });
    if(r.ok&&r.data&&typeof r.data.backers==='number')setBackers(r.data.backers);
    else bErr.textContent=(r.data&&r.data.say)||'Could not count your voice.';
   }catch{bErr.textContent='Topics are not switched on yet.'}
   finally{bBtn.disabled=false}
  };
  bar.append(bBtn,bCnt,readyWrap);
  root.append(bar,bErr);

  root.appendChild(el('h3',null,'Replies'));
  const ul=el('ul','tp-posts');
  const addPost=p=>{
   const li=el('li');
   const head=el('div');
   head.appendChild(el('b',null,p.name||'A resident'));
   if(p.at){head.appendChild(document.createTextNode(' · '));head.appendChild(el('span','tp-meta',fmtDate(p.at)))}
   li.appendChild(head);
   li.appendChild(el('p',null,p.text||''));
   ul.appendChild(li);
  };
  const emptyP=el('p','m','No replies yet.');
  if(posts.length)posts.forEach(addPost);
  else root.appendChild(emptyP);
  root.appendChild(ul);

  const form=el('form','f');form.noValidate=true;
  const ln=el('label',null,'Your name (optional)');
  const inN=document.createElement('input');inN.maxLength=60;inN.placeholder='A resident';inN.autocomplete='off';
  ln.appendChild(inN);
  const lt=el('label',null,'Add a reply');
  const inT=document.createElement('textarea');inT.maxLength=1000;inT.placeholder='Share a fact, question, or concern. Leave out phone numbers, emails, and street addresses.';
  lt.appendChild(inT);
  const sub=el('button','read','Post reply');sub.type='submit';
  const fSt=el('p','st');fSt.setAttribute('role','status');
  form.append(ln,lt,el('div',null),fSt);
  form.lastChild.previousSibling.appendChild(sub);
  form.onsubmit=async e=>{
   e.preventDefault();fSt.textContent='';fSt.className='st';
   const text=inT.value.trim(),name=inN.value.trim();
   if(!text||text.length>1000){fSt.textContent='Write between 1 and 1,000 characters.';fSt.className='st bad';return}
   sub.disabled=true;
   try{
    const r=await apiJson('/api/topics/'+encodeURIComponent(t.id)+'/posts',{
     method:'POST',
     headers:{'Content-Type':'application/json'},
     body:JSON.stringify({name,text})
    });
    if(r.ok&&r.data&&r.data.post){
     if(emptyP.parentNode)emptyP.remove();
     addPost(r.data.post);inT.value='';fSt.textContent='Reply added.';
    }else{
     fSt.textContent=(r.data&&r.data.say)||'Could not post reply.';fSt.className='st bad';
    }
   }catch{fSt.textContent='Topics are not switched on yet.';fSt.className='st bad'}
   finally{sub.disabled=false}
  };
  root.appendChild(form);
 }).catch(()=>{
  status.textContent='Topics are not switched on yet.';
 });
}

function renderTopicList(root){
 root.textContent='';
 const status=el('p','m','Loading topics...');root.appendChild(status);
 apiJson('/api/topics').then(res=>{
  status.remove();
  if(!res.ok||!res.data||!Array.isArray(res.data.topics)){root.appendChild(el('p','m','Topics are not switched on yet.'));return}
  const list=res.data.topics;
  if(!list.length){
   root.appendChild(el('p','m','No topics yet. Use the Discuss button on any dashboard item, vote, road, budget or school row to start one.'));
   return;
  }
  const ul=el('ul','tp-list');
  for(const t of list){
   const li=el('li');
   const a=el('a');a.href='talk.html?topic='+encodeURIComponent(t.id);
   const left=el('div');
   left.appendChild(el('strong',null,t.title));
   if(t.backers>=25){left.appendChild(document.createElement('br'));left.appendChild(el('span','tp-ready','Ready to put to officials'))}
   const meta=el('span','tp-meta',`${t.backers} ${t.backers===1?'voice':'voices'} · ${t.replies} ${t.replies===1?'reply':'replies'}`);
   a.append(left,meta);li.appendChild(a);ul.appendChild(li);
  }
  root.appendChild(ul);
 }).catch(()=>{
  status.textContent='Topics are not switched on yet.';
 });
}

function boot(){
 injectStyle();
 scan(document);
 if(document.body){
  const mo=new MutationObserver(muts=>{
   for(const m of muts)for(const n of m.addedNodes)if(n.nodeType===1)scan(n);
  });
  mo.observe(document.body,{childList:true,subtree:true});
 }
 const root=document.getElementById('topics-root');
 if(root){
  const id=new URLSearchParams(location.search).get('topic');
  if(id&&/^\d+$/.test(id)){
   const forms=document.getElementById('talk-forms');
   if(forms)forms.hidden=true;
   renderTopicPage(root,id);
  }else{
   renderTopicList(root);
  }
 }
}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);
else boot();
})();
