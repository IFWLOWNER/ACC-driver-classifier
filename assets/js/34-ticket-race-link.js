/* ============================================================
   SUBMIT A TICKET - open from a Discord "Tickets open" button
   Link shape: licence-inbox.html?view=submitTicket&race=<race title>
   Picks the matching competition in the form (the competition whose name the race title starts with) and shows
   which race the person is reporting. Changes nothing else; they can still change every field.
   ============================================================ */
(() => {
  'use strict';
  if (window.IFWL_TicketRaceLink) return;
  window.IFWL_TicketRaceLink = true;
  (window.IFWL_FILES = window.IFWL_FILES || {})['34-ticket-race-link.js'] = 'p1';
  let race = '';
  try { race = String(new URLSearchParams(location.search).get('race') || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120); } catch (e) { /* no params */ }
  if (!race) return;
  const norm = (s) => String(s || '').toLowerCase().replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  function apply() {
    const sel = document.getElementById('ticketCompetitionSelect');
    if (!sel) return false;
    let best = null;
    Array.prototype.forEach.call(sel.options, (o) => { const v = norm(o.value); if (v && norm(race).indexOf(v) >= 0 && (!best || v.length > norm(best.value).length)) best = o; });
    if (!document.getElementById('twRaceBanner')) {
      const box = document.createElement('div'); box.id = 'twRaceBanner';
      box.style.cssText = 'margin:0 0 14px;padding:12px 14px;border-radius:12px;border:1px solid #e5322d;border-left-width:5px;background:rgba(229,50,45,.07);font-size:14px;line-height:1.5';
      const b = document.createElement('b'); b.textContent = race;
      box.appendChild(document.createTextNode('You opened this from a Discord "Tickets open" post. Ticket for: ')); box.appendChild(b);
      box.appendChild(document.createTextNode(best ? '. The competition is chosen for you below. Check it, then fill in the rest.' : '. Pick the matching competition below.'));
      const anchor = sel.closest('.field-group') || sel;
      anchor.parentNode.insertBefore(box, anchor);
    }
    if (best && !sel.value) {
      sel.value = best.value; sel.dispatchEvent(new Event('change', { bubbles: true }));
      const ev = document.getElementById('ticketEventSelect'); if (ev && ev.value !== 'Race 1') { ev.value = 'Race 1'; ev.dispatchEvent(new Event('change', { bubbles: true })); }
    }
    return true;
  }
  // the page fills its form after login; try for a few seconds, never fight a choice the driver already made
  let tries = 0;
  const t = setInterval(() => { tries++; apply(); if (tries > 20) clearInterval(t); }, 400);
  document.addEventListener('DOMContentLoaded', apply);
  window.addEventListener('ifwl-auth-changed', apply);
})();
