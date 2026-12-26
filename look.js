/* Shared by every page: remembers light or dark, runs the phone menu, underlines the page you are on. Load it in <head>. */
(function(){
"use strict";
let dark=false;try{dark=localStorage.getItem('mnow-dark')==='1'}catch{}
if(location.hash==='#dark')dark=true;
document.documentElement.classList.toggle('dk',dark);
const TAB={stories:"What's happening",passed:'both',links:'Map',records:'Find a document',people:'both'};
/* The path at the top of an inner page. 'both' is for pages that cover the city and the county. */
const PATH={City:'place.html#city',County:'place.html#county',Schools:'place.html#schools',Map:'explore.html#involved',"What's happening":'index.html','Ask a question':'ask.html'},BOTH='<a href="place.html#city">City</a> and <a href="place.html#county">County</a>';
window.LOOK={dark,crumb(up,here){const h=String(here).replace(/[&<>]/g,c=>'&#'+c.charCodeAt()+';');return`<p class="crumb">${(up==='both'?[BOTH]:up.map(u=>Array.isArray(u)?`<a href="${u[1]}">${u[0]}</a>`:`<a href="${PATH[u]}">${u}</a>`)).join('<i>/</i>')}<i>/</i><span>${h}</span></p>`},
current(t){const name=TAB[t]||t,both=name==='both';document.querySelectorAll('.nav div a').forEach(a=>(both?a.textContent==='City'||a.textContent==='County':a.textContent===name)?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'))}};
document.addEventListener('DOMContentLoaded',()=>{
 const m=document.getElementById('mb'),n=document.getElementById('mn'),shut=()=>{n.classList.remove('on');m.setAttribute('aria-expanded','false')};
 if(m&&n){m.addEventListener('click',()=>m.setAttribute('aria-expanded',n.classList.toggle('on')));n.addEventListener('click',shut);document.addEventListener('keydown',e=>{if(e.key==='Escape')shut()})}
 if(document.body.dataset.page)LOOK.current(document.body.dataset.page);
 {const u=document.body.dataset.up,h=u&&document.querySelector('main h1');if(h)h.insertAdjacentHTML('beforebegin',LOOK.crumb(u==='both'?u:[u],document.body.dataset.here))}
 const s=document.getElementById('sw');if(s){s.textContent=dark?'See it light':'See it dark';s.addEventListener('click',e=>{e.preventDefault();try{localStorage.setItem('mnow-dark',dark?'0':'1')}catch{}if(location.hash==='#dark')history.replaceState(null,'',location.pathname);location.reload()})}
});
})();
