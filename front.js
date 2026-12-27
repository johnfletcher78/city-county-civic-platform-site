/* The newspaper front page. The date line, past meetings, the comment countdown and
   the video picks are done here from data- attributes, so the page still reads with
   JavaScript off. The find box passes its text in sessionStorage, never in the address. */
(function(){
"use strict";
var $=function(i){return document.getElementById(i)};
var qa=function(s){return Array.prototype.slice.call(document.querySelectorAll(s))};

/* 1. the date line */
var dl=document.querySelector('[data-day]');
if(dl)dl.textContent=new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'});

/* 2. meetings that have passed */
var today=new Date();today.setHours(0,0,0,0);
qa('.meets li[data-date]').forEach(function(li){
  var d=new Date(li.getAttribute('data-date')+'T00:00:00');
  if(!isNaN(d)&&d<today)li.remove();
});
var mt=document.querySelector('.meets');
if(mt&&!mt.children.length)mt.innerHTML='<li><p>No meeting dates posted yet.</p></li>';

/* 3. the open comment: a countdown, or gone once it closes (end of day Eastern) */
var say=document.querySelector('.say[data-close]');
if(say){
  var closes=say.getAttribute('data-close'),end=new Date(closes+'T23:59:59-05:00');
  if(new Date()>end){say.remove()}
  else{
    var d0=new Date();d0.setHours(0,0,0,0);
    var d1=new Date(closes+'T00:00:00');
    var days=Math.round((d1-d0)/86400000);
    var left=document.querySelector('[data-left]');
    if(left)left.textContent=days+(days===1?' day left':' days left');
  }
}

/* 4. the find box: a street goes to the address lookup, anything else to the document search */
var SUF={st:'street',rd:'road',dr:'drive',ave:'avenue',av:'avenue',ln:'lane',cir:'circle',blvd:'boulevard',hwy:'highway'};
function norm(s){
  return String(s||'').toLowerCase().replace(/\./g,'').replace(/^\s*\d+[a-z]?\s+/,'').replace(/\s+/g,' ').trim()
    .split(' ').map(function(w){return SUF[w]||w}).join(' ');
}
var form=document.querySelector('.find form');
if(form){
  var input=form.querySelector('input'),keys=null,pending=null;
  function loadStreets(){
    if(pending)return pending;
    pending=fetch('data/streets.json').then(function(r){return r.json()}).then(function(d){keys=Object.keys(d);return keys});
    return pending;
  }
  input.addEventListener('focus',loadStreets);
  function isStreet(text){
    var n=norm(text),house=/^\s*\d+[a-z]?\s+\S/i.test(text);if(!n||!keys)return false;
    for(var i=0;i<keys.length;i++){var k=norm(keys[i]);if(k===n||(house&&n.length>2&&k.indexOf(n)===0))return true}
    return false;
  }
  form.addEventListener('submit',function(e){
    e.preventDefault();
    var text=(input.value||'').trim();
    if(!text){input.focus();return}
    loadStreets().catch(function(){pending=null}).then(function(){
      try{sessionStorage.setItem('mnow-find',text)}catch(err){}
      location.href=isStreet(text)?'address.html':'explore.html';
    });
  });
}

/* 5. the video: a picture first, the player only after Play */
var clips=qa('.clips button'),fr=$('fr'),cutsNode=$('cuts');
if(clips.length&&fr&&cutsNode){
  var CUTS=JSON.parse(cutsNode.textContent),cur=[clips[0].getAttribute('data-v'),+clips[0].getAttribute('data-s')];
  var still=fr.innerHTML;
  function also(){
    var box=$('also');if(!box)return;
    box.innerHTML=(CUTS[cur[0]]||[]).filter(function(c){return c[0]!==cur[1]}).slice(0,3)
      .map(function(c){return '<a href="videos.html#'+cur[0]+','+c[0]+'"><i>'+c[1]+'</i>'+c[2]+'</a>'}).join('');
  }
  function wire(){
    var go=$('go');if(!go)return;
    go.onclick=function(){
      fr.innerHTML='<iframe title="Meeting video" allow="autoplay; fullscreen" allowfullscreen src="https://www.youtube-nocookie.com/embed/'+cur[0]+'?start='+cur[1]+'&autoplay=1"></iframe>';
    };
  }
  clips.forEach(function(b){
    b.onclick=function(){
      clips.forEach(function(x){x.setAttribute('aria-pressed',x===b?'true':'false')});
      cur=[b.getAttribute('data-v'),+b.getAttribute('data-s')];
      fr.innerHTML=still;
      fr.querySelector('img').src='front/v'+cur[0]+'.jpg';
      $('at').textContent=b.querySelector('i').textContent;
      $('vt').textContent=b.querySelector('b').textContent;
      $('vs').textContent=b.querySelector('.ct span').textContent;
      also();wire();
    };
  });
  also();wire();
}

window.FR={ready:true};
})();
