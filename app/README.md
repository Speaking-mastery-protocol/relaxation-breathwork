# Breathwork app (installable, works offline)

Address once published: https://speaking-mastery-protocol.github.io/relaxation-breathwork/app/

- **Android:** open the address in Chrome and tap Install.
- **Laptop:** open the address in Chrome or Edge and use Install in the address bar, or just use the page.
- **iPhone/iPad:** open it in Safari, Share, Add to Home Screen.

Breathworks, levels, sessions and MP3s are kept on each device. Library, "Copy my data to another device" moves everything except MP3s.

## Files
- `js/engine.js`: the breathing rules and the lungs' timing (fill, pulse, 30% top-off, 1-second return). Tests: `node --test tests/engine.test.js`.
- `js/run.js`: a session in progress (countdown, lungs, breath sound, stopping).
- `js/store.js`: saved data and the three built-in breathworks.
- `js/app.js`: the screens.
- `css/styles.css` and `css/mobile.css` are copies from the pronunciation phone app. Changes for this app are in `css/app.css`.
- `sw.js`: keeps the app's files on the device. New files must be added to its list. Updates show the second time the app is opened.
