// The answers in the session window are buttons. A browser presses a button that has the
// keyboard when Space or Enter is pressed on it, and that would send an answer to an agent with
// one key. From the keyboard an answer takes two (a number, then Enter), which the window's own
// key handler counts; so on an answer button these keys are cancelled before the browser turns
// them into a click, and the handler still sees them. A mouse click still sends at once.

// The buttons for a waiting agent's dialog, in order: { key, cap, label, detail }. A button is only
// ever made for an answer the bridge read off the screen; for a screen it could not read
// (`sure` false) each is a key and says no more than which key it presses.
const press = (key, cap) => ({ key, cap, label: `Press ${cap}`, detail: '' });
const UP = { key: 'up', cap: 'Up', label: 'Answer above', detail: '' };
const DOWN = { key: 'down', cap: 'Down', label: 'Answer below', detail: '' };
const EMPTY = /^(?:Type something else|Tell Claude what to change)$/;   // what a text field says before anything is typed
export function answersOf(dialog) {
  if (!dialog || dialog.error) return [];
  if (dialog.sure === false) {
    const ways = dialog.tool === 'opencode' ? [press('left', 'Left'), press('right', 'Right')] : [press('up', 'Up'), press('down', 'Down')];
    if (dialog.tool === 'grok') ways.unshift(press('tab', 'Tab'));   // brings its keyboard back to a card it has left
    return [...ways, press('enter', 'Enter'), ...['1', '2', '3'].map((key) => press(key, key))];
  }
  if (typeof dialog.typing === 'string') {
    return [dialog.tool === 'grok' ? { key: 'esc', cap: 'Esc', label: 'Back to the answers', detail: '' } : { ...UP, label: 'Back to the answers' }, ...(EMPTY.test(dialog.typing) || !dialog.typing ? [] : [{ key: 'enter', cap: 'Enter', label: `Send “${dialog.typing}”`, detail: '' }])];
  }
  const on = dialog.choices?.find((choice) => choice.on);
  if (on) return [UP, DOWN, { key: 'enter', cap: 'Enter', label: `Accept “${on.label}”`, detail: '' }];
  // The last answer of a ticked list is its text field: its number goes there and ticks nothing.
  return [
    ...(dialog.options ?? []).filter((option) => option.key).map(({ key, label, detail = '', checked }) => ({ key, cap: key, label: checked === undefined || (dialog.sends && Number(key) === dialog.count) ? label : `${checked ? 'Untick' : 'Tick'} “${label}”`, detail })),
    ...(dialog.sends ? [{ key: 'enter', cap: 'Enter', label: `${dialog.sends.label} the ticked answers`, detail: '' }] : []),
    ...(dialog.more ? [UP, DOWN] : []),
  ];
}

// The button after the answers. Grok has none: its Esc neither answers a card nor closes it, and its
// refusal is one of the answers.
export const cancelOf = (dialog) => (dialog?.tool === 'grok' ? [] : [{ key: 'esc', cap: 'Esc', label: 'Cancel', detail: '' }]);

// What the owner has to know about the dialog beside its question, as sentences.
export function notesOf(dialog) {
  if (!dialog || dialog.error || dialog.sure === false) return [];
  return [
    typeof dialog.typing === 'string' && 'Its cursor is in a text field now: a number would be typed there and answer nothing.',
    dialog.more && `${dialog.more === true ? 'More answers are' : dialog.more === 1 ? 'One more answer is' : `${dialog.more} more answers are`} off its screen. Up and Down bring them in.`,
    dialog.cut && 'Part of this question is not on its screen.',
  ].filter(Boolean);
}

// What a number key does among answers with these keys, when `before` is what the last one picked or
// began: { key } of the answer it picks, { begun } for the first digit of answers past the ninth
// when no answer has that digit alone, or null. It only ever picks; Enter still sends.
export function numbered(keys, before, digit) {
  if (/^[1-9]$/.test(before ?? '') && keys.includes(before + digit)) return { key: before + digit };
  if (keys.includes(digit)) return { key: digit };
  return keys.some((key) => /^\d\d$/.test(key) && key[0] === digit) ? { begun: digit } : null;
}
export const begunLine = (digit) => `${digit}, and then its second digit. Any other key drops it.`;

export const UNREAD = 'This question could not be read. The foot of its screen is below, and each key here is pressed as it is.';

// Whether a keydown or keyup on an answer button is one the browser would make a click of.
export function cancelOnAnswer(event) {
  return event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar';
}

// Keep the browser from pressing `button` from the keyboard.
export function guardAnswer(button) {
  const hold = (event) => {
    if (cancelOnAnswer(event)) event.preventDefault();
  };
  button.addEventListener('keydown', hold);
  button.addEventListener('keyup', hold);
}
