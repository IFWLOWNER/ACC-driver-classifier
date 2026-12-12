/* IFWL Career home: Weekly Challenge, next-race cost and a "start here" guide.
   Self-contained (own CSS). Loaded by 35-career-brief.js on the Career page.
   Needs rtGate: careerHome (GET), careerChallengeClaim (POST), careerChallengeConfigSave (POST, Owner).
   - Weekly Challenge: one a week from a pool of 50, Rebekah checks in on it. Credits only.
   - Next race: what the next race costs you today, from your own stock and prices.
   - Start here: shown until dismissed to drivers with no races this season; "How it works" reopens it.
   window.ifwlCareerHome.refresh() reloads the card. */
(function(){
  'use strict';
  if(window.ifwlCareerHome) return;
  var FN_FALLBACK='https://europe-west2-ifwl-591d8.cloudfunctions.net/rtGate';
  var SESSION_KEY='IFWL_PATREON_SESSION';
  var IMG='assets/img/career/';
  var TIER={1:{n:'Easy',c:'#2fc9b3'},2:{n:'Medium',c:'#f2b84b'},3:{n:'Hard',c:'#ff6b5e'}};
  var LABEL={engine:'Engine',suspension:'Suspension',damper:'Dampers',aero:'Aero'};
  var S={d:null,busy:false,ownerOpen:false,guide:null,msg:''};
  var started=false;

  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]});}
  function money(n){var v=Math.round(Number(n)||0);return (v<0?'-':'')+'£'+Math.abs(v).toLocaleString('en-GB');}
  function read(k){try{return localStorage.getItem(k)||sessionStorage.getItem(k)||''}catch(e){return ''}}
  function store(k,v){try{localStorage.setItem(k,v)}catch(e){}}
  function token(){try{if(window.IFWL_AUTH&&window.IFWL_AUTH.sessionToken)return window.IFWL_AUTH.sessionToken()||''}catch(e){} return read(SESSION_KEY);}
  function fn(){return (window.IFWL_AUTH&&window.IFWL_AUTH.FUNCTION)||FN_FALLBACK;}
  function uid(){var m=window.IFWL_META||{};return String(m.userId||m.discordId||m.discord_id||m.id||'');}
  function firstName(n){return String(n||'').trim().split(/\s+/)[0]||'driver';}
  function cacheKey(){return 'ifwl_home_'+uid();}

  async function api(path,opts){
    var r=await fetch(fn()+'?'+path+'&token='+encodeURIComponent(token()),Object.assign({cache:'no-store'},opts||{}));
    var d=await r.json().catch(function(){return {}});
    if(!r.ok){var e=new Error(d&&d.error||'failed');e.status=r.status;throw e;}
    return d;
  }
  function post(path,body){return api(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})});}

  /* ---------- formatting ---------- */
  function num(c,v){
    if(c.money) return money(v);
    var s=c.dec?(Math.round(v*10)/10).toFixed(1).replace(/\.0$/,''):String(Math.round(v));
    return s;
  }
  function withUnit(c,v){return num(c,v)+(c.unit&&!c.money?' '+c.unit:'');}
  function left(ms){
    var t=Math.max(0,ms-Date.now()),d=Math.floor(t/86400000),h=Math.floor((t%86400000)/3600000),m=Math.floor((t%3600000)/60000);
    if(d>0) return d+' day'+(d===1?'':'s')+(h?' '+h+' h':'');
    if(h>0) return h+' h '+m+' min';
    return m+' min';
  }
  function rebekahLine(c,endsAtMs,name){
    var remaining=Math.max(0,c.target-c.progress),rem=c.money?money(remaining):num(c,remaining)+(c.unit?' '+c.unit:'');
    var lastDay=endsAtMs-Date.now()<86400000;
    var v=(c.id.length+c.weekKey.length)%2;
    if(c.paid) return v?'Collected. Nice work, '+name+'. Your next one lands on Monday.':'That\'s banked, '+name+'. See you Monday for the next one.';
    if(c.done) return v?'You\'ve done it. Hit Collect before you forget.':'Finished. Your credits are waiting, '+name+'.';
    if(c.progress<=0) return lastDay?'Last day and nothing yet. '+rem+' to go. Still possible.':(v?'New week, new challenge. Have a look at this one.':'Fresh week, '+name+'. Here\'s what I\'ve got for you.');
    if(lastDay) return 'Last day. '+rem+' to go. You can still do this.';
    if(c.pct>=50) return v?'Over halfway. Don\'t let it slip. '+rem+' to go.':'Good progress. Just '+rem+' left.';
    return v?'You\'ve made a start. '+rem+' still to go.':'Off the mark. '+rem+' to go, '+name+'.';
  }

  /* ---------- styles ---------- */
  function css(){
    if(document.getElementById('chhStyle')) return;
    var s=document.createElement('style');s.id='chhStyle';
    s.textContent=
'#chHome{margin:6px 0 14px;font-family:Inter,system-ui,sans-serif;color:#e8edf2}'+
'#chHome .chh-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:14px;align-items:start}'+
'#chHome .chh-grid.one{grid-template-columns:minmax(0,1fr)}'+
'#chHome .chh-card{background:#12171e;border:1px solid #27313d;border-radius:16px;padding:16px;box-shadow:0 6px 24px rgba(10,16,24,.18)}'+
'#chHome .chh-wide{margin-bottom:14px}'+
'#chHome .chh-kicker{display:flex;justify-content:space-between;align-items:center;gap:10px;font:700 12px/1 Inter,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#8a9bab;margin:0 0 12px}'+
'#chHome .chh-tier{display:inline-block;padding:4px 9px;border-radius:999px;font:800 11px/1 Inter,sans-serif;letter-spacing:.08em;color:#06100e;text-transform:uppercase}'+
'#chHome .chh-who{display:flex;gap:12px;align-items:center;margin:0 0 12px}'+
'#chHome .chh-pic{width:56px;height:56px;border-radius:50%;object-fit:cover;object-position:center 12%;background:#0b0f14;border:2px solid #2fc9b3;flex:0 0 56px}'+
'#chHome .chh-say{margin:0;font-size:14px;line-height:1.45;color:#cfd9e3}'+
'#chHome .chh-title{margin:0 0 4px;font:800 24px/1.1 Rajdhani,Inter,sans-serif;letter-spacing:.02em}'+
'#chHome .chh-text{margin:0 0 12px;font-size:15px;line-height:1.45;color:#dbe4ec}'+
'#chHome .chh-bar{height:12px;border-radius:999px;background:#0b0f14;border:1px solid #232d38;overflow:hidden}'+
'#chHome .chh-bar i{display:block;height:100%;border-radius:999px;background:var(--chh-c,#2fc9b3);transition:width .6s ease}'+
'#chHome .chh-prog{display:flex;justify-content:space-between;gap:10px;margin:7px 0 0;font-size:13px;color:#9fb0c0}'+
'#chHome .chh-prog b{color:#e8edf2}'+
'#chHome .chh-reward{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:14px;padding:12px;background:#0b0f14;border:1px solid #232d38;border-radius:12px}'+
'#chHome .chh-reward strong{font:800 24px/1 Rajdhani,Inter,sans-serif;color:#2fc9b3}'+
'#chHome .chh-reward span{display:block;margin-bottom:4px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#8a9bab}'+
'#chHome .chh-reward small{display:block;margin-top:3px;font-size:12px;color:#8a9bab;text-transform:none;letter-spacing:0}'+
'#chHome .chh-btn{min-height:44px;padding:0 16px;border-radius:10px;border:1px solid #2d3946;background:#1a222c;color:#e8edf2;font:700 14px Inter,sans-serif;cursor:pointer}'+
'#chHome .chh-btn.pri{background:#2fc9b3;border-color:transparent;color:#06100e}'+
'#chHome .chh-btn:disabled{opacity:.55;cursor:default}'+
'#chHome .chh-btn:focus-visible,#chHome summary:focus-visible,#chHome a:focus-visible{outline:2px solid #fff;outline-offset:2px}'+
'#chHome .chh-btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}'+
'#chHome .chh-btns .chh-btn{flex:1 1 150px}'+
'#chHome .chh-last{margin-top:14px;padding:10px 12px;border-left:3px solid #f2b84b;background:#171b20;border-radius:0 10px 10px 0;font-size:14px;line-height:1.45}'+
'#chHome .chh-last.ok{border-color:#2fc9b3}'+
'#chHome .chh-last.miss{border-color:#3a4654;color:#9fb0c0}'+
'#chHome .chh-last .chh-btn{margin-top:8px;min-height:40px}'+
'#chHome .chh-rows{margin:0;padding:0;list-style:none}'+
'#chHome .chh-rows li{display:flex;justify-content:space-between;gap:12px;padding:8px 0;border-bottom:1px solid #1e2731;font-size:14px}'+
'#chHome .chh-rows li:last-child{border-bottom:0}'+
'#chHome .chh-rows em{font-style:normal;color:#8a9bab}'+
'#chHome .pos{color:#2fc9b3}#chHome .neg{color:#ff6b5e}'+
'#chHome .chh-big{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin:0 0 6px}'+
'#chHome .chh-big strong{font:800 30px/1 Rajdhani,Inter,sans-serif}'+
'#chHome .chh-note{margin:10px 0 0;font-size:13px;line-height:1.45;color:#9fb0c0}'+
'#chHome .chh-flag{margin:12px 0 0;padding:10px 12px;border-radius:10px;font-size:14px;line-height:1.45;background:#1a1416;border-left:3px solid #ff6b5e}'+
'#chHome .chh-flag.good{background:#101b19;border-color:#2fc9b3}'+
'#chHome .chh-steps{margin:0;padding:0;list-style:none;counter-reset:s;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}'+
'#chHome .chh-steps li{counter-increment:s;position:relative;padding:12px 12px 12px 46px;background:#0b0f14;border:1px solid #232d38;border-radius:12px;font-size:14px;line-height:1.45;color:#dbe4ec}'+
'#chHome .chh-steps li:before{content:counter(s);position:absolute;left:12px;top:12px;width:24px;height:24px;border-radius:50%;background:#2fc9b3;color:#06100e;font:800 13px/24px Inter,sans-serif;text-align:center}'+
'#chHome .chh-steps b{color:#fff}'+
'#chHome details{margin-top:12px}#chHome summary{cursor:pointer;list-style:none;min-height:32px;display:flex;align-items:center;font:700 12px/1 Inter,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#8a9bab}'+
'#chHome summary::-webkit-details-marker{display:none}'+
'#chHome .chh-field{display:grid;grid-template-columns:1fr 130px;gap:8px;align-items:center;margin:8px 0;font-size:14px}'+
'#chHome .chh-field input[type=number]{min-height:40px;border-radius:8px;border:1px solid #2d3946;background:#0b0f14;color:#e8edf2;padding:0 10px;font:600 14px Inter,sans-serif;width:100%;box-sizing:border-box}'+
'#chHome .chh-pool{margin:8px 0 0;padding:0;list-style:none;max-height:300px;overflow:auto;font-size:13px}'+
'#chHome .chh-pool li{padding:6px 0;border-bottom:1px solid #1e2731}'+
'#chHome .chh-pool i{font-style:normal;font-weight:800;font-size:11px;margin-right:6px}'+
'#chHome .chh-err{margin:10px 0 0;font-size:13px;color:#ff9f95}'+
'@media (max-width:820px){#chHome .chh-grid{grid-template-columns:minmax(0,1fr)}#chHome .chh-steps{grid-template-columns:minmax(0,1fr)}}'+
'@media (max-width:520px){#chHome .chh-card{padding:14px;border-radius:14px}#chHome .chh-title{font-size:22px}}';
    document.head.appendChild(s);
  }

  /* ---------- cards ---------- */
  function challengeCard(d){
    var C=d.challenge,name=firstName(d.driverName||(window.IFWL_META&&(window.IFWL_META.nick||window.IFWL_META.globalName)));
    if(!C||!C.enabled){
      if(!d.owner) return '';
      return '<div class="chh-card"><div class="chh-kicker"><span>Weekly Challenge</span><span class="chh-tier" style="background:#8a9bab">Off</span></div>'+
        '<p class="chh-text">Weekly challenges are switched off, so drivers cannot see them. Only you can see this card. Open the settings below to switch them on.</p>'+ownerBox(d)+'</div>';
    }
    var c=C.current,h='<div class="chh-card" style="--chh-c:'+(c?TIER[c.tier].c:'#2fc9b3')+'">';
    if(!c) return '';
    h+='<div class="chh-kicker"><span>Weekly Challenge</span><span><span class="chh-tier" style="background:'+TIER[c.tier].c+'">'+TIER[c.tier].n+'</span></span></div>';
    h+='<div class="chh-who"><img class="chh-pic" src="'+IMG+(c.done?'rebekah-point.webp':'rebekah-talk.webp')+'" alt="" width="56" height="56"><p class="chh-say"><b>Rebekah:</b> '+esc(rebekahLine(c,C.endsAtMs,name))+'</p></div>';
    h+='<h3 class="chh-title">'+esc(c.title)+'</h3><p class="chh-text">'+esc(c.text)+'</p>';
    h+='<div class="chh-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+c.pct+'" aria-label="Challenge progress"><i style="width:'+c.pct+'%"></i></div>';
    h+='<div class="chh-prog"><span><b>'+esc(withUnit(c,c.progress))+'</b> of '+esc(withUnit(c,c.target))+'</span><span>'+(c.paid?'Collected':c.done?'Complete':'Ends in '+esc(left(C.endsAtMs)))+'</span></div>';
    var bonus=C.streak&&C.streak.bonusPer?C.streak.bonusPer*Math.min(C.streak.cap,C.streak.count):0;
    h+='<div class="chh-reward"><div><span>Reward</span><strong>'+money(c.paid?c.paidAmount||c.reward:c.reward)+'</strong>'+
       (!c.paid&&bonus>0?'<small>plus '+money(bonus)+' streak bonus (week '+(C.streak.count+1)+' in a row)</small>':c.paid?'':(C.streak&&C.streak.bonusPer?'<small>Collect every week to build a streak bonus</small>':''))+'</div>'+
       (c.done&&!c.paid?'<button type="button" class="chh-btn pri" data-chh="claim" data-which="current"'+(S.busy?' disabled':'')+'>Collect</button>':'')+'</div>';
    var L=C.last;
    if(L){
      if(L.done&&!L.paid) h+='<div class="chh-last ok">Last week\'s challenge, <b>'+esc(L.title)+'</b>, is finished and not collected yet. You have until Sunday night.<br><button type="button" class="chh-btn pri" data-chh="claim" data-which="last"'+(S.busy?' disabled':'')+'>Collect '+money(L.reward)+'</button><span class="chh-note" style="margin-left:8px">plus any streak bonus</span></div>';
      else if(L.done&&L.paid) h+='<div class="chh-last ok">Last week: <b>'+esc(L.title)+'</b>. Done and collected.</div>';
      else h+='<div class="chh-last miss">Last week: <b>'+esc(L.title)+'</b>. You got to '+esc(withUnit(L,L.progress))+' of '+esc(withUnit(L,L.target))+'. Missed it, new one this week.</div>';
    }
    if(C.streak&&C.streak.count>0) h+='<p class="chh-note">Streak: '+C.streak.count+' week'+(C.streak.count===1?'':'s')+' in a row.</p>';
    if(S.msg) h+='<p class="chh-note pos">'+esc(S.msg)+'</p>';
    if(S.err) h+='<p class="chh-err">'+esc(S.err)+'</p>';
    if(d.owner) h+=ownerBox(d);
    return h+'</div>';
  }

  function ownerBox(d){
    var c=d.config||{rewards:{}},pool=d.pool||[];
    var h='<details id="chOwner"'+(S.ownerOpen?' open':'')+'><summary>Owner settings</summary>'+
      '<label class="chh-field"><span>Weekly challenges switched on</span><input type="checkbox" id="chhOn"'+(c.enabled?' checked':'')+'></label>'+
      '<label class="chh-field"><span>Easy reward (credits)</span><input type="number" min="0" id="chhR1" value="'+(c.rewards[1]||0)+'"></label>'+
      '<label class="chh-field"><span>Medium reward</span><input type="number" min="0" id="chhR2" value="'+(c.rewards[2]||0)+'"></label>'+
      '<label class="chh-field"><span>Hard reward</span><input type="number" min="0" id="chhR3" value="'+(c.rewards[3]||0)+'"></label>'+
      '<label class="chh-field"><span>Streak bonus per week in a row</span><input type="number" min="0" id="chhSB" value="'+(c.streakBonus||0)+'"></label>'+
      '<label class="chh-field"><span>Streak counts up to (weeks)</span><input type="number" min="0" max="20" id="chhSC" value="'+(c.streakCap||0)+'"></label>'+
      '<div class="chh-btns"><button type="button" class="chh-btn pri" data-chh="save">Save settings</button></div>'+
      '<p class="chh-note">Each driver gets one challenge a week from the pool below, never repeating one this season until all have been used. Rewards are credits only. Takes effect straight away.</p>'+
      '<details><summary>All '+pool.length+' challenges</summary><ul class="chh-pool">'+pool.map(function(p){return '<li><i style="color:'+TIER[p.tier].c+'">'+TIER[p.tier].n.toUpperCase()+'</i><b>'+esc(p.title)+'</b>: '+esc(p.text)+' <em>('+money(p.reward)+')</em></li>';}).join('')+'</ul></details>'+
      '</details>';
    return h;
  }

  function raceCard(d){
    var N=d.nextRace,h='<div class="chh-card"><div class="chh-kicker"><span>Next race</span><span>Estimate</span></div>';
    h+='<div class="chh-big"><div><div class="chh-note" style="margin:0">It will cost you about</div><strong>'+money(N.total)+'</strong></div><div style="text-align:right"><div class="chh-note" style="margin:0">Your balance</div><strong class="'+(N.canAfford?'':'neg')+'">'+money(N.balance)+'</strong></div></div>';
    var rows=['<li><span>Entry fee</span><span>'+money(N.entry)+'</span></li>',
      '<li><span>Tyres <em>('+N.tyres.have+' of '+N.tyres.need+' in stock)</em></span><span>'+(N.tyres.cash?money(N.tyres.cash):'<em>from stock</em>')+'</span></li>',
      '<li><span>Race fuel <em>('+N.fuel.have+' of '+Math.round(N.fuel.need)+' L)</em></span><span>'+(N.fuel.cash?money(N.fuel.cash):'<em>from stock</em>')+'</span></li>'];
    N.parts.forEach(function(p){rows.push('<li><span>'+LABEL[p.partType]+(p.units?' <em>('+p.racesLeft+' race'+(p.racesLeft===1?'':'s')+' left)</em>':'')+'</span><span>'+(p.cash?money(p.cash):'<em>from stock</em>')+'</span></li>');});
    h+='<ul class="chh-rows">'+rows.join('')+'</ul>';
    if(!N.canAfford) h+='<div class="chh-flag">You are '+money(N.shortfall)+' short of covering this race.</div>';
    if(N.breakEven>0) h+='<div class="chh-flag good">Finish <b>P'+N.breakEven+'</b> or better and the prize covers these costs.</div>';
    else h+='<div class="chh-flag">Even a win ('+money(N.winPays)+') does not cover this at today\'s prices. Stock up first and the cost drops.</div>';
    h+='<p class="chh-note">'+(N.coverRaces>0?'Your stock covers '+N.coverRaces+' full race'+(N.coverRaces===1?'':'s')+'.':'Nothing in stock covers a full race yet.')+' Standard prices, before any shop discounts.</p>';
    h+='<div class="chh-btns"><button type="button" class="chh-btn" data-chh="tab" data-v="shop">Career Shop</button><button type="button" class="chh-btn" data-chh="tab" data-v="marketplace">Marketplace</button>'+
       '<button type="button" class="chh-btn" data-chh="guide">'+(S.guide?'Hide guide':'How it works')+'</button></div></div>';
    return h;
  }

  function guideCard(d){
    var N=d.nextRace;
    return '<div class="chh-card chh-wide"><div class="chh-kicker"><span>Start here</span><button type="button" class="chh-btn" data-chh="dismiss" style="min-height:36px;padding:0 12px">Got it</button></div>'+
      '<ol class="chh-steps">'+
      '<li><b>Money.</b> Your balance resets every season. You have '+money(d.balance)+' right now. Race prizes, selling stock and sponsors add to it.</li>'+
      '<li><b>Race costs.</b> Each race takes an entry fee, 16 tyres, race fuel and wear on four parts. Anything you already own is used first, so owned stock is much cheaper than paying cash at race time. At the moment your next race costs about '+money(N.total)+'.</li>'+
      '<li><b>Get stock.</b> The Career Shop has workshops that make tyres, fuel and parts for every race you enter. The Marketplace sells other drivers\' spares, often under shop price.</li>'+
      '<li><b>Race, then check in.</b> A couple of hours after a race your prize and costs land in Race Receipts. Rebekah checks in every Monday with your week and a new weekly challenge. Olly warns you when stock is low.</li>'+
      '</ol><div class="chh-btns"><button type="button" class="chh-btn pri" data-chh="tab" data-v="shop">Open the Career Shop</button><button type="button" class="chh-btn" data-chh="tab" data-v="marketplace">Open the Marketplace</button></div></div>';
  }

  function render(){
    var host=document.getElementById('chHome');if(!host||!S.d)return;
    var d=S.d,showGuide=S.guide;
    var ch=challengeCard(d),race=raceCard(d);
    var h=(showGuide?guideCard(d):'')+'<div class="chh-grid'+(ch?'':' one')+'">'+ch+race+'</div>';
    var keep=host.querySelector('#chOwner');var wasOpen=keep?keep.open:S.ownerOpen;S.ownerOpen=wasOpen;
    host.innerHTML=h;
    var o=host.querySelector('#chOwner');if(o)o.addEventListener('toggle',function(){S.ownerOpen=o.open;});
  }

  function openTab(v){
    var tab=document.querySelector('#careerTabs .team-tab[data-career-view="'+v+'"]');
    if(tab){tab.click();var p=document.getElementById('careerTabs');if(p&&p.scrollIntoView)p.scrollIntoView({block:'start'});}
  }

  async function onClick(e){
    var b=e.target.closest('[data-chh]');if(!b)return;
    var a=b.dataset.chh;
    if(a==='tab'){openTab(b.dataset.v);return;}
    if(a==='guide'){S.guide=!S.guide;render();return;}
    if(a==='dismiss'){S.guide=false;store('ifwl_home_guide_'+uid(),'1');render();return;}
    if(a==='claim'){
      if(S.busy)return;S.busy=true;S.msg='';S.err='';render();
      try{
        var r=await post('careerChallengeClaim=1',{which:b.dataset.which});
        S.msg=r.already?'Already collected.':'Collected '+money(r.total)+(r.bonus?' (including '+money(r.bonus)+' streak bonus)':'')+'. It is in your balance now.';
        try{sessionStorage.removeItem(cacheKey())}catch(x){}
        S.busy=false;await load(true);
        try{window.dispatchEvent(new CustomEvent('ifwl-career-balance-changed'))}catch(x){}
      }catch(err){S.busy=false;S.err=err.message||'Could not collect that right now.';render();}
      return;
    }
    if(a==='save'){
      var g=function(i){return document.getElementById(i)};
      try{
        await post('careerChallengeConfigSave=1',{enabled:g('chhOn').checked,rewards:{1:+g('chhR1').value,2:+g('chhR2').value,3:+g('chhR3').value},streakBonus:+g('chhSB').value,streakCap:+g('chhSC').value});
        S.msg='Settings saved.';S.err='';try{sessionStorage.removeItem(cacheKey())}catch(x){}
        await load(true);
      }catch(err){S.err=err.message||'Could not save.';render();}
    }
  }

  async function load(force){
    var d=null;
    if(!force){try{var c=JSON.parse(sessionStorage.getItem(cacheKey())||'null');if(c&&Date.now()-c.t<10*60*1000)d=c.d;}catch(e){}}
    if(!d){
      try{d=await api('careerHome=1');}catch(e){return;}
      if(!d||!d.ok||d.none||!d.nextRace)return;
      try{sessionStorage.setItem(cacheKey(),JSON.stringify({t:Date.now(),d:d}))}catch(e){}
    }
    S.d=d;
    if(S.guide===null) S.guide=(d.racesThisSeason===0)&&!read('ifwl_home_guide_'+uid());
    render();
  }

  function mount(){
    if(document.getElementById('chHome'))return true;
    var anchor=document.getElementById('cbReplay')||document.getElementById('careerTabs');
    if(!anchor||!anchor.parentNode)return false;
    css();
    var host=document.createElement('section');host.id='chHome';host.setAttribute('aria-label','Weekly challenge and next race');
    host.addEventListener('click',onClick);
    anchor.parentNode.insertBefore(host,anchor);
    return true;
  }

  async function run(){
    if(started)return;
    if(!token())return;
    if(!mount())return;
    started=true;
    for(var i=0;i<16&&typeof window.IFWL_CAREER_SYSTEM_OPEN==='undefined'&&document.getElementById('seasonProgressionPanel');i++) await new Promise(function(r){setTimeout(r,500)});
    if(window.IFWL_CAREER_SYSTEM_OPEN===false){var h=document.getElementById('chHome');if(h)h.remove();return;}
    await load(false);
  }

  window.ifwlCareerHome={refresh:function(){try{sessionStorage.removeItem(cacheKey())}catch(e){}return load(true);},run:run};
  window.addEventListener('ifwl-auth-changed',function(e){if(e&&e.detail&&e.detail.meta){setTimeout(run,1200);}});
  function boot(){if(window.IFWL_META||token())setTimeout(run,1200);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
