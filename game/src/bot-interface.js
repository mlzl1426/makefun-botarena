// Bot interface: a bot is a plain function visibleState -> integer bid | PASS.
export const PASS = null;
export function defineBot(id, name, tagline, bidFn) {
  return Object.freeze({ id, name, tagline, bid: bidFn });
}
export function visibleStateFor(order, seat, capacityLeft, orderIndex, ordersTotal) {
  return Object.freeze({
    orderIndex, ordersLeft: ordersTotal - orderIndex, ordersTotal,
    size: order.size, ceiling: order.ceiling, cost: order.size * 3,
    capacityLeft, seat,
  });
}
export function isValidBid(bid, state) {
  return Number.isInteger(bid) && bid > state.cost && bid <= state.ceiling
    && state.capacityLeft >= state.size;
}
export function clampBid(wanted, state) {
  if (state.capacityLeft < state.size) return PASS;
  const bid = Math.min(state.ceiling, Math.max(state.cost + 1, Math.round(wanted)));
  return bid > state.cost ? bid : PASS;
}
