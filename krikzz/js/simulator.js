/**
 * simulator.js
 * Controlled T20 cricket delivery simulator & event bus.
 *
 * Designed with a transport-agnostic subscriber pattern so the demo simulator
 * can later be swapped out for WebSocket (`ws://localhost:8080/ws?matchId=demo&since=0`)
 * or polling (`GET /api/matches/:id/balls?since=<seq>`) without changing UI modules.
 */

(function (global) {
  "use strict";

  const Krikbuzz = (global.Krikbuzz = global.Krikbuzz || {});

  const DELIVERY_INTERVAL_MS = 3000;
  const MAX_LEGAL_BALLS = 120; // 20 overs T20 innings
  const MAX_BOWLER_OVERS = 4;

  const REMAINING_BATTERS = [
    "Hardik Pandya",
    "Ravindra Jadeja",
    "Axar Patel",
    "Kuldeep Yadav",
    "Jasprit Bumrah",
    "Arshdeep Singh"
  ];

  /**
   * Formats legal ball count into standard cricket overs notation (e.g., 86 -> "14.2").
   * @param {number} legalBalls
   * @returns {string}
   */
  function formatOvers(legalBalls) {
    const completed = Math.floor(legalBalls / 6);
    const rem = legalBalls % 6;
    return `${completed}.${rem}`;
  }

  /**
   * Computes current run rate: totalRuns / (completedOvers + legalBallsInOver / 6).
   * @param {number} totalRuns
   * @param {number} legalBalls
   * @returns {number}
   */
  function calculateRunRate(totalRuns, legalBalls) {
    if (legalBalls <= 0) return 0;
    const oversFloat = Math.floor(legalBalls / 6) + (legalBalls % 6) / 6;
    return totalRuns / oversFloat;
  }

  /**
   * Creates a deep, internally consistent initial state for Match ID: demo.
   * Sum of batter runs (132) + extras (6) = 138 runs.
   * Sum of bowler legal balls (18+18+18+20+12) = 86 legal balls (14.2 overs).
   * @returns {object}
   */
  function createInitialMatchState() {
    const initialDeliveries = [
      {
        seq: 86,
        overNumber: 15,
        ballLabel: "14.2",
        bowler: "Adam Zampa",
        batter: "Suryakumar Yadav",
        runs: 1,
        batRuns: 1,
        extraRuns: 0,
        isLegal: true,
        isWicket: false,
        isBoundary: false,
        type: "1",
        pillText: "1",
        description: "91 kph googly tossed up on middle, eased down to long-on for a sharp single.",
        aiCommentary: "Smart strike rotation against Zampa — India keep the scoring rate ticking above 9.5 without taking undue risk.",
        scoreSnapshot: "138/3",
        oversSnapshot: "14.2",
        timestamp: "Live"
      },
      {
        seq: 85,
        overNumber: 15,
        ballLabel: "14.1",
        bowler: "Adam Zampa",
        batter: "Virat Kohli",
        runs: 1,
        batRuns: 1,
        extraRuns: 0,
        isLegal: true,
        isWicket: false,
        isBoundary: false,
        type: "1",
        pillText: "1",
        description: "89 kph leg-break outside off, punched crisply off the back foot to sweeper cover.",
        aiCommentary: "Kohli is targeting the big square pockets — 52* off 31 keeps India well on pace for 190+.",
        scoreSnapshot: "137/3",
        oversSnapshot: "14.1",
        timestamp: "Live"
      },
      {
        seq: 84,
        overNumber: 14,
        ballLabel: "13.6",
        bowler: "Glenn Maxwell",
        batter: "Suryakumar Yadav",
        runs: 4,
        batRuns: 4,
        extraRuns: 0,
        isLegal: true,
        isWicket: false,
        isBoundary: true,
        type: "4",
        pillText: "4",
        description: "94 kph dart on the pads, swept fine behind square for a scorching boundary!",
        aiCommentary: "Classic Suryakumar angle manipulation — finding the fine-leg gap beats Australia's deep square protection.",
        scoreSnapshot: "136/3",
        oversSnapshot: "13.6",
        timestamp: "Live"
      },
      {
        seq: 83,
        overNumber: 14,
        ballLabel: "13.5",
        bowler: "Glenn Maxwell",
        batter: "Suryakumar Yadav",
        runs: 0,
        batRuns: 0,
        extraRuns: 0,
        isLegal: true,
        isWicket: false,
        isBoundary: false,
        type: "0",
        pillText: "0",
        description: "Flat off-break cramping the batter for room, defended back toward the bowler.",
        aiCommentary: "Maxwell varies his pace well to force a rare dot ball in the middle overs.",
        scoreSnapshot: "132/3",
        oversSnapshot: "13.5",
        timestamp: "Live"
      },
      {
        seq: 82,
        overNumber: 14,
        ballLabel: "13.4",
        bowler: "Glenn Maxwell",
        batter: "Virat Kohli",
        runs: 6,
        batRuns: 6,
        extraRuns: 0,
        isLegal: true,
        isWicket: false,
        isBoundary: true,
        type: "6",
        pillText: "6",
        description: "Tossed up in the slot — Kohli dances down and launches it clean over long-on for SIX!",
        aiCommentary: "Momentum swing: stepping out nullifies Maxwell's bounce and brings up Kohli's half-century in style.",
        scoreSnapshot: "132/3",
        oversSnapshot: "13.4",
        timestamp: "Live"
      },
      {
        seq: 81,
        overNumber: 14,
        ballLabel: "13.3",
        bowler: "Glenn Maxwell",
        batter: "Suryakumar Yadav",
        runs: 1,
        batRuns: 1,
        extraRuns: 0,
        isLegal: true,
        isWicket: false,
        isBoundary: false,
        type: "1",
        pillText: "1",
        description: "Guided with soft hands toward short third for a quick single.",
        aiCommentary: "Good running keeps pressure on the ring fielders.",
        scoreSnapshot: "126/3",
        oversSnapshot: "13.3",
        timestamp: "Live"
      }
    ];

    return {
      matchId: "demo",
      format: "T20I",
      innings: 1,
      maxOvers: 20,
      maxLegalBalls: MAX_LEGAL_BALLS,
      isInningsComplete: false,
      teams: {
        batting: "India",
        battingCode: "IND",
        bowling: "Australia",
        bowlingCode: "AUS"
      },
      totalRuns: 138,
      wickets: 3,
      legalBalls: 86, // 14.2 overs
      seq: 86,
      extras: {
        total: 6,
        wides: 6,
        noBalls: 0
      },
      batters: [
        { name: "Rohit Sharma", runs: 38, balls: 24, fours: 4, sixes: 2, isOut: true, dismissal: "c Starc b Zampa" },
        { name: "Shubman Gill", runs: 14, balls: 11, fours: 2, sixes: 0, isOut: true, dismissal: "b Cummins" },
        { name: "Rishabh Pant", runs: 8, balls: 7, fours: 1, sixes: 0, isOut: true, dismissal: "lbw b Hazlewood" },
        { name: "Virat Kohli", runs: 52, balls: 31, fours: 6, sixes: 1, isOut: false, dismissal: "not out" },
        { name: "Suryakumar Yadav", runs: 20, balls: 13, fours: 2, sixes: 1, isOut: false, dismissal: "not out" }
      ],
      nextBatterIndex: 0,
      strikerName: "Virat Kohli",
      nonStrikerName: "Suryakumar Yadav",
      bowlers: [
        { name: "Pat Cummins", legalBalls: 18, runs: 26, wickets: 1, style: "pace" },
        { name: "Mitchell Starc", legalBalls: 18, runs: 31, wickets: 0, style: "pace" },
        { name: "Josh Hazlewood", legalBalls: 18, runs: 22, wickets: 1, style: "pace" },
        { name: "Adam Zampa", legalBalls: 20, runs: 34, wickets: 1, style: "spin" },
        { name: "Glenn Maxwell", legalBalls: 12, runs: 25, wickets: 0, style: "spin" }
      ],
      currentBowlerName: "Adam Zampa",
      partnership: { runs: 38, balls: 21 },
      overRuns: {
        14: 13,
        15: 2 // 14.1 (1) + 14.2 (1)
      },
      currentOverBallEvents: [
        { pillText: "1", type: "1", isLegal: true, isWicket: false },
        { pillText: "1", type: "1", isLegal: true, isWicket: false }
      ],
      lastSixBalls: initialDeliveries
        .slice(0, 6)
        .reverse()
        .map((d) => ({ pillText: d.pillText, type: d.type, ballLabel: d.ballLabel })),
      deliveries: initialDeliveries
    };
  }

  /**
   * Weighted realistic T20 outcome selector based on phase (middle vs death overs).
   * @param {number} currentOverNumber 1-indexed over (1..20)
   * @returns {object} outcome template
   */
  function pickDeliveryOutcome(currentOverNumber) {
    const isDeathOvers = currentOverNumber >= 16;
    const pool = isDeathOvers
      ? [
          { weight: 16, type: "0", batRuns: 0, extraRuns: 0, isLegal: true, isWicket: false },
          { weight: 28, type: "1", batRuns: 1, extraRuns: 0, isLegal: true, isWicket: false },
          { weight: 12, type: "2", batRuns: 2, extraRuns: 0, isLegal: true, isWicket: false },
          { weight: 2, type: "3", batRuns: 3, extraRuns: 0, isLegal: true, isWicket: false },
          { weight: 18, type: "4", batRuns: 4, extraRuns: 0, isLegal: true, isWicket: false },
          { weight: 11, type: "6", batRuns: 6, extraRuns: 0, isLegal: true, isWicket: false },
          { weight: 7, type: "W", batRuns: 0, extraRuns: 0, isLegal: true, isWicket: true },
          { weight: 4, type: "WD", batRuns: 0, extraRuns: 1, isLegal: false, isWicket: false },
          { weight: 2, type: "NB", batRuns: 1, extraRuns: 1, isLegal: false, isWicket: false }
        ]
      : [
          { weight: 24, type: "0", batRuns: 0, extraRuns: 0, isLegal: true, isWicket: false },
          { weight: 34, type: "1", batRuns: 1, extraRuns: 0, isLegal: true, isWicket: false },
          { weight: 12, type: "2", batRuns: 2, extraRuns: 0, isLegal: true, isWicket: false },
          { weight: 2, type: "3", batRuns: 3, extraRuns: 0, isLegal: true, isWicket: false },
          { weight: 13, type: "4", batRuns: 4, extraRuns: 0, isLegal: true, isWicket: false },
          { weight: 6, type: "6", batRuns: 6, extraRuns: 0, isLegal: true, isWicket: false },
          { weight: 5, type: "W", batRuns: 0, extraRuns: 0, isLegal: true, isWicket: true },
          { weight: 3, type: "WD", batRuns: 0, extraRuns: 1, isLegal: false, isWicket: false },
          { weight: 1, type: "NB", batRuns: 0, extraRuns: 1, isLegal: false, isWicket: false }
        ];

    const totalWeight = pool.reduce((sum, item) => sum + item.weight, 0);
    let roll = Math.random() * totalWeight;
    for (const item of pool) {
      roll -= item.weight;
      if (roll <= 0) return item;
    }
    return pool[0];
  }

  function buildCommentaryCopy(outcome, bowler, batter, state) {
    const isPace = bowler.style === "pace";
    const speed = isPace ? `${135 + Math.floor(Math.random() * 11)} kph` : `${86 + Math.floor(Math.random() * 9)} kph`;
    const crr = calculateRunRate(state.totalRuns, state.legalBalls).toFixed(2);

    switch (outcome.type) {
      case "0":
        return {
          description: isPace
            ? `${speed} hard length on off stump, ${batter.name} defends solidly into the covers.`
            : `${speed} drifted into the stumps, ${batter.name} pushes back down the pitch. No run.`,
          aiCommentary: `Dot-ball pressure: ${bowler.name} hits a disciplined line to keep the scoring rate at ${crr}.`
        };
      case "1":
        return {
          description: isPace
            ? `${speed} angled into the hips, tucked cleanly to deep square leg for a single.`
            : `${speed} flighted on middle, driven calmly to long-off for one.`,
          aiCommentary: `Low-risk strike rotation keeps the scoreboard moving and brings ${state.nonStrikerName} back on strike.`
        };
      case "2":
        return {
          description: `${speed} width outside off, ${batter.name} threads the gap through deep cover and races back for two.`,
          aiCommentary: `Sharp running between the wickets turns a boundary-saved shot into two valuable runs.`
        };
      case "3":
        return {
          description: `${speed} punched cleanly through extra cover; long chase from the sweeper holds it to three.`,
          aiCommentary: `Excellent placement in the deep pocket tests Australia's boundary relay.`
        };
      case "4":
        return {
          description: isPace
            ? `${speed} overpitched outside off — ${batter.name} leans in and drives it past mid-off for FOUR!`
            : `${speed} short and wide, ${batter.name} rocks back and cuts fiercely past point for FOUR!`,
          aiCommentary: `Boundary alert: ${batter.name} punishes the slightest error in length, lifting India's run rate to ${crr}.`
        };
      case "6":
        return {
          description: isPace
            ? `${speed} right in the arc — ${batter.name} holds his shape and sends it sailing over cow corner for SIX!`
            : `${speed} tossed up into the hitting zone — ${batter.name} deposits it ten rows back over long-on for SIX!`,
          aiCommentary: `Maximum impact! That six accelerates momentum and forces Australia to rethink field placements.`
        };
      case "W": {
        const ways = isPace
          ? ["c behind b " + bowler.name, "b " + bowler.name, "c mid-off b " + bowler.name]
          : ["c deep midwicket b " + bowler.name, "lbw b " + bowler.name, "st Carey b " + bowler.name];
        const dismissal = ways[Math.floor(Math.random() * ways.length)];
        return {
          dismissal,
          description: `WICKET! ${speed} beats ${batter.name} (${batter.runs} off ${batter.balls}b) — ${dismissal}!`,
          aiCommentary: `Big breakthrough for Australia! ${bowler.name} breaks the stand right as India looked to accelerate.`
        };
      }
      case "WD":
        return {
          description: `Wide ball! ${speed} sprays down the leg side beyond the tramline. 1 extra added.`,
          aiCommentary: `Bonus run without costing a legal delivery — ${bowler.name} must reload from the mark.`
        };
      case "NB":
        return {
          description: `No-ball! ${bowler.name} oversteps the front crease${outcome.batRuns ? ` and ${batter.name} sneaks a single` : ""}.`,
          aiCommentary: `Costly overstep gives India extra runs and keeps the over alive.`
        };
      default:
        return {
          description: `${speed} delivery completed.`,
          aiCommentary: `Live match telemetry updated.`
        };
    }
  }

  /**
   * Selects next eligible bowler who hasn't bowled 4 overs and didn't bowl the previous over.
   */
  function pickNextBowler(state) {
    const eligible = state.bowlers.filter(
      (b) => b.name !== state.currentBowlerName && b.legalBalls < MAX_BOWLER_OVERS * 6
    );
    if (eligible.length === 0) {
      return state.bowlers.find((b) => b.legalBalls < MAX_BOWLER_OVERS * 6) || state.bowlers[0];
    }
    // Prefer bowlers with fewer balls bowled for realistic T20 rotation
    eligible.sort((a, b) => a.legalBalls - b.legalBalls);
    return eligible[0];
  }

  class MatchSimulator {
    constructor() {
      this.state = createInitialMatchState();
      this.listeners = new Set();
      this.timerId = null;
      this.progressIntervalId = null;
      this.isRunning = false;
      this.lastTickAt = Date.now();
    }

    getState() {
      return this.state;
    }

    subscribe(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    emit(eventName, payload) {
      for (const listener of this.listeners) {
        try {
          listener(eventName, payload, this.state);
        } catch (err) {
          console.error("[Krikbuzz Simulator] Subscriber error:", err);
        }
      }
    }

    start() {
      if (this.isRunning || this.state.isInningsComplete) return;
      this.isRunning = true;
      this.lastTickAt = Date.now();
      this.timerId = global.setInterval(() => this.step(), DELIVERY_INTERVAL_MS);
      this.emit("status", { isRunning: true, isInningsComplete: this.state.isInningsComplete });
    }

    pause() {
      if (!this.isRunning) return;
      this.isRunning = false;
      if (this.timerId !== null) {
        global.clearInterval(this.timerId);
        this.timerId = null;
      }
      this.emit("status", { isRunning: false, isInningsComplete: this.state.isInningsComplete });
    }

    toggle() {
      if (this.isRunning) {
        this.pause();
      } else {
        this.start();
      }
      return this.isRunning;
    }

    reset() {
      const wasRunning = this.isRunning;
      this.pause();
      this.state = createInitialMatchState();
      this.lastTickAt = Date.now();
      this.emit("reset", { state: this.state });
      if (wasRunning) {
        this.start();
      } else {
        this.start();
      }
    }

    getTickProgressPercent() {
      if (!this.isRunning || this.state.isInningsComplete) return 0;
      const elapsed = Date.now() - this.lastTickAt;
      return Math.min(100, Math.max(0, (elapsed / DELIVERY_INTERVAL_MS) * 100));
    }

    /**
     * Advances the match by exactly one simulated delivery.
     * Enforces cricket scoring rules for legal balls, wides, no-balls, wickets, and over transitions.
     */
    step() {
      const s = this.state;
      if (s.isInningsComplete || s.wickets >= 10 || s.legalBalls >= s.maxLegalBalls) {
        s.isInningsComplete = true;
        this.pause();
        this.emit("inningsComplete", { state: s });
        return null;
      }

      this.lastTickAt = Date.now();

      const activeOverNumber = Math.floor(s.legalBalls / 6) + 1;
      const outcome = pickDeliveryOutcome(activeOverNumber);

      const striker = s.batters.find((b) => b.name === s.strikerName);
      const bowler = s.bowlers.find((b) => b.name === s.currentBowlerName);
      const totalBallRuns = outcome.batRuns + outcome.extraRuns;

      // Update ball & over numbering cleanly
      let ballLabel;
      let overCompleted = false;

      if (outcome.isLegal) {
        s.legalBalls += 1;
        const overIdx = Math.floor((s.legalBalls - 1) / 6);
        const ballInOver = ((s.legalBalls - 1) % 6) + 1;
        ballLabel = `${overIdx}.${ballInOver}`;
        overCompleted = s.legalBalls % 6 === 0;
        bowler.legalBalls += 1;
        striker.balls += 1;
        s.partnership.balls += 1;
      } else {
        const overIdx = Math.floor(s.legalBalls / 6);
        const nextLegalBallInOver = (s.legalBalls % 6) + 1;
        ballLabel = `${overIdx}.${nextLegalBallInOver} ${outcome.type}`;
      }

      // Update runs & extras
      s.totalRuns += totalBallRuns;
      bowler.runs += totalBallRuns;
      s.partnership.runs += totalBallRuns;
      s.overRuns[activeOverNumber] = (s.overRuns[activeOverNumber] || 0) + totalBallRuns;

      if (outcome.type === "WD") {
        s.extras.wides += outcome.extraRuns;
        s.extras.total += outcome.extraRuns;
      } else if (outcome.type === "NB") {
        s.extras.noBalls += outcome.extraRuns;
        s.extras.total += outcome.extraRuns;
      }

      if (outcome.batRuns > 0) {
        striker.runs += outcome.batRuns;
        if (outcome.batRuns === 4) striker.fours += 1;
        if (outcome.batRuns === 6) striker.sixes += 1;
      }

      // Build commentary copy before mutating striker on wicket
      const copy = buildCommentaryCopy(outcome, bowler, striker, s);

      // Handle wicket
      if (outcome.isWicket) {
        s.wickets += 1;
        bowler.wickets += 1;
        striker.isOut = true;
        striker.dismissal = copy.dismissal || `b ${bowler.name}`;
        s.partnership = { runs: 0, balls: 0 };

        if (s.wickets < 10 && s.nextBatterIndex < REMAINING_BATTERS.length) {
          const nextName = REMAINING_BATTERS[s.nextBatterIndex++];
          s.batters.push({
            name: nextName,
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            isOut: false,
            dismissal: "not out"
          });
          s.strikerName = nextName;
        }
      } else if (outcome.batRuns % 2 === 1) {
        // Rotate strike on odd runs off the bat
        const prevStriker = s.strikerName;
        s.strikerName = s.nonStrikerName;
        s.nonStrikerName = prevStriker;
      }

      s.seq += 1;

      const pillText = outcome.type === "NB" && outcome.batRuns > 0
        ? `NB+${outcome.batRuns}`
        : outcome.type;

      const deliveryEvent = {
        seq: s.seq,
        overNumber: activeOverNumber,
        ballLabel,
        bowler: bowler.name,
        batter: striker.name,
        runs: totalBallRuns,
        batRuns: outcome.batRuns,
        extraRuns: outcome.extraRuns,
        isLegal: outcome.isLegal,
        isWicket: outcome.isWicket,
        isBoundary: outcome.batRuns === 4 || outcome.batRuns === 6,
        type: outcome.type,
        pillText,
        description: copy.description,
        aiCommentary: copy.aiCommentary,
        scoreSnapshot: `${s.totalRuns}/${s.wickets}`,
        oversSnapshot: formatOvers(s.legalBalls),
        overCompleted,
        completedOverNumber: overCompleted ? activeOverNumber : null,
        completedOverRuns: overCompleted ? (s.overRuns[activeOverNumber] || 0) : null,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      };

      s.deliveries.unshift(deliveryEvent);
      if (s.deliveries.length > 80) {
        s.deliveries.length = 80;
      }

      s.lastSixBalls.push({
        pillText,
        type: outcome.type,
        ballLabel
      });
      if (s.lastSixBalls.length > 6) {
        s.lastSixBalls.shift();
      }

      if (outcome.isLegal) {
        s.currentOverBallEvents.push({
          pillText,
          type: outcome.type,
          isLegal: true,
          isWicket: outcome.isWicket
        });
      }

      // Check innings completion
      if (s.wickets >= 10 || s.legalBalls >= s.maxLegalBalls) {
        s.isInningsComplete = true;
      } else if (overCompleted) {
        // Rotate strike and pick next bowler at end of over
        const temp = s.strikerName;
        s.strikerName = s.nonStrikerName;
        s.nonStrikerName = temp;
        const nextBowler = pickNextBowler(s);
        s.currentBowlerName = nextBowler.name;
        s.currentOverBallEvents = [];
      }

      this.emit("ball", deliveryEvent);

      if (s.isInningsComplete) {
        this.pause();
        this.emit("inningsComplete", { state: s });
      }

      return deliveryEvent;
    }
  }

  Krikbuzz.SimulatorUtils = {
    DELIVERY_INTERVAL_MS,
    formatOvers,
    calculateRunRate
  };
  Krikbuzz.MatchSimulator = MatchSimulator;
})(window);
