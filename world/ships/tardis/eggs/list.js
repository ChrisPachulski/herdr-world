// Every find in the ship but the sonics, the hat and the scarf, which eggs.js builds itself. Three lists, so that three
// builders can add to them at once: this folder's own, main/ for the console room, the corridors, the
// library, the pool, the wardrobe and the space under the grating, and rooms/ for the rooms behind the sonic doors.
import fobwatch from './fobwatch.js';
import { MAIN } from './main/index.js';
import { ROOMS } from './rooms/index.js';

export const LIST = [fobwatch, ...MAIN, ...ROOMS];
