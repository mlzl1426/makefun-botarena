// BotArena UI: Arena / Replay / Leaderboard / Version comparison / Developer.
import { runDuel } from './duel-engine.js';
import { BUILTIN_BOTS, VERSIONED_BOTS, botById } from './builtin-bots.js';
import { roundRobinLeaderboard, compareBotVersions } from './league.js';
import { exportDuelLog, importDuelLog, hashDuelLog } from './duel-log.js';
import { defineBot, clampBid, PASS } from './bot-interface.js';

const $ = (s) => document.querySelector(s);
const q = new URLSearchParams(location.search);
const SCREENS = [['arena', '⚔ Arena'], ['replay', '↺ Replay'], ['league', '🏆 Leaderboard'],
  ['compare', '⇄ Version diff'], ['dev', '</> Developer']];
let screen = q.get('screen') || 'arena';
let customBot = null;
const allBots = () => customBot ? [...VERSIONED_BOTS, customBot] : VERSIONED_BOTS;
const findBot = (id) => allBots().find((b) => b.id === id) || botById(id);
const state = {
  arena: { x: q.get('x') || 'marge-v2', y: q.get('y') || 'zufall-fix', seed: q.get('seed') || 'duel-42',
    step: +(q.get('step') || 37), playing: false },
  replay: { x: 'marge-v2', y: 'zufall-fix', seed: q.get('seed') || 'duel-42', step: +(q.get('rstep') || 44) },
  compare: { x: 'taktik-v1', y: 'taktik-v2' },
};
let timer = null;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const bidTxt = (b) => b === null || b === undefined ? 'PASS' : b;

function botOptions(sel) {
  return allBots().map((b) => `<option value="${b.id}" ${b.id === sel ? 'selected' : ''}>${b.name}</option>`).join('');
}
function seedBar(log, big = false) {
  const fs = big ? 'font-size:48px' : '';
  return `<div class="seedbar"><span class="lab">seed</span><b style="${fs}">${esc(log.seed)}</b>
    <span class="lab">log hash</span><b style="${fs}">#${hashDuelLog(log)}</b>
    <span class="lab">same seed + bots = same log</span></div>`;
}
function duelView(log, step, mode) {
  const flat = [...log.legs[0], ...log.legs[1]];
  const i = Math.max(0, Math.min(59, step));
  const row = flat[i], leg = row.leg;
  const seatABot = leg === 1 ? findBot(log.botX) : findBot(log.botY);
  const seatBBot = leg === 1 ? findBot(log.botY) : findBot(log.botX);
  const done = i >= 59;
  const leg1End = log.legs[0][29];
  const totalA = row.scoreA + (leg === 2 ? leg1End.scoreB : 0); // Seat A bot's leg-1 score sits in scoreB
  const totalB = row.scoreB + (leg === 2 ? leg1End.scoreA : 0);
  const card = (bot, seat, bid, cap, score) => `
    <div class="card ${row.winner === seat ? 'win' : ''}">
      <div class="name">${seat === 'A' ? '🟠' : '🔵'} Seat ${seat} · ${bot.name}${row.winner === seat ? ' ★' : ''}</div>
      <div class="tag">${bot.tagline}</div>
      <div style="display:flex;justify-content:space-between;align-items:end">
        <div><div class="small">TOTAL SCORE (both legs)</div><div class="big">${score}</div></div>
        <div style="text-align:right"><div class="small">SEALED BID</div><div class="bid">${bidTxt(bid)}</div></div>
      </div>
      <div class="small">capacity left <b style="font-size:22px;color:#fff">${cap} / 24</b></div>
      <div class="capbar"><div class="capfill" style="width:${cap / 24 * 100}%"></div></div>
    </div>`;
  const strip = (legNo) => `<div class="small">LEG ${legNo} ${legNo === 1 ? '(X in Seat A)' : '(seats swapped — Y in Seat A)'} — order winners 🟠A 🔵B</div>
    <div class="strip">${log.legs[legNo - 1].map((r, k) => {
      const future = mode === 'arena' && (legNo - 1) * 30 + k > i;
      return `<div class="chip ${future ? '' : r.winner === 'A' ? 'a' : r.winner === 'B' ? 'b' : 'none'} ${(legNo - 1) * 30 + k === i ? 'cur' : ''}">${future ? '·' : k + 1}</div>`;
    }).join('')}</div>`;
  return `${seedBar(log, mode === 'replay')}
  <div class="score">
    ${card(seatABot, 'A', row.bidA, row.capA, totalA)}
    <div class="card order"><div class="small">LEG ${leg}/2 · ORDER</div>
      <div class="big">${row.index + 1}<span style="font-size:34px;color:#9fb0dd">/30</span></div>
      <div style="font-size:23px">📦 size <b>${row.size}</b> · ceiling <b>${row.ceiling}</b> pts</div>
      <div style="font-size:20px;color:#ffd166">cost ${row.cost} (3/unit) · valid ${row.cost + 1}–${row.ceiling}</div>
      <div class="small">lowest valid bid wins · equal bids → Seat A</div></div>
    ${card(seatBBot, 'B', row.bidB, row.capB, totalB)}
  </div>
  ${mode === 'replay'
    ? `<div class="reason">WHY: ${esc(row.reason)}${row.winner ? ` · profit +${row.profit}` : ''}</div>`
    : `<div class="banner">${row.winner ? `★ Seat ${row.winner} takes order ${row.index + 1} — ${esc(row.reason)} · profit +${row.profit}` : `∅ ${esc(row.reason)}`}
       ${done ? ` · DUEL OVER: ${findBot(log.botX).name} ${log.totalX} — ${log.totalY} ${findBot(log.botY).name} ${log.winner === 'draw' ? '(draw)' : '· winner ' + findBot(log.winner).name}` : ''}</div>`}
  ${strip(1)}${strip(2)}`;
}
function controls(kind, st) {
  return `<div class="ctl"><label>Bot X <select id="${kind}-x">${botOptions(st.x)}</select></label>
    <label>Bot Y <select id="${kind}-y">${botOptions(st.y)}</select></label>
    <label>Seed <input id="${kind}-seed" value="${esc(st.seed)}" size="10"></label>
    <button id="${kind}-prev">⏮ step back</button>
    ${kind === 'arena' ? `<button id="arena-play">${st.playing ? '⏸ pause' : '▶ play'}</button>` : ''}
    <button id="${kind}-next">step forward ⏭</button>
    <span class="small">step ${st.step + 1} / 60 orders</span></div>`;
}
function bindDuel(kind) {
  const st = state[kind];
  const upd = () => { st.x = $(`#${kind}-x`).value; st.y = $(`#${kind}-y`).value;
    st.seed = $(`#${kind}-seed`).value || 'duel-42'; render(); };
  $(`#${kind}-x`).onchange = upd; $(`#${kind}-y`).onchange = upd; $(`#${kind}-seed`).onchange = upd;
  $(`#${kind}-prev`).onclick = () => { st.step = Math.max(0, st.step - 1); render(); };
  $(`#${kind}-next`).onclick = () => { st.step = Math.min(59, st.step + 1); render(); };
  if (kind === 'arena') $('#arena-play').onclick = () => {
    st.playing = !st.playing;
    clearInterval(timer);
    if (st.playing) timer = setInterval(() => {
      if (state.arena.step >= 59) { state.arena.playing = false; clearInterval(timer); }
      else state.arena.step++;
      render();
    }, 650);
    render();
  };
}
function renderArena() {
  const st = state.arena, log = runDuel(findBot(st.x), findBot(st.y), st.seed);
  $('#app').innerHTML = `<h2>⚔ Arena — <span>live sealed-bid duel</span></h2>${controls('arena', st)}${duelView(log, st.step, 'arena')}`;
  bindDuel('arena');
}
function renderReplay() {
  const st = state.replay, log = runDuel(findBot(st.x), findBot(st.y), st.seed);
  $('#app').innerHTML = `<h2>↺ Replay — <span>reopen any finished duel from its seed</span></h2>${controls('replay', st)}${duelView(log, st.step, 'replay')}`;
  bindDuel('replay');
}
function renderLeague() {
  const { rows, fixtures } = roundRobinLeaderboard(BUILTIN_BOTS);
  const medals = ['🥇', '🥈', '🥉', '4.'];
  $('#app').innerHTML = `<h2>🏆 Leaderboard — <span>round-robin, every pair in both seat orders</span></h2>
  <div class="grid2"><div class="card"><table><tr><th>#</th><th>Bot</th><th>W</th><th>D</th><th>L</th><th>League pts</th><th>Avg score</th></tr>
  ${rows.map((r, i) => `<tr><td class="medal">${medals[i]}</td><td><b>${r.bot.name}</b><div class="small">${r.bot.tagline}</div></td>
    <td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td><b style="font-size:30px;color:#ffd166">${r.points}</b></td><td>${r.avg.toFixed(1)}</td></tr>`).join('')}
  </table><div class="small">3 pts win · 1 draw · 0 loss · ${fixtures.length} duels, each duel = 30 orders ×2 legs, seats swapped</div>
  <div class="banner" style="margin-top:16px">🏆 Champion: ${rows[0].bot.name} — ${rows[0].w}W ${rows[0].d}D ${rows[0].l}L · ${rows[0].points} pts · avg ${rows[0].avg.toFixed(1)}</div>
  <div class="small">Every fixture seed is shown — reopen any of them on the Replay screen and step through all 60 orders. Same seed + same bots always produce the identical duel log and hash.</div></div>
  <div class="card"><h2 style="font-size:22px">Fixtures</h2><table style="font-size:17px">
  ${fixtures.map((f) => `<tr><td>${findBot(f.x).name} vs ${findBot(f.y).name}</td><td class="small">${f.seed}</td><td><b>${f.totalX}–${f.totalY}</b></td></tr>`).join('')}
  </table></div></div>`;
}
function devPanel(log) {
  return `<div class="card"><h2 style="font-size:22px">&lt;/&gt; Developer — bot interface</h2>
  <pre>defineBot(id, name, tagline, (state) =&gt; bid | PASS)
// state = { size, ceiling, cost, capacityLeft,
//           orderIndex, ordersLeft, seat }
// valid: cost &lt; bid &lt;= ceiling, capacity fits
exportDuelLog(log) / importDuelLog(json)
hashDuelLog(log) -&gt; #${hashDuelLog(log)}</pre>
  <div class="small">Duel-log JSON (Developer screen exports / imports the full file):</div>
  <pre>{ "format": "botarena-duel-log/1",
  "seed": "${esc(log.seed)}", "hash": "${hashDuelLog(log)}",
  "botX": "${log.botX}", "botY": "${log.botY}",
  "totalX": ${log.totalX}, "totalY": ${log.totalY},
  "legs": [ [30 orders], [30 orders] ] }</pre>
  <div class="small">Import re-checks the hash — an edited log is rejected. Add a bot: defineBot(...) in builtin-bots.js, append to VERSIONED_BOTS, reload.</div></div>`;
}
function renderCompare() {
  const st = state.compare;
  const opps = BUILTIN_BOTS.filter((b) => b.id !== st.x && b.id !== st.y).slice(0, 3);
  while (opps.length < 3) opps.push(BUILTIN_BOTS[opps.length]);
  const r = compareBotVersions(findBot(st.x), findBot(st.y), opps.slice(0, 3));
  const delta = r.yTotal - r.xTotal;
  $('#app').innerHTML = `<h2>⇄ Version comparison — <span>same 3 opponents, same seeds</span></h2>
  <div class="ctl"><label>Version X <select id="cmp-x">${botOptions(st.x)}</select></label>
  <label>Version Y <select id="cmp-y">${botOptions(st.y)}</select></label>
  <span style="font-size:24px">total X <b>${r.xTotal}</b> → Y <b>${r.yTotal}</b>
  <span class="${delta >= 0 ? 'diff' : 'neg'}">(${delta >= 0 ? '+' : ''}${delta})</span></span></div>
  <div class="grid2"><div>
  <div class="card"><table style="font-size:19px"><tr><th>Opponent</th><th>Seed</th><th>X duel</th><th>Y duel</th></tr>
  ${r.matches.map((m) => `<tr><td>${findBot(m.opp).name}</td><td class="small">${m.seed}</td>
    <td>${m.xScore}–${m.xOpp}</td><td><b>${m.yScore}–${m.yOpp}</b></td></tr>`).join('')}</table></div>
  <div class="card" style="margin-top:12px"><h2 style="font-size:22px">Orders where the result changed (${r.changed.length})</h2>
  <table style="font-size:16px"><tr><th>vs</th><th>Leg·Order</th><th>Size/Ceil</th><th>X</th><th>Y</th></tr>
  ${r.changed.filter((c, i) => i % Math.ceil(r.changed.length / 6) === 0).slice(0, 6).map((c) => `<tr><td>${findBot(c.opp).name} <span class="small">${c.seed}</span></td><td>L${c.leg} #${c.order}</td>
    <td>${c.size} / ${c.ceiling}</td><td>${c.x}</td><td class="diff">${c.y}</td></tr>`).join('')}</table></div></div>
  ${devPanel(runDuel(findBot(st.x), opps[0], 'duel-42'))}</div>`;
  $('#cmp-x').onchange = (e) => { st.x = e.target.value; render(); };
  $('#cmp-y').onchange = (e) => { st.y = e.target.value; render(); };
}
function renderDev() {
  const log = runDuel(findBot('taktik-v2'), findBot('sprint'), state.arena.seed);
  $('#app').innerHTML = `<h2>&lt;/&gt; Developer — <span>write a bot, export / import duel logs</span></h2>
  <div class="grid2"><div class="card"><pre>// A bot is a JS function: visible state in, bid or PASS out.
import { defineBot, clampBid, PASS } from './bot-interface.js';

export const myBot = defineBot('mine', 'Mine', 'margin 4', (state) =&gt; {
  // state: { size, ceiling, cost, capacityLeft,
  //          orderIndex, ordersLeft, seat }
  if (state.capacityLeft &lt; state.size) return PASS;
  return clampBid(state.cost + 4, state); // cost &lt; bid &lt;= ceiling
});
// Add it: append to VERSIONED_BOTS in builtin-bots.js.
// Deterministic only: no Math.random, no Date.</pre>
  <div class="ctl"><label>Try it — margin <input id="dev-margin" type="number" value="4" min="1" max="20" style="width:70px"></label>
  <button id="dev-add">register “Mine” &amp; open Arena</button></div>
  <div class="small" id="dev-msg">Registered bots join every bot picker instantly.</div></div>
  <div class="card"><h2 style="font-size:22px">Duel-log JSON · seed ${esc(log.seed)} · hash #${hashDuelLog(log)}</h2>
  <textarea id="dev-json">${esc(exportDuelLog(log))}</textarea>
  <div class="ctl" style="margin-top:10px"><button id="dev-export">export current duel</button>
  <button id="dev-import">import &amp; verify hash</button></div>
  <div class="small" id="dev-status">Import checks format botarena-duel-log/1, 2×30 orders, and the log hash.</div></div></div>`;
  $('#dev-add').onclick = () => {
    const m = Math.max(1, +$('#dev-margin').value || 4);
    customBot = defineBot('mine', 'Mine', `custom margin ${m}`, (s) =>
      s.capacityLeft < s.size ? PASS : clampBid(s.cost + m, s));
    state.arena.x = 'mine'; screen = 'arena'; render();
  };
  $('#dev-export').onclick = () => { $('#dev-json').value = exportDuelLog(log);
    $('#dev-status').textContent = `Exported seed ${log.seed}, hash #${hashDuelLog(log)}.`; };
  $('#dev-import').onclick = () => {
    try { const l = importDuelLog($('#dev-json').value);
      $('#dev-status').textContent = `✓ Import OK: ${l.botX} vs ${l.botY}, seed ${l.seed}, ${l.totalX}–${l.totalY}, hash #${hashDuelLog(l)} verified.`;
    } catch (e) { $('#dev-status').textContent = '✗ ' + e.message; }
  };
}
function render() {
  $('#nav').innerHTML = SCREENS.map(([id, label]) =>
    `<button data-s="${id}" class="${screen === id ? 'on' : ''}">${label}</button>`).join('');
  document.querySelectorAll('#nav button').forEach((b) => b.onclick = () => { screen = b.dataset.s; render(); });
  ({ arena: renderArena, replay: renderReplay, league: renderLeague, compare: renderCompare, dev: renderDev })[screen]();
}
render();
