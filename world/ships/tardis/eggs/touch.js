// A find with nothing to pick up: something that stands in a room and is the room's own, a statue or a fountain,
// and answers a touch or a sonic. The find gives it its line, its page in the journal and its sound; the room says
// what happens, by one function on the thing itself:
//
//   in the room     thing.name = 'weeping-angel';
//                   thing.userData.touch = (how, f) => { ... };      how is 'touch' or 'sonic'; f is the find (finds.js)
//   in list.js      touched({ id, name, room, at, reach, on: 'weeping-angel', line, sketch })
//
// The function returns the name of the sound to make, or nothing for the first of them, or false for none.
// at is its foot (in a room behind a sonic door [x, height, d]) and reach the box round it, standing on at.
// Unless it brings sounds of its own it grinds, stone over stone.
const act = (f, how) => {
  const thing = f.room.group.getObjectByName(f.spec.on);
  const sound = thing?.userData.touch?.(how, f);
  if (sound !== false) f.say(sound ?? Object.keys(f.spec.sound)[0]);
};

export const touched = ({ at, ...find }) => ({
  place: { at, free: true },
  hold: false,
  shadow: false,
  bare: true,                                       // there is nothing of its own to see
  sound: { grind: (s) => s.stone() },
  make() {},
  work: (f) => act(f, 'touch'),
  sonic: (f) => act(f, 'sonic'),
  ...find,
});
