/**
 * ask-match.js
 * Ask the Match — Grounded AI-style Q&A assistant.
 *
 * Strictly uses live MatchState telemetry. Never invents player stats,
 * historical career numbers, or external match facts that are absent.
 * Structured with a clean adapter method ready for future `POST /api/matches/:id/ask`
 * (Gemini API via backend proxy).
 */

(function (global) {
  "use strict";

  const Krikbuzz = (global.Krikbuzz = global.Krikbuzz || {});

  /**
   * Computes a strictly grounded answer from available match data only.
   * @param {string} rawQuestion
   * @param {object} state
   * @returns {string}
   */
  function answerFromMatchData(rawQuestion, state) {
    const q = String(rawQuestion || "").trim().toLowerCase();
    const { formatOvers, calculateRunRate } = Krikbuzz.SimulatorUtils;
    const { getTopScorer } = Krikbuzz.ScoreboardUtils;

    const overs = formatOvers(state.legalBalls);
    const runRate = calculateRunRate(state.totalRuns, state.legalBalls).toFixed(2);
    const topScorer = getTopScorer(state);
    const striker = state.batters.find((b) => b.name === state.strikerName);
    const nonStriker = state.batters.find((b) => b.name === state.nonStrikerName);
    const bowler = state.bowlers.find((b) => b.name === state.currentBowlerName);

    if (!q) {
      return "Please enter a question about the live match, such as the current score, run rate, or top scorer.";
    }

    // Explicitly refuse unverified external/missing data topics
    const unavailablePatterns = [
      "weather",
      "rain",
      "pitch",
      "toss",
      "umpire",
      "venue",
      "stadium",
      "crowd",
      "career",
      "average",
      "ranking",
      "world cup",
      "ipl",
      "schedule",
      "next match",
      "2nd innings",
      "second innings",
      "australia batting",
      "target",
      "win probability",
      "who will win"
    ];

    if (unavailablePatterns.some((kw) => q.includes(kw))) {
      return "That information is not present in the live match telemetry for Match ID: demo, so it cannot be verified from available match data.";
    }

    // Top scorer
    if (q.includes("top scorer") || q.includes("highest scorer") || q.includes("most runs") || q.includes("leading scorer")) {
      if (!topScorer) {
        return "Batting statistics are currently unavailable and cannot be verified.";
      }
      const sr = topScorer.balls > 0 ? ((topScorer.runs / topScorer.balls) * 100).toFixed(1) : "0.0";
      return `${topScorer.name} is currently the top scorer for ${state.teams.batting} with ${topScorer.runs} runs off ${topScorer.balls} balls (${topScorer.fours} fours, ${topScorer.sixes} sixes, SR ${sr})${topScorer.isOut ? `, ${topScorer.dismissal}` : " — currently not out"}.`;
    }

    // Run rate
    if (q.includes("run rate") || q.includes("crr") || q.includes("scoring rate")) {
      return `${state.teams.batting}'s current run rate is ${runRate} runs per over (${state.totalRuns} runs in ${overs} overs).`;
    }

    // Runs scored
    if (q.includes("how many runs") || q.includes("total runs") || (q.includes("runs") && !q.includes("next over"))) {
      return `${state.teams.batting} has scored ${state.totalRuns} runs for ${state.wickets} wickets in ${overs} overs (including ${state.extras.total} extras).`;
    }

    // Current score
    if (q.includes("current score") || q.includes("score") || q.includes("match status") || q.includes("how is india")) {
      return `Current score (Match ID: ${state.matchId}): ${state.teams.batting} ${state.totalRuns}/${state.wickets} after ${overs} overs vs ${state.teams.bowling}. Current run rate is ${runRate}.`;
    }

    // Wickets
    if (q.includes("wicket") || q.includes("out")) {
      const outBatters = state.batters.filter((b) => b.isOut);
      if (outBatters.length === 0) {
        return `${state.teams.batting} has not lost any wickets yet (${state.totalRuns}/0 in ${overs} overs).`;
      }
      const summary = outBatters.map((b) => `${b.name} (${b.runs}, ${b.dismissal})`).join("; ");
      return `${state.wickets} wicket${state.wickets === 1 ? "" : "s"} have fallen so far: ${summary}.`;
    }

    // Overs / balls remaining
    if (q.includes("over") || q.includes("balls left") || q.includes("remaining")) {
      const ballsLeft = Math.max(0, state.maxLegalBalls - state.legalBalls);
      return `${overs} of ${state.maxOvers} overs have been bowled (${state.legalBalls} legal balls, ${ballsLeft} balls remaining in the 1st innings).`;
    }

    // Crease / batters
    if (q.includes("batting") || q.includes("batter") || q.includes("batsman") || q.includes("crease") || q.includes("striker")) {
      if (!striker || !nonStriker) {
        return "Current crease batter data cannot be verified right now.";
      }
      return `At the crease: ${striker.name}* (${striker.runs} off ${striker.balls}b) and ${nonStriker.name} (${nonStriker.runs} off ${nonStriker.balls}b). Current partnership: ${state.partnership.runs} runs off ${state.partnership.balls} balls.`;
    }

    // Bowler
    if (q.includes("bowler") || q.includes("bowling")) {
      const topBowler = [...state.bowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
      return bowler
        ? `Current bowler: ${bowler.name} (${bowler.wickets}-${bowler.runs} in ${formatOvers(bowler.legalBalls)} overs). Leading ${state.teams.bowling} bowler so far: ${topBowler.name} (${topBowler.wickets}-${topBowler.runs}).`
        : "Bowler statistics are unavailable.";
    }

    // Last ball / recent balls
    if (q.includes("last ball") || q.includes("recent") || q.includes("last 6") || q.includes("last six")) {
      const latest = state.deliveries[0];
      const last6 = state.lastSixBalls.map((b) => b.pillText).join(", ");
      return latest
        ? `Latest delivery (${latest.ballLabel}): ${latest.bowler} to ${latest.batter} — ${latest.description} Last 6 balls: [${last6}].`
        : "No recent ball telemetry available yet.";
    }

    // Extras
    if (q.includes("extra") || q.includes("wide") || q.includes("no ball")) {
      return `Total extras conceded by ${state.teams.bowling}: ${state.extras.total} (${state.extras.wides} wides, ${state.extras.noBalls} no-balls).`;
    }

    // Specific player lookup from live scorecard
    const matchedBatter = state.batters.find((b) => q.includes(b.name.toLowerCase()) || q.includes(b.name.split(" ").pop().toLowerCase()));
    if (matchedBatter) {
      return `${matchedBatter.name}: ${matchedBatter.runs} runs off ${matchedBatter.balls} balls (${matchedBatter.fours} fours, ${matchedBatter.sixes} sixes) — ${matchedBatter.dismissal}.`;
    }

    const matchedBowler = state.bowlers.find((b) => q.includes(b.name.toLowerCase()) || q.includes(b.name.split(" ").pop().toLowerCase()));
    if (matchedBowler) {
      const econ = matchedBowler.legalBalls > 0 ? (matchedBowler.runs / (matchedBowler.legalBalls / 6)).toFixed(2) : "0.00";
      return `${matchedBowler.name}: ${matchedBowler.wickets} wicket${matchedBowler.wickets === 1 ? "" : "s"} for ${matchedBowler.runs} runs in ${formatOvers(matchedBowler.legalBalls)} overs (Economy ${econ}).`;
    }

    return "I can only verify facts present in the current live match telemetry (score, run rate, overs, batters, bowlers, extras, and recent balls). That specific detail cannot be verified from available match data.";
  }

  class AskMatchAssistant {
    constructor({ getMatchState }) {
      this.getMatchState = getMatchState;
      this.isThinking = false;
      this.els = {
        messages: document.getElementById("ask-messages"),
        form: document.getElementById("ask-form"),
        input: document.getElementById("ask-input"),
        submitBtn: document.getElementById("ask-submit-btn"),
        chips: document.querySelectorAll(".suggestion-chip")
      };

      this.bindEvents();
      this.seedWelcomeMessage();
    }

    bindEvents() {
      if (this.els.form) {
        this.els.form.addEventListener("submit", (e) => {
          e.preventDefault();
          const q = this.els.input ? this.els.input.value : "";
          this.ask(q);
        });
      }

      this.els.chips.forEach((chip) => {
        chip.addEventListener("click", () => {
          const question = chip.dataset.question || chip.textContent;
          this.ask(question);
        });
      });
    }

    seedWelcomeMessage() {
      if (!this.els.messages) return;
      this.els.messages.innerHTML = "";
      this.appendBubble(
        "ai",
        "Ask me anything about India vs Australia (Match ID: demo). I answer strictly from verified live scorecard and ball-by-ball data."
      );
    }

    appendBubble(role, text) {
      if (!this.els.messages) return null;
      const escapeHtml = Krikbuzz.ScoreboardUtils.escapeHtml;
      const div = document.createElement("div");
      div.className = `ask-bubble ask-bubble--${role}`;
      if (role === "ai") {
        div.innerHTML = `<span class="ask-bubble__meta">Krikbuzz AI • Verified Telemetry</span><span>${escapeHtml(text)}</span>`;
      } else {
        div.textContent = text;
      }
      this.els.messages.appendChild(div);
      this.els.messages.scrollTop = this.els.messages.scrollHeight;
      return div;
    }

    appendLoadingBubble() {
      if (!this.els.messages) return null;
      const div = document.createElement("div");
      div.className = "ask-bubble ask-bubble--ai";
      div.setAttribute("aria-label", "Assistant is analyzing live match data");
      div.innerHTML = `
        <span class="ask-bubble__meta">Analyzing live match data</span>
        <span class="typing-dots" aria-hidden="true"><span></span><span></span><span></span></span>
      `;
      this.els.messages.appendChild(div);
      this.els.messages.scrollTop = this.els.messages.scrollHeight;
      return div;
    }

    /**
     * Future backend adapter hook:
     * Replace local resolution with `fetch('/api/matches/demo/ask', { method: 'POST', ... })`
     * when the Gemini-backed server endpoint is connected.
     */
    async fetchAnswer(question) {
      const state = this.getMatchState();
      return new Promise((resolve) => {
        global.setTimeout(() => {
          resolve(answerFromMatchData(question, state));
        }, 480);
      });
    }

    async ask(rawQuestion) {
      const question = String(rawQuestion || "").trim();
      if (!question || this.isThinking) return;

      this.isThinking = true;
      if (this.els.input) this.els.input.value = "";
      if (this.els.submitBtn) this.els.submitBtn.disabled = true;

      this.appendBubble("user", question);
      const loader = this.appendLoadingBubble();

      try {
        const answer = await this.fetchAnswer(question);
        if (loader && loader.parentNode) {
          loader.parentNode.removeChild(loader);
        }
        this.appendBubble("ai", answer);
      } catch (err) {
        if (loader && loader.parentNode) {
          loader.parentNode.removeChild(loader);
        }
        this.appendBubble("ai", "Unable to query match telemetry right now. Please try again.");
      } finally {
        this.isThinking = false;
        if (this.els.submitBtn) this.els.submitBtn.disabled = false;
        if (this.els.input) this.els.input.focus();
      }
    }
  }

  Krikbuzz.AskMatchAssistant = AskMatchAssistant;
})(window);
