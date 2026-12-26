# Krikbuzz Live — AI-Powered Real-Time Cricket Match Centre

**Every ball. Every moment.**  
Krikbuzz Live is a responsive, dark-mode cricket match centre built strictly with **HTML5, CSS3, and Vanilla JavaScript (ES6+)** — zero frameworks, zero build tools, ready to run directly by opening `index.html`.

---

## Project Structure

```text
krikzz/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── simulator.js
│   ├── scoreboard.js
│   ├── predictions.js
│   ├── leaderboard.js
│   ├── ask-match.js
│   ├── chat.js
│   └── app.js
├── assets/
│   └── images/
│       ├── logo.svg
│       ├── india-flag.svg
│       ├── australia-flag.svg
│       └── avatar-default.svg
└── README.md
```

---

## Setup & Running Locally

1. **Direct Browser Open (Zero Setup):**
   - Double-click `index.html` or open it in any modern browser (`file:///.../index.html`).
   - Scripts use ordered `defer` loading under a clean `window.Krikbuzz` namespace so there are no ES-module CORS errors over `file://`.
2. **Optional Static Server:**
   ```bash
   python3 -m http.server 8080
   ```
   Then open `http://localhost:8080`.

---

## Implemented Features (Frontend Demo)

- **Sticky Navigation & Profile Modal:** Responsive navbar with live feed status pill (pause/resume toggle), mobile drawer, and customizable fan profile modal.
- **Hero & Live Telemetry:** Live match badge (`Match ID: demo`), projected score, balls remaining, active striker, and simulator controls (`Pause/Resume` & `Reset Demo`).
- **Live Scoreboard (`India vs Australia`):** Real-time score, wickets, cricket overs (`14.2`), dynamic run rate (`CRR`), extras, innings progress bar, current over ball dots, last 6 deliveries strip, crease batters, current bowler, and expandable full batting/bowling scorecard.
- **Ball-by-Ball Simulator & AI Commentary:** Adds a controlled simulated delivery every **3 seconds** using official T20 rules (legal balls advance overs; wides and no-balls add extras without incrementing legal ball count; wickets rotate batters; overs rotate strike & bowlers). Includes `All`, `4s & 6s`, and `Wickets` filters.
- **Next Over Predictions:** Interactive prediction cards (`0–5 runs`, `6–10 runs`, `11+ runs`), strict 1-prediction-per-over enforcement, automatic lock when a new over begins, and automatic settlement (+25 pts) when the predicted over ends.
- **Fan Leaderboard:** Highlighted Top-3 podium + full ranked fan list with avatars, accuracy counts, and live point updates.
- **Ask the Match (AI Assistant):** Grounded Q&A interface with suggested question chips, animated loading indicator, and truthful responses strictly derived from live `MatchState` (explicitly states when unverified data is absent).
- **Fan Community Chat:** Live message feed with avatars, timestamps, community moderation notice, character counter, and a sliding-window rate limit of **5 messages per 10 seconds**.

---

## Main JavaScript Modules

- `js/simulator.js` (`MatchSimulator`, `formatOvers`, `calculateRunRate`): Controlled T20 ball generator and subscriber event bus (`ball`, `status`, `inningsComplete`, `reset`).
- `js/scoreboard.js` (`ScoreboardView`, `getTopScorer`): Renders scoreboard, last 6 balls, crease/bowler telemetry, expandable full scorecard, and filtered ball-by-ball commentary.
- `js/predictions.js` (`PredictionsManager`): Manages over prediction windows, duplicate prevention, over-start locks, and end-of-over point settlement.
- `js/leaderboard.js` (`LeaderboardManager`): Sorts and renders podium + ranked list, updating user rank and points dynamically.
- `js/ask-match.js` (`AskMatchAssistant`, `answerFromMatchData`): Answers user match queries strictly from live verified state with an async adapter ready for Gemini backend calls.
- `js/chat.js` (`CommunityChat`): Renders community messages and enforces the 5-messages-per-10-seconds rate limit.
- `js/app.js` (`initApp`, `ToastManager`, `API_CONTRACTS`, `BackendTransportStub`): Wires all modules, modal interactions, toast notifications, and backend API/WebSocket contract definitions.

---

## Features Requiring Backend Integration

The frontend currently runs on a local deterministic demo simulator. Production persistence and multi-user sync require implementing these planned contracts (stubbed in `js/app.js` with no exposed API keys):

- `GET /api/health` — Backend service health check
- `POST /api/auth/signup` & `POST /api/auth/login` — Real fan authentication & JWT/session cookies
- `GET /api/matches` — Live & upcoming match catalog
- `GET /api/matches/:id/balls?since=<seq>` — Historical ball-by-ball catch-up
- `POST /api/matches/:id/predictions` — Persistent server-validated prediction submission & scoring
- `GET /api/matches/:id/leaderboard` — Global multi-user fan rankings
- `POST /api/matches/:id/chat` — Persistent moderated multi-user chat with server-side rate limiting
- `POST /api/matches/:id/ask` — Server-side Gemini API proxy grounded in live match telemetry
- `ws://localhost:8080/ws?matchId=demo&since=0` — Real-time WebSocket stream replacing `MatchSimulator`
