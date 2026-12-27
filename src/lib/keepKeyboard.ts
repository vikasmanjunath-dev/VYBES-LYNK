import type { MouseEvent } from 'react';

/** For a Send button beside a message box: tapping it must not take focus, or the phone's keyboard closes after every message. */
export const keepKeyboard = { onMouseDown: (e: MouseEvent) => e.preventDefault() };
