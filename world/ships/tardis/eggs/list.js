// Every find in the ship but the sonics, the hat and the scarf, which eggs.js builds itself. Three lists, so that three
// builders can add to them at once: this folder's own, main/ for the console room, the corridors, the
// library, the pool, the wardrobe and the space under the grating, and rooms/ for the rooms behind the sonic doors.
import psychic from './psychic.js';
import glasses from './glasses.js';
import fobwatch from './fobwatch.js';
import postcard from './postcard.js';
import cricket from './cricket.js';
import journal from './journal.js';
import banana from './banana.js';
import diary from './diary.js';
import duck from './duck.js';
import writing from './writing.js';
import angel from './gallery-angel.js';
import { MAIN } from './main/index.js';
import { ROOMS } from './rooms/index.js';

export const LIST = [psychic, glasses, fobwatch, postcard, cricket, journal, banana, diary, duck, writing, angel, ...MAIN, ...ROOMS];
