/* IFWL Career weekly briefings: Rebekah (driver engagement) and Olly (race control).
   Self-contained: injects its own styles and modal. Needs the normal IFWL login
   (window.IFWL_AUTH from the page, or the saved session token) and the rtGate
   endpoints careerWeeklyBrief (GET) and careerBriefSeen (POST).
   - Rebekah: first sign-in of each week (Monday reset, London time). Last 7 days.
   - Olly: separate pop-up, only when parts are worn or there is a good deal.
   - Shown once per driver per week. "Seen" is stamped when the pop-up opens.
   - window.ifwlCareerBrief.replay('rebekah' | 'olly') shows one again, writes nothing. */
(function(){
  'use strict';
  if(window.ifwlCareerBrief) return;
  var FN_FALLBACK='https://europe-west2-ifwl-591d8.cloudfunctions.net/rtGate';
  var SESSION_KEY='IFWL_PATREON_SESSION';
  var IMG='assets/img/career/';
  var PEOPLE={
    rebekah:{name:'Rebekah',role:'Driver engagement',poses:{talk:'rebekah-talk.webp',point:'rebekah-point.webp',arms:'rebekah-arms.webp'}},
    olly:{name:'Olly',role:'Race control',poses:{talk:'olly-talk.webp',point:'olly-point.webp',arms:'olly-arms.webp'}}
  };
  var LABEL={tyre:'Tyres',fuel:'Race fuel',engine:'Engine',suspension:'Suspension',damper:'Dampers',aero:'Aero'};
  var BLOCKERS=['ifwlLoginWall','rulesGateWall','ticketNoticeModal','inboxNoticeModal','licencePointsNoticeModal','ticketOutcomeModal','stintNoticeModal','freeEventModal','ownerClauseModal','seasonChecklistModal','trophyAwardModal','rankChangeModal','racedayInfoModal','ticketGuidanceModal'];
  var started=false, openNow=false, shownThisPage={};

  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]});}
  function money(n){var v=Math.round(Number(n)||0);return (v<0?'-':'')+'£'+Math.abs(v).toLocaleString('en-GB');}
  function signed(n){var v=Math.round(Number(n)||0);return (v<0?'-':'+')+'£'+Math.abs(v).toLocaleString('en-GB');}
  function read(k){try{return localStorage.getItem(k)||sessionStorage.getItem(k)||''}catch(e){return ''}}
  function store(k,v){try{localStorage.setItem(k,v)}catch(e){}}
  function token(){try{if(window.IFWL_AUTH&&window.IFWL_AUTH.sessionToken)return window.IFWL_AUTH.sessionToken()||''}catch(e){} return read(SESSION_KEY);}
  function fn(){return (window.IFWL_AUTH&&window.IFWL_AUTH.FUNCTION)||FN_FALLBACK;}
  function uid(){var m=window.IFWL_META||{};return String(m.userId||m.discordId||m.discord_id||m.id||'');}
  function weekKey(){ /* Monday of the current Europe/London week, same rule as the server */
    var parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',weekday:'short'}).formatToParts(new Date());
    var g=function(t){var p=parts.filter(function(x){return x.type===t})[0];return p?p.value:''};
    var dow={Mon:0,Tue:1,Wed:2,Thu:3,Fri:4,Sat:5,Sun:6}[g('weekday')]||0;
    var d=new Date(Date.UTC(+g('year'),+g('month')-1,+g('day')));d.setUTCDate(d.getUTCDate()-dow);
    return d.toISOString().slice(0,10);
  }
  function localKey(){return 'ifwl_brief_'+uid();}
  function localSeen(){try{return JSON.parse(read(localKey())||'{}')||{}}catch(e){return {}}}
  function markLocal(who,wk){var o=localSeen();o[who]=wk;store(localKey(),JSON.stringify(o));}
  function greeting(){var h=new Date().getHours();return h<12?'Morning':h<18?'Afternoon':'Evening';}
  function firstName(n){return String(n||'').trim().split(/\s+/)[0]||'driver';}

  async function api(path,opts){
    var r=await fetch(fn()+'?'+path+'&token='+encodeURIComponent(token()),Object.assign({cache:'no-store'},opts||{}));
    var d=await r.json().catch(function(){return {}});
    if(!r.ok) throw new Error(d&&d.error||'failed');
    return d;
  }

  /* ---------- styles ---------- */
  function css(){
    if(document.getElementById('cbStyle')) return;
    var s=document.createElement('style');s.id='cbStyle';
    s.textContent=
'#cbModal{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(5,8,12,.72);font-family:Inter,system-ui,sans-serif}'+
'#cbModal[hidden]{display:none}'+
'#cbModal .cb-card{width:min(560px,100%);max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);overflow:auto;background:#12171e;color:#e8edf2;border:1px solid #27313d;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.55)}'+
'#cbModal .cb-head{display:flex;gap:14px;align-items:flex-end;padding:16px 16px 0;background:linear-gradient(180deg,#1a222c,#12171e);border-radius:16px 16px 0 0;position:relative}'+
'#cbModal .cb-pic{width:128px;height:128px;flex:0 0 128px;border-radius:12px 12px 0 0;object-fit:cover;object-position:center top;background:#0b0f14;display:block}'+
'#cbModal .cb-who{padding:0 28px 14px 0;min-width:0}'+
'#cbModal .cb-name{font:800 22px/1.1 Rajdhani,Inter,sans-serif;letter-spacing:.02em;margin:0}'+
'#cbModal .cb-role{font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--cb-accent,#2fc9b3);margin-top:4px;font-weight:700}'+
'#cbModal.cb-olly{--cb-accent:#ff6b5e}'+
'#cbModal .cb-x{position:absolute;top:8px;right:8px;width:44px;height:44px;border:0;border-radius:10px;background:transparent;color:#9fb0c0;font-size:26px;line-height:1;cursor:pointer}'+
'#cbModal .cb-x:hover,#cbModal .cb-x:focus-visible{background:#222c37;color:#fff;outline:none}'+
'#cbModal .cb-body{padding:16px}'+
'#cbModal .cb-say{margin:0 0 14px;font-size:15px;line-height:1.5;color:#dbe4ec}'+
'#cbModal .cb-tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px}'+
'#cbModal .cb-tile{background:#0b0f14;border:1px solid #232d38;border-radius:10px;padding:10px 12px}'+
'#cbModal .cb-tile span{display:block;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:#8a9bab}'+
'#cbModal .cb-tile strong{display:block;font-size:20px;margin-top:2px}'+
'#cbModal .pos{color:#2fc9b3}#cbModal .neg{color:#ff6b5e}'+
'#cbModal h4{margin:16px 0 6px;font:700 12px/1 Inter,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#8a9bab}'+
'#cbModal .cb-rows{margin:0;padding:0;list-style:none}'+
'#cbModal .cb-rows li{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid #1e2731;font-size:14px}'+
'#cbModal .cb-rows li:last-child{border-bottom:0}'+
'#cbModal .cb-rows li em{font-style:normal;color:#8a9bab}'+
'#cbModal .cb-warn{margin:0;padding:0;list-style:none}'+
'#cbModal .cb-warn li{padding:9px 12px;margin-bottom:6px;border-left:3px solid #ff6b5e;background:#1a1416;border-radius:0 8px 8px 0;font-size:14px;line-height:1.45}'+
'#cbModal .cb-deal{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:9px 12px;margin-bottom:6px;background:#0b0f14;border:1px solid #232d38;border-radius:10px;font-size:14px}'+
'#cbModal .cb-deal b{color:#2fc9b3;white-space:nowrap}'+
'#cbModal .cb-note{font-size:13px;color:#8a9bab;margin:6px 0 0}'+
'#cbModal .cb-btns{display:flex;gap:8px;margin:16px -16px -16px;padding:12px 16px 16px;flex-wrap:wrap;position:sticky;bottom:0;background:linear-gradient(180deg,rgba(18,23,30,0),#12171e 28%)}'+
'#cbModal details{margin-top:4px}#cbModal summary{cursor:pointer;list-style:none;margin:16px 0 6px;font:700 12px/1 Inter,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#8a9bab;min-height:28px;display:flex;align-items:center;justify-content:space-between}#cbModal summary::-webkit-details-marker{display:none}#cbModal summary:after{content:"+";font-size:18px}#cbModal details[open] summary:after{content:"\\2212"}#cbModal summary:focus-visible{outline:2px solid #fff;outline-offset:2px}'+
'#cbModal .cb-btn{flex:1 1 140px;min-height:44px;border-radius:10px;border:1px solid #2d3946;background:#1a222c;color:#e8edf2;font:700 14px Inter,sans-serif;cursor:pointer;padding:0 14px}'+
'#cbModal .cb-btn.pri{background:var(--cb-accent,#2fc9b3);border-color:transparent;color:#06100e}'+
'#cbModal .cb-btn:focus-visible{outline:2px solid #fff;outline-offset:2px}'+
'.cb-replay{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0;font-size:13px;color:#6b7c8c}'+
'.cb-replay button{min-height:36px;padding:0 12px;border-radius:8px;border:1px solid #c8d1da;background:#fff;color:#223;font:600 13px Inter,sans-serif;cursor:pointer}'+
'@media (max-width:520px){#cbModal{align-items:flex-end;padding:0}#cbModal .cb-card{width:100%;max-height:92vh;max-height:92dvh;border-radius:16px 16px 0 0}#cbModal .cb-pic{width:104px;height:104px;flex-basis:104px}#cbModal .cb-name{font-size:20px}}';
    document.head.appendChild(s);
  }

  /* ---------- deals text ---------- */
  function dealText(d){
    var l=LABEL[d.partType]||d.partType;
    if(d.partType==='tyre') return d.qty+' '+l.toLowerCase()+' at '+money(d.price)+' each';
    if(d.partType==='fuel') return Math.round(d.qty)+' L of '+l.toLowerCase()+' at £'+Number(d.price).toFixed(2)+' a litre';
    return (d.tier>1?'Level '+d.tier+' ':'')+l.toLowerCase()+', '+d.conditionPct+'% life, '+money(d.price)+(d.qty>1?' ('+d.qty+' available)':'');
  }
  function dealsHtml(list){
    return list.map(function(d){return '<div class="cb-deal"><span>'+esc(dealText(d))+'</span><b>'+d.discountPct+'% under shop</b></div>';}).join('');
  }

  /* ---------- weekly challenge (inside Rebekah's pop-up) ---------- */
  var TIERS={1:{n:'Easy',c:'#2fc9b3'},2:{n:'Medium',c:'#f2b84b'},3:{n:'Hard',c:'#ff6b5e'}};
  function chNum(c,v){if(c.money)return money(v);return (c.dec?(Math.round(v*10)/10).toFixed(1).replace(/\.0$/,''):String(Math.round(v)))+(c.unit?' '+c.unit:'');}
  function challengeHtml(d){
    var C=d.challenge;if(!C||!C.enabled||!C.current)return '';
    var c=C.current,L=C.last,h='<div id="cbChal">';
    if(L){
      if(L.done&&!L.paid) h+='<h4>Last week\'s challenge</h4><div class="cb-deal"><span><b>'+esc(L.title)+'</b>: finished. Collect it before Sunday night.</span><button type="button" class="cb-btn pri" style="flex:0 0 auto;min-height:40px" data-cb="claim" data-which="last">Collect '+money(L.reward)+'</button></div>';
      else if(L.done) h+='<h4>Last week\'s challenge</h4><p class="cb-note">'+esc(L.title)+': done and collected.</p>';
      else h+='<h4>Last week\'s challenge</h4><p class="cb-note">'+esc(L.title)+': you got to '+esc(chNum(L,L.progress))+' of '+esc(chNum(L,L.target))+'. Missed it. New one below.</p>';
    }
    h+='<h4>Your challenge this week</h4>'+
      '<div class="cb-tile" style="margin-bottom:6px"><span style="color:'+TIERS[c.tier].c+'">'+TIERS[c.tier].n+' &middot; '+money(c.reward)+' reward</span><strong style="font-size:18px">'+esc(c.title)+'</strong>'+
      '<div style="font-size:14px;color:#cfd9e3;margin:4px 0 8px">'+esc(c.text)+'</div>'+
      '<div style="height:10px;border-radius:99px;background:#12171e;border:1px solid #232d38;overflow:hidden"><i style="display:block;height:100%;width:'+c.pct+'%;background:'+TIERS[c.tier].c+'"></i></div>'+
      '<div style="display:flex;justify-content:space-between;font-size:12px;color:#8a9bab;margin-top:6px"><span>'+esc(chNum(c,c.progress))+' of '+esc(chNum(c,c.target))+'</span><span>'+(c.paid?'Collected':c.done?'Complete':'Ends Sunday night')+'</span></div></div>';
    if(c.done&&!c.paid) h+='<div class="cb-btns" style="position:static;margin:8px 0 0;padding:0;background:none"><button type="button" class="cb-btn pri" data-cb="claim" data-which="current">Collect '+money(c.reward)+'</button></div>';
    if(C.streak&&C.streak.count>0) h+='<p class="cb-note">Streak: '+C.streak.count+' week'+(C.streak.count===1?'':'s')+' in a row.</p>';
    h+='<p class="cb-note cb-chmsg"></p></div>';
    return h;
  }

  /* ---------- Rebekah ---------- */
  function rebekahBody(d,name){
    var R=d.rebekah,intro=R.intro,h='';
    var say=intro
      ? 'Hi '+esc(name)+'. I\'m Rebekah, driver engagement here at IFWL. Every week, the first time you sign in, I\'ll give you a quick look at the last 7 days: what you earned racing, what it cost you, where your balance is, and the best deals in the market. Takes a minute. Here\'s your week.'
      : greeting()+', '+esc(name)+'. Here\'s your last 7 days.';
    h+='<p class="cb-say">'+say+(d.challenge&&d.challenge.enabled&&d.challenge.current?(intro?' I also set you a weekly challenge. Finish it for credits.':' I\'ve got your weekly challenge too.'):'')+'</p>';
    h+=challengeHtml(d);
    h+='<div class="cb-tiles"><div class="cb-tile"><span>Balance</span><strong class="'+(R.balance<0?'neg':'')+'">'+money(R.balance)+'</strong></div>'+
       '<div class="cb-tile"><span>Net, last 7 days</span><strong class="'+(R.weekNet<0?'neg':'pos')+'">'+signed(R.weekNet)+'</strong></div></div>';
    if(R.races>0){
      h+='<h4>Racing</h4><ul class="cb-rows">'+
        '<li><span>Races settled</span><span>'+R.races+(R.bestPosition?' <em>(best P'+R.bestPosition+')</em>':'')+'</span></li>'+
        '<li><span>Prize money</span><span>'+money(R.gross)+'</span></li>'+
        '<li><span>Race costs</span><span>'+money(-R.raceCosts.total)+'</span></li>'+
        '<li><span><em>Entry '+money(R.raceCosts.entry)+', tyres '+money(R.raceCosts.tyres)+', fuel '+money(R.raceCosts.fuel)+', parts '+money(R.raceCosts.parts)+'</em></span><span></span></li>'+
        '<li><span>Net from racing</span><span class="'+(R.raceNet<0?'neg':'pos')+'">'+signed(R.raceNet)+'</span></li></ul>';
      if(R.prevRaces>0){var diff=R.raceNet-R.prevRaceNet;h+='<p class="cb-note">'+(diff===0?'Same as the 7 days before.':'That is '+money(Math.abs(diff))+(diff>0?' better':' worse')+' than the 7 days before.')+'</p>';}
    } else {
      h+='<p class="cb-note">No races settled in the last 7 days.</p>';
    }
    if(R.shopSpend||R.marketSales||R.otherNet){
      h+='<h4>Shop and market</h4><ul class="cb-rows">'+
        (R.shopSpend?'<li><span>Bought</span><span class="neg">'+money(-R.shopSpend)+'</span></li>':'')+
        (R.marketSales?'<li><span>Sold on the market</span><span class="pos">'+money(R.marketSales)+'</span></li>':'')+
        (R.otherNet?'<li><span>Other (sponsors, adjustments)</span><span class="'+(R.otherNet<0?'neg':'pos')+'">'+signed(R.otherNet)+'</span></li>':'')+'</ul>';
    }
    h+='<h4>On offer in the market</h4>';
    if(R.market.deals.length) h+=dealsHtml(R.market.deals);
    else if(R.market.listings>0) h+='<p class="cb-note">Nothing noticeably under shop price this week. '+R.market.listings+' listings are live.</p>';
    else h+='<p class="cb-note">The market is empty right now.</p>';
    return h;
  }

  /* ---------- Olly ---------- */
  function ollyBody(d,name){
    var O=d.olly,S=O.stock,U=O.used,h='';
    var inc=O.incidents||[];
    var weekly=O.weeklyDue!==false||!inc.length;
    var say=inc.length
      ? greeting()+', '+esc(name)+'. Race control. Something happened to your stock. I can\'t say who.'
      : O.intro
      ? 'Olly, race control. I\'ve been round paddocks longer than most of you have been driving. When something on your car is worn, running out, or there is a bargain going, I\'ll tell you here. If everything is fine you won\'t see me. This week:'
      : greeting()+', '+esc(name)+'. Race control. Have a look at this.';
    h+='<p class="cb-say">'+say+'</p>';
    if(inc.length){
      h+='<h4>Incident report</h4><ul class="cb-warn">'+inc.map(function(i){return '<li>'+esc(i.detail)+(i.culprit?' Word in the paddock is that it was <b>'+esc(i.culprit)+'</b>.':'')+'</li>';}).join('')+'</ul>';
    }
    if(!weekly) return h;
    if(O.replace.length){
      h+='<h4>Needs replacing</h4><ul class="cb-warn">'+O.replace.map(function(r){
        var l=LABEL[r.partType]||r.partType;
        if(r.partType==='tyre') return '<li><b>'+l+':</b> '+(r.why==='cash'?'none in stock.':S.tyres+' in stock, a race takes '+r.need+'.')+' Without them it costs about '+money(r.cashCost)+' cash next race.</li>';
        if(r.partType==='fuel') return '<li><b>'+l+':</b> '+(r.why==='cash'?'none in stock.':S.fuel+' L in stock, a race takes '+Math.round(r.need)+' L.')+' Without it it costs about '+money(r.cashCost)+' cash next race.</li>';
        if(r.why==='low') return '<li><b>'+l+':</b> one race left in stock (worst unit '+r.lowestPct+'%). After that it is '+money(r.cashCost)+' cash.</li>';
        return '<li><b>'+l+':</b> none in stock. Each race costs you '+money(r.cashCost)+' cash for it.</li>';
      }).join('')+'</ul>';
    }
    var used=[];
    if(U.tyresBought||U.tyresFromStock) used.push('<li><span>Tyres</span><span>'+U.tyresFromStock+' from stock, '+U.tyresBought+' bought'+(U.tyreSpend?' <em>('+money(U.tyreSpend)+')</em>':'')+'</span></li>');
    if(U.fuelBought||U.fuelFromStock) used.push('<li><span>Race fuel</span><span>'+U.fuelFromStock+' L stock, '+U.fuelBought+' L bought'+(U.fuelSpend?' <em>('+money(U.fuelSpend)+')</em>':'')+'</span></li>');
    ['engine','suspension','damper','aero'].forEach(function(t){
      var a=U.partsFromStock[t]||0,c=U.partsCash[t]||0;
      if(a||c) used.push('<li><span>'+LABEL[t]+'</span><span>'+(a?a+' race'+(a>1?'s':'')+' from stock':'')+(a&&c?', ':'')+(c?'paid '+money(c)+' cash':'')+'</span></li>');
    });
    
    var stock=['<li><span>Tyres</span><span>'+S.tyres+' <em>('+S.tyreRaces+' race'+(S.tyreRaces===1?'':'s')+')</em></span></li>','<li><span>Race fuel</span><span>'+S.fuel+' L <em>('+S.fuelRaces+' race'+(S.fuelRaces===1?'':'s')+')</em></span></li>'];
    S.parts.forEach(function(p){if(p.count>0) stock.push('<li><span>'+LABEL[p.partType]+'</span><span>'+p.count+' unit'+(p.count>1?'s':'')+', worst '+p.lowestPct+'% <em>('+p.racesLeft+' race'+(p.racesLeft===1?'':'s')+')</em></span></li>');});
    h+='<h4>Best deals for you</h4>';
    h+=O.deals.length?dealsHtml(O.deals):'<p class="cb-note">Nothing worth your money on the market this week.</p>';
    h+='<details><summary>What you have in stock</summary><ul class="cb-rows">'+stock.join('')+'</ul></details>';
    if(used.length) h+='<details><summary>Used in the last 7 days</summary><ul class="cb-rows">'+used.join('')+'</ul></details>';
    return h;
  }

  /* ---------- modal ---------- */
  var lastFocus=null;
  function close(){
    var m=document.getElementById('cbModal');if(m)m.remove();
    document.body.style.overflow=document.body.dataset.cbOv||'';delete document.body.dataset.cbOv;
    document.removeEventListener('keydown',onKey,true);
    openNow=false;
    try{if(lastFocus&&lastFocus.focus)lastFocus.focus()}catch(e){}
    var next=close.next;close.next=null;if(next)setTimeout(next,350);
  }
  function onKey(e){
    if(e.key==='Escape'){e.preventDefault();close();return;}
    if(e.key!=='Tab')return;
    var m=document.getElementById('cbModal');if(!m)return;
    var f=[].slice.call(m.querySelectorAll('button,a[href]')).filter(function(x){return !x.disabled});
    if(!f.length)return;var first=f[0],last=f[f.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
  function openMarket(){
    var tab=document.querySelector('#careerTabs .team-tab[data-career-view="marketplace"]');
    if(tab){tab.click();var p=document.getElementById('careerTabs');if(p&&p.scrollIntoView)p.scrollIntoView({block:'start'});}
    else location.href='career.html?view=marketplace';
  }
  function show(who,d,opts){
    opts=opts||{};
    css();
    var P=PEOPLE[who],name=firstName(d.driverName||(window.IFWL_META&&(window.IFWL_META.nick||window.IFWL_META.globalName||window.IFWL_META.username)));
    var pose='talk',body;
    if(who==='rebekah'){body=rebekahBody(d,name);if(d.rebekah.races===0)pose='arms';else if(d.rebekah.market.deals.length)pose='point';}
    else{body=ollyBody(d,name);pose=(d.olly.replace.length||(d.olly.incidents&&d.olly.incidents.length))?'point':'talk';}
    var old=document.getElementById('cbModal');if(old)old.remove();
    var m=document.createElement('div');m.id='cbModal';m.className='cb-'+who;m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');m.setAttribute('aria-labelledby','cbName');
    m.innerHTML='<div class="cb-card"><div class="cb-head"><img class="cb-pic" src="'+IMG+P.poses[pose]+'" alt="" width="128" height="128"><div class="cb-who"><h3 class="cb-name" id="cbName">'+P.name+'</h3><div class="cb-role">'+P.role+'</div></div><button type="button" class="cb-x" aria-label="Close">×</button></div>'+
      '<div class="cb-body">'+body+'<div class="cb-btns">'+(who==='rebekah'||(d.olly&&d.olly.deals.length&&d.olly.weeklyDue!==false)?'<button type="button" class="cb-btn" data-cb="market">Open the Marketplace</button>':'')+'<button type="button" class="cb-btn pri" data-cb="ok">'+(who==='rebekah'?'Thanks, Rebekah':'Understood')+'</button></div></div></div>';
    document.body.appendChild(m);
    lastFocus=document.activeElement;
    document.body.dataset.cbOv=document.body.style.overflow||'';document.body.style.overflow='hidden';
    m.querySelector('.cb-x').addEventListener('click',close);
    m.querySelector('[data-cb="ok"]').addEventListener('click',close);
    var mk=m.querySelector('[data-cb="market"]');if(mk)mk.addEventListener('click',function(){close.next=null;close();openMarket();});
    m.addEventListener('click',async function(e){
      var b=e.target.closest('[data-cb="claim"]');if(!b||b.disabled)return;
      b.disabled=true;var msg=m.querySelector('.cb-chmsg');
      try{
        var r=await api('careerChallengeClaim=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({which:b.dataset.which})});
        var C=d.challenge,t=b.dataset.which==='last'?C.last:C.current;if(t){t.paid=true;t.paidAmount=r.total;}
        var box=m.querySelector('#cbChal');if(box){var tmp=document.createElement('div');tmp.innerHTML=challengeHtml(d);box.replaceWith(tmp.firstChild);}
        var mm=m.querySelector('.cb-chmsg');if(mm){mm.className='cb-note cb-chmsg pos';mm.textContent=(r.already?'Already collected.':'Collected '+money(r.total)+(r.bonus?' (including '+money(r.bonus)+' streak bonus)':'')+'. It is in your balance.');}
        try{if(window.ifwlCareerHome)window.ifwlCareerHome.refresh();}catch(x){}
      }catch(err){b.disabled=false;if(msg){msg.className='cb-note cb-chmsg neg';msg.textContent=err.message||'Could not collect that right now.';}}
    });
    document.addEventListener('keydown',onKey,true);
    openNow=true;
    var card=m.querySelector('.cb-card');card.setAttribute('tabindex','-1');card.style.outline='none';card.scrollTop=0;try{card.focus({preventScroll:true})}catch(e){card.focus()}
  }

  function popupBlocked(){
    if(document.body.classList.contains('login-wall-open'))return true;
    for(var i=0;i<BLOCKERS.length;i++){var e=document.getElementById(BLOCKERS[i]);if(e&&!e.classList.contains('hidden')&&getComputedStyle(e).display!=='none')return true;}
    return !!document.querySelector('.kit-modal')||openNow;
  }
  function whenClear(fn,maxMs){
    var t0=Date.now(),calm=0;
    (function tick(){
      if(popupBlocked()){calm=0;if(Date.now()-t0<maxMs)return setTimeout(tick,1000);return;}
      if(++calm>=2)return fn();
      setTimeout(tick,600);
    })();
  }

  async function stamp(who,wk){
    try{
      await api('careerBriefSeen=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({who:who,weekKey:wk})});
      if(who!=='olly-incidents')markLocal(who,wk);
    }catch(e){}
  }

  async function run(){
    if(started)return;
    if(!token())return;
    started=true;
    var wk=weekKey(),ls=localSeen();
    var chk=Number(read('ifwl_brief_chk_'+uid())||0);
    if(chk&&Date.now()-chk<30*60*1000)return;
    // Career master switch: the page loads it a moment after login.
    for(var i=0;i<16&&typeof window.IFWL_CAREER_SYSTEM_OPEN==='undefined'&&document.getElementById('seasonProgressionPanel');i++) await new Promise(function(r){setTimeout(r,500)});
    if(window.IFWL_CAREER_SYSTEM_OPEN===false)return;
    var d;
    try{d=await api('careerWeeklyBrief=1');}catch(e){started=false;return;}
    if(!d||!d.ok)return;
    store('ifwl_brief_chk_'+uid(),String(Date.now()));
    var wkS=d.weekKey||wk;
    if(!d.rebekah.due) markLocal('rebekah',wkS);
    var queue=[];
    if(d.rebekah.due&&!shownThisPage.rebekah)queue.push('rebekah');
    if(d.olly.due&&!shownThisPage.olly)queue.push('olly');
    if(!queue.length)return;
    whenClear(function(){
      (function next(){
        var who=queue.shift();if(!who)return;
        shownThisPage[who]=true;
        close.next=queue.length?next:null;
        show(who,d);
        if(who==='olly'){
          if(d.olly.incidents&&d.olly.incidents.length)stamp('olly-incidents',wkS);
          if(d.olly.weeklyDue!==false)stamp('olly',wkS);
        } else stamp(who,wkS);
      })();
    },180000);
  }

  async function replay(who){
    if(who!=='rebekah'&&who!=='olly')return;
    if(!token())return;
    try{
      var d=await api('careerWeeklyBrief=1&replay='+who);
      if(d&&d.ok&&d[who]&&d[who].due){close.next=null;show(who,d);}
    }catch(e){}
  }

  function addReplay(){
    var tabs=document.getElementById('careerTabs');
    if(!tabs||document.getElementById('cbReplay'))return;
    css();
    var d=document.createElement('div');d.id='cbReplay';d.className='cb-replay';
    d.innerHTML='<span>Weekly briefings:</span><button type="button" data-w="rebekah">Rebekah</button><button type="button" data-w="olly">Olly</button>';
    d.addEventListener('click',function(e){var b=e.target.closest('button[data-w]');if(b)replay(b.dataset.w);});
    tabs.parentNode.insertBefore(d,tabs);
  }

  function loadPaddock(){
    if(!document.getElementById('careerTabs')||document.getElementById('ppScript'))return;
    var sc=document.createElement('script');sc.id='ppScript';sc.src='assets/js/36-paddock-politics.js?v=d7c3e45c';sc.async=true;document.head.appendChild(sc);
  }
  function loadHome(){
    if(!document.getElementById('careerTabs')||document.getElementById('chScript'))return;
    var sc=document.createElement('script');sc.id='chScript';sc.src='assets/js/37-career-home.js?v=e579bd3b';sc.async=true;document.head.appendChild(sc);
  }
  function boot(){
    addReplay();loadPaddock();loadHome();
    if(window.IFWL_META||token())setTimeout(run,1200);
  }
  window.addEventListener('ifwl-auth-changed',function(e){if(e&&e.detail&&e.detail.meta){setTimeout(run,1200);}});
  window.ifwlCareerBrief={replay:replay,run:run};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
