// The answers in the session window are buttons. A browser presses a button that has the
// keyboard when Space or Enter is pressed on it, and that would send an answer to an agent with
// one key. From the keyboard an answer takes two (a number, then Enter), which the window's own
// key handler counts; so on an answer button these keys are cancelled before the browser turns
// them into a click, and the handler still sees them. A mouse click still sends at once.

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

// The keys for a question this page could not read. The owner reads the foot of the screen and
// moves or accepts there; no number and no letter, which on an unread screen would be a guess.
const RAW_KEYS = [['up', 'Up', 'Answer above'], ['down', 'Down', 'Answer below'], ['left', 'Left', 'To the left'], ['right', 'Right', 'To the right'], ['tab', 'Tab', 'Next part'], ['enter', 'Enter', 'Accept what its screen highlights']];

// The buttons for a waiting agent's question, in order: [key, cap, label, detail, what], where
// `key` is what the keyboard picks the button by, `cap` is shown on it, and `what` is what a
// press asks the bridge for. Each answer the bridge read is a button whose cap is the number
// printed beside it on the agent's own screen, or its place in a list that has no numbers; the
// bridge is told which answer, never which key. A question that could not be read gets the bare
// keys instead. The last button, Cancel, is always Esc.
export function answerButtons(dialog) {
  const options = dialog?.options ?? [];
  const list = options.length ? options.map((option, i) => [option.key || String(i + 1), option.key || String(i + 1), option.label, option.detail ?? '', { answer: i }])
    : RAW_KEYS.map(([key, cap, label]) => [key, cap, label, '', { keys: [key] }]);
  return [...list, ['esc', 'Esc', 'Cancel', '', { keys: ['esc'] }]];
}
