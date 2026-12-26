/**
 * leaderboard.js
 * Fan leaderboard rendering with top-3 podium highlights, avatars,
 * correct prediction counts, and dynamic points updates.
 */

(function (global) {
  "use strict";

  const Krikbuzz = (global.Krikbuzz = global.Krikbuzz || {});

  const INITIAL_FANS = [
    { id: "fan-1", name: "Rohan Verma", initials: "RV", color: "#fbbf24", correct: 9, totalCalls: 12, points: 265, isUser: false },
    { id: "fan-2", name: "Meera Nair", initials: "MN", color: "#38bdf8", correct: 8, totalCalls: 12, points: 230, isUser: false },
    { id: "fan-3", name: "Kabir Singh", initials: "KS", color: "#fb923c", correct: 7, totalCalls: 11, points: 195, isUser: false },
    { id: "fan-4", name: "Ananya Rao", initials: "AR", color: "#a78bfa", correct: 6, totalCalls: 11, points: 165, isUser: false },
    { id: "user", name: "Aarav M.", initials: "AM", color: "#b4ff39", correct: 5, totalCalls: 9, points: 145, isUser: true },
    { id: "fan-5", name: "Dev Patel", initials: "DP", color: "#34d399", correct: 4, totalCalls: 10, points: 115, isUser: false }
  ];

  function getInitials(name) {
    const parts = String(name || "Fan").trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }

  class LeaderboardManager {
    constructor() {
      this.fans = INITIAL_FANS.map((f) => ({ ...f }));
      this.els = {
        podium: document.getElementById("leaderboard-podium"),
        list: document.getElementById("leaderboard-list"),
        navUsername: document.getElementById("nav-username"),
        navPoints: document.getElementById("nav-user-points"),
        modalPoints: document.getElementById("modal-user-points"),
        modalCorrect: document.getElementById("modal-user-correct")
      };
    }

    getCurrentUser() {
      return this.fans.find((f) => f.isUser);
    }

    updateUserProfile(newName) {
      const clean = String(newName || "").trim().slice(0, 24);
      if (!clean) return;
      const user = this.getCurrentUser();
      if (user) {
        user.name = clean;
        user.initials = getInitials(clean);
      }
      this.render();
    }

    recordUserPredictionResult({ won, points }) {
      const user = this.getCurrentUser();
      if (!user) return;
      user.totalCalls += 1;
      if (won) {
        user.correct += 1;
        user.points += points;
      }
      this.render();
    }

    getSortedFans() {
      return [...this.fans].sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        return b.correct - a.correct;
      });
    }

    render() {
      const escapeHtml = Krikbuzz.ScoreboardUtils.escapeHtml;
      const ranked = this.getSortedFans();
      const user = this.getCurrentUser();

      if (user) {
        if (this.els.navUsername) this.els.navUsername.textContent = user.name;
        if (this.els.navPoints) this.els.navPoints.textContent = `${user.points} pts`;
        if (this.els.modalPoints) this.els.modalPoints.textContent = String(user.points);
        if (this.els.modalCorrect) this.els.modalCorrect.textContent = String(user.correct);
      }

      const topThree = ranked.slice(0, 3);
      if (this.els.podium) {
        this.els.podium.innerHTML = topThree
          .map((fan, idx) => {
            const rank = idx + 1;
            return `
              <div class="podium-card podium-card--${rank}">
                <span class="podium-rank">#${rank}</span>
                <span class="fan-avatar" style="background:${escapeHtml(fan.color)}" aria-hidden="true">${escapeHtml(fan.initials)}</span>
                <span class="podium-name" title="${escapeHtml(fan.name)}">${escapeHtml(fan.name)}</span>
                <span class="podium-pts">${fan.points} pts</span>
                <span class="muted-meta">${fan.correct} correct</span>
              </div>
            `;
          })
          .join("");
      }

      if (this.els.list) {
        this.els.list.innerHTML = ranked
          .map((fan, idx) => {
            const rank = idx + 1;
            return `
              <div class="leaderboard-row${fan.isUser ? " is-user" : ""}" role="listitem">
                <div class="leaderboard-row__left">
                  <span class="leaderboard-row__rank">#${rank}</span>
                  <span class="fan-avatar" style="background:${escapeHtml(fan.color)}" aria-hidden="true">${escapeHtml(fan.initials)}</span>
                  <div class="leaderboard-row__info">
                    <span class="leaderboard-row__name">
                      <span>${escapeHtml(fan.name)}</span>
                      ${fan.isUser ? '<span class="you-tag">YOU</span>' : ""}
                    </span>
                    <span class="leaderboard-row__accuracy">${fan.correct} / ${fan.totalCalls} correct predictions</span>
                  </div>
                </div>
                <span class="leaderboard-row__pts">${fan.points} pts</span>
              </div>
            `;
          })
          .join("");
      }
    }
  }

  Krikbuzz.LeaderboardManager = LeaderboardManager;
})(window);
