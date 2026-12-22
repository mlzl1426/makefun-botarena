// Duel-log export / import / hash: same seed + same bots => identical log bytes.
export function hashDuelLog(log) {
  const text = JSON.stringify([log.seed, log.botX, log.botY, log.legs, log.totalX, log.totalY]);
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    h1 = Math.imul(h1 ^ text.charCodeAt(i), 16777619);
    h2 = Math.imul(h2 + text.charCodeAt(i), 31) ^ (h1 >>> 13);
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).slice(0, 12);
}
export function exportDuelLog(log) {
  return JSON.stringify({ format: 'botarena-duel-log/1', hash: hashDuelLog(log), ...log }, null, 1);
}
export function importDuelLog(json) {
  const log = JSON.parse(json);
  if (log.format !== 'botarena-duel-log/1' || !Array.isArray(log.legs) || log.legs.length !== 2
      || log.legs.some((l) => l.length !== 30)) throw new Error('not a botarena-duel-log/1 with 2x30 orders');
  if (log.hash !== hashDuelLog(log)) throw new Error('log hash mismatch — file was edited');
  return log;
}
