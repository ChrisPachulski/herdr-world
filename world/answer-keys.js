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
