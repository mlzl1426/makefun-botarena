// Round-robin leaderboard + bot version comparison, all from the real engine.
import { runDuel } from './duel-engine.js';
export function roundRobinLeaderboard(bots) {
  const table = new Map(bots.map((b) => [b.id,
    { bot: b, w: 0, d: 0, l: 0, points: 0, score: 0, duels: 0 }]));
  const fixtures = [];
  for (let i = 0; i < bots.length; i++) for (let j = 0; j < bots.length; j++) {
    if (i === j) continue; // both seat orders: every ordered pair plays
    const seed = `league-${i}${j}`; // distinct seed per ordered pair / seat order
    const log = runDuel(bots[i], bots[j], seed);
    fixtures.push({ x: bots[i].id, y: bots[j].id, seed, totalX: log.totalX, totalY: log.totalY });
    const X = table.get(bots[i].id), Y = table.get(bots[j].id);
    X.duels++; Y.duels++; X.score += log.totalX; Y.score += log.totalY;
    if (log.totalX > log.totalY) { X.w++; Y.l++; X.points += 3; }
    else if (log.totalX < log.totalY) { Y.w++; X.l++; Y.points += 3; }
    else { X.d++; Y.d++; X.points++; Y.points++; }
  }
  const rows = [...table.values()].map((r) => ({ ...r, avg: r.score / r.duels }))
    .sort((a, b) => b.points - a.points || b.avg - a.avg);
  return { rows, fixtures };
}
// X and Y each face the same 3 opponents on the same seeds; list changed orders.
export function compareBotVersions(botX, botY, opponents, seeds = ['duel-42', 'duel-99']) {
  const matches = [], changed = [];
  for (const opp of opponents) for (const seed of seeds) {
    const lx = runDuel(botX, opp, seed), ly = runDuel(botY, opp, seed);
    matches.push({ opp: opp.id, seed, xScore: lx.totalX, xOpp: lx.totalY,
      yScore: ly.totalX, yOpp: ly.totalY });
    for (let leg = 0; leg < 2; leg++) for (let k = 0; k < 30; k++) {
      const a = lx.legs[leg][k], b = ly.legs[leg][k];
      const cat = (row) => { // subject sits A in leg1, B in leg2
        const seat = leg === 0 ? 'A' : 'B';
        return row.winner === seat ? 'won' : row.winner ? 'lost' : 'nobody';
      };
      const subj = (row) => cat(row) === 'won' ? `won +${row.profit}` : cat(row);
      if (cat(a) !== cat(b))
        changed.push({ opp: opp.id, seed, leg: leg + 1, order: k + 1, size: a.size,
          ceiling: a.ceiling, x: subj(a), y: subj(b) });
    }
  }
  const sum = (key) => matches.reduce((n, m) => n + m[key], 0);
  return { matches, changed, xTotal: sum('xScore'), yTotal: sum('yScore'),
    xOppTotal: sum('xOpp'), yOppTotal: sum('yOpp') };
}
