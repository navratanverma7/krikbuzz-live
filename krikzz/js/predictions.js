/**
 * predictions.js
 * Interactive Over Prediction Module.
 *
 * Rules:
 * - Predicts runs India will score in the upcoming over: 0-5, 6-10, or 11+.
 * - Allows strictly 1 prediction per user per over.
 * - Locks predictions when a new over begins (and during the final over / innings end).
 * - Automatically settles submitted predictions when the target over completes.
 */

(function (global) {
  "use strict";

  const Krikbuzz = (global.Krikbuzz = global.Krikbuzz || {});

  const OPTION_LABELS = {
    "0-5": "0–5 runs",
    "6-10": "6–10 runs",
    "11+": "11+ runs"
  };

  const POINTS_REWARD = 25;

  function matchesBucket(runs, option) {
    if (option === "0-5") return runs <= 5;
    if (option === "6-10") return runs >= 6 && runs <= 10;
    if (option === "11+") return runs >= 11;
    return false;
  }

  class PredictionsManager {
    constructor({ onNotify, onSettled }) {
      this.onNotify = onNotify || (() => {});
      this.onSettled = onSettled || (() => {});
      this.selectedOption = null;
      this.predictionsByOver = {}; // { [overNumber]: { overNumber, option, status, actualRuns, points } }
      this.history = [];

      this.els = {
        statusPill: document.getElementById("prediction-status-pill"),
        targetDesc: document.getElementById("prediction-target-desc"),
        optionBtns: document.querySelectorAll(".prediction-option"),
        submitBtn: document.getElementById("submit-prediction-btn"),
        feedback: document.getElementById("prediction-feedback"),
        historyList: document.getElementById("prediction-history")
      };

      this.bindEvents();
    }

    bindEvents() {
      this.els.optionBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          if (btn.disabled) return;
          this.selectedOption = btn.dataset.option || null;
          this.updateOptionUI();
          this.updateSubmitButton();
        });
      });

      if (this.els.submitBtn) {
        this.els.submitBtn.addEventListener("click", () => this.submit());
      }
    }

    /**
     * Determines current prediction window state from MatchState.
     * - While Over N is in its opening balls (ball 1 or 2 of Over N >= 16), predictions lock
     *   to clearly enforce "Lock predictions when an over begins".
     * - Once ball 3+ of Over N is reached (and N < 20), next over (N + 1) opens for prediction.
     */
    getWindowContext(state) {
      if (state.isInningsComplete) {
        return {
          isLocked: true,
          reason: "Innings complete — predictions closed.",
          targetOver: state.maxOvers,
          statusText: "Closed • Innings End",
          pillClass: "status-pill--done"
        };
      }

      const currentOver = Math.floor(state.legalBalls / 6) + 1; // 1..20
      const ballsInCurrentOver = state.legalBalls % 6; // 0..5

      // Final over (Over 20) in progress: no next over left
      if (currentOver >= state.maxOvers) {
        return {
          isLocked: true,
          reason: `Over ${currentOver} is in progress (final over).`,
          targetOver: currentOver,
          statusText: `Locked • Over ${currentOver}`,
          pillClass: "status-pill--locked"
        };
      }

      // Lock window right when an over begins (first 2 legal balls of any newly started over >= 16)
      if (currentOver >= 16 && (ballsInCurrentOver === 0 || ballsInCurrentOver === 1 || ballsInCurrentOver === 2)) {
        return {
          isLocked: true,
          reason: `Over ${currentOver} has just begun — predictions are locked until mid-over.`,
          targetOver: currentOver,
          statusText: `Locked • Over ${currentOver} live`,
          pillClass: "status-pill--locked"
        };
      }

      const targetOver = currentOver + 1;
      const existing = this.predictionsByOver[targetOver];
      if (existing) {
        return {
          isLocked: true,
          alreadySubmitted: true,
          existing,
          reason: `Prediction locked in for Over ${targetOver}: ${OPTION_LABELS[existing.option]}.`,
          targetOver,
          statusText: `Submitted • Over ${targetOver}`,
          pillClass: "status-pill--done"
        };
      }

      return {
        isLocked: false,
        targetOver,
        reason: `Pick India's total runs for Over ${targetOver} before it begins. (+${POINTS_REWARD} pts)`,
        statusText: `Open • Over ${targetOver}`,
        pillClass: "status-pill--accent"
      };
    }

    submit() {
      if (!this.lastState || !this.selectedOption) return;
      const ctx = this.getWindowContext(this.lastState);

      if (ctx.isLocked) {
        this.showFeedback(ctx.reason, "warning");
        this.onNotify(ctx.reason, "warning");
        return;
      }

      const record = {
        overNumber: ctx.targetOver,
        option: this.selectedOption,
        status: "pending",
        actualRuns: null,
        points: 0,
        createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };

      this.predictionsByOver[ctx.targetOver] = record;
      this.history.unshift(record);
      this.selectedOption = null;

      this.showFeedback(
        `Prediction submitted for Over ${record.overNumber}: ${OPTION_LABELS[record.option]}. Good luck!`,
        "success"
      );
      this.onNotify(`Locked in ${OPTION_LABELS[record.option]} for Over ${record.overNumber}!`, "success");
      this.render(this.lastState);
    }

    /**
     * Checks if a completed over settles any user prediction.
     */
    handleDelivery(delivery, state) {
      if (delivery.overCompleted && delivery.completedOverNumber) {
        const pred = this.predictionsByOver[delivery.completedOverNumber];
        if (pred && pred.status === "pending") {
          const actualRuns = delivery.completedOverRuns;
          const won = matchesBucket(actualRuns, pred.option);
          pred.status = won ? "won" : "lost";
          pred.actualRuns = actualRuns;
          pred.points = won ? POINTS_REWARD : 0;

          if (won) {
            this.onNotify(
              `Over ${pred.overNumber} finished with ${actualRuns} runs! You won +${POINTS_REWARD} pts!`,
              "success"
            );
            this.showFeedback(
              `Winner! Over ${pred.overNumber} scored ${actualRuns} runs (${OPTION_LABELS[pred.option]}). +${POINTS_REWARD} pts added!`,
              "success"
            );
          } else {
            this.onNotify(
              `Over ${pred.overNumber} finished with ${actualRuns} runs. Your pick was ${OPTION_LABELS[pred.option]}.`,
              "warning"
            );
          }

          this.onSettled({
            overNumber: pred.overNumber,
            won,
            points: pred.points,
            actualRuns
          });
        }
      }

      this.render(state);
    }

    reset() {
      this.selectedOption = null;
      this.predictionsByOver = {};
      this.history = [];
      if (this.els.feedback) {
        this.els.feedback.setAttribute("hidden", "");
      }
    }

    render(state) {
      this.lastState = state;
      const ctx = this.getWindowContext(state);

      if (this.els.statusPill) {
        this.els.statusPill.textContent = ctx.statusText;
        this.els.statusPill.className = `status-pill ${ctx.pillClass}`;
      }

      if (this.els.targetDesc) {
        this.els.targetDesc.textContent = ctx.reason;
      }

      // Disable options if locked or already submitted for target over
      this.els.optionBtns.forEach((btn) => {
        const opt = btn.dataset.option;
        const isExistingPick = ctx.alreadySubmitted && ctx.existing && ctx.existing.option === opt;
        btn.disabled = ctx.isLocked;
        const checked = isExistingPick || (!ctx.isLocked && this.selectedOption === opt);
        btn.classList.toggle("is-selected", Boolean(checked));
        btn.setAttribute("aria-checked", String(Boolean(checked)));
      });

      this.updateSubmitButton(ctx);
      this.renderHistory(state);
    }

    updateOptionUI() {
      this.els.optionBtns.forEach((btn) => {
        const active = !btn.disabled && btn.dataset.option === this.selectedOption;
        btn.classList.toggle("is-selected", active);
        btn.setAttribute("aria-checked", String(active));
      });
    }

    updateSubmitButton(ctx) {
      if (!this.els.submitBtn) return;
      const currentCtx = ctx || (this.lastState ? this.getWindowContext(this.lastState) : { isLocked: true });
      if (currentCtx.alreadySubmitted) {
        this.els.submitBtn.disabled = true;
        this.els.submitBtn.textContent = `Submitted for Over ${currentCtx.targetOver}`;
        return;
      }
      if (currentCtx.isLocked) {
        this.els.submitBtn.disabled = true;
        this.els.submitBtn.textContent = "Predictions Locked";
        return;
      }
      this.els.submitBtn.disabled = !this.selectedOption;
      this.els.submitBtn.textContent = this.selectedOption
        ? `Submit ${OPTION_LABELS[this.selectedOption]} for Over ${currentCtx.targetOver}`
        : "Select an Option to Submit";
    }

    showFeedback(message, tone = "success") {
      if (!this.els.feedback) return;
      this.els.feedback.textContent = message;
      this.els.feedback.className = `inline-alert${tone === "warning" ? " inline-alert--warning" : ""}`;
      this.els.feedback.removeAttribute("hidden");
    }

    renderHistory(state) {
      if (!this.els.historyList) return;
      if (this.history.length === 0) {
        this.els.historyList.innerHTML = "";
        return;
      }

      const escapeHtml = Krikbuzz.ScoreboardUtils.escapeHtml;
      this.els.historyList.innerHTML = this.history
        .slice(0, 4)
        .map((item) => {
          let outcomeText = "Waiting for over";
          if (item.status === "pending") {
            const liveRuns = state.overRuns[item.overNumber];
            outcomeText = typeof liveRuns === "number" ? `Live: ${liveRuns} runs` : "Pending";
          } else if (item.status === "won") {
            outcomeText = `Won +${item.points} pts (${item.actualRuns} runs)`;
          } else {
            outcomeText = `Missed (${item.actualRuns} runs)`;
          }
          return `
            <div class="prediction-history__item">
              <span><strong>Over ${item.overNumber}</strong> • ${escapeHtml(OPTION_LABELS[item.option])}</span>
              <span class="${item.status === "won" ? "text-accent" : "muted-meta"}">${escapeHtml(outcomeText)}</span>
            </div>
          `;
        })
        .join("");
    }
  }

  Krikbuzz.PredictionsManager = PredictionsManager;
})(window);
