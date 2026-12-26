/* Talk to your town: one form for asking, reporting and sharing. Saves for review; sends nothing to anyone. */
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
let kind='ask',who='',OFF=[];
const GROUP=[['City of Manchester',o=>o.g==='city'],['County Commission',o=>o.body==='County Commission'],['County offices',o=>o.body==='County offices']];
const PART={
 ask:()=>`<label>Who is it for?<select id="who"><option value="">I don't know. Help me pick</option>${GROUP.map(([t,f])=>`<optgroup label="${t}">${OFF.filter(f).map(o=>`<option value="${esc(o.name)}" ${o.name===who?'selected':''}>${esc(o.name)}, ${esc(o.seat)}</option>`).join('')}</optgroup>`).join('')}</select></label><label>Your question<textarea id="bd" maxlength="600" placeholder="Why did you vote for it?"></textarea></label>`,
 report:()=>`<label>What kind of problem?<select id="who">${['Road or pothole','Water or sewer','Trash or dumping','Sign or light','Park or building','Something else'].map(x=>`<option>${x}</option>`).join('')}</select></label><label>Where is it?<input id="pl" maxlength="80" autocomplete="off" placeholder="Oakdale St near the school"></label><label>What's wrong?<textarea id="bd" maxlength="600"></textarea><span class="m">If someone could get hurt right now, call 911 instead.</span></label>`,
 share:()=>`<label>What is it about?<input id="pl" maxlength="80" autocomplete="off" placeholder="The new water rates"></label><label>What do you know?<textarea id="bd" maxlength="600"></textarea></label><label>How do you know?<input id="who" maxlength="200" autocomplete="off" placeholder="A link, a document, or I was there"></label>`};
function draw(k){kind=k;document.querySelectorAll('#pick button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===k));$('part').innerHTML=PART[k]();$('st').textContent=''}
const say=(t,bad)=>{$('st').textContent=t;$('st').className=bad?'st bad':'st'},val=i=>$(i)?$(i).value.trim():'';
$('pick').onclick=e=>{const b=e.target.closest('button');if(b)draw(b.dataset.k)};
$('fm').onsubmit=async e=>{e.preventDefault();
 if(val('bd').length<10){say('Tell us a little more, at least a short sentence.',1);return $('bd').focus()}
 if(kind==='report'&&!val('pl')){say('Add where it is.',1);return $('pl').focus()}
 if(!val('nm')){say('Add your first name.',1);return $('nm').focus()}
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val('em'))){say('That email looks incomplete. Check it and try again.',1);return $('em').focus()}
 $('go').disabled=true;say('Saving.');
 try{const r=await fetch('/api/post',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({kind,who:val('who'),place:val('pl'),body:val('bd'),name:val('nm'),area:val('ar'),email:val('em'),web:$('web').value})}),j=await r.json();say(j.say,!j.ok);if(j.ok)$('bd').value=''}
 catch{say("It didn't save. This service isn't running here. Try again later.",1)}finally{$('go').disabled=false}};
/* the example answers itself from the sample desk */
function example(){let a=null;try{a=JSON.parse(localStorage.getItem('mnow-sample'))}catch{}
 const say=a&&a.t?a:{t:'We bought the paint in October. The crew needs three dry days above 50 degrees, so I expect it done in April.',n:'Pat Sample, Street Director (made up)',d:'December 9'};
 $('ex').innerHTML=`<div class="word"><h3>From a neighbor</h3><p>When will the crosswalk on Example Street be painted?</p><p class="m">Sam, near Example Street. Asked December 4.</p></div><div class="word"><h3>From the record</h3><p>The street committee set aside money for crosswalk paint on September 10. The minutes don't give a date for the work.</p><p class="m">A real answer links to the page here.</p></div><div class="word"><h3>In their words</h3><p>${esc(say.t)}</p><p class="m">${esc(say.n)}. Answered ${esc(say.d)}. Not edited or checked by us.</p></div><div class="word"><h3>What happened</h3><p>Not painted yet. Sam and 6 others will get an email when it is.</p></div>`}
function hash(){const m=/^#(ask|report|share)(?:=(.+))?$/.exec(location.hash);who=m&&m[2]?decodeURIComponent(m[2]):'';draw(m?m[1]:'ask');if(location.hash==='#example')$('ex').scrollIntoView()}
fetch('data/officials.json').then(r=>r.json()).then(d=>OFF=d.o).catch(()=>{}).finally(()=>{example();hash();window.READY=1});addEventListener('hashchange',hash);
