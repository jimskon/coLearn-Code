import React from 'react';

/** Reminder of the coding screen's keyboard shortcuts. */
export default function HotkeyBar() {
  return (
    <div className="hotkey-bar small text-muted">
      <span><kbd>1</kbd>–<kbd>9</kbd> choose an option of the highlighted code</span>
      <span>The highlight moves to the next code after each choice; click a code to move it</span>
      <span><kbd>Ctrl</kbd>+<kbd>Enter</kbd> save and go to the next uncoded question</span>
      <span><kbd>Alt</kbd>+<kbd>←</kbd>/<kbd>→</kbd> previous / next question</span>
      <span><kbd>Alt</kbd>+<kbd>F</kbd> flag for discussion</span>
    </div>
  );
}
