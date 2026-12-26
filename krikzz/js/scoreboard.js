/**
 * scoreboard.js
 * Scoreboard metrics, batting/bowling tables, last-6-balls strip,
 * and ball-by-ball commentary feed rendering.
 */

(function (global) {
  "use strict";

  const Krikbuzz = (global.Krikbuzz = global.Krikbuzz || {});

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getTopScorer(state) {
    if (!state || !Array.isArray(state.batters) || state.batters.length === 0) {
      return null;
    }
    return state.batters.reduce((best, curr) => {
      if (!best) return curr;
      if (curr.runs > best.runs) return curr;
      if (curr.runs === best.runs && curr.balls < best.balls) return curr;
      return best;
    }, null);
  }

  function getBallPillClass(type) {
    if (type === "4") return "ball-pill ball-pill--four";
    if (type === "6") return "ball-pill ball-pill--six";
    if (type === "W") return "ball-pill ball-pill--wicket";
    if (type === "WD" || type === "NB") return "ball-pill ball-pill--extra";
    if (type === "0") return "ball-pill ball-pill--dot";
    return "ball-pill";
  }

  function getOutcomeLabel(delivery) {
    if (delivery.type === "4") return "FOUR";
    if (delivery.type === "6") return "SIX!";
    if (delivery.type === "W") return "WICKET";
    if (delivery.type === "WD") return "WIDE";
    if (delivery.type === "NB") return delivery.batRuns ? `NO BALL +${delivery.batRuns}` : "NO BALL";
    if (delivery.runs === 0) return "DOT";
    return `${delivery.runs} ${delivery.runs === 1 ? "RUN" : "RUNS"}`;
  }

  function getDeliveryCardModifier(delivery) {
    if (delivery.type === "W") return "delivery-card--wicket";
    if (delivery.type === "6") return "delivery-card--six";
    if (delivery.type === "4") return "delivery-card--four";
    if (!delivery.isLegal) return "delivery-card--extra";
    return "";
  }

  function getOutcomeBadgeModifier(delivery) {
    if (delivery.type === "W") return "outcome-badge--wicket";
    if (delivery.type === "6") return "outcome-badge--six";
    if (delivery.type === "4") return "outcome-badge--four";
    if (!delivery.isLegal) return "outcome-badge--extra";
    return "";
  }

  class ScoreboardView {
    constructor() {
      this.activeFilter = "all";
      this.els = {
        scoreTotal: document.getElementById("score-total"),
        scoreWickets: document.getElementById("score-wickets"),
        scoreMain: document.querySelector(".score-readout__main"),
        scoreOvers: document.getElementById("score-overs"),
        scoreRunRate: document.getElementById("score-run-rate"),
        scoreExtras: document.getElementById("score-extras"),
        inningsBadge: document.getElementById("innings-badge"),
        progressLabel: document.getElementById("progress-label"),
        progressBar: document.getElementById("innings-progress-bar"),
        progressFill: document.getElementById("innings-progress-fill"),
        currentOverNum: document.getElementById("current-over-num"),
        currentOverSlots: document.getElementById("current-over-slots"),
        lastSixBalls: document.getElementById("last-six-balls"),
        lastBallTag: document.getElementById("last-ball-tag"),
        activeBatters: document.getElementById("active-batters"),
        activeBowler: document.getElementById("active-bowler"),
        currentPartnership: document.getElementById("current-partnership"),
        fullBattingBody: document.getElementById("full-batting-body"),
        fullBowlingBody: document.getElementById("full-bowling-body"),
        toggleScorecardBtn: document.getElementById("toggle-scorecard-btn"),
        scorecardDrawer: document.getElementById("full-scorecard-drawer"),
        commentaryFeed: document.getElementById("commentary-feed"),
        filterTabs: document.querySelectorAll(".filter-tab"),
        heroProjected: document.getElementById("hero-projected"),
        heroBallsLeft: document.getElementById("hero-balls-left"),
        heroStriker: document.getElementById("hero-striker")
      };

      this.bindEvents();
    }

    bindEvents() {
      if (this.els.toggleScorecardBtn && this.els.scorecardDrawer) {
        this.els.toggleScorecardBtn.addEventListener("click", () => {
          const isHidden = this.els.scorecardDrawer.hasAttribute("hidden");
          if (isHidden) {
            this.els.scorecardDrawer.removeAttribute("hidden");
            this.els.toggleScorecardBtn.setAttribute("aria-expanded", "true");
            this.els.toggleScorecardBtn.textContent = "Hide Scorecard";
          } else {
            this.els.scorecardDrawer.setAttribute("hidden", "");
            this.els.toggleScorecardBtn.setAttribute("aria-expanded", "false");
            this.els.toggleScorecardBtn.textContent = "Full Scorecard";
          }
        });
      }

      this.els.filterTabs.forEach((tab) => {
        tab.addEventListener("click", () => {
          this.activeFilter = tab.dataset.filter || "all";
          this.els.filterTabs.forEach((btn) => {
            const active = btn === tab;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-selected", String(active));
          });
          if (this.lastState) {
            this.renderCommentary(this.lastState);
          }
        });
      });
    }

    render(state, pulseScore = false) {
      this.lastState = state;
      const { formatOvers, calculateRunRate } = Krikbuzz.SimulatorUtils;
      const oversStr = formatOvers(state.legalBalls);
      const runRate = calculateRunRate(state.totalRuns, state.legalBalls);
      const projected = Math.round(runRate * state.maxOvers);
      const ballsLeft = Math.max(0, state.maxLegalBalls - state.legalBalls);
      const pct = Math.min(100, (state.legalBalls / state.maxLegalBalls) * 100);
      const topScorer = getTopScorer(state);

      // Primary scoreboard
      this.els.scoreTotal.textContent = String(state.totalRuns);
      this.els.scoreWickets.textContent = String(state.wickets);
      this.els.scoreOvers.textContent = oversStr;
      this.els.scoreRunRate.textContent = runRate.toFixed(2);
      this.els.scoreExtras.textContent = String(state.extras.total);

      if (pulseScore && this.els.scoreMain) {
        this.els.scoreMain.classList.add("is-updated");
        global.setTimeout(() => {
          this.els.scoreMain.classList.remove("is-updated");
        }, 280);
      }

      // Innings badge
      if (state.isInningsComplete) {
        this.els.inningsBadge.textContent = "1st Innings • Complete";
        this.els.inningsBadge.className = "status-pill status-pill--done";
      } else {
        this.els.inningsBadge.textContent = "1st Innings • Live";
        this.els.inningsBadge.className = "status-pill status-pill--accent";
      }

      // Progress bar
      this.els.progressLabel.textContent = `${state.legalBalls} / ${state.maxLegalBalls} legal balls (${Math.round(pct)}%)`;
      this.els.progressBar.setAttribute("aria-valuenow", String(state.legalBalls));
      this.els.progressFill.style.width = `${pct.toFixed(2)}%`;

      // Current over dots
      const activeOverNum = state.isInningsComplete
        ? state.maxOvers
        : Math.floor(state.legalBalls / 6) + 1;
      this.els.currentOverNum.textContent = String(activeOverNum);

      const slotsHtml = [];
      for (let i = 0; i < 6; i++) {
        const ev = state.currentOverBallEvents[i];
        let cls = "over-dot";
        if (ev) {
          cls += ev.isWicket ? " is-wicket" : " is-filled";
        }
        slotsHtml.push(`<span class="${cls}" aria-hidden="true"></span>`);
      }
      this.els.currentOverSlots.innerHTML = slotsHtml.join("");

      // Last 6 balls
      this.els.lastSixBalls.innerHTML = state.lastSixBalls
        .map(
          (b) =>
            `<span class="${getBallPillClass(b.type)}" title="Ball ${escapeHtml(b.ballLabel)}: ${escapeHtml(b.pillText)}">${escapeHtml(b.pillText)}</span>`
        )
        .join("");

      const latest = state.deliveries[0];
      if (latest) {
        this.els.lastBallTag.textContent = `${latest.ballLabel} • ${getOutcomeLabel(latest)}`;
      }

      // Hero telemetry
      const striker = state.batters.find((b) => b.name === state.strikerName);
      if (this.els.heroProjected) this.els.heroProjected.textContent = String(projected);
      if (this.els.heroBallsLeft) this.els.heroBallsLeft.textContent = String(ballsLeft);
      if (this.els.heroStriker && striker) {
        this.els.heroStriker.textContent = `${striker.name.split(" ").pop()} ${striker.runs}*`;
      }

      // Active batters at crease
      const creaseBatters = state.batters.filter((b) => !b.isOut);
      this.els.activeBatters.innerHTML = creaseBatters
        .map((b) => {
          const isStriker = b.name === state.strikerName;
          const isTop = topScorer && topScorer.name === b.name;
          const sr = b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : "0.0";
          return `
            <div class="crease-row">
              <span class="crease-row__name">
                ${isStriker ? '<span class="striker-dot" title="On strike"></span>' : ""}
                <span>${escapeHtml(b.name)}${isStriker ? "*" : ""}</span>
                ${isTop ? '<span class="top-scorer-tag">TOP</span>' : ""}
              </span>
              <span class="crease-row__stats">
                <strong>${b.runs}</strong> (${b.balls}) <span class="muted">SR ${sr}</span>
              </span>
            </div>
          `;
        })
        .join("");

      // Active bowler
      const bowler = state.bowlers.find((b) => b.name === state.currentBowlerName);
      if (bowler) {
        const econ = bowler.legalBalls > 0
          ? (bowler.runs / (bowler.legalBalls / 6)).toFixed(2)
          : "0.00";
        this.els.activeBowler.innerHTML = `
          <div class="crease-row">
            <span class="crease-row__name">${escapeHtml(bowler.name)}</span>
            <span class="crease-row__stats">
              <strong>${bowler.wickets}-${bowler.runs}</strong> (${formatOvers(bowler.legalBalls)} ov) <span class="muted">ECON ${econ}</span>
            </span>
          </div>
          <div class="crease-row">
            <span class="muted-meta">Extras breakdown</span>
            <span class="muted-meta">${state.extras.wides} wd, ${state.extras.noBalls} nb</span>
          </div>
        `;
      }

      this.els.currentPartnership.textContent = `Partnership: ${state.partnership.runs} (${state.partnership.balls})`;

      // Full Scorecard Drawer Tables
      this.els.fullBattingBody.innerHTML = state.batters
        .map((b) => {
          const sr = b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(1) : "0.0";
          return `
            <tr>
              <td>
                <strong>${escapeHtml(b.name)}${!b.isOut && b.name === state.strikerName ? "*" : ""}</strong>
                <span class="batter-status">${escapeHtml(b.dismissal)}</span>
              </td>
              <td class="num"><strong>${b.runs}</strong></td>
              <td class="num">${b.balls}</td>
              <td class="num">${b.fours}</td>
              <td class="num">${b.sixes}</td>
              <td class="num">${sr}</td>
            </tr>
          `;
        })
        .join("");

      this.els.fullBowlingBody.innerHTML = state.bowlers
        .map((bw) => {
          const econ = bw.legalBalls > 0 ? (bw.runs / (bw.legalBalls / 6)).toFixed(2) : "0.00";
          return `
            <tr>
              <td><strong>${escapeHtml(bw.name)}</strong>${bw.name === state.currentBowlerName ? " •" : ""}</td>
              <td class="num">${formatOvers(bw.legalBalls)}</td>
              <td class="num">${bw.runs}</td>
              <td class="num"><strong>${bw.wickets}</strong></td>
              <td class="num">${econ}</td>
            </tr>
          `;
        })
        .join("");

      this.renderCommentary(state);
    }

    renderCommentary(state) {
      let items = state.deliveries;
      if (this.activeFilter === "boundary") {
        items = items.filter((d) => d.isBoundary);
      } else if (this.activeFilter === "wicket") {
        items = items.filter((d) => d.isWicket);
      }

      if (items.length === 0) {
        this.els.commentaryFeed.innerHTML = `
          <div class="empty-state">
            No deliveries match the <strong>${escapeHtml(this.activeFilter)}</strong> filter yet. Live updates continue every 3 seconds.
          </div>
        `;
        return;
      }

      this.els.commentaryFeed.innerHTML = items
        .map(
          (d) => `
            <article class="delivery-card ${getDeliveryCardModifier(d)}">
              <div class="delivery-card__top">
                <div class="delivery-card__meta">
                  <span class="over-tag">${escapeHtml(d.ballLabel)}</span>
                  <span class="matchup-text">${escapeHtml(d.bowler)} to ${escapeHtml(d.batter)}</span>
                </div>
                <span class="outcome-badge ${getOutcomeBadgeModifier(d)}">${escapeHtml(getOutcomeLabel(d))}</span>
              </div>
              <p class="delivery-card__desc">${escapeHtml(d.description)}</p>
              <div class="ai-commentary">
                <span class="ai-commentary__tag">AI INSIGHT</span>
                <span>${escapeHtml(d.aiCommentary)}</span>
              </div>
            </article>
          `
        )
        .join("");
    }
  }

  Krikbuzz.ScoreboardUtils = {
    escapeHtml,
    getTopScorer
  };
  Krikbuzz.ScoreboardView = ScoreboardView;
})(window);
