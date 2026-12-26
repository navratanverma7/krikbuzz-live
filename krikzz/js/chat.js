/**
 * chat.js
 * Live Fan Community Chat with sliding-window rate limiting:
 * Maximum 5 messages per 10 seconds per user in the frontend demo.
 */

(function (global) {
  "use strict";

  const Krikbuzz = (global.Krikbuzz = global.Krikbuzz || {});

  const RATE_LIMIT_MAX = 5;
  const RATE_LIMIT_WINDOW_MS = 10000;
  const MAX_MESSAGE_LENGTH = 240;

  const SEED_MESSAGES = [
    {
      id: "m1",
      username: "Rohan Verma",
      initials: "RV",
      color: "#fbbf24",
      text: "Kohli pacing this innings so cleanly! 190+ looks very realistic from here.",
      time: "14:21",
      isSelf: false
    },
    {
      id: "m2",
      username: "Meera Nair",
      initials: "MN",
      color: "#38bdf8",
      text: "Locked in 6–10 runs for the next over. Zampa is tough to sweep.",
      time: "14:22",
      isSelf: false
    },
    {
      id: "m3",
      username: "Kabir Singh",
      initials: "KS",
      color: "#fb923c",
      text: "Suryakumar's fine-leg sweep off Maxwell was pure timing!",
      time: "14:23",
      isSelf: false
    }
  ];

  class CommunityChat {
    constructor({ getCurrentUser, onNotify }) {
      this.getCurrentUser = getCurrentUser;
      this.onNotify = onNotify || (() => {});
      this.messages = SEED_MESSAGES.map((m) => ({ ...m }));
      this.userTimestamps = [];
      this.cooldownTimer = null;

      this.els = {
        list: document.getElementById("chat-messages"),
        form: document.getElementById("chat-form"),
        input: document.getElementById("chat-input"),
        submitBtn: document.getElementById("chat-submit-btn"),
        warning: document.getElementById("chat-warning"),
        rateHint: document.getElementById("chat-rate-hint"),
        charCount: document.getElementById("chat-char-count")
      };

      this.bindEvents();
      this.render();
    }

    bindEvents() {
      if (this.els.form) {
        this.els.form.addEventListener("submit", (e) => {
          e.preventDefault();
          this.sendMessage();
        });
      }

      if (this.els.input && this.els.charCount) {
        this.els.input.addEventListener("input", () => {
          const len = this.els.input.value.length;
          this.els.charCount.textContent = `${len} / ${MAX_MESSAGE_LENGTH}`;
        });
      }
    }

    pruneWindow(now = Date.now()) {
      this.userTimestamps = this.userTimestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    }

    sendMessage() {
      if (!this.els.input) return;
      const text = this.els.input.value.trim();

      if (!text) {
        this.showWarning("Please type a message before sending.");
        return;
      }

      if (text.length > MAX_MESSAGE_LENGTH) {
        this.showWarning(`Messages must be ${MAX_MESSAGE_LENGTH} characters or fewer.`);
        return;
      }

      const now = Date.now();
      this.pruneWindow(now);

      if (this.userTimestamps.length >= RATE_LIMIT_MAX) {
        const oldest = this.userTimestamps[0];
        const waitSec = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000));
        const msg = `Slow down! Demo chat allows ${RATE_LIMIT_MAX} messages per 10 seconds. Try again in ${waitSec}s.`;
        this.showWarning(msg);
        this.onNotify(msg, "warning");
        this.startCooldownHint();
        return;
      }

      this.hideWarning();
      this.userTimestamps.push(now);

      const user = this.getCurrentUser() || { name: "Fan", initials: "FN", color: "#b4ff39" };
      const messageRecord = {
        id: `user-${now}`,
        username: user.name,
        initials: user.initials,
        color: user.color,
        text,
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        isSelf: true
      };

      this.messages.push(messageRecord);
      this.els.input.value = "";
      if (this.els.charCount) this.els.charCount.textContent = `0 / ${MAX_MESSAGE_LENGTH}`;

      this.updateRateHint();
      this.render();
    }

    updateRateHint() {
      if (!this.els.rateHint) return;
      this.pruneWindow();
      const remaining = Math.max(0, RATE_LIMIT_MAX - this.userTimestamps.length);
      this.els.rateHint.textContent = `${remaining} of ${RATE_LIMIT_MAX} messages left in 10s window`;
    }

    startCooldownHint() {
      if (this.cooldownTimer) global.clearInterval(this.cooldownTimer);
      this.cooldownTimer = global.setInterval(() => {
        const now = Date.now();
        this.pruneWindow(now);
        this.updateRateHint();
        if (this.userTimestamps.length < RATE_LIMIT_MAX) {
          this.hideWarning();
          global.clearInterval(this.cooldownTimer);
          this.cooldownTimer = null;
        }
      }, 500);
    }

    showWarning(text) {
      if (!this.els.warning) return;
      this.els.warning.textContent = text;
      this.els.warning.removeAttribute("hidden");
    }

    hideWarning() {
      if (!this.els.warning) return;
      this.els.warning.setAttribute("hidden", "");
    }

    render() {
      if (!this.els.list) return;
      const escapeHtml = Krikbuzz.ScoreboardUtils.escapeHtml;

      this.els.list.innerHTML = this.messages
        .map(
          (m) => `
            <div class="chat-msg${m.isSelf ? " is-self" : ""}">
              <span class="fan-avatar" style="background:${escapeHtml(m.color)}" aria-hidden="true">${escapeHtml(m.initials)}</span>
              <div class="chat-msg__body">
                <div class="chat-msg__header">
                  <span class="chat-msg__author">${escapeHtml(m.username)}${m.isSelf ? " (You)" : ""}</span>
                  <span class="chat-msg__time">${escapeHtml(m.time)}</span>
                </div>
                <p class="chat-msg__text">${escapeHtml(m.text)}</p>
              </div>
            </div>
          `
        )
        .join("");

      this.els.list.scrollTop = this.els.list.scrollHeight;
      this.updateRateHint();
    }
  }

  Krikbuzz.CommunityChat = CommunityChat;
})(window);
