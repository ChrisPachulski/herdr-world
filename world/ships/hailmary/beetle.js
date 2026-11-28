export const LOAD = 0.8;
export const FIRE = 1.6;
export const AWAY = 4.2;
export const SPACING = 0.32;

export function beetleStates(ages) {
  const states = ages.map((age) => (age === null ? 'STOWED' : age < LOAD ? 'LOADED' : age < AWAY ? 'LAUNCH' : 'AWAY'));
  const tracked = ages.findLast((age) => age !== null);
  const dot = tracked >= FIRE && tracked < AWAY ? (tracked - FIRE) / (AWAY - FIRE) : null;
  return { states, dot };
}
