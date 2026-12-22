// Deterministic sealed-bid duel engine: 30 orders, played twice, seats swapped.
import { visibleStateFor, isValidBid, PASS } from './bot-interface.js';
export const ORDERS_PER_DUEL = 30, START_CAPACITY = 24, COST_PER_UNIT = 3;
export const SEAT_PRIORITY = 'A'; // fixed: Seat A wins equal bids, shown in the UI
export function seedToInt(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function mulberry32(a) {
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function ordersFromSeed(seed) {
  const rnd = mulberry32(seedToInt(seed));
  return Array.from({ length: ORDERS_PER_DUEL }, (_, i) => ({
    index: i, size: 1 + Math.floor(rnd() * 5), ceiling: 8 + Math.floor(rnd() * 21),
  }));
}
export function resolveOrder(order, bidA, bidB, capA, capB) {
  const sA = visibleStateFor(order, 'A', capA, order.index, ORDERS_PER_DUEL);
  const sB = visibleStateFor(order, 'B', capB, order.index, ORDERS_PER_DUEL);
  const okA = isValidBid(bidA, sA), okB = isValidBid(bidB, sB);
  let winner = null, reason;
  if (okA && okB && bidA === bidB) { winner = SEAT_PRIORITY; reason = `equal bids ${bidA} — Seat ${SEAT_PRIORITY} priority wins`; }
  else if (okA && (!okB || bidA < bidB)) { winner = 'A'; reason = okB ? `lowest valid bid ${bidA} beats ${bidB}` : 'only valid bid'; }
  else if (okB) { winner = 'B'; reason = okA ? `lowest valid bid ${bidB} beats ${bidA}` : 'only valid bid'; }
  else reason = order.ceiling <= order.size * COST_PER_UNIT
    ? `ceiling ${order.ceiling} never beats cost ${order.size * COST_PER_UNIT} — nobody` : 'no valid bid — nobody';
  const winBid = winner === 'A' ? bidA : winner === 'B' ? bidB : null;
  return { winner, reason, profit: winner ? winBid - order.size * COST_PER_UNIT : 0 };
}
function playLeg(orders, seatA, seatB, leg) {
  let capA = START_CAPACITY, capB = START_CAPACITY, scoreA = 0, scoreB = 0;
  const rows = orders.map((order) => {
    const bidA = seatA.bid(visibleStateFor(order, 'A', capA, order.index, ORDERS_PER_DUEL)) ?? PASS;
    const bidB = seatB.bid(visibleStateFor(order, 'B', capB, order.index, ORDERS_PER_DUEL)) ?? PASS;
    const r = resolveOrder(order, bidA, bidB, capA, capB);
    if (r.winner === 'A') { capA -= order.size; scoreA += r.profit; }
    if (r.winner === 'B') { capB -= order.size; scoreB += r.profit; }
    return { leg, index: order.index, size: order.size, ceiling: order.ceiling, cost: order.size * 3,
      bidA, bidB, winner: r.winner, reason: r.reason, profit: r.profit,
      capA, capB, scoreA, scoreB };
  });
  return { rows, scoreA, scoreB, capA, capB };
}
// botX starts in Seat A in leg 1; leg 2 replays the same orders with seats swapped.
export function runDuel(botX, botY, seed) {
  const orders = ordersFromSeed(seed);
  const leg1 = playLeg(orders, botX, botY, 1);
  const leg2 = playLeg(orders, botY, botX, 2); // seat A = botY here
  const totalX = leg1.scoreA + leg2.scoreB, totalY = leg1.scoreB + leg2.scoreA;
  return { seed: String(seed), botX: botX.id, botY: botY.id, seatPriority: SEAT_PRIORITY,
    orders, legs: [leg1.rows, leg2.rows], totalX, totalY,
    winner: totalX === totalY ? 'draw' : totalX > totalY ? botX.id : botY.id };
}
