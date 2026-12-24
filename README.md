# Christmas Lost

A short pixel-art adventure about what really matters at Christmas. Play it in your browser:
**https://tsark.github.io/christmas-lost/**

Works on computers (keyboard and mouse) and phones (touch). Up to a few friends can play together:
press Esc, choose **Generate Multiplayer Code**, and share the code.

From the main menu, **PvP and Mini Games** leads to an online lobby where characters from the story can duel, fight in
teams or in a free-for-all. Over the river are four mini games for one to four players: Endless Waves, a Boss Challenge that
changes every hour, a Sled Race and the Lamplighters. The lobby's server (`server/lobby.js`) runs on Cloudflare; `wrangler.jsonc` says how it is published.

No build step: it's plain HTML, CSS and JavaScript (`index.html`, `css/`, `js/`).
