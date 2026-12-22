// Four deterministic reference bots (+ v1/v2 variants for version comparison).
import { defineBot, clampBid, PASS } from './bot-interface.js';
const sprint = defineBot('sprint', 'Sprint', 'bids cost+2, wins volume', (s) =>
  s.ceiling > s.cost ? clampBid(s.cost + 2, s) : PASS);
const margeV1 = defineBot('marge-v1', 'Marge v1', 'holds out for +55% margin', (s) => {
  const want = Math.ceil(s.cost * 1.55);
  return want <= s.ceiling ? clampBid(want, s) : PASS;
});
const margeV2 = defineBot('marge-v2', 'Marge v2', 'margin scales with ceiling headroom', (s) => {
  if (s.ceiling <= s.cost) return PASS;
  return clampBid(s.cost + Math.max(2, Math.round((s.ceiling - s.cost) * 0.45)), s);
});
function taktik(aggression) {
  return (s) => {
    if (s.ceiling <= s.cost || s.capacityLeft < s.size) return PASS;
    const scarcity = s.capacityLeft / Math.max(1, s.ordersLeft); // cap per order left
    const late = s.orderIndex >= 22;
    let margin = scarcity > 1.1 ? 3 : scarcity > 0.7 ? 5 : 8;
    if (late && s.capacityLeft >= s.size * 2) margin = 2; // spend it or lose it
    margin = Math.max(1, Math.round(margin * aggression));
    const bid = s.cost + margin;
    return bid <= s.ceiling ? bid : (late ? clampBid(s.ceiling, s) : PASS);
  };
}
const taktikV1 = defineBot('taktik-v1', 'Taktik v1', 'adapts to capacity + orders left', taktik(0.75));
const taktikV2 = defineBot('taktik-v2', 'Taktik v2', 'capacity-priced margins, late spend-down', taktik(1.4));
const zufall = defineBot('zufall-fix', 'Zufall-fix', 'seeded pseudo-random margin', (s) => {
  if (s.ceiling <= s.cost) return PASS;
  let h = (s.orderIndex + 1) * 2654435761 ^ s.size * 40503 ^ s.ceiling * 65599 ^ s.capacityLeft * 31;
  h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); h ^= h >>> 15;
  const span = s.ceiling - s.cost;
  return clampBid(s.cost + 1 + ((h >>> 0) % span), s);
});
export const BUILTIN_BOTS = [sprint, margeV2, taktikV2, zufall];
export const VERSIONED_BOTS = [sprint, margeV1, margeV2, taktikV1, taktikV2, zufall];
export const botById = (id) => VERSIONED_BOTS.find((b) => b.id === id) || BUILTIN_BOTS[0];
