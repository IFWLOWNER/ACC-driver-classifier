/* ============================================================
   TICKET WINDOWS IN DISCORD - staff card (Ops Manager / Owner)
   Sits under "Discord weekly schedule post" in Staff SimGrid Events. The bot posts a "Tickets open"
   message with a Submit a ticket button for each race 1 hour after its start (times from the events
   staff add on this page) and deletes it 24 hours later.
   Needs rtGate: ?staffTicketWindowGet / Save / Run / Test / Clear and ?ticketWindowTick
   ============================================================ */
(() => {
  'use strict';
  if (window.IFWL_TicketWindowsStaff) return;
  window.IFWL_TicketWindowsStaff = true;
  (window.IFWL_FILES = window.IFWL_FILES || {})['33-ticket-windows-staff.js'] = 'p1';
  const FN = 'https://europe-west2-ifwl-591d8.cloudfunctions.net/rtGate';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const token = () => (window.IFWL_AUTH && window.IFWL_AUTH.sessionToken && window.IFWL_AUTH.sessionToken()) || '';
  async function api(name, body) {
    const t = token(); if (!t) throw new Error('Please log in first');
    const r = await fetch(FN + '?' + name + '=1&token=' + encodeURIComponent(t), body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { method: 'GET' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || ('Request failed (' + r.status + ')'));
    return d;
  }
  const CSS = ''
    + '#twCard{margin:0 0 18px;border:1px solid var(--ifwl-line,#e3e7ed);border-radius:14px;background:var(--panel-bg,#fff);padding:14px 16px}'
    + '#twCard h3{margin:0 0 4px;font-family:var(--font-display,Rajdhani,Arial);letter-spacing:.06em;text-transform:uppercase;font-size:17px}'
    + '#twCard .tw-sub{font-size:13px;color:var(--text-muted,#5b6576);line-height:1.5;margin:0 0 10px}'
    + '#twCard .tw-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin:10px 0}'
    + '#twCard label.tw-f{display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--text-muted,#5b6576)}'
    + '#twCard input[type=text],#twCard input[type=number]{border:1px solid #cbd3de;border-radius:8px;padding:8px 10px;font:inherit;font-size:13px;min-width:0;text-transform:none;letter-spacing:0;font-weight:600;color:var(--text-primary,#1a2230);background:var(--surface,#fff)}'
    + '#twCard .tw-on{display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px;margin:6px 0}'
    + '#twCard .tw-act{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0}'
    + '#twCard .tw-st{font-size:12.5px;min-height:18px;line-height:1.4}'
    + '#twCard .tw-win{display:flex;gap:10px;align-items:center;flex-wrap:wrap;border:1px solid var(--ifwl-line,#e3e7ed);border-left-width:4px;border-radius:10px;padding:8px 10px;margin:6px 0;font-size:13px}'
    + '#twCard .tw-win.open{border-left-color:#d92d20}#twCard .tw-win.waiting{border-left-color:#e0a100}#twCard .tw-win.closed{opacity:.6}'
    + '#twCard .tw-win b{flex:1 1 220px;min-width:0;overflow-wrap:anywhere}'
    + '#twCard .tw-chip{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;border-radius:999px;padding:2px 8px;background:#eef1f5}'
    + '#twCard .tw-chip.open{background:#fde8e6;color:#b3261e}#twCard .tw-chip.waiting{background:#fff3d6;color:#8a6100}'
    + '#twCard details{margin-top:10px;font-size:13px}#twCard details summary{cursor:pointer;font-weight:700}'
    + '#twCard .tw-url{display:flex;gap:8px;margin:6px 0}#twCard .tw-url input{flex:1}';
  const fmt = (ms) => ms ? new Date(ms).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

  function build() {
    const anchor = document.getElementById('schedPostCard');
    if (!anchor) return false;
    if (document.getElementById('twCard')) return true;
    if (!document.getElementById('twCss')) { const st = document.createElement('style'); st.id = 'twCss'; st.textContent = CSS; document.head.appendChild(st); }
    const card = document.createElement('div'); card.id = 'twCard';
    card.innerHTML = '<h3>Ticket windows in Discord</h3>'
      + '<p class="tw-sub">For every dated ACC, LMU and RaceRoom race on this page the bot posts a red <b>Tickets open</b> message with a <b>Submit a ticket</b> button in your ticket channel. It appears when the race has finished (start time plus race length) and the bot deletes it when the window ends. The button opens the ticket form with that race already chosen. Races with no race time, Daily events and titles containing the skip words never get a post.</p>'
      + '<label class="tw-on"><input type="checkbox" id="twOn"> Post a Tickets open message for every race</label>'
      + '<div class="tw-grid">'
      + '<label class="tw-f">Ticket channel id<input type="text" id="twChan" placeholder="e.g. 1404722639393521674" inputmode="numeric" autocomplete="off"></label>'
      + '<label class="tw-f">Race length (minutes)<input type="number" id="twLen" min="5" max="720" step="5"></label>'
      + '<label class="tw-f">Window stays open (hours)<input type="number" id="twHrs" min="1" max="72"></label>'
      + '<label class="tw-f">Skip titles containing<input type="text" id="twSkip" placeholder="free practice, practice, test"></label>'
      + '</div>'
      + '<div class="tw-act"><button class="btn teal" id="twSave" type="button">Save</button><button class="btn ghost" id="twTest" type="button">Check bot access</button><button class="btn ghost" id="twRun" type="button">Run now</button><button class="btn ghost" id="twClear" type="button">Remove all bot posts</button><button class="btn ghost" id="twRefresh" type="button">Refresh</button></div>'
      + '<div class="tw-st" id="twStatus"></div>'
      + '<div class="tw-sub" id="twInfo" style="margin-top:6px"></div>'
      + '<div id="twList"></div>'
      + '<details><summary>One-time Cloud Scheduler setup</summary>'
      + '<p class="tw-sub">The bot only acts when this link is called. In Google Cloud open <b>Cloud Scheduler</b>, create a job, set the frequency to <code>*/5 * * * *</code>, target type <b>HTTP</b>, method <b>GET</b>, and paste this link as the URL. Keep the link private; <b>Rotate key</b> in Save makes a new one.</p>'
      + '<div class="tw-url"><input type="text" id="twUrl" readonly><button class="btn ghost" id="twCopy" type="button">Copy</button><button class="btn ghost" id="twRotate" type="button">New key</button></div></details>';
    anchor.insertAdjacentElement('afterend', card);
    const $ = (id) => card.querySelector('#' + id);
    const say = (t, bad) => { const el = $('twStatus'); el.textContent = t || ''; el.style.color = bad ? 'var(--ifwl-red,#d92d20)' : ''; };
    let loaded = false, busy = false;
    function show(d) {
      const s = d.settings || {};
      $('twOn').checked = !!s.enabled; $('twChan').value = s.channelId || ''; $('twLen').value = s.raceLengthMin || 60; $('twHrs').value = s.windowHours || 24; $('twSkip').value = s.skipWords == null ? '' : s.skipWords;
      $('twUrl').value = s.tickKey ? FN + '?ticketWindowTick=1&key=' + encodeURIComponent(s.tickKey) : '';
      $('twInfo').textContent = (s.lastRunAtMs ? 'Last run: ' + new Date(s.lastRunAtMs).toLocaleString() + (s.lastResult ? ' (' + s.lastResult + ')' : '') + '. ' : 'The scheduler has not run yet. ') + (d.livePosts || 0) + ' bot post(s) up in Discord now.';
      const w = d.windows || [];
      $('twList').innerHTML = w.length ? w.map((x) => '<div class="tw-win ' + esc(x.state) + '"><b>' + esc(x.title) + '</b><span>Race ' + esc(fmt(x.startMs)) + '</span>'
        + '<span class="tw-chip ' + esc(x.state) + '">' + (x.state === 'open' ? 'Open until ' + esc(fmt(x.closeMs)) : x.state === 'waiting' ? 'Opens ' + esc(fmt(x.openMs)) : 'Closed') + '</span>'
        + (x.state === 'open' ? '<span>' + (x.posted ? 'Posted' : 'Not posted yet') + '</span>' : '') + '</div>').join('')
        : '<div class="tw-sub">No races starting in the last day or the next two days that qualify.</div>';
    }
    async function load() {
      if (busy) return; busy = true;
      try { show(await api('staffTicketWindowGet')); loaded = true; say(''); } catch (e) { say('Could not load: ' + e.message, true); }
      busy = false;
    }
    async function act(name, body, okMsg, confirmMsg) {
      if (confirmMsg && !confirm(confirmMsg)) return;
      if (busy) return; busy = true; say('Working...');
      try { const d = await api(name, body); if (d.settings) show(d); say(typeof okMsg === 'function' ? okMsg(d) : okMsg); }
      catch (e) { say(e.message, true); }
      busy = false;
    }
    const form = (extra) => Object.assign({ enabled: $('twOn').checked, channelId: $('twChan').value.trim(), raceLengthMin: Number($('twLen').value), windowHours: Number($('twHrs').value), skipWords: $('twSkip').value }, extra || {});
    $('twSave').addEventListener('click', () => act('staffTicketWindowSave', form(), (d) => d.settings.enabled ? 'Saved. Posting is ON (needs the one-time Cloud Scheduler job below).' : 'Saved. Posting is OFF.'));
    $('twTest').addEventListener('click', () => act('staffTicketWindowTest', {}, (d) => d.note));
    $('twRun').addEventListener('click', () => act('staffTicketWindowRun', {}, (d) => { const r = d.result || {}; return r.skipped ? 'Nothing to do (' + r.skipped + ').' : r.idle ? 'Checked: nothing to post or remove right now.' : 'Done: ' + (r.posted || 0) + ' posted, ' + (r.deleted || 0) + ' removed' + ((r.errors || []).length ? '. Problems: ' + r.errors.join('; ') : '.'); }));
    $('twClear').addEventListener('click', () => act('staffTicketWindowClear', {}, (d) => 'Removed ' + d.removed + ' post(s)' + (d.failed ? ', ' + d.failed + ' could not be removed' : '') + '.', 'Delete every Tickets open message the bot has up now? Posts for races still inside their window come back on the next run unless you switch posting off first.'));
    $('twRefresh').addEventListener('click', load);
    $('twRotate').addEventListener('click', () => act('staffTicketWindowSave', form({ rotateKey: true }), 'New key made. Update the Cloud Scheduler job with the new link.', 'Make a new key? The current Cloud Scheduler link stops working until you paste the new one.'));
    $('twCopy').addEventListener('click', async () => { const v = $('twUrl').value; if (!v) return; try { await navigator.clipboard.writeText(v); say('Link copied.'); } catch (e) { $('twUrl').select(); say('Press Ctrl+C to copy the selected link.'); } });
    document.querySelectorAll('[data-view="staffSimgridEvents"]').forEach((el) => el.addEventListener('click', () => { if (!loaded && document.body.classList.contains('staff-access')) load(); }));
    setTimeout(() => { if (!loaded && document.body.classList.contains('staff-access')) load(); }, 2800);
    return true;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
})();
