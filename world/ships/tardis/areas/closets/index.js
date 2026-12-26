// The rooms behind the sonic doors, by the door's id (plan.js CLOSETS). Each file's build(ctx) fills
// ctx.room and may return idle(t, { feet }), run while its door stands open.
import * as art from './art.js';
import * as sickbay from './sickbay.js';
import * as observatory from './observatory.js';
import * as bathroom from './bathroom.js';
import * as reconfiguration from './reconfiguration.js';
import * as squash from './squash.js';
import * as laundry from './laundry.js';
import * as glass from './glass.js';
import * as greenhouse from './greenhouse.js';
import * as kitchen from './kitchen.js';
import * as starcharts from './starcharts.js';

export const ROOMS = { art, glass, sickbay, observatory, bathroom, reconfiguration, squash, laundry, greenhouse, kitchen, starcharts };
