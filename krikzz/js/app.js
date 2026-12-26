/**
 * app.js
 * Application Bootstrapper, UI State Coordinator, Toast Notifications,
 * Profile Modal, and Future Backend API / WebSocket Integration Adapter.
 */

(function (global) {
  "use strict";

  const Krikbuzz = (global.Krikbuzz = global.Krikbuzz || {});

  /**
   * Future backend API & WebSocket contract registry.
   * Currently inactive in frontend-only demo mode; no secrets or keys stored here.
   */
  const API_CONTRACTS = Object.freeze({
    baseUrl: "",
    wsUrl: "ws://localhost:8080/ws",
    endpoints: {
      health: "/api/health",
      signup: "/api/auth/signup",
      login: "/api/auth/login",
      matches: "/api/matches",
      ballsSince: (id, seq) => `/api/matches/${encodeURIComponent(id)}/balls?since=${encodeURIComponent(seq)}`,
      predictions: (id) => `/api/matches/${encodeURIComponent(id)}/predictions`,
      leaderboard: (id) => `/api/matches/${encodeURIComponent(id)}/leaderboard`,
      chat: (id) => `/api/matches/${encodeURIComponent(id)}/chat`,
      ask: (id) => `/api/matches/${encodeURIComponent(id)}/ask`,
      wsMatch: (id, since = 0) => `ws://localhost:8080/ws?matchId=${encodeURIComponent(id)}&since=${encodeURIComponent(since)}`
    }
  });

  /**
   * Lightweight toast notification queue.
   */
  class ToastManager {
    constructor(containerId = "toast-container") {
      this.container = document.getElementById(containerId);
    }

    show(message, tone = "success", durationMs = 3600) {
      if (!this.container) return;
      const toast = document.createElement("div");
      toast.className = `toast toast--${tone}`;
      toast.setAttribute("role", "status");

      const dot = document.createElement("span");
      dot.className = "toast__dot";
      dot.setAttribute("aria-hidden", "true");

      const text = document.createElement("span");
      text.textContent = message;

      toast.appendChild(dot);
      toast.appendChild(text);
      this.container.appendChild(toast);

      global.setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, durationMs);
    }
  }

  /**
   * Stubbed transport layer showing how WebSocket / REST integration connects
   * without altering simulator UI consumers.
   */
  class BackendTransportStub {
    constructor(contracts) {
      this.contracts = contracts;
      this.mode = "demo-simulator";
    }

    getWebSocketUrl(matchId = "demo", since = 0) {
      return this.contracts.endpoints.wsMatch(matchId, since);
    }
  }

  function initNavigation() {
    const mobileBtn = document.getElementById("mobile-menu-btn");
    const mobileNav = document.getElementById("mobile-nav");
    const navLinks = document.querySelectorAll(".nav-link");

    if (mobileBtn && mobileNav) {
      mobileBtn.addEventListener("click", () => {
        const isHidden = mobileNav.hasAttribute("hidden");
        if (isHidden) {
          mobileNav.removeAttribute("hidden");
          mobileBtn.setAttribute("aria-expanded", "true");
        } else {
          mobileNav.setAttribute("hidden", "");
          mobileBtn.setAttribute("aria-expanded", "false");
        }
      });

      mobileNav.querySelectorAll("a").forEach((link) => {
        link.addEventListener("click", () => {
          mobileNav.setAttribute("hidden", "");
          mobileBtn.setAttribute("aria-expanded", "false");
        });
      });
    }

    navLinks.forEach((link) => {
      link.addEventListener("click", () => {
        navLinks.forEach((item) => item.classList.remove("is-active"));
        link.classList.add("is-active");
      });
    });
  }

  function initProfileModal(leaderboard, toast) {
    const modal = document.getElementById("profile-modal");
    const profileBtn = document.getElementById("profile-btn");
    const footerApiBtn = document.getElementById("footer-api-btn");
    const closeBtn = document.getElementById("close-modal-btn");
    const form = document.getElementById("profile-form");
    const nameInput = document.getElementById("profile-name-input");

    if (!modal) return;

    const openModal = () => {
      const user = leaderboard.getCurrentUser();
      if (nameInput && user) {
        nameInput.value = user.name;
      }
      modal.removeAttribute("hidden");
      if (nameInput) nameInput.focus();
    };

    const closeModal = () => {
      modal.setAttribute("hidden", "");
    };

    if (profileBtn) profileBtn.addEventListener("click", openModal);
    if (footerApiBtn) footerApiBtn.addEventListener("click", openModal);
    if (closeBtn) closeBtn.addEventListener("click", closeModal);

    modal.addEventListener("click", (e) => {
      if (e.target && e.target.dataset && e.target.dataset.closeModal === "true") {
        closeModal();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !modal.hasAttribute("hidden")) {
        closeModal();
      }
    });

    if (form && nameInput) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const trimmed = nameInput.value.trim();
        if (!trimmed) {
          toast.show("Display name cannot be empty.", "warning");
          return;
        }
        leaderboard.updateUserProfile(trimmed);
        toast.show(`Profile updated to ${trimmed}`, "success");
        closeModal();
      });
    }
  }

  function initApp() {
    const toast = new ToastManager();
    const transport = new BackendTransportStub(API_CONTRACTS);
    const simulator = new Krikbuzz.MatchSimulator();
    const scoreboard = new Krikbuzz.ScoreboardView();
    const leaderboard = new Krikbuzz.LeaderboardManager();

    const predictions = new Krikbuzz.PredictionsManager({
      onNotify: (msg, tone) => toast.show(msg, tone),
      onSettled: (result) => leaderboard.recordUserPredictionResult(result)
    });

    const askMatch = new Krikbuzz.AskMatchAssistant({
      getMatchState: () => simulator.getState()
    });

    const chat = new Krikbuzz.CommunityChat({
      getCurrentUser: () => leaderboard.getCurrentUser(),
      onNotify: (msg, tone) => toast.show(msg, tone)
    });

    // Simulator UI controls
    const connectionIndicator = document.getElementById("connection-indicator");
    const connectionLabel = document.getElementById("connection-label");
    const simToggleBtn = document.getElementById("sim-toggle-btn");
    const simToggleLabel = document.getElementById("sim-toggle-label");
    const simToggleIcon = document.getElementById("sim-toggle-icon");
    const simResetBtn = document.getElementById("sim-reset-btn");
    const simCountdownFill = document.getElementById("sim-countdown-fill");

    function updateSimulatorStatusUI(isRunning, isComplete = false) {
      if (connectionIndicator && connectionLabel) {
        connectionIndicator.classList.toggle("is-paused", !isRunning);
        connectionLabel.textContent = isComplete
          ? "Innings End"
          : isRunning
            ? "Live Feed"
            : "Paused";
      }
      if (simToggleBtn && simToggleLabel && simToggleIcon) {
        simToggleBtn.disabled = isComplete;
        simToggleBtn.setAttribute("aria-pressed", String(!isRunning));
        simToggleLabel.textContent = isComplete
          ? "Innings Complete"
          : isRunning
            ? "Pause Simulator"
            : "Resume Simulator";
        simToggleIcon.innerHTML = isRunning
          ? '<rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" />'
          : '<polygon points="6 4 20 12 6 20 6 4" />';
      }
    }

    // Subscribe UI modules to simulator event bus
    simulator.subscribe((eventName, payload, state) => {
      if (eventName === "ball") {
        scoreboard.render(state, true);
        predictions.handleDelivery(payload, state);
        if (payload.isWicket) {
          toast.show(`WICKET! ${payload.batter} (${payload.ballLabel})`, "error", 3200);
        } else if (payload.type === "6") {
          toast.show(`SIX by ${payload.batter}! Score: ${state.totalRuns}/${state.wickets}`, "success", 2600);
        }
      } else if (eventName === "status") {
        updateSimulatorStatusUI(payload.isRunning, payload.isInningsComplete);
      } else if (eventName === "inningsComplete") {
        scoreboard.render(state, false);
        predictions.render(state);
        updateSimulatorStatusUI(false, true);
        toast.show(`1st Innings Complete: India ${state.totalRuns}/${state.wickets} (${Krikbuzz.SimulatorUtils.formatOvers(state.legalBalls)} ov)`, "success", 5000);
      } else if (eventName === "reset") {
        predictions.reset();
        scoreboard.render(state, false);
        predictions.render(state);
        askMatch.seedWelcomeMessage();
        updateSimulatorStatusUI(true, false);
        toast.show("Demo innings reset to 138/3 (14.2 overs).", "success");
      }
    });

    // Control button listeners
    const handleToggle = () => {
      if (simulator.getState().isInningsComplete) {
        toast.show("Innings complete! Click Reset Demo to replay.", "warning");
        return;
      }
      const running = simulator.toggle();
      toast.show(running ? "Live simulator resumed." : "Live simulator paused.", running ? "success" : "warning");
    };

    if (connectionIndicator) connectionIndicator.addEventListener("click", handleToggle);
    if (simToggleBtn) simToggleBtn.addEventListener("click", handleToggle);
    if (simResetBtn) simResetBtn.addEventListener("click", () => simulator.reset());

    // Smooth countdown bar for 3-second delivery tick
    global.setInterval(() => {
      if (simCountdownFill) {
        simCountdownFill.style.width = `${simulator.getTickProgressPercent().toFixed(1)}%`;
      }
    }, 100);

    // Initial render & startup
    initNavigation();
    initProfileModal(leaderboard, toast);
    const initialState = simulator.getState();
    scoreboard.render(initialState, false);
    predictions.render(initialState);
    leaderboard.render();
    updateSimulatorStatusUI(true, false);
    simulator.start();

    // Expose safe debug/integration handle on Krikbuzz namespace
    Krikbuzz.app = {
      simulator,
      scoreboard,
      predictions,
      leaderboard,
      askMatch,
      chat,
      toast,
      transport,
      API_CONTRACTS
    };
  }

  document.addEventListener("DOMContentLoaded", initApp);
})(window);
