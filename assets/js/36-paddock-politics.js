/* IFWL Career: Paddock Politics (Gold Patreon perk).
   Adds a "Paddock Politics" tab to the Career page. Gold drivers find a driver, read a rough
   intel report, then spend weekly mischief points on one of four actions. Non-Gold see a
   padlock. The Owner always sees the tab, with the on/off switch and numbers.
   Server: paddockState, paddockFind, paddockIntel, paddockAct (POST), paddockConfigSave (POST),
   paddockLog. The feature is OFF until the Owner switches it on. */
(function(){
  'use strict';
  if(window.ifwlPaddock) return;
  var FN_FALLBACK='https://europe-west2-ifwl-591d8.cloudfunctions.net/rtGate';
  var LABEL={tyre:'Tyres',fuel:'Race fuel',engine:'Engine',suspension:'Suspension',damper:'Dampers',aero:'Aero'};
  var S={ownerOpen:false,state:null,target:null,intel:null,busy:false,msg:null,confirm:null,results:null,q:'',log:null,booted:false};
  var root=null,tab=null;

  function esc(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]});}
  function money(n){return '£'+Math.round(Number(n)||0).toLocaleString('en-GB');}
  function token(){try{if(window.IFWL_AUTH&&window.IFWL_AUTH.sessionToken)return window.IFWL_AUTH.sessionToken()||''}catch(e){}try{return localStorage.getItem('IFWL_PATREON_SESSION')||sessionStorage.getItem('IFWL_PATREON_SESSION')||''}catch(e){return ''}}
  function fn(){return (window.IFWL_AUTH&&window.IFWL_AUTH.FUNCTION)||FN_FALLBACK;}
  async function api(path,body){
    var r=await fetch(fn()+'?'+path+'&token='+encodeURIComponent(token()),body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'}:{cache:'no-store'});
    var d=await r.json().catch(function(){return {}});
    if(!r.ok){var e=new Error(d&&d.error||'Something went wrong');e.status=r.status;throw e;}
    return d;
  }
  function when(ms){try{return new Date(ms).toLocaleString('en-GB',{weekday:'short',hour:'2-digit',minute:'2-digit'});}catch(e){return '';}}

  function css(){
    if(document.getElementById('ppStyle'))return;
    var s=document.createElement('style');s.id='ppStyle';
    s.textContent=
'.pp{max-width:880px;margin:0 auto;font-family:Inter,system-ui,sans-serif;color:#e8edf2}'+
'.pp *{box-sizing:border-box}'+
'.pp-card{background:#12171e;border:1px solid #27313d;border-radius:14px;padding:16px;margin:0 0 12px}'+
'.pp-hero{display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap;background:linear-gradient(135deg,#1a222c,#12171e)}'+
'.pp h2{margin:0;font:800 24px/1.1 Rajdhani,Inter,sans-serif;letter-spacing:.03em}'+
'.pp h3{margin:0 0 8px;font:700 12px/1 Inter,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#8a9bab}'+
'.pp p{margin:6px 0 0;font-size:14px;line-height:1.5;color:#c3cfda}'+
'.pp-pts{min-width:150px;text-align:right}.pp-pts strong{font-size:28px;display:block;color:#ff6b5e}.pp-pts small{color:#8a9bab;font-size:12px}'+
'.pp-bar{height:6px;border-radius:3px;background:#0b0f14;margin-top:6px;overflow:hidden}.pp-bar i{display:block;height:100%;background:#ff6b5e}'+
'.pp input[type=search],.pp input[type=number]{width:100%;min-height:44px;border-radius:10px;border:1px solid #2d3946;background:#0b0f14;color:#e8edf2;padding:0 12px;font:500 15px Inter,sans-serif}'+
'.pp-list{margin:8px 0 0;padding:0;list-style:none}'+
'.pp-list li{margin:0 0 6px}'+
'.pp-btn{min-height:44px;border-radius:10px;border:1px solid #2d3946;background:#1a222c;color:#e8edf2;font:700 14px Inter,sans-serif;cursor:pointer;padding:8px 14px;text-align:left}'+
'.pp-btn:hover:not([disabled]){border-color:#ff6b5e}.pp-btn[disabled]{opacity:.45;cursor:not-allowed}.pp-btn:focus-visible{outline:2px solid #fff;outline-offset:2px}'+
'.pp-btn.pri{background:#ff6b5e;border-color:transparent;color:#1b0705}.pp-btn.block{display:flex;width:100%;justify-content:space-between;gap:10px;align-items:center}'+
'.pp-btn small{display:block;font-weight:500;color:#9fb0c0;margin-top:2px}.pp-btn.pri small{color:#4a1812}'+
'.pp-cost{white-space:nowrap;color:#ff9a90;font-weight:800}'+
'.pp-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}'+
'.pp-row{display:flex;justify-content:space-between;gap:12px;padding:7px 0;border-bottom:1px solid #1e2731;font-size:14px}.pp-row:last-child{border-bottom:0}.pp-row em{font-style:normal;color:#8a9bab}'+
'.pp-msg{padding:10px 12px;border-radius:10px;margin:0 0 12px;font-size:14px;line-height:1.45}.pp-msg.ok{background:#0f2420;border:1px solid #1d5c4f;color:#9be8d6}.pp-msg.err{background:#2a1416;border:1px solid #6b2a2f;color:#ffb3ad}'+
'.pp-warn{border-left:3px solid #ff6b5e;background:#1a1416;border-radius:0 8px 8px 0;padding:9px 12px;font-size:14px;margin:8px 0}'+
'.pp-lock{text-align:center;padding:26px 16px}.pp-lock a{display:inline-block;margin-top:12px;min-height:44px;line-height:44px;padding:0 18px;border-radius:10px;background:#c9a227;color:#1b1503;font-weight:800;text-decoration:none}'+
'.pp details summary{cursor:pointer;min-height:36px;display:flex;align-items:center;font:700 12px Inter,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#8a9bab}'+
'.pp label{display:block;font-size:12px;color:#8a9bab;margin:8px 0 4px}'+
'.pp-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}'+
'@media (max-width:520px){.pp-pts{text-align:left;width:100%}.pp-grid{grid-template-columns:1fr}.pp-two{grid-template-columns:1fr}}';
    document.head.appendChild(s);
  }

  function ensureTab(){
    var tabs=document.getElementById('careerTabs');if(!tabs)return false;
    if(!tab){
      tab=document.createElement('button');tab.type='button';tab.className='team-tab view-tab';tab.setAttribute('data-career-view','paddock');tab.textContent='Paddock Politics';
      tabs.appendChild(tab);
      var first=document.querySelector('.team-view[data-career-view]');
      root=document.createElement('div');root.className='team-view';root.setAttribute('data-career-view','paddock');root.id='paddockView';
      first.parentNode.appendChild(root);
      tab.addEventListener('click',function(){show();});
      root.addEventListener('click',onClick);
      root.addEventListener('input',onInput);
      root.addEventListener('toggle',function(e){if(e.target&&e.target.id==='ppOwner')S.ownerOpen=e.target.open;},true);
    }
    return true;
  }
  function show(){
    document.querySelectorAll('.team-tab').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-career-view')==='paddock');});
    document.querySelectorAll('.team-view').forEach(function(v){v.classList.toggle('active',v.getAttribute('data-career-view')==='paddock');});
    refreshState();
  }

  async function refreshState(){
    try{S.state=await api('paddockState=1');}catch(e){S.msg={err:true,t:e.message};}
    render();
  }

  /* ---------- render ---------- */
  function render(){
    if(!root)return;
    var st=S.state||{},h='<div class="pp">';
    h+='<div class="pp-card pp-hero"><div><h2>Paddock Politics</h2><p>A Gold Patreon perk. Find a driver and cause a little deniable trouble in their garage. Every job costs mischief points, and you only get so many a week.</p></div>';
    if(st.enabled&&st.gold){var pct=st.pointsMax?Math.round(100*st.pointsLeft/st.pointsMax):0;h+='<div class="pp-pts"><strong>'+st.pointsLeft+' / '+st.pointsMax+'</strong><small>points left this week. Resets Monday.</small><div class="pp-bar"><i style="width:'+pct+'%"></i></div></div>';}
    h+='</div>';
    if(S.msg)h+='<div class="pp-msg '+(S.msg.err?'err':'ok')+'" role="status">'+esc(S.msg.t)+'</div>';
    if(!st.enabled){h+='<div class="pp-card"><p>Paddock Politics is not open yet.</p></div>';}
    else if(!st.gold){h+='<div class="pp-card pp-lock"><h3>Gold Patreon perk</h3><p>Gold members can re-route supplies, write off stock and hold up listings of other drivers, within a weekly allowance.</p><a href="https://www.patreon.com/c/IFWL" target="_blank" rel="noopener">See Gold on Patreon</a></div>';}
    else{
      h+='<div class="pp-card"><h3>1. Find a driver</h3><input type="search" id="ppQ" placeholder="Start typing a name or number" autocomplete="off" aria-label="Find a driver" value="'+esc(S.q)+'">';
      if(S.results){h+=S.results.length?'<ul class="pp-list">'+S.results.map(function(d){return '<li><button type="button" class="pp-btn block" data-pick="'+esc(d.id)+'"><span>'+esc(d.name)+'<small>'+esc(d.tier||'')+'</small></span><span class="pp-cost">Pick</span></button></li>';}).join('')+'</ul>':'<p>Nobody active matches that.</p>';}
      h+='</div>';
      if(S.target&&S.intel)h+=dossier(st);
      if(st.recent&&st.recent.length){h+='<div class="pp-card"><h3>Your recent jobs</h3>'+st.recent.map(function(r){return '<div class="pp-row"><span>'+esc(r.detail)+'</span><em>'+esc(when(r.atMs))+'</em></div>';}).join('')+'</div>';}
      h+='<div class="pp-card"><details><summary>How it works</summary>'+
        '<p>Pick a driver, read the report, choose a job. They are told something went wrong with their stock. They are not told who, unless you get unlucky.</p>'+
        '<p>Costs: write off a part '+st.cost.writeOff+' points, spoil '+st.cost.spoil+', re-route '+st.cost.reroute+', hold a listing '+st.cost.freeze+'. A part loses '+st.effects.writeOffPct+' points of condition (it is scrapped if that finishes it). Spoil or re-route takes '+st.effects.spoilTyres+' tyres or '+st.effects.spoilFuelL+' L of fuel at most. A held listing cannot be bought for '+st.effects.freezeHours+' hours.</p>'+
        '<p>A driver you hit is protected for '+st.effects.immuneHours+' hours, and can only be hit a limited number of times a week. Staff keep a log of every job.</p></details></div>';
    }
    if(st.owner)h+=ownerCard(st);
    h+='</div>';
    var keep=document.activeElement&&document.activeElement.id==='ppQ';
    root.innerHTML=h;
    if(keep){var q=root.querySelector('#ppQ');if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length);}}
  }

  function bandLabel(b){return b;}
  function dossier(st){
    var i=S.intel,left=st.pointsLeft,c=st.cost,e=st.effects,blocked=i.protectedUntilMs?'Under protection until '+when(i.protectedUntilMs)+'. Try someone else.':(i.capped?'Has taken enough this week.':'');
    var h='<div class="pp-card" id="ppDossier"><h3>2. Intel on '+esc(i.name)+'</h3>';
    if(blocked)h+='<div class="pp-warn">'+esc(blocked)+'</div>';
    h+='<div class="pp-row"><span>Tyres</span><span>'+esc(i.stock.tyres)+'</span></div><div class="pp-row"><span>Race fuel</span><span>'+esc(i.stock.fuel)+'</span></div>';
    i.stock.parts.forEach(function(p){h+='<div class="pp-row"><span>'+LABEL[p.partType]+'</span><span>'+(p.count?p.count+' in stock <em>(best about '+p.bestPct+'%)</em>':'<em>none</em>')+'</span></div>';});
    h+='<div class="pp-row"><span>Market listings</span><span>'+i.listings.length+'</span></div>';
    h+='</div>';
    h+='<div class="pp-card"><h3>3. Pick a job</h3>';
    var can=function(cost){return !blocked&&left>=cost&&!S.busy;};
    var btn=function(key,title,sub,cost,ok){
      return '<button type="button" class="pp-btn block" data-act="'+esc(key)+'"'+(ok?'':' disabled')+'><span>'+esc(title)+'<small>'+esc(sub)+'</small></span><span class="pp-cost">'+cost+' pts</span></button>';
    };
    h+='<div class="pp-grid">';
    i.stock.parts.forEach(function(p){if(p.count>0)h+=btn('writeOff|'+p.partType,'Write off '+LABEL[p.partType].toLowerCase(),'Wreck their best unit by '+e.writeOffPct+' points',c.writeOff,can(c.writeOff));});
    if(i.stock.tyres!=='none'){h+=btn('spoil|tyre','Spoil tyres','Up to '+e.spoilTyres+' tyres gone',c.spoil,can(c.spoil));h+=btn('reroute|tyre','Re-route tyres','Up to '+e.rerouteTyres+' tyres into your stock',c.reroute,can(c.reroute));}
    if(i.stock.fuel!=='none'){h+=btn('spoil|fuel','Spoil fuel','Up to '+e.spoilFuelL+' L gone',c.spoil,can(c.spoil));h+=btn('reroute|fuel','Re-route fuel','Up to '+e.rerouteFuelL+' L into your stock',c.reroute,can(c.reroute));}
    i.listings.forEach(function(l){if(!l.heldUntilMs)h+=btn('freeze|'+l.id,'Hold a listing','Their '+LABEL[l.partType].toLowerCase()+' ('+l.qty+' at '+money(l.price)+') cannot be bought for '+e.freezeHours+'h',c.freeze,can(c.freeze));});
    h+='</div>';
    if(!h.match(/data-act/))h+='<p>Nothing worth doing to this driver right now.</p>';
    if(S.confirm){h+='<div class="pp-warn"><b>'+esc(S.confirm.label)+'</b> on '+esc(i.name)+' for '+S.confirm.cost+' points. This cannot be undone.<div class="pp-two" style="margin-top:10px"><button type="button" class="pp-btn pri" data-do="1">Do it</button><button type="button" class="pp-btn" data-cancel="1">Cancel</button></div></div>';}
    return h+'</div>';
  }

  function ownerCard(st){
    var c=st.config||{};var cc=c.cost||{};
    var f=function(id,label,val){return '<div><label for="'+id+'">'+label+'</label><input type="number" id="'+id+'" value="'+esc(val)+'" min="0"></div>';};
    var h='<div class="pp-card"><details id="ppOwner"'+((st.enabled&&!S.ownerOpen)?'':' open')+'><summary>Owner settings</summary>'+
      '<label style="display:flex;gap:10px;align-items:center;font-size:14px;color:#e8edf2;margin:12px 0"><input type="checkbox" id="ppEnabled"'+(c.enabled?' checked':'')+' style="width:22px;height:22px"> Paddock Politics is switched on for Gold drivers</label>'+
      '<div class="pp-two">'+f('ppWeekly','Points per week',c.weeklyPoints)+f('ppImmune','Victim protection (hours)',c.immuneHours)+f('ppCostW','Cost: write off',cc.writeOff)+f('ppCostS','Cost: spoil',cc.spoil)+f('ppCostR','Cost: re-route',cc.reroute)+f('ppCostF','Cost: hold listing',cc.freeze)+
      f('ppWoPct','Write off: condition lost (points)',c.writeOffPct)+f('ppFreezeH','Hold length (hours)',c.freezeHours)+f('ppSpT','Spoil: tyres',c.spoilTyres)+f('ppSpF','Spoil: litres',c.spoilFuelL)+f('ppRrT','Re-route: tyres',c.rerouteTyres)+f('ppRrF','Re-route: litres',c.rerouteFuelL)+
      f('ppMaxHits','Hits on one driver per week',c.maxHitsPerVictimWeek)+f('ppReveal','Chance culprit is named (%)',c.revealChancePct)+'</div>'+
      '<div class="pp-two" style="margin-top:12px"><button type="button" class="pp-btn pri" data-save="1">Save settings</button><button type="button" class="pp-btn" data-log="1">Show the log</button></div>';
    if(S.log){h+=S.log.length?'<div style="margin-top:12px">'+S.log.map(function(l){return '<div class="pp-row"><span>'+esc(l.actorName)+' to '+esc(l.targetName)+': '+esc(l.detail)+(l.revealed?' <em>(name slipped)</em>':'')+'</span><em>'+esc(new Date(l.atMs).toLocaleString('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}))+'</em></div>';}).join('')+'</div>':'<p>No jobs logged yet.</p>';}
    return h+'</details></div>';
  }

  /* ---------- events ---------- */
  var timer=null;
  function onInput(e){
    if(e.target.id!=='ppQ')return;
    S.q=e.target.value;clearTimeout(timer);
    if(S.q.trim().length<2){S.results=null;render();return;}
    timer=setTimeout(async function(){
      var q=S.q.trim();
      try{var d=await api('paddockFind=1&q='+encodeURIComponent(q));if(S.q.trim()===q){S.results=d.drivers||[];render();}}catch(err){S.msg={err:true,t:err.message};render();}
    },350);
  }
  async function pick(id){
    S.msg=null;S.confirm=null;
    try{S.intel=await api('paddockIntel=1&targetId='+encodeURIComponent(id));S.target=id;S.results=null;S.q='';}catch(e){S.msg={err:true,t:e.message};}
    render();
    var d=root.querySelector('#ppDossier');if(d&&d.scrollIntoView)d.scrollIntoView({block:'start',behavior:'smooth'});
  }
  function readNum(id){var el=root.querySelector('#'+id);return el?Number(el.value):0;}
  async function onClick(e){
    var b=e.target.closest('button');if(!b)return;
    if(b.dataset.pick)return pick(b.dataset.pick);
    if(b.dataset.act){
      var parts=b.dataset.act.split('|'),a=parts[0],x=parts[1],st=S.state;
      var label={writeOff:'Write off '+(LABEL[x]||'').toLowerCase(),spoil:'Spoil '+(LABEL[x]||'').toLowerCase(),reroute:'Re-route '+(LABEL[x]||'').toLowerCase(),freeze:'Hold that listing'}[a];
      S.confirm={action:a,x:x,label:label,cost:st.cost[a]};S.msg=null;return render();
    }
    if(b.dataset.cancel){S.confirm=null;return render();}
    if(b.dataset.do&&S.confirm&&!S.busy){
      var c=S.confirm,body={action:c.action,targetId:S.target};
      if(c.action==='freeze')body.listingId=c.x;else if(c.x)body.partType=c.x;
      S.busy=true;S.confirm=null;render();
      try{var d=await api('paddockAct=1',body);S.msg={t:d.detail+' ('+d.pointsLeft+' points left.)'};}catch(err){S.msg={err:true,t:err.message};}
      S.busy=false;
      try{S.state=await api('paddockState=1');S.intel=await api('paddockIntel=1&targetId='+encodeURIComponent(S.target));}catch(err){}
      render();return;
    }
    if(b.dataset.save){
      var cfg={enabled:!!root.querySelector('#ppEnabled').checked,weeklyPoints:readNum('ppWeekly'),immuneHours:readNum('ppImmune'),cost:{writeOff:readNum('ppCostW'),spoil:readNum('ppCostS'),reroute:readNum('ppCostR'),freeze:readNum('ppCostF')},writeOffPct:readNum('ppWoPct'),freezeHours:readNum('ppFreezeH'),spoilTyres:readNum('ppSpT'),spoilFuelL:readNum('ppSpF'),rerouteTyres:readNum('ppRrT'),rerouteFuelL:readNum('ppRrF'),maxHitsPerVictimWeek:readNum('ppMaxHits'),revealChancePct:readNum('ppReveal')};
      try{await api('paddockConfigSave=1',cfg);S.msg={t:'Saved.'};await refreshState();}catch(err){S.msg={err:true,t:err.message};render();}
      return;
    }
    if(b.dataset.log){try{S.log=(await api('paddockLog=1')).log||[];}catch(err){S.msg={err:true,t:err.message};}render();}
  }

  async function boot(){
    if(S.booted||!token())return;
    if(!document.getElementById('careerTabs'))return;
    S.booted=true;
    var st;
    try{st=await api('paddockState=1');}catch(e){S.booted=false;return;}
    if(!st.enabled&&!st.owner)return;
    css();
    if(!ensureTab())return;
    S.state=st;
    try{var v=new URLSearchParams(location.search).get('view');if(v==='paddock')show();}catch(e){}
  }
  window.ifwlPaddock={boot:boot};
  window.addEventListener('ifwl-auth-changed',function(e){if(e&&e.detail&&e.detail.meta)setTimeout(boot,900);});
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(boot,1500);});else setTimeout(boot,1500);
})();
