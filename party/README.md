# MoreSmiles Party — starter project

Static HTML/CSS/JavaScript, Firebase Realtime Database and optional Unity WebGL integration. No npm installation required. This is an unconnected starter, not a deployed or end-to-end tested service.

## Setup
1. Create a new Firebase project and register a web app. Enable Realtime Database in locked mode, plus Anonymous and Email/Password Authentication.
2. Copy the web app config, including `databaseURL`, into `js/firebase-config.js`.
3. In Authentication > Users, add your private host account. Copy its UID. Replace `REPLACE_WITH_HOST_UID` in `database.rules.json`. Paste the rules into Realtime Database > Rules and publish. Never publish an admin/service-account key or your host password. The web Firebase config is public by design.
4. Add your test and deployment domains in Authentication > Settings > Authorized domains as necessary. Start with VS Code Live Server on localhost (or `python -m http.server 8000` in this directory and open http://localhost:8000). Use HTTPS for production.
5. Open the menu, sign in as host, edit the bank or keep the examples, create a room and open the display link. Use a private/incognito browser or another device for players. Enter the room code or open the player link. Select MoreSmiles Arcade $200, claim one slot per team, let the game load, and press Start in the host panel. Tap the button to score. After time expires, press Close & award top score. Ties require a host decision. Back to board resumes trivia.
6. In a real party, use one device per team for challenges, test all of them, keep the host session private and verify scores. A client can fabricate its own game score; these rules protect host controls and other teams' entries, not competitive integrity. Anyone authenticated who knows the room code can read its public state. Do not store personal data. Delete old rooms in the Firebase console. A reload during a game may reset the game and lose recent score changes. Keep games open and allow a small host review before awarding points.

## Question bank
Two rounds, five categories, five clues each. Most included clues are placeholders. Save edited JSON in the host setup editor; copy it as a backup and do not change the bank while resuming an existing game. Answers are stored locally until revealed. Optional properties on a clue:
- `media`: `{ "type": "image", "url": "media/example.jpg" }` (image, audio, video; same-origin files)
- `arcade`: `{ "url": "demo.html", "seconds": 30 }` (same-origin direct game page; duration 10–180 sec)

The demo is a real clickable score test, not a Unity game. No phone buzzer, Final Jeopardy wager editor, built-in QR generator, or polished visual question editor yet. Use Chrome's built-in QR code sharing for the player URL if desired. The host explicitly closes the challenge to award points; the transaction prevents awarding a challenge twice.

## Unity 2022.3 integration
- In the Unity game project, copy `unity/JeopardyBridge.jslib` to `Assets/Plugins/WebGL/` and `unity/JeopardyScoreReporter.cs` to `Assets/Scripts/`. Attach the latter to a GameObject named `JeopardyBridge` in the gameplay scene. Keep the game in a waiting state and integrate its own start/reset/pause behavior with `CanPlay` / `ChallengeActive`; prevent scoring and gameplay progression outside active challenge mode. The supplied reporter does not automatically freeze existing games. Call `ReportScore(totalScore)` each time your scoring manager changes the score.
- Rebuild WebGL. Put `unity/arcade-bridge.js` beside the direct HTML page which calls `createUnityInstance`. Include `<script src="arcade-bridge.js"></script>` before the Unity loader initialization, and inside your existing `createUnityInstance(...).then(unityInstance => { ... })` add `if (window.partyUnityReady) window.partyUnityReady(unityInstance);` after the reporter object exists. If it lives in a later scene, delay the handshake until that scene is loaded. The Unity bridge only activates inside an iframe with the expected origin. The regular version of your game should continue working normally.
- Keep party page and game page on the same origin (e.g. both on https://moresmiles.games). Set the clue `arcade.url` to the direct game HTML, not a page with another nested iframe. For a separate test origin, use the built-in demo until both are deployed on the same origin.
- Score reports are high-water marks capped at 1,000,000. Adapt other game scoring to positive integer high scores. Updates are throttled at 250 ms, and the server rejects scores received after the deadline. For stronger accuracy, implement a controlled final-score protocol and server-side verification. Test desktop and actual phones; Unity WebGL support/performance on mobile varies.
