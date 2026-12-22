# Drive a desktop app with no API

Use when the only way to do the task is through a desktop program, with no API to call.

1. `computerCreate` or reuse one with `computerList`, then `computerDesktopStart` and check it with `computerDesktopStatus`.
2. Open the app and take a screenshot with `computerScreenshot`. Read the screen before you act.
3. Read the layout with `computerAccessibilityTree` when buttons and fields matter. It is more reliable than pixels.
4. Act one step at a time: `computerClick`, `computerType`, `computerPressKey`, `computerHotkey`. Take a new screenshot after each important step.
5. Stop before any step that saves, sends, submits, pays or deletes, and ask the owner first.

Pitfall: a screen that changed since your last look is a different screen. Look again before each click.
