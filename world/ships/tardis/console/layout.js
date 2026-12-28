// Where everything on the six panels lies, in a panel's own measure: x across it, z down its slope from
// the rotor (-) to the rim (+), the console's drawing 1.25 of it to the collar, FIT of a metre each.
import { rounded, TAU } from './forge.js';

export const FIT = 0.8;
export const EDGE = 1.2;                            // how far out the panels reach, in under the collar's lip
export const FOOT = 0.575;                          // the drum round the rotor's foot, where they meet it
export const CENTRE = 0.925 * Math.cos(Math.PI / 6);
export const SLOPE = Math.atan2(0.2, 0.85 * Math.cos(Math.PI / 6));
const SIXTH = Math.PI / 6;

// A point 'r' out from the console's middle and 'w' round from the panel's.
export const onPanel = (r, w) => [r * Math.sin(w), (r * Math.cos(w) - CENTRE) / Math.cos(SLOPE)];

// The outline between the two legs, 'in_' in from it all round.
export function field(in_ = 0, n = 14) {
  const side = (r) => SIXTH - Math.asin(Math.min(0.9, (0.034 + in_) / r));
  const [r0, r1] = [FOOT + in_, EDGE - 0.028 - in_];
  return [
    ...Array.from({ length: n + 1 }, (_, i) => onPanel(r1, side(r1) * (1 - (2 * i) / n))),
    ...Array.from({ length: 7 }, (_, i) => onPanel(r0, side(r0) * (-1 + (2 * i) / 6))),
  ];
}
// Whether 'r' of room at x, z is inside that outline.
export function within(x, z, r) {
  const a = CENTRE + z * Math.cos(SLOPE);
  const out = Math.hypot(a, x);
  return out > FOOT + 0.02 + r && out < EDGE - 0.05 - r && Math.abs(x) < a * Math.tan(SIXTH) - 0.06 - r;
}

// The cast plates the controls are set in, corner by corner (rounded), a panel at a time. What is between them is glass.
const p = (...corners) => rounded(corners, 0.014, 4);
export const PLATES = [
  [
    p([-0.115, -0.13], [-0.14, -0.205], [-0.125, -0.243], [0.045, -0.243], [0.056, -0.21], [0.058, -0.135], [0.09, -0.128], [0.225, -0.13], [0.232, -0.02], [0.13, -0.008], [0.12, 0.05], [0.075, 0.075], [0.075, 0.155], [-0.115, 0.155], [-0.12, 0.23], [-0.215, 0.225], [-0.21, -0.03], [-0.115, -0.045]),
    p([-0.03, 0.165], [0.19, 0.16], [0.205, 0.24], [-0.045, 0.245]),
    p([-0.36, 0.008], [-0.245, 0.01], [-0.232, 0.13], [-0.23, 0.24], [-0.325, 0.24], [-0.37, 0.12]),
    p([0.245, -0.03], [0.335, -0.02], [0.362, 0.08], [0.395, 0.13], [0.385, 0.215], [0.275, 0.21], [0.262, 0.1], [0.243, 0.08]),
  ],
  [
    p([-0.17, -0.09], [-0.03, -0.09], [-0.02, 0.06], [-0.108, 0.075], [-0.108, 0.19], [-0.235, 0.19], [-0.24, 0.13], [-0.36, 0.13], [-0.362, 0.03], [-0.18, 0.025]),
    p([-0.035, -0.243], [0.105, -0.243], [0.11, -0.128], [-0.04, -0.128]),
    p([0.085, -0.115], [0.21, -0.115], [0.216, -0.062], [0.085, -0.062]),
    p([0.075, 0.095], [0.285, 0.095], [0.295, 0.24], [0.062, 0.24]),
    p([-0.41, 0.145], [-0.25, 0.15], [-0.247, 0.24], [-0.395, 0.245]),
    p([0.0, 0.145], [0.052, 0.14], [0.05, 0.24], [-0.01, 0.24]),
  ],
  [
    p([-0.27, -0.075], [-0.115, -0.09], [-0.085, 0.13], [-0.235, 0.155]),
    p([-0.125, -0.235], [0.125, -0.235], [0.13, -0.1], [0.075, -0.09], [0.06, -0.062], [-0.032, -0.062], [-0.05, -0.09], [-0.13, -0.1]),
    p([0.035, 0.05], [0.16, 0.05], [0.165, 0.152], [0.03, 0.152]),
    p([-0.345, 0.16], [-0.2, 0.16], [-0.2, 0.262], [-0.36, 0.262]),
    p([0.165, 0.135], [0.335, 0.135], [0.35, 0.245], [0.165, 0.245]),
  ],
  [
    p([-0.285, -0.095], [-0.16, -0.095], [-0.12, 0.0], [-0.11, 0.06], [0.08, 0.004], [0.11, 0.0], [0.115, 0.095], [0.1, 0.205], [-0.12, 0.185], [-0.13, 0.12], [-0.235, 0.12], [-0.255, 0.01]),
    p([-0.07, -0.245], [0.042, -0.245], [0.045, -0.165], [-0.073, -0.165]),
    p([0.112, 0.132], [0.25, 0.132], [0.262, 0.24], [0.106, 0.24]),
    p([0.232, -0.01], [0.315, -0.01], [0.375, 0.065], [0.375, 0.155], [0.29, 0.155], [0.285, 0.075], [0.232, 0.075]),
    p([-0.35, 0.125], [-0.255, 0.125], [-0.253, 0.225], [-0.36, 0.225]),
  ],
  [
    p([-0.12, 0.06], [0.12, 0.06], [0.125, 0.155], [0.095, 0.165], [0.092, 0.265], [-0.092, 0.265], [-0.095, 0.165], [-0.125, 0.155]),
    p([0.18, -0.085], [0.295, -0.085], [0.302, 0.03], [0.255, 0.045], [0.255, 0.2], [0.178, 0.2], [0.178, 0.045]),
    p([-0.245, 0.06], [-0.185, 0.06], [-0.18, 0.2], [-0.25, 0.2]),
  ],
  [
    p([-0.235, -0.065], [0.045, -0.075], [0.055, 0.105], [-0.225, 0.12]),
    p([-0.205, -0.158], [0.13, -0.158], [0.132, -0.085], [-0.205, -0.085]),
    p([-0.325, -0.118], [-0.215, -0.13], [-0.215, -0.025], [-0.3, -0.02]),
    p([-0.365, 0.16], [-0.19, 0.16], [-0.19, 0.24], [-0.385, 0.24]),
  ],
];

// The words by each small fitting: what its tag says, and how the tag lies ('up': read from the side, 'over': toward the rotor).
export const WORDS = {
  'helm-toggle-1': 'GALAXY', 'helm-toggle-2': 'SYSTEM', 'helm-toggle-3': 'PLANET', 'helm-toggle-4': 'CONTINENT', 'helm-toggle-5': 'STREET',
  'helm-button-1': 'CENTURY', 'helm-button-2': 'YEAR', 'helm-button-3': 'DAY', 'helm-button-4': 'HOUR', 'helm-button-5': 'MINUTE',
  'pump-toggle-1': 'ATOM ACC.', 'pump-toggle-2': 'FLUID LINK', 'pump-toggle-3': 'MERCURY', 'pump-toggle-4': 'BREAKER',
  'pump-rocker-1': 'GRAVITY', 'pump-rocker-2': 'HOSTILE', 'pump-rocker-3': 'EXT. LIGHT', 'pump-rocker-4': 'ISOMORPH', 'pump-rocker-5': 'AIR',
  'phone-toggle-1': 'TELEPATHIC', 'phone-toggle-2': 'TELEGRAPH', 'phone-toggle-3': 'BOOSTER', 'phone-toggle-4': 'RINGER',
  'phone-rocker-1': 'LINE ONE', 'phone-rocker-2': 'LINE TWO', 'phone-rocker-3': 'HOLD', 'phone-rocker-4': 'DO NOT DIST.',
  'back-toggle-1': 'TIME PATH', 'back-toggle-2': 'DRIFT', 'back-toggle-3': 'FEEDBACK',
  'back-toggle-4': 'BLUE STAB.', 'back-toggle-5': 'AIR SHELL', 'back-toggle-6': 'GRAVITY', 'back-toggle-7': 'ARTRON',
  'back-button-1': 'THROT.', 'back-button-2': 'RAND.', 'back-button-3': 'LOCK',
  'back-rocker-1': 'CELL ONE', 'back-rocker-2': 'CELL TWO', 'back-rocker-3': 'CELL THREE', 'back-rocker-4': 'RESERVE',
  'gyro-rocker-1': 'INERTIAL', 'gyro-rocker-2': 'STABILISE', 'gyro-rocker-3': 'BALANCE', 'gyro-rocker-4': 'BALLAST', 'gyro-rocker-5': 'TRIM', 'gyro-rocker-6': 'LEVEL',
  'keys-button-1': 'RETURN', 'keys-button-2': 'LINE', 'keys-button-3': 'TAB', 'keys-button-4': 'MARGIN',
};
export const OVER = new Set(['helm-toggle', 'pump-toggle', 'back-button']);
export const KNOBS = {
  'helm-knob-1': ['LIGHTS', ['AS WAS', 'DIM', 'BRIGHT', 'AS WAS', 'DIM', 'BRIGHT']],
  'pump-knob-1': ['VECTOR', ['0', '2', '4', '6', '8', '10']], 'pump-knob-2': ['ZIGZAG', ['A', 'B', 'C', 'D', 'E', 'F']], 'pump-knob-3': ['DIRECTION', ['N', 'NE', 'SE', 'S', 'SW', 'NW']],
  'phone-knob-1': ['TUNING', ['5', '6', '8', '10', '12', '16']], 'phone-knob-2': ['FINE', ['1', '2', '3', '4', '5', '6']],
  'back-knob-1': ['TRIM', ['-2', '-1', '0', '1', '2', '3']], 'back-knob-2': ['DRIFT', ['0', '1', '2', '3', '4', '5']], 'back-knob-3': ['LANDING', ['0', '15', '30', '45', '60', '90']],
  'gyro-knob-1': ['PITCH', ['0', '6', '12', '18', '24', '30']], 'gyro-knob-2': ['ROLL', ['0', '6', '12', '18', '24', '30']], 'gyro-knob-3': ['YAW', ['0', '6', '12', '18', '24', '30']],
};
export const LEVERTAGS = {
  'helm-lever-1': 'DOORS', 'helm-lever-2': 'LOOP', 'right-lever-1': 'DIMENSION|STABILISER', 'right-lever-2': 'TEMPORAL|GRACE', 'right-lever-3': 'ANTI|GRAVITY',
  'back-lever-1': 'FAST RETURN', 'back-lever-2': 'CHAMELEON|(STUCK)', 'left-lever-1': 'SHIELDS', 'left-lever-2': 'EMERGENCY|POWER',
};

// What has gathered on each panel, the largest first: each lies as near as it can to where it is wished.
export const LOADS = [
  [['cap', 0.015, 0.3], ['globe', -0.195, 0.29], ['board', 0.23, 0.27],
    ['flowers', -0.28, -0.1], ['compass', -0.34, 0.29], ['valve', 0.27, -0.11]],
  [['bell', 0.015, 0.01], ['globe', -0.115, 0.274], ['level', -0.35, -0.035],
    ['terminals', -0.18, -0.15], ['watch', 0.36, 0.13], ['fuses', -0.27, -0.06]],
  [['bell', -0.052, 0.25], ['globe', 0.273, 0.055], ['leftFlex', 0.4, 0.155],
    ['threads', 0.074, 0.263], ['tap', -0.27, -0.13], ['gears', -0.14, 0.26]],
  [['bell', 0.05, 0.278], ['cord', -0.16, 0.265], ['cap', 0.17, 0.069],
    ['globe', 0.179, 0.291], ['leftFlex', 0.35, 0.219], ['globe', -0.026, -0.069],
    ['rightFlex', -0.353, 0.046]],
  [['cord', -0.002, -0.133], ['cap', 0.174, 0.266], ['valve', -0.174, 0.266],
    ['terminals', -0.36, 0.135], ['stars', 0.32, 0.03], ['ammonite', -0.42, 0.31], ['games', 0.42, 0.29]],
  [['bell', 0.15, 0.078], ['globe', -0.055, 0.25], ['bobbin', 0.366, 0.155],
    ['quartz', 0.2, -0.15], ['marbles', 0.08, 0.29], ['reel', -0.3, 0.3], ['hourglass', -0.4, 0.3]],
];
export { TAU };
