/* ============================================================
   NEW JOINER TIER PICKER (Season 5) + staff controls.
   A new joiner opens the Licence Centre, picks Beginner / Amateur / Pro (no qualifying laps), and is told the
   field will place them after their first race. They can change the pick until then. Existing ranked drivers
   never see any of this. Staff get a small card (Owner / Ops Manager) to switch the picker on and to preview /
   run the placement of joiners who have raced.
   Needs rtGate: ?joinerPickerStatus / joinerPickerChoose / joinerPlacementGet / joinerPlacementSave / joinerPlacementRun
   ============================================================ */
(() => {
  'use strict';
  if (window.IFWL_JoinerPicker) return;
  (window.IFWL_FILES = window.IFWL_FILES || {})['31-joiner-picker.js'] = 'j1';
  const FN = 'https://europe-west2-ifwl-591d8.cloudfunctions.net/rtGate';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const token = () => (window.IFWL_AUTH && window.IFWL_AUTH.sessionToken && window.IFWL_AUTH.sessionToken()) || '';
  async function api(name, opts) {
    const t = token(); if (!t) throw new Error('Please log in first');
    opts = opts || {};
    const r = await fetch(FN + '?' + name + '=1&token=' + encodeURIComponent(t), opts.body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(opts.body) } : { method: 'GET' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(d.error || ('Request failed (' + r.status + ')')); e.status = r.status; throw e; }
    return d;
  }

  const BLURB = {
    'beginner': 'New to ACC or sim racing, or still learning the cars and the tracks.',
    'amateur': 'Comfortable and consistent. You race clean and hold your own, but you are not at the front yet.',
    'pro': 'Quick and consistent. You expect to run at the front of the field.'
  };
  const blurbFor = (name) => { const n = String(name || '').toLowerCase(); return BLURB[n.includes('pro') ? 'pro' : n.includes('amateur') ? 'amateur' : 'beginner']; };
  const shortName = (n) => String(n || '').replace(/^GT3\s+/i, '');

  const CSS = ''
    + 'html.ifwl-picker-on #seasonChecklistModal{display:none!important}'
    + 'html.ifwl-joiner-on #lapProgressBox{display:none!important}'
    + '.jp-back{position:fixed;inset:0;z-index:200100;background:rgba(15,22,34,.62);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto}'
    + '.jp-card{width:min(720px,100%);background:#fff;border:1px solid var(--ifwl-line,#e3e7ed);border-radius:22px;padding:26px;box-shadow:0 30px 90px rgba(10,16,28,.45);color:var(--text-primary,#1a2230);font-family:Inter,Arial,sans-serif;max-height:calc(100vh - 32px);overflow-y:auto}'
    + '.jp-eyebrow{font-family:var(--font-display,Rajdhani,Arial);font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--ifwl-teal,#0e9c8a);font-weight:700}'
    + '.jp-card h2{margin:6px 0 8px;font-family:var(--font-display,Rajdhani,Arial);font-size:clamp(26px,5vw,36px);line-height:1.05;text-transform:uppercase;letter-spacing:.03em}'
    + '.jp-card p{margin:8px 0;color:var(--text-muted,#5b6576);font-size:14.5px;line-height:1.55;font-weight:500}'
    + '.jp-how{margin:14px 0 4px;padding:13px 15px;border-radius:14px;background:var(--surface-alt,#f7f8fa);border:1px solid var(--ifwl-line,#e3e7ed);font-size:13.5px;line-height:1.55;color:var(--text-primary,#1a2230)}'
    + '.jp-how b{display:block;margin-bottom:4px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--ifwl-teal-deep,#086b5f)}'
    + '.jp-opts{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:16px 0}'
    + '.jp-opt{position:relative;text-align:left;border:2px solid var(--ifwl-line,#e3e7ed);border-radius:16px;padding:14px 14px 15px;background:#fff;cursor:pointer;font:inherit;color:inherit;transition:border-color .12s,box-shadow .12s,transform .12s}'
    + '.jp-opt:hover{border-color:var(--ifwl-teal,#0e9c8a);transform:translateY(-1px)}'
    + '.jp-opt:focus-visible{outline:3px solid rgba(14,156,138,.45);outline-offset:2px}'
    + '.jp-opt[aria-checked="true"]{border-color:var(--ifwl-teal,#0e9c8a);box-shadow:0 0 0 3px rgba(14,156,138,.18)}'
    + '.jp-swatch{display:block;width:34px;height:6px;border-radius:99px;margin-bottom:10px;box-shadow:inset 0 0 0 1px rgba(20,30,50,.18)}'
    + '.jp-opt strong{display:block;font-family:var(--font-display,Rajdhani,Arial);font-size:22px;text-transform:uppercase;letter-spacing:.04em}'
    + '.jp-opt span.d{display:block;margin-top:5px;font-size:12.5px;line-height:1.45;color:var(--text-muted,#5b6576);font-weight:500}'
    + '.jp-opt .tick{position:absolute;top:10px;right:12px;font-size:12px;font-weight:800;color:var(--ifwl-teal,#0e9c8a);opacity:0}'
    + '.jp-opt[aria-checked="true"] .tick{opacity:1}'
    + '.jp-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:6px}'
    + '.jp-btn{font:inherit;font-weight:700;font-size:14px;border-radius:12px;padding:11px 20px;border:1px solid var(--ifwl-line,#d5dbe4);background:#fff;color:inherit;cursor:pointer}'
    + '.jp-btn.go{background:var(--ifwl-teal,#0e9c8a);border-color:var(--ifwl-teal,#0e9c8a);color:#fff}'
    + '.jp-btn[disabled]{opacity:.5;cursor:default}'
    + '.jp-msg{font-size:13px;font-weight:600;min-height:18px}.jp-msg.bad{color:#c2352a}.jp-msg.good{color:#12875a}'
    + '.jp-note{margin:10px 0 0;font-size:12.5px;color:var(--text-dim,#8b93a2)}'
    + '.jp-strip{display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:0 0 14px;padding:14px 16px;border-radius:16px;border:1px solid var(--ifwl-line,#e3e7ed);background:linear-gradient(165deg,#fff,#f7f8fa)}'
    + '.jp-strip .t{font-size:14px;line-height:1.5;color:var(--text-muted,#5b6576);font-weight:500;flex:1;min-width:220px}'
    + '.jp-strip .t b{color:var(--text-primary,#1a2230)}'
    + '.jp-strip.call{border-color:var(--ifwl-teal,#0e9c8a);box-shadow:0 0 0 3px rgba(14,156,138,.12)}'
    + '@media(max-width:620px){.jp-opts{grid-template-columns:1fr}.jp-card{padding:20px}}'
    + '.jp-st{border:1px solid var(--ifwl-line,#e3e7ed);border-radius:12px;padding:12px;margin-top:10px}'
    + '.jp-st table{border-collapse:collapse;width:100%;font-size:13px;margin-top:6px}.jp-st th,.jp-st td{padding:6px 8px;border-bottom:1px solid var(--ifwl-line,#e3e7ed);text-align:left;vertical-align:top}'
    + '.jp-st th{font-size:11px;text-transform:uppercase;letter-spacing:.05em;opacity:.7}.jp-st .wrap{overflow-x:auto}'
    + '.jp-sm{font-size:12px;opacity:.75}.jp-row{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px}';
  function addCss() {
    if (document.getElementById('jpCss')) return;
    const st = document.createElement('style'); st.id = 'jpCss'; st.textContent = CSS; document.head.appendChild(st);
  }

  let STATUS = null;
  const dismissKey = () => 'IFWL_JOINER_PICK_LATER';
  const CACHE_KEY = 'IFWL_JOINER_STATUS';
  const seenKey = (atMs) => 'IFWL_JOINER_PLACED_SEEN:' + atMs;
  const getS = (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } };
  const setS = (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) { /* fine */ } };
  const getL = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const setL = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* fine */ } };

  // ---------- the pick-your-tier screen ----------
  function openPicker(st, opts) {
    closePicker();
    const changing = !!(opts && opts.changing);
    let chosen = changing ? st.pick : '';
    const back = document.createElement('div');
    back.className = 'jp-back'; back.id = 'jpBack'; back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-labelledby', 'jpTitle');
    back.innerHTML = '<div class="jp-card">'
      + '<div class="jp-eyebrow">IFWL Season 5</div>'
      + '<h2 id="jpTitle">' + (changing ? 'Change your starting licence' : 'Which licence are you?') + '</h2>'
      + '<p>There are no qualifying laps and no test. Pick the tier you honestly think you belong in, then go and race.</p>'
      + '<div class="jp-how"><b>How you get placed</b>After your first race the field decides. Your best lap in that race is compared with the drivers already placed in the same race, and you are put in the tier your pace matches. If you picked too high or too low you will be moved, so a wrong pick only costs you one race.</div>'
      + '<div class="jp-opts" role="radiogroup" aria-label="Starting licence">'
      + (st.options || []).map((o) => '<button type="button" class="jp-opt" role="radio" aria-checked="false" data-tier="' + esc(o.name) + '"><span class="tick">SELECTED</span><span class="jp-swatch" style="background:' + esc(o.color || '#0e9c8a') + '"></span><strong>' + esc(shortName(o.name)) + '</strong><span class="d">' + esc(blurbFor(o.name)) + '</span></button>').join('')
      + '</div>'
      + '<div class="jp-actions"><button type="button" class="jp-btn go" id="jpSave" disabled>' + (changing ? 'Save change' : 'Confirm my licence') + '</button><button type="button" class="jp-btn" id="jpLater">' + (changing ? 'Cancel' : 'Decide later') + '</button><span class="jp-msg" id="jpMsg" role="status"></span></div>'
      + '<p class="jp-note">You can change this any time until you have raced. Already-ranked drivers are not affected by any of this.</p>'
      + '</div>';
    document.body.appendChild(back);
    const opts2 = [...back.querySelectorAll('.jp-opt')];
    const save = back.querySelector('#jpSave'); const msg = back.querySelector('#jpMsg');
    const paint = () => { opts2.forEach((b) => b.setAttribute('aria-checked', b.dataset.tier === chosen ? 'true' : 'false')); save.disabled = !chosen || (changing && chosen === st.pick); };
    opts2.forEach((b) => b.addEventListener('click', () => { chosen = b.dataset.tier; msg.textContent = ''; paint(); }));
    paint();
    const later = () => { if (!changing) setS(dismissKey(), '1'); closePicker(); };
    back.querySelector('#jpLater').addEventListener('click', later);
    back.addEventListener('keydown', (e) => { if (e.key === 'Escape') later(); });
    back.addEventListener('click', (e) => { if (e.target === back) later(); });
    save.addEventListener('click', async () => {
      if (!chosen) return;
      save.disabled = true; msg.className = 'jp-msg'; msg.textContent = 'Saving...';
      try {
        await api('joinerPickerChoose', { body: { tier: chosen } });
        try { sessionStorage.removeItem(CACHE_KEY); } catch (e) { /* fine */ }
        msg.className = 'jp-msg good'; msg.textContent = 'Saved. Updating your licence...';
        setTimeout(() => location.reload(), 900);
      } catch (e) { msg.className = 'jp-msg bad'; msg.textContent = e.message; save.disabled = false; }
    });
    (opts2[0] || save).focus();
  }
  function closePicker() { const b = document.getElementById('jpBack'); if (b) b.remove(); }

  // ---------- strip on My Licence ----------
  function paintStrip(st) {
    const anchor = document.getElementById('lapProgressBox');
    if (!anchor || !anchor.parentNode) return;
    let strip = document.getElementById('jpStrip');
    if (!st.eligible) { if (strip) strip.remove(); return; }
    if (!strip) { strip = document.createElement('div'); strip.id = 'jpStrip'; anchor.parentNode.insertBefore(strip, anchor); }
    if (!st.picked) {
      strip.className = 'jp-strip call';
      strip.innerHTML = '<div class="t"><b>Choose your licence.</b> No qualifying laps needed. Pick Beginner, Amateur or Pro and the field places you after your first race.</div><button type="button" class="jp-btn go" id="jpOpen">Choose my licence</button>';
      strip.querySelector('#jpOpen').addEventListener('click', () => openPicker(st));
    } else if (!st.locked) {
      strip.className = 'jp-strip';
      strip.innerHTML = '<div class="t">Your starting licence is <b>' + esc(shortName(st.pick)) + '</b>. After your first race the field places you from your pace. You can change this until you have raced.</div><button type="button" class="jp-btn" id="jpOpen">Change</button>';
      strip.querySelector('#jpOpen').addEventListener('click', () => openPicker(st, { changing: true }));
    } else {
      strip.className = 'jp-strip';
      strip.innerHTML = '<div class="t">Your first race is in. Your tier is being set from your results, so it is locked for now. Your starting licence was <b>' + esc(shortName(st.pick)) + '</b>.</div>';
    }
  }

  // ---------- one-off notice once placed ----------
  function maybePlacedNotice(st) {
    const pl = st.placement; if (!pl || !pl.atMs) return;
    if (getL(seenKey(pl.atMs))) return;
    closePicker();
    const same = String(pl.from) === String(pl.to);
    const back = document.createElement('div');
    back.className = 'jp-back'; back.id = 'jpBack'; back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true');
    back.innerHTML = '<div class="jp-card"><div class="jp-eyebrow">IFWL Season 5</div><h2>You have been placed</h2>'
      + '<p>' + (same
        ? 'Your first race matched your pick. You are on <b>' + esc(shortName(pl.to)) + '</b>.'
        : 'You picked <b>' + esc(shortName(pl.from)) + '</b>. After your first race your pace matched <b>' + esc(shortName(pl.to)) + '</b>, so that is your licence now.') + '</p>'
      + '<p>Your tier can still change later through the normal licence rules and staff review.</p>'
      + '<div class="jp-actions"><button type="button" class="jp-btn go" id="jpOk">Got it</button></div></div>';
    document.body.appendChild(back);
    const ok = back.querySelector('#jpOk');
    const done = () => { setL(seenKey(pl.atMs), '1'); back.remove(); };
    ok.addEventListener('click', done); back.addEventListener('keydown', (e) => { if (e.key === 'Escape') done(); });
    ok.focus();
  }

  async function initDriver() {
    // cached for a few minutes per browser tab so moving between Licence Centre pages does not re-ask every time
    let st = null;
    try { const c = JSON.parse(getS(CACHE_KEY) || 'null'); if (c && c.st && (Date.now() - c.at) < (c.st.eligible ? 120000 : 600000) && c.uid === token().slice(-12)) st = c.st; } catch (e) { st = null; }
    if (!st) {
      try { st = await api('joinerPickerStatus'); } catch (e) { return false; }
      try { setS(CACHE_KEY, JSON.stringify({ at: Date.now(), uid: token().slice(-12), st })); } catch (e) { /* fine */ }
    }
    STATUS = st; window.IFWL_JOINER = st;
    addCss();
    if (!st.enabled) return true;
    document.documentElement.classList.add('ifwl-picker-on');
    if (st.eligible) document.documentElement.classList.add('ifwl-joiner-on');
    paintStrip(st);
    if (st.eligible && !st.picked && !getS(dismissKey())) openPicker(st);
    else if (st.placement) maybePlacedNotice(st);
    return true;
  }

  // ---------- staff card ----------
  function buildStaffCard() {
    const anchor = document.getElementById('apLastRun');
    if (!anchor || !anchor.parentNode || document.getElementById('jpStaff')) return;
    addCss();
    const box = document.createElement('div'); box.id = 'jpStaff';
    box.innerHTML = '<hr style="border-color:var(--ifwl-line,#e3e7ed);margin:22px 0 16px">'
      + '<h4 style="margin:0 0 6px">New joiner tier picker (Season 5)</h4>'
      + '<div class="field-hint" style="margin-bottom:10px">When this is on, a brand new joiner is asked to pick Beginner, Amateur or Pro in the Licence Centre instead of doing 15 qualifying laps, and the 15-lap box and the old checklist pop-up are hidden. Drivers who already hold a tier are never shown it and are never moved. Leave it off until you are ready to open Season 5 sign-ups.</div>'
      + '<div class="field-group"><label style="display:flex;align-items:center;gap:8px;cursor:pointer"><input type="checkbox" id="jpEnabled" style="width:auto"> Tier picker is open for new joiners</label></div>'
      + '<div class="field-group" style="margin-top:12px"><label style="display:flex;align-items:center;gap:8px;cursor:pointer"><input type="checkbox" id="jpAuto" style="width:auto"> Place joiners automatically (checked every hour)</label><div class="field-hint">Runs inside the hourly licence check. When a joiner has raced it locks their pick and places them, using the rules below. Anyone it cannot place, or who is two tiers from their pick, is left for you and shows in the lists here. Off = only when you press the button.</div></div>'
      + '<div class="jp-row"><div><label>Laps needed in the race</label><br><input type="number" id="jpMinLaps" min="1" max="50" style="max-width:110px"></div><div><label>Placed drivers needed per tier</label><br><input type="number" id="jpMinSample" min="1" max="20" style="max-width:110px"></div></div>'
      + '<div class="field-hint" style="margin-top:6px">A joiner is only placed from a race where they drove at least this many laps and at least two tiers have this many already-placed drivers in the same class to compare with. Defaults 5 and 3.</div>'
      + '<div style="margin-top:10px"><button class="btn teal" id="jpSaveCfg" type="button">Save picker settings</button> <span class="save-status" id="jpCfgStatus"></span></div>'
      + '<h4 style="margin:18px 0 6px">Place joiners after their first race</h4>'
      + '<div class="field-hint" style="margin-bottom:10px">For every joiner who has raced since picking, their best lap is compared with the placed drivers in the same race and they go to the tier whose typical pace is nearest. A move of more than one tier from their pick is listed for you to set by hand, never applied automatically. Run the preview first. Nothing runs by itself unless you tick the automatic option above.</div>'
      + '<button class="btn ghost" id="jpPreview" type="button">Preview placement</button> <button class="btn teal" id="jpApply" type="button">Place joiners now</button> <span class="save-status" id="jpRunStatus"></span>'
      + '<div id="jpOut"></div>';
    anchor.parentNode.appendChild(box);
    const $ = (id) => box.querySelector('#' + id);
    const fmt = (ms) => { try { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(ms)); } catch (e) { return ''; } };
    const table = (title, cols, rows) => rows.length ? '<div class="jp-st"><b>' + esc(title) + ' (' + rows.length + ')</b><div class="wrap"><table><thead><tr>' + cols.map((c) => '<th>' + esc(c[0]) + '</th>').join('') + '</tr></thead><tbody>' + rows.map((r) => '<tr>' + cols.map((c) => '<td>' + esc(c[1](r)) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div></div>' : '';
    const med = (m) => Object.keys(m || {}).map((k) => shortName(k) + ' ' + m[k] + '%').join(', ');
    function show(run) {
      const out = $('jpOut');
      const head = '<div class="jp-sm" style="margin-top:10px">' + (run.apply ? 'Applied' : 'Preview') + ' at ' + esc(fmt(run.atMs)) + ', ' + (run.races || 0) + ' race file(s) read.</div>';
      const place = [['Driver', (r) => r.name], ['Picked', (r) => shortName(r.pick)], ['Pace says', (r) => shortName(r.tier)], ['Gap to fastest', (r) => (r.gap > 0 ? '+' : '') + r.gap + '%'], ['Typical gap by tier', (r) => med(r.medians)], ['Race', (r) => r.track]];
      out.innerHTML = head
        + table(run.apply ? 'Placed' : 'Would be placed', place, run.apply ? run.placed : run.wouldPlace)
        + table('Needs you (more than one tier from their pick)', [['Driver', (r) => r.name], ['Picked', (r) => shortName(r.pick)], ['Pace says', (r) => shortName(r.tier)], ['Why', (r) => r.why]], run.review || [])
        + table('Raced but could not be placed', [['Driver', (r) => r.name], ['Picked', (r) => shortName(r.pick)], ['Why', (r) => r.why]], run.skipped || [])
        + table('Waiting for their first race', [['Driver', (r) => r.name], ['Picked', (r) => shortName(r.pick)], ['Picked at', (r) => fmt(r.pickedAtMs)]], run.waiting || [])
        + ((run.notes || []).length ? '<div class="jp-st jp-sm">' + run.notes.map(esc).join('<br>') + '</div>' : '');
    }
    async function load() {
      try {
        const d = await api('joinerPlacementGet');
        $('jpEnabled').checked = !!d.settings.pickerEnabled; $('jpAuto').checked = !!d.settings.autoPlace; $('jpMinLaps').value = d.settings.minLaps; $('jpMinSample').value = d.settings.minSample;
        if (d.lastRun) show(d.lastRun);
      } catch (e) { if (e.status === 403 || e.status === 401) box.remove(); else $('jpCfgStatus').textContent = e.message; }
    }
    $('jpSaveCfg').addEventListener('click', async () => {
      $('jpCfgStatus').textContent = 'Saving...';
      try { await api('joinerPlacementSave', { body: { pickerEnabled: $('jpEnabled').checked, autoPlace: $('jpAuto').checked, minLaps: Number($('jpMinLaps').value), minSample: Number($('jpMinSample').value) } }); $('jpCfgStatus').textContent = 'Saved.'; }
      catch (e) { $('jpCfgStatus').textContent = e.message; }
    });
    async function run(apply) {
      if (apply && !window.confirm('Place every joiner who has raced onto the tier their pace matches? Joiners more than one tier from their pick are left for you. Run the preview first if you have not.')) return;
      $('jpRunStatus').textContent = apply ? 'Placing... this reads the race files and can take a minute.' : 'Working out the preview... this reads the race files and can take a minute.';
      $('jpPreview').disabled = $('jpApply').disabled = true;
      try { const d = await api('joinerPlacementRun', { body: { apply: !!apply } }); show(d.run); $('jpRunStatus').textContent = apply ? 'Done.' : 'Preview ready. Nothing was changed.'; }
      catch (e) { $('jpRunStatus').textContent = e.message; }
      $('jpPreview').disabled = $('jpApply').disabled = false;
    }
    $('jpPreview').addEventListener('click', () => run(false));
    $('jpApply').addEventListener('click', () => run(true));
    load();
  }

  function start() {
    let tries = 0;
    const tick = async () => {
      tries++;
      if (!token()) { if (tries < 8) setTimeout(tick, Math.min(1500 * tries, 6000)); return; }
      await initDriver();
      // staff card only for staff (the server checks Owner / Ops Manager again), so ordinary drivers make no extra request
      let sTries = 0;
      const staffTick = () => { if (window.IFWL_STAFF) buildStaffCard(); else if (++sTries < 6) setTimeout(staffTick, 2000); };
      staffTick();
    };
    setTimeout(tick, 1200);
  }
  window.IFWL_JoinerPicker = { open: () => STATUS && openPicker(STATUS), status: () => STATUS };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
