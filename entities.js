// Deterministic Seeded PRNG (so every global player gets the exact same race track)
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Upgraded Web Audio Synthesizer (zero external files)
const BioAudio = {
  ctx: null,
  muted: false,
  init() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  },
  tone(freq, dur, type = "sine", vol = 0.08, slide = 1) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide !== 1) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  },
  beep(high = false) { this.tone(high ? 880 : 440, high ? 0.25 : 0.14, "triangle", 0.09); },
  boost() { this.tone(240, 0.14, "triangle", 0.06, 1.9); },
  orb() { this.tone(620, 0.13, "sine", 0.08, 1.5); },
  shield() { this.tone(480, 0.22, "sine", 0.08, 1.35); this.tone(720, 0.22, "triangle", 0.05, 1.2); },
  turbo() { this.tone(360, 0.28, "sawtooth", 0.06, 2.4); },
  ring() { this.tone(420, 0.22, "sine", 0.09, 2.1); },
  hit() { this.tone(130, 0.22, "sawtooth", 0.1, 0.42); },
  shieldBreak() { this.tone(520, 0.18, "triangle", 0.08, 0.5); },
  rocketLaunch() {
    this.tone(180, 0.28, "sawtooth", 0.09, 2.8);
    this.tone(320, 0.18, "triangle", 0.06, 0.7);
  },
  rocketHit() {
    this.tone(110, 0.32, "sawtooth", 0.12, 0.35);
    this.tone(75, 0.28, "square", 0.08, 0.5);
  },
  boing() {
    this.tone(190, 0.22, "sine", 0.1, 2.3);
    setTimeout(() => this.tone(420, 0.18, "sine", 0.07, 0.55), 90);
  },
  whistle() { this.tone(780, 0.35, "sine", 0.07, 0.32); },
  yoink() {
    this.tone(240, 0.16, "triangle", 0.09, 2.4);
    setTimeout(() => this.tone(560, 0.2, "sine", 0.08, 0.55), 90);
  },
  dizzy() {
    [480, 390, 520, 340].forEach((f, i) => setTimeout(() => this.tone(f, 0.11, "sine", 0.07), i * 65));
  },
  emote() { this.tone(660, 0.09, "triangle", 0.07, 1.35); },
  chaosEvent() {
    [330, 440, 660].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, "sawtooth", 0.06, 1.1), i * 80));
  },
  babyMorph() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, "sine", 0.09, 1.08), i * 55));
  },
  squeak() {
    this.tone(640, 0.1, "sine", 0.08, 1.65);
    setTimeout(() => this.tone(860, 0.09, "sine", 0.06, 0.72), 70);
  },
  honk() {
    this.tone(310, 0.24, "sawtooth", 0.09, 0.98);
    this.tone(392, 0.24, "sawtooth", 0.08, 0.98);
  },
  // Cartoon dramatic maternity delivery "AAAAAHHH!!" scream (formant-filtered Web Audio)
  birthScream() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = 1.05;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const f1 = this.ctx.createBiquadFilter();
    const f2 = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    // High female vocal pitch contour ("aaAAAaahhh!!")
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.72);
    osc.frequency.exponentialRampToValueAtTime(560, now + dur);

    // Rich harmonic body
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(1040, now);
    osc2.frequency.exponentialRampToValueAtTime(1840, now + 0.22);
    osc2.frequency.exponentialRampToValueAtTime(1120, now + dur);

    // Dramatic vocal vibrato
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(7.5, now);
    lfoGain.gain.setValueAtTime(24, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    // Open "AAAH" vocal formants (~950Hz + ~1650Hz)
    f1.type = "bandpass"; f1.Q.setValueAtTime(2.6, now); f1.frequency.setValueAtTime(980, now);
    f2.type = "peaking"; f2.Q.setValueAtTime(3.0, now); f2.frequency.setValueAtTime(1750, now); f2.gain.setValueAtTime(7, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.08);
    gain.gain.setValueAtTime(0.14, now + 0.68);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(f1);
    osc2.connect(f1);
    f1.connect(f2);
    f2.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now); osc2.start(now); lfo.start(now);
    osc.stop(now + dur + 0.03); osc2.stop(now + dur + 0.03); lfo.stop(now + dur + 0.03);
  },
  // Formant-filtered cartoon newborn "WAAAAH! WAAAAH!" cry (zero external MP3s!)
  babyCry(intense = false) {
    if (this.muted || !this.ctx) return;
    const playWail = (delay, baseFreq, dur, vol) => {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      const formant = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(baseFreq * 0.88, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + dur * 0.28);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.06, now + dur * 0.65);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.78, now + dur);

      // Classic quivering baby vibrato
      lfo.type = "sine";
      lfo.frequency.setValueAtTime(intense ? 8.5 : 6.4, now);
      lfoGain.gain.setValueAtTime(intense ? 26 : 19, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      // Vowel "WAAAH" mouth-formant bandpass filter sweep
      formant.type = "bandpass";
      formant.Q.setValueAtTime(3.2, now);
      formant.frequency.setValueAtTime(860, now);
      formant.frequency.exponentialRampToValueAtTime(1650, now + dur * 0.3);
      formant.frequency.exponentialRampToValueAtTime(1020, now + dur);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.05);
      gain.gain.setValueAtTime(vol * 0.92, now + dur * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(formant);
      formant.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      lfo.start(now);
      osc.stop(now + dur + 0.02);
      lfo.stop(now + dur + 0.02);
    };
    const pitch = (intense ? 655 : 585) + (Math.random() - 0.5) * 60;
    playWail(0, pitch, intense ? 0.5 : 0.44, intense ? 0.14 : 0.105);
    playWail(intense ? 0.54 : 0.48, pitch * 0.95, intense ? 0.46 : 0.38, intense ? 0.12 : 0.09);
  },
  levelUp() {
    [440, 554, 659, 880, 1108].forEach((f, i) => setTimeout(() => this.tone(f, 0.2, "triangle", 0.09, 1.05), i * 65));
  },
  angelHarp() {
    [523, 659, 784, 988, 1175, 1318, 1568].forEach((f, i) =>
      setTimeout(() => this.tone(f, 0.48, "sine", 0.08, 1.02), i * 85)
    );
  },
  win() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => this.tone(f, 0.26, "triangle", 0.09), i * 85));
  },
  _lastQuipAt: 0,
  _hitAudio: null,
  _hitClips: {},
  _playHitClip(clipName) {
    if (this.muted) return;
    if (!this._hitClips[clipName]) {
      const base = new Audio(`assets/voices/${clipName}.mp3`);
      base.preload = "auto";
      this._hitClips[clipName] = base;
    }
    try {
      if (this._hitAudio) {
        this._hitAudio.pause();
        this._hitAudio.currentTime = 0;
      }
      const a = this._hitClips[clipName].cloneNode();
      a.volume = 0.96;
      this._hitAudio = a;
      const p = a.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch {}
  },
  // Funny authentic Neural Japanese Anime voice & subtitle reactions on hazard/car hits!
  animeHitQuip(kind = "bonk") {
    const bank = {
      truck: [
        ["hit_truck1", "💥 「トラックくんだー！」 — TRUCK-KUN!! NO ISEKAI!!"],
        ["hit_truck2", "💥 「またトラックかよ！」 — TRUCK-KUN AGAIN?!"]
      ],
      car: [
        ["hit_car1", "💥 「なんでやねん！」 — WATCH THE ROAD!!"],
        ["hit_car2", "💥 「ブレーキ踏んでよー！」 — UWAAAH!! HIT THE BRAKES!!"]
      ],
      doctor: [
        ["hit_doc1", "💥 「やめてー！」 — NO!! NOT BACK TO THE CRIB!!"],
        ["hit_doc2", "💥 「ばかな！速すぎる！」 — IMPOSSIBLE!! TOO FAST!!"]
      ],
      bonk: [
        ["hit_bonk1", "💥 「いててて！」 — ITETETE!! OUCH!!"],
        ["hit_bonk2", "💥 「ぐわあああ！」 — GUWAAAH!! SENT FLYING!!"]
      ],
      slip: [
        ["hit_slip1", "💥 「ヌルヌルだー！」 — EW!! SO SLIPPERY!!"],
        ["hit_slip2", "💥 「くそっ！ねばねば！」 — KUSO!! STICKY SLIME!!"]
      ],
      bench: [
        ["hit_bench1", "💥 「わしの腰がー！」 — OW!! MY OLD BACK!!"],
        ["hit_bench2", "💥 「もう歳じゃ…」 — TOO OLD FOR THIS BENCH!!"]
      ],
      rocket: [
        ["hit_rocket1", "💥 「なっ…なにぃ！？」 — N-NANI?! A ROCKET?!"],
        ["hit_rocket2", "💥 「卑怯だぞー！」 — SO UNFAIR!! WHO SHOT ME?!"]
      ]
    };
    const pool = bank[kind] || bank.bonk;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const now = performance.now();
    const cutsceneOn = typeof BioCutscenes !== "undefined" && BioCutscenes.isPlaying && BioCutscenes.isPlaying();
    if (!this.muted && !cutsceneOn && now - this._lastQuipAt > 1450) {
      this._lastQuipAt = now;
      this._playHitClip(pick[0]);
    }
    return pick[1];
  }
};

// Preload studio-grade transparent Shonen Anime Baby sprite for 2D Phase 2 gameplay
const animeBabySprite = new Image();
animeBabySprite.src = "assets/sprites/char_baby.png";

class Swimmer {
  constructor(id, x, y, opts = {}) {
    this.id = id;
    this.isPlayer = Boolean(opts.isPlayer);
    this.isRemote = Boolean(opts.isRemote);
    this.label = opts.label || "AI";
    this.color = opts.color || "rgba(195,238,255,0.72)";
    this.hat = opts.hat || "none";
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.vx = 180;
    this.vy = 0;
    this.r = this.isPlayer || this.isRemote ? 9 : 7;
    // Balanced player pace vs Brutal Apex AI rivals (nearly impossible without chaining boosts/rings/drafts!)
    this.baseSpeed = this.isPlayer ? 226 : 254 + (opts.aiVariance || 0) * 26;
    this.stamina = 100;
    this.boosting = false;
    this.boostTimer = 0;
    this.turboTimer = 0;
    this.shieldTimer = 0;
    this.stunTimer = 0; // Slowed after getting hit by a Rocket / Boss / Slime Mine!
    this.spinTimer = 0; // Hilarious pinwheel spin-out animation!
    this.spinAngle = 0;
    this.dizzyTimer = 0; // Flips Up/Down steering for 3s!
    this.isBaby = false; // Transforms into a crawling baby upon reaching the Egg!
    this.inHospital = false; // Enters 3D Hospital Escape upon being born!
    this.onRoad = false; // Exits Hospital onto the 3D Highway Road Crossing!
    this.isKid = false; // Grows up into a Child on a Bicycle for Stage 5 Forward Traffic!
    this.isOld = false; // Ages into a Senior with a Walking Cane for Stage 6 Golden Years -> Peaceful End!
    this.deadTimer = 0; // Ragdoll wipeout timer after getting hit by a car/truck!
    this.ragdollVy = 0;
    this.items = []; // Up to 2 active chaos gadgets: rocket | mine | yoink | dizzy
    this.emoteText = "";
    this.emoteTimer = 0;
    this.stats = { hits: 0, mucus: 0, bullied: 0, taunts: 0 };
    this._inMucus = false;
    this.drafting = false;
    this.slowed = false;
    this.phase = (opts.phase || 0) * Math.PI * 2;
    this.aiTargetY = y;
    this.aiRetarget = 0;
    this.finished = false;
    this.finishTime = 0;
    this.trail = [];
    this._labelW = Math.max(28, this.label.length * 7 + 12);

    // Smooth remote networking interpolation state
    this.netTarget = { x, y, vx: 180, vy: 0, ts: performance.now() };
  }

  triggerSpinOut(dur = 1.6) {
    this.spinTimer = Math.max(this.spinTimer, dur);
  }

  showEmote(text) {
    this.emoteText = text;
    this.emoteTimer = 2.3;
  }

  applyNetSnapshot(arr) {
    // [x, y, vx, vy, boost, shield, isBaby]
    this.netTarget.x = arr[0];
    this.netTarget.y = arr[1];
    this.netTarget.vx = arr[2];
    this.netTarget.vy = arr[3];
    this.netTarget.ts = performance.now();
    this.boosting = Boolean(arr[4]);
    this.shieldTimer = arr[5] ? 1.0 : 0;
    if (arr.length >= 7 && arr[6]) this.isBaby = true;
  }

  updateRemote(dt, H) {
    this.prevX = this.x;
    this.prevY = this.y;
    if (this.spinTimer > 0) {
      this.spinTimer = Math.max(0, this.spinTimer - dt);
      this.spinAngle += 16 * dt;
    }
    if (this.dizzyTimer > 0) this.dizzyTimer = Math.max(0, this.dizzyTimer - dt);
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);
    if (this.emoteTimer > 0) this.emoteTimer = Math.max(0, this.emoteTimer - dt);
    // Dead-reckoning + smooth exponential blend so 200ms global ping stays silky smooth
    const age = Math.min(0.25, (performance.now() - this.netTarget.ts) / 1000);
    const predX = this.netTarget.x + this.netTarget.vx * age;
    const predY = this.netTarget.y + this.netTarget.vy * age;
    const blend = 1 - Math.exp(-14 * dt);
    this.x += (predX - this.x) * blend;
    this.y += (predY - this.y) * blend;
    this.vx += (this.netTarget.vx - this.vx) * blend;
    this.vy += (this.netTarget.vy - this.vy) * blend;
    this.y = Math.max(42, Math.min(H - 42, this.y));
    this.phase += dt * (this.boosting ? 28 : 17);
    this._recordTrail();
  }

  _recordTrail() {
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 10) this.trail.shift();
  }

  update(dt, input, track, swimmers, H, events) {
    if (this.isRemote) {
      this.updateRemote(dt, H);
      return;
    }
    this.prevX = this.x;
    this.prevY = this.y;

    // Hilarious ragdoll wipeout after getting hit by a Car or Semi-Truck -> respawns outside Hospital Door!
    if (this.deadTimer > 0) {
      this.deadTimer -= dt;
      this.y = Math.min(H + 160, this.y + this.ragdollVy * dt);
      this.ragdollVy *= Math.exp(-2.2 * dt);
      this.spinAngle += 22 * dt;
      if (this.deadTimer <= 0) {
        this.deadTimer = 0;
        this.x = track.exitX + 36;
        this.y = H * 0.5;
        this.prevX = this.x;
        this.prevY = this.y;
        this.vx = 0;
        this.vy = 0;
        this.stamina = 100;
        this.stunTimer = 0;
        this.spinTimer = 0;
        this.spinAngle = 0;
        if (this.isPlayer && events.onRoadRespawn) events.onRoadRespawn(this);
      }
      return;
    }

    let ax = 0, ay = 0, wantBoost = false;
    if (this.isPlayer) {
      ax = input.x;
      // Dizzy Cloud flips Up/Down controls for pure comedy chaos!
      ay = this.dizzyTimer > 0 ? -input.y : input.y;
      wantBoost = input.boost;
    } else {
      // APEX PRO AI: aggressive obstacle prediction, power-up hunting, drafting & smart boost bursts!
      this.aiRetarget -= dt;
      if (this.aiRetarget <= 0) {
        this.aiRetarget = 0.25 + Math.random() * 0.35;
        this.aiTargetY = 80 + Math.random() * (H - 160);
      }
      let steerY = (this.aiTargetY - this.y) * 0.012;

      // 1. Actively hunt Slipstream Rings (highest priority speed gain)
      let bestBonusDist = 300;
      let bonusTargetY = null;
      for (const r of track.rings) {
        const dx = r.x - this.x;
        if (dx > -6 && dx < bestBonusDist && Math.abs(r.y - this.y) < 165) {
          bestBonusDist = dx;
          bonusTargetY = r.y;
        }
      }
      // 2. Actively hunt Turbo, Sabotage gadgets, Shield, and ATP orbs
      for (const o of track.orbs) {
        if (o.taken) continue;
        const dx = o.x - this.x;
        const want = o.kind !== "atp" || this.stamina < 72;
        if (want && dx > -4 && dx < bestBonusDist && Math.abs(o.y - this.y) < 145) {
          bestBonusDist = dx;
          bonusTargetY = o.y;
        }
      }
      if (bonusTargetY !== null) {
        steerY = Math.max(-1.6, Math.min(1.6, (bonusTargetY - this.y) * 0.045));
      }

      // 3. Ride Jet-Stream Current Tunnels
      for (const c of track.currents) {
        if (this.x > c.x - 130 && this.x < c.x + c.w - 20 && Math.abs(this.y - c.y) < 120) {
          steerY += Math.max(-1.2, Math.min(1.2, (c.y - this.y) * 0.032));
        }
      }

      // 4. Draft behind faster swimmers ahead
      for (const other of swimmers) {
        if (other === this || other.finished) continue;
        const dx = other.x - this.x;
        if (dx > 24 && dx < 145 && Math.abs(other.y - this.y) < 65) {
          steerY += Math.max(-0.8, Math.min(0.8, (other.y - this.y) * 0.025));
          break;
        }
      }

      // 5. High-priority obstacle dodging (skip if Turbo/Shield active!)
      if (this.turboTimer <= 0 && this.shieldTimer <= 0) {
        for (const m of track.mucus) {
          const dx = m.x - this.x, dy = m.y - this.y;
          if (dx > -18 && dx < 195 && Math.abs(dy) < m.r + 36) {
            const away = dy >= 0 ? -1 : 1;
            steerY += away * (2.6 - dx / 195);
          }
        }
      }
      if (this.turboTimer <= 0) {
        for (const w of track.wbcs) {
          const dx = w.x - this.x, dy = w.y - this.y;
          if (dx > -26 && dx < 245 && Math.abs(dy) < w.r + 62) {
            const away = dy >= 0 ? -1 : 1;
            steerY += away * (4.4 - dx / 130);
          }
        }
      }

      // 5b. Dodge the Mega-Macrophage Boss guarding the Egg!
      if (!this.isBaby && track.boss && track.boss.stunTimer <= 0 && this.turboTimer <= 0) {
        const dx = track.boss.x - this.x, dy = track.boss.y - this.y;
        if (dx > -40 && dx < 260 && Math.abs(dy) < track.boss.r + 58) {
          const away = dy >= 0 ? -1 : 1;
          steerY += away * 5.2;
        }
      }

      // 5c. Phase 2: Weave around bouncy canal cushions!
      if (this.isBaby && this.turboTimer <= 0 && track.cushions) {
        for (const cu of track.cushions) {
          const dx = cu.x - this.x, dy = cu.y - this.y;
          if (dx > -20 && dx < 210 && Math.abs(dy) < cu.r + 48) {
            steerY += (dy >= 0 ? -1 : 1) * 3.8;
          }
        }
      }

      // 5d. Phase 3 (3D Hospital): Dodge Doctors, Stretchers, Puddles & Head Nurse Boss!
      if (this.inHospital && this.turboTimer <= 0) {
        if (track.doctors) {
          for (const doc of track.doctors) {
            if (doc.stunTimer > 0) continue;
            const dx = doc.x - this.x, dy = doc.y - this.y;
            if (dx > -25 && dx < 240 && Math.abs(dy) < doc.r + 56) {
              steerY += (dy >= 0 ? -1 : 1) * 4.5;
            }
          }
        }
        if (track.stretchers) {
          for (const st of track.stretchers) {
            const dx = st.x - this.x, dy = st.y - this.y;
            if (dx > -25 && dx < 230 && Math.abs(dy) < st.r + 54) {
              steerY += (dy >= 0 ? -1 : 1) * 4.2;
            }
          }
        }
        if (track.puddles && this.shieldTimer <= 0) {
          for (const pd of track.puddles) {
            const dx = pd.x - this.x, dy = pd.y - this.y;
            if (dx > -18 && dx < 185 && Math.abs(dy) < pd.r + 36) {
              steerY += (dy >= 0 ? -1 : 1) * 2.5;
            }
          }
        }
        if (track.hospitalBoss && track.hospitalBoss.stunTimer <= 0) {
          const hb = track.hospitalBoss;
          const dx = hb.x - this.x, dy = hb.y - this.y;
          if (dx > -40 && dx < 270 && Math.abs(dy) < hb.r + 60) {
            steerY += (dy >= 0 ? -1 : 1) * 5.2;
          }
        }
      }

      // 5e. Stage 4 (3D Highway Road Crossing): Dodge Cars & Trucks crossing from LEFT to RIGHT!
      if (this.onRoad && !this.isKid && track.roadLanes && this.turboTimer <= 0) {
        const tNow = events.elapsed || 0;
        for (const lane of track.roadLanes) {
          const dx = lane.x - this.x;
          if (dx > -lane.halfW && dx < 165) {
            for (const v of lane.vehicles) {
              const vy = -240 + ((v.offset + tNow * lane.speed) % lane.span);
              // Predict where vehicle will be shortly (moving LEFT -> RIGHT, increasing y)
              const predY = vy + lane.speed * 0.28;
              if (Math.abs(predY - this.y) < v.halfLen + 52) {
                // Steer left (behind vehicle tail) or right ahead of it
                steerY += (this.y < predY ? -1 : 1) * 4.2;
              }
            }
          }
        }
      }

      // 5f. Stage 5 (3D Child on Bike): Weave around forward-moving cars & trucks ahead!
      if (this.isKid && !this.isOld && track.bikeTraffic && this.turboTimer <= 0) {
        const tNow = events.elapsed || 0;
        const span = track.bikeSpan || 3600;
        const startB = track.bikeX + 240;
        for (const tv of track.bikeTraffic) {
          const vx = startB + (((tv.baseX - startB) + tNow * tv.speed) % span);
          const dx = vx - this.x;
          if (dx > -tv.halfLen && dx < 310) {
            const dy = tv.y - this.y;
            if (Math.abs(dy) < tv.halfW + 48) {
              // Swerve smoothly into an adjacent open highway lane!
              const goRight = this.y < 140 ? 1 : (this.y > H - 140 ? -1 : (dy >= 0 ? -1 : 1));
              steerY += goRight * 4.8;
            }
          }
        }
      }

      // 5g. Stage 6 (3D Golden Years): Sidestep park benches & wandering pigeons!
      if (this.isOld && track.benches && this.turboTimer <= 0) {
        for (const b of track.benches) {
          const dx = b.x - this.x, dy = b.y - this.y;
          if (dx > -22 && dx < 210 && Math.abs(dy) < b.r + 44) {
            steerY += (dy >= 0 ? -1 : 1) * 3.8;
          }
        }
      }

      // 6. Aim for Egg checkpoint in Phase 1, or Outside World portal in Phase 2!
      if (!this.isBaby && track.egg.x - this.x < 340 && track.egg.x - this.x > -40) {
        steerY += (track.egg.y - this.y) * 0.032;
      } else if (this.isBaby && track.finishX - this.x < 360) {
        steerY += (H * 0.5 - this.y) * 0.02;
      }

      ax = 1;
      ay = Math.max(-1, Math.min(1, steerY));

      // Smart aggressive boosting: burst when stamina > 26% on clear lanes or final stretch
      if (!this.slowed && this.stunTimer <= 0) {
        if (this.stamina > 58 || (this.boosting && this.stamina > 18) || (track.finishX - this.x < 900 && this.stamina > 12)) {
          wantBoost = true;
        }
      }
    }

    const chaos = events.chaosEvent || null;
    // Stamina & timers (Caffeine Rush grants infinite Boost!)
    this.boosting = false;
    if (wantBoost && (this.stamina > 6 || chaos === "caffeine")) {
      this.boosting = true;
      if (chaos !== "caffeine") this.stamina = Math.max(0, this.stamina - 34 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + (chaos === "caffeine" ? 55 : 24) * dt);
    }
    if (this.boostTimer > 0) this.boostTimer -= dt;
    if (this.turboTimer > 0) this.turboTimer -= dt;
    if (this.shieldTimer > 0) this.shieldTimer -= dt;
    if (this.stunTimer > 0) this.stunTimer -= dt;
    if (this.dizzyTimer > 0) this.dizzyTimer -= dt;
    if (this.emoteTimer > 0) this.emoteTimer -= dt;
    if (this.spinTimer > 0) {
      this.spinTimer = Math.max(0, this.spinTimer - dt);
      this.spinAngle += 18 * dt;
    } else {
      this.spinAngle = 0;
    }

    // Drafting behind another racer (slipstream bonus!)
    this.drafting = false;
    for (const other of swimmers) {
      if (other === this) continue;
      const dx = other.x - this.x;
      const dy = Math.abs(other.y - this.y);
      if (dx > 18 && dx < 125 && dy < 24) {
        this.drafting = true;
        break;
      }
    }

    // Jet-stream currents
    let currentPushX = 0;
    for (const cur of track.currents) {
      if (this.x >= cur.x && this.x <= cur.x + cur.w && Math.abs(this.y - cur.y) < cur.h * 0.5) {
        currentPushX = cur.strength;
        break;
      }
    }

    // Mucus & Hospital Wet-Floor Puddle check (shielded or turbo racers ignore slow!)
    this.slowed = false;
    if (this.shieldTimer <= 0 && this.turboTimer <= 0) {
      for (const m of track.mucus) {
        const dx = this.x - m.x, dy = this.y - m.y;
        if (dx * dx + dy * dy < (m.r + this.r) * (m.r + this.r)) {
          this.slowed = true;
          if (!this._inMucus && this.isPlayer) {
            const q = BioAudio.animeHitQuip("slip");
            events.callout(this.x, this.y - 22, q, "#b7f554");
          }
          break;
        }
      }
      if (!this.slowed && track.puddles) {
        for (const pd of track.puddles) {
          const dx = this.x - pd.x, dy = this.y - pd.y;
          if (dx * dx + dy * dy < (pd.r + this.r) * (pd.r + this.r)) {
            this.slowed = true;
            if (!this._inMucus && this.isPlayer) {
              this.triggerSpinOut(0.65);
              BioAudio.squeak();
              const q = BioAudio.animeHitQuip("slip");
              events.callout(this.x, this.y - 22, q, "#38bdf8");
              if (events.banner) events.banner(q, 2100);
            }
            break;
          }
        }
      }
    }
    if (this.slowed && !this._inMucus) {
      this.stats.mucus++;
    }
    this._inMucus = this.slowed;

    const chaosSpeedMult = chaos === "caffeine" ? 1.38 : 1;
    const chaosWavePush = chaos === "wave" ? 95 : 0;

    const mult =
      (this.boosting ? 1.44 : 1) *
      (this.boostTimer > 0 ? 1.46 : 1) *
      (this.turboTimer > 0 ? 1.58 : 1) *
      (this.drafting ? 1.12 : 1) *
      (this.slowed ? 0.54 : 1) *
      (this.stunTimer > 0 ? 0.42 : 1) *
      chaosSpeedMult;

    const bikeSpeedBonus = this.isOld ? 0.78 : (this.isKid ? 1.38 : 1.0);
    const speedFactor = this.isPlayer
      ? (this.isOld
          ? (0.76 + ax * 0.42)
          : (this.isKid
              ? (0.86 + ax * 0.36)
              : (this.onRoad ? Math.max(-0.18, 0.48 + ax * 0.72) : (0.76 + ax * 0.42))))
      : 1;
    const targetVx =
      (this.baseSpeed * bikeSpeedBonus * speedFactor) * mult + currentPushX * 0.85 + chaosWavePush;
    const targetVy = ay * (this.isPlayer ? 295 : 305) * (this.slowed ? 0.65 : 1) * (this.stunTimer > 0 ? 0.65 : 1);

    // Frame-rate independent exponential smoothing (silky fluid at both 60 & 120 FPS!)
    const accelX = this.isPlayer ? 12.0 : 10.5;
    const accelY = this.isPlayer ? 15.0 : 14.5;
    const fx = 1 - Math.exp(-accelX * dt);
    const fy = 1 - Math.exp(-accelY * dt);
    this.vx += (targetVx - this.vx) * fx;
    this.vy += (targetVy - this.vy) * fy;

    // Slipstream Boost Rings
    for (const ring of track.rings) {
      const dx = this.x - ring.x, dy = this.y - ring.y;
      if (dx * dx + dy * dy < (ring.r + this.r) * (ring.r + this.r) && this.boostTimer <= 0.25) {
        this.boostTimer = 0.85;
        this.vx = Math.max(this.vx, 375);
        if (this.isPlayer) {
          BioAudio.ring();
          events.callout(this.x, this.y - 20, "SLIPSTREAM!", "#5ef2ff");
          events.burst(ring.x, ring.y, "#5ef2ff", 14);
        }
      }
    }

    // Power-ups (ATP, Shield, Turbo, Homing Rocket Launcher)
    for (const orb of track.orbs) {
      if (orb.taken) continue;
      const dx = this.x - orb.x, dy = this.y - orb.y;
      if (dx * dx + dy * dy < (orb.r + this.r + 5) * (orb.r + this.r + 5)) {
        // In multiplayer, only local player takes their own visual pickup so track stays fair
        if (this.isPlayer || !events.isMultiplayer) orb.taken = true;
        if (orb.kind === "atp") {
          this.stamina = Math.min(100, this.stamina + 45);
          if (this.isPlayer) {
            BioAudio.orb();
            events.callout(this.x, this.y - 18, "+ATP", "#ffd166");
          }
        } else if (orb.kind === "shield") {
          this.shieldTimer = 4.5;
          if (this.isPlayer) {
            BioAudio.shield();
            events.callout(this.x, this.y - 18, "SHIELD!", "#38ef7d");
          }
        } else if (orb.kind === "turbo") {
          this.turboTimer = 2.0;
          this.stamina = Math.min(100, this.stamina + 30);
          if (this.isPlayer) {
            BioAudio.turbo();
            events.callout(this.x, this.y - 18, "TURBO!", "#ff4fd8");
            events.burst(orb.x, orb.y, "#ff4fd8", 16);
          }
        } else if (orb.kind === "milk") {
          this.stamina = 100;
          this.boostTimer = Math.max(this.boostTimer, 1.0);
          if (this.isPlayer) {
            BioAudio.orb();
            events.callout(this.x, this.y - 22, "🍼 MILK BOOST!", "#7dd3fc");
            events.burst(orb.x, orb.y, "#7dd3fc", 14);
          }
        } else if (orb.kind === "teddy") {
          this.shieldTimer = 5.0;
          if (this.isPlayer) {
            BioAudio.shield();
            events.callout(this.x, this.y - 22, "🧸 TEDDY SHIELD!", "#f472b6");
          }
        } else if (orb.kind === "rocket" || orb.kind === "mine" || orb.kind === "yoink" || orb.kind === "dizzy") {
          const labels = {
            rocket: ["🚀 ROCKET!", "#ff7b54"],
            mine: ["🟢 SLIME MINE!", "#b7f554"],
            yoink: ["🧲 LEADER YOINK!", "#60a5fa"],
            dizzy: ["🌀 DIZZY CLOUD!", "#c084fc"]
          };
          if (this.isPlayer) {
            if (this.items.length < 2) this.items.push(orb.kind);
            else this.items[1] = orb.kind;
            BioAudio.orb();
            events.callout(this.x, this.y - 20, `${labels[orb.kind][0]} [Click/Space/R]`, labels[orb.kind][1]);
            events.burst(orb.x, orb.y, labels[orb.kind][1], 14);
          } else if (!events.isMultiplayer && Math.random() < 0.86) {
            // Ruthless Apex AI immediately deploys sabotage gadgets!
            events.useGadget(this, orb.kind);
          }
        }
      }
    }

    // Patrolling White Blood Cell collisions
    for (const w of track.wbcs) {
      const dx = this.x - w.x, dy = this.y - w.y;
      const distSq = dx * dx + dy * dy;
      const minD = this.r + w.r;
      if (distSq < minD * minD && distSq > 0.01) {
        if (this.turboTimer > 0) continue; // Turbo phases right through!
        const d = Math.sqrt(distSq);
        const nx = dx / d, ny = dy / d;
        this.x = w.x + nx * (minD + 3);
        this.y = w.y + ny * (minD + 3);
        if (this.shieldTimer > 0) {
          this.shieldTimer = 0;
          this.vx = Math.max(this.vx, 220);
          if (this.isPlayer) {
            BioAudio.shieldBreak();
            events.callout(this.x, this.y - 18, "BLOCKED!", "#38ef7d");
            events.burst(this.x, this.y, "#38ef7d", 14);
          }
        } else {
          this.vx = nx * 240 - 95;
          this.vy = ny * 290;
          this.triggerSpinOut(1.15);
          this.stats.bullied++;
          if (this.isPlayer) {
            BioAudio.boing();
            const q = BioAudio.animeHitQuip("bonk");
            events.shake(9);
            events.callout(this.x, this.y - 22, q, "#ff6b81");
            events.burst(this.x, this.y, "#ff6b81", 12);
          }
        }
      }
    }

    // Mega-Macrophage Final Gatekeeper Boss collision
    if (track.boss && track.boss.stunTimer <= 0 && this.turboTimer <= 0) {
      const b = track.boss;
      const dx = this.x - b.x, dy = this.y - b.y;
      const distSq = dx * dx + dy * dy;
      const minD = this.r + b.r;
      if (distSq < minD * minD && distSq > 0.01) {
        const d = Math.sqrt(distSq);
        const nx = dx / d, ny = dy / d;
        this.x = b.x + nx * (minD + 5);
        this.y = b.y + ny * (minD + 5);
        if (this.shieldTimer > 0) {
          this.shieldTimer = 0;
          this.vx = Math.max(this.vx, 220);
          if (this.isPlayer) {
            BioAudio.shieldBreak();
            events.callout(this.x, this.y - 22, "SHIELDED BOSS!", "#38ef7d");
          }
        } else {
          this.vx = -220;
          this.vy = ny * 340;
          this.stunTimer = 1.4;
          this.triggerSpinOut(1.6);
          this.stats.bullied++;
          if (this.isPlayer) {
            BioAudio.boing();
            BioAudio.whistle();
            const q = BioAudio.animeHitQuip("bonk");
            events.shake(14);
            events.callout(this.x, this.y - 26, q, "#ff4d7d");
            events.burst(this.x, this.y, "#ff4d7d", 18);
          }
        }
      }
    }

    // Phase 2: Bouncy Pink Canal Cushion collisions
    if (this.isBaby && track.cushions && this.turboTimer <= 0) {
      for (const cu of track.cushions) {
        const dx = this.x - cu.x, dy = this.y - cu.y;
        const distSq = dx * dx + dy * dy;
        const minD = this.r + 5 + cu.r;
        if (distSq < minD * minD && distSq > 0.01) {
          const d = Math.sqrt(distSq);
          const nx = dx / d, ny = dy / d;
          this.x = cu.x + nx * (minD + 3);
          this.y = cu.y + ny * (minD + 3);
          if (this.shieldTimer > 0) {
            this.shieldTimer = 0;
            if (this.isPlayer) { BioAudio.shieldBreak(); events.callout(this.x, this.y - 22, "🧸 BOUNCED SAFE!", "#f472b6"); }
          } else {
            this.vx = nx * 180 - 65;
            this.vy = ny * 260;
            this.triggerSpinOut(0.95);
            if (this.isPlayer) {
              BioAudio.squeak();
              const q = BioAudio.animeHitQuip("bonk");
              events.shake(6);
              events.callout(this.x, this.y - 22, q, "#f48fb1");
              events.burst(this.x, this.y, "#f48fb1", 10);
            }
          }
        }
      }
    }

    // Phase 3 (3D Hospital): Patrolling Doctors, Nurses, Stretchers & Head Nurse Boss!
    if (this.inHospital && this.turboTimer <= 0) {
      if (track.doctors) {
        for (const doc of track.doctors) {
          if (doc.stunTimer > 0) continue;
          const dx = this.x - doc.x, dy = this.y - doc.y;
          const distSq = dx * dx + dy * dy;
          const minD = this.r + doc.r;
          if (distSq < minD * minD && distSq > 0.01) {
            const d = Math.sqrt(distSq);
            const nx = dx / d, ny = dy / d;
            this.x = doc.x + nx * (minD + 4);
            this.y = doc.y + ny * (minD + 4);
            if (this.shieldTimer > 0) {
              this.shieldTimer = 0;
              if (this.isPlayer) { BioAudio.shieldBreak(); events.callout(this.x, this.y - 22, "🛡️ DODGED DOCTOR!", "#38ef7d"); }
            } else {
              this.vx = nx * 210 - 105;
              this.vy = ny * 280;
              this.triggerSpinOut(1.1);
              this.stats.bullied++;
              if (this.isPlayer) {
                BioAudio.boing();
                BioAudio.babyCry(true);
                const q = BioAudio.animeHitQuip("doctor");
                events.shake(9);
                events.callout(this.x, this.y - 24, q, "#ef4444");
                if (events.banner) events.banner(q, 2200);
              }
            }
          }
        }
      }
      if (track.stretchers) {
        for (const st of track.stretchers) {
          const dx = this.x - st.x, dy = this.y - st.y;
          const distSq = dx * dx + dy * dy;
          const minD = this.r + st.r;
          if (distSq < minD * minD && distSq > 0.01) {
            const d = Math.sqrt(distSq);
            const nx = dx / d, ny = dy / d;
            this.x = st.x + nx * (minD + 4);
            this.y = st.y + ny * (minD + 4);
            if (this.shieldTimer > 0) {
              this.shieldTimer = 0;
              if (this.isPlayer) { BioAudio.shieldBreak(); events.callout(this.x, this.y - 22, "🛡️ BLOCKED CART!", "#38ef7d"); }
            } else {
              this.vx = nx * 190 - 80;
              this.vy = ny * 260;
              this.triggerSpinOut(0.95);
              if (this.isPlayer) {
                BioAudio.boing();
                const q = BioAudio.animeHitQuip("bonk");
                events.shake(7);
                events.callout(this.x, this.y - 24, q, "#f59e0b");
                if (events.banner) events.banner(q, 2100);
              }
            }
          }
        }
      }
      if (track.hospitalBoss && track.hospitalBoss.stunTimer <= 0) {
        const hb = track.hospitalBoss;
        const dx = this.x - hb.x, dy = this.y - hb.y;
        const distSq = dx * dx + dy * dy;
        const minD = this.r + hb.r;
        if (distSq < minD * minD && distSq > 0.01) {
          const d = Math.sqrt(distSq);
          const nx = dx / d, ny = dy / d;
          this.x = hb.x + nx * (minD + 6);
          this.y = hb.y + ny * (minD + 6);
          if (this.shieldTimer > 0) {
            this.shieldTimer = 0;
            if (this.isPlayer) { BioAudio.shieldBreak(); events.callout(this.x, this.y - 24, "🛡️ PAST HEAD NURSE!", "#38ef7d"); }
          } else {
            this.vx = -210;
            this.vy = ny * 320;
            this.stunTimer = 1.25;
            this.triggerSpinOut(1.5);
            this.stats.bullied++;
            if (this.isPlayer) {
              BioAudio.boing();
              BioAudio.babyCry(true);
              const q = BioAudio.animeHitQuip("doctor");
              events.shake(13);
              events.callout(this.x, this.y - 26, q, "#ff4d7d");
              if (events.banner) events.banner(q, 2400);
            }
          }
        }
      }
    }

    // Egg Transformation Checkpoint: reaching the Egg converts the swimmer into a real CRAWLING BABY!
    if (!this.isBaby && this.x >= track.egg.x - 16) {
      this.isBaby = true;
      this.r = this.isPlayer || this.isRemote ? 13 : 11;
      this.stamina = 100;
      this.boostTimer = 0.85;
      if (this.isPlayer) {
        BioAudio.babyMorph();
        events.shake(8);
        events.burst(this.x, this.y, "#ffd166", 28);
        events.burst(this.x, this.y, "#ff99cc", 18);
        events.callout(this.x, this.y - 30, "👶 BABY MODE! HEAD TO THE HOSPITAL! 🏥", "#ffd166");
        if (events.onBabyMorph) events.onBabyMorph(this);
      } else {
        events.burst(this.x, this.y, "#ffd166", 12);
      }
    }

    // Stage 4 (3D Highway Road Crossing): Cars & Trucks crossing from LEFT -> RIGHT!
    if (this.onRoad && !this.isKid && track.roadLanes && this.turboTimer <= 0) {
      const tNow = events.elapsed || 0;
      for (const lane of track.roadLanes) {
        if (Math.abs(this.x - lane.x) < lane.halfW + this.r) {
          for (const v of lane.vehicles) {
            const vy = -240 + ((v.offset + tNow * lane.speed) % lane.span);
            if (Math.abs(this.y - vy) < v.halfLen + this.r) {
              if (this.shieldTimer > 0) {
                this.shieldTimer = 0;
                this.x = lane.x + lane.halfW + this.r + 8;
                if (this.isPlayer) {
                  BioAudio.shieldBreak();
                  events.callout(this.x, this.y - 24, "🧸 BLOCKED TRAFFIC!", "#38ef7d");
                }
              } else {
                // INSTANT WIPEOUT! Ragdoll flight + respawn back outside the Hospital Exit Doors!
                this.deadTimer = 1.15;
                this.ragdollVy = Math.max(260, lane.speed * 1.4);
                this.vx = 0;
                this.vy = 0;
                this.spinAngle = 0;
                this.stats.bullied++;
                if (this.isPlayer) {
                  BioAudio.honk();
                  BioAudio.rocketHit();
                  events.shake(18);
                  if (events.onRoadDeath) events.onRoadDeath(this, v.kind);
                }
              }
              break;
            }
          }
        }
      }
    }

    // Hospital Birth Checkpoint: crossing hospitalX launches FULL 3D HOSPITAL ESCAPE!
    if (!this.inHospital && this.x >= track.hospitalX) {
      this.inHospital = true;
      this.isBaby = true;
      this.r = this.isPlayer || this.isRemote ? 13 : 11;
      this.stamina = 100;
      this.boostTimer = 0.9;
      if (events.onEnterHospital) events.onEnterHospital(this);
    }

    // Stage 5 (3D Child on Bike): Forward-moving Highway Traffic collisions!
    if (this.isKid && !this.isOld && track.bikeTraffic && this.turboTimer <= 0) {
      const tNow = events.elapsed || 0;
      const span = track.bikeSpan || 3600;
      const startB = track.bikeX + 240;
      for (const tv of track.bikeTraffic) {
        const vx = startB + (((tv.baseX - startB) + tNow * tv.speed) % span);
        if (Math.abs(this.x - vx) < tv.halfLen + this.r && Math.abs(this.y - tv.y) < tv.halfW + this.r) {
          if (this.shieldTimer > 0) {
            this.shieldTimer = 0;
            this.vx = Math.max(this.vx, 340);
            this.y += this.y < tv.y ? -42 : 42;
            if (this.isPlayer) {
              BioAudio.shieldBreak();
              events.callout(this.x, this.y - 24, "🪖 HELMET SHIELD!", "#38ef7d");
            }
          } else {
            // Bike wipeout bump — knocks you out of the lane with horn + spinout so you have to dodge cleanly!
            const pushSide = this.y <= tv.y ? -1 : 1;
            this.x = vx - tv.halfLen - this.r - 12;
            this.y = Math.max(44, Math.min(H - 44, this.y + pushSide * 44));
            this.vx = Math.min(this.vx, 65);
            this.vy = pushSide * 260;
            this.stunTimer = 0.95;
            this.triggerSpinOut(1.1);
            this.stats.bullied++;
            if (this.isPlayer) {
              BioAudio.honk();
              BioAudio.hit();
              const q = BioAudio.animeHitQuip(tv.kind === "truck" ? "truck" : "car");
              events.shake(12);
              events.callout(this.x, this.y - 26, q, "#facc15");
              if (events.banner) events.banner(q, 2300);
            }
          }
          break;
        }
      }
    }

    // Highway Exit Checkpoint: bursting out the Hospital Exit Doors into the lengthy 3D Road Crossing!
    if (!this.onRoad && this.x >= track.exitX) {
      this.onRoad = true;
      this.inHospital = true;
      this.isBaby = true;
      this.stamina = 100;
      if (events.onEnterRoad) events.onEnterRoad(this);
    }

    // Stage 6 (3D Golden Years): Park benches & wobbling collisions
    if (this.isOld && track.benches && this.turboTimer <= 0) {
      for (const b of track.benches) {
        const dx = this.x - b.x, dy = this.y - b.y;
        const distSq = dx * dx + dy * dy;
        const minD = this.r + b.r;
        if (distSq < minD * minD && distSq > 0.01) {
          const d = Math.sqrt(distSq);
          const nx = dx / d, ny = dy / d;
          this.x = b.x + nx * (minD + 4);
          this.y = b.y + ny * (minD + 4);
          if (this.shieldTimer > 0) {
            this.shieldTimer = 0;
          } else {
            this.vx = Math.min(this.vx, 70);
            this.vy = ny * 220;
            this.triggerSpinOut(0.75);
            if (this.isPlayer) {
              BioAudio.boing();
              const q = BioAudio.animeHitQuip("bench");
              events.shake(6);
              events.callout(this.x, this.y - 24, q, "#fbbf24");
              if (events.banner) events.banner(q, 2200);
            }
          }
        }
      }
    }

    // Stage 5 Growth Spurt Checkpoint: Baby grows up into a Child on a Bicycle for Forward Traffic Rush!
    if (!this.isKid && track.bikeX && this.x >= track.bikeX) {
      this.isKid = true;
      this.onRoad = true;
      this.inHospital = true;
      this.isBaby = true;
      this.stamina = 100;
      this.boostTimer = 1.0;
      if (events.onGrowToKid) events.onGrowToKid(this);
    }

    // Stage 6 Golden Years Checkpoint: Grows Old (Age 80 -> 100) walking toward the Peaceful Pearly Gates!
    if (!this.isOld && track.elderX && this.x >= track.elderX) {
      this.isOld = true;
      this.isKid = true;
      this.onRoad = true;
      this.inHospital = true;
      this.isBaby = true;
      this.stamina = 100;
      if (events.onGrowOld) events.onGrowOld(this);
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Organic tissue channel bounds in Phase 1/2; crisp straight hospital walls in Phase 3!
    const squeeze = (this.isBaby && !this.inHospital) ? Math.sin(this.x * 0.008) * 14 + 10 : 0;
    const pad = this.inHospital ? 36 : (42 + squeeze);
    if (this.y < pad) { this.y = pad; this.vy = Math.abs(this.vy) * 0.45; }
    if (this.y > H - pad) { this.y = H - pad; this.vy = -Math.abs(this.vy) * 0.45; }

    this.phase += dt * (this.boosting || this.boostTimer > 0 || this.turboTimer > 0 ? 30 : 17);
    this._recordTrail();
  }

  draw(ctx, camX, viewW, tex, alpha = 1) {
    const rx = this.prevX + (this.x - this.prevX) * alpha;
    const ry = this.prevY + (this.y - this.prevY) * alpha;
    const sx = rx - camX;
    if (sx < -80 || sx > viewW + 80) return;
    const angle = Math.atan2(this.vy, Math.max(45, this.vx));
    const isHuman = this.isPlayer || this.isRemote;
    const highEnergy = this.boosting || this.boostTimer > 0 || this.turboTimer > 0;

    // Motion wake ribbon when boosting / turbo / drafting
    if ((highEnergy || this.drafting) && this.trail.length > 2) {
      ctx.beginPath();
      for (let i = 0; i < this.trail.length; i++) {
        const pt = this.trail[i];
        if (i === 0) ctx.moveTo(pt.x - camX, pt.y);
        else ctx.lineTo(pt.x - camX, pt.y);
      }
      ctx.strokeStyle = this.turboTimer > 0 ? "rgba(255,79,216,0.42)" : "rgba(94,242,255,0.28)";
      ctx.lineWidth = highEnergy ? 5.5 : 2.8;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(sx, ry);
    const drawAngle = this.spinTimer > 0 ? angle + this.spinAngle : angle;
    ctx.rotate(drawAngle);

    if (this.isBaby) {
      // ---- PHASE 2: CLEAN, SOFT-SHADED HORIZONTAL CRAWLING BABY (Properly aligned & grounded!) ----
      const crawl = Math.sin(this.phase * 0.85);
      const scale = isHuman ? 1.08 : 0.92;
      ctx.scale(scale, scale);

      if (isHuman && tex) {
        ctx.drawImage(this.turboTimer > 0 ? tex.glowTurbo : tex.glowCyan, -30, -30, 60, 60);
      }

      // Far crawling arm & leg (shaded slightly deeper for natural depth)
      ctx.strokeStyle = "#e0ad8e";
      ctx.lineWidth = 4.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-10, 4); ctx.lineTo(-15 - crawl * 6, 12);
      ctx.moveTo(5, 3); ctx.lineTo(9 - crawl * 5, 12);
      ctx.stroke();

      // Soft-shaded rounded torso + white cotton diaper
      const skinGrad = ctx.createRadialGradient(2, -1, 2, 0, 2, 16);
      skinGrad.addColorStop(0, "#ffe4cf");
      skinGrad.addColorStop(1, "#e7b698");
      ctx.fillStyle = skinGrad;
      ctx.beginPath(); ctx.ellipse(-1, 2, 12.5, 8.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath(); ctx.ellipse(-8.5, 2, 7.6, 8.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = this.color; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-4, -5); ctx.lineTo(-4, 9); ctx.stroke();

      // Near crawling arm & leg
      ctx.strokeStyle = "#f7cfb6";
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      ctx.moveTo(-9, 5); ctx.lineTo(-14 + crawl * 7, 13);
      ctx.moveTo(6, 4); ctx.lineTo(11 + crawl * 6, 13);
      ctx.stroke();

      // Soft-shaded rounded baby head with subtle hair, natural eye & rosy cheek
      const headGrad = ctx.createRadialGradient(9, -6, 2, 11, -3, 12);
      headGrad.addColorStop(0, "#ffe8d6");
      headGrad.addColorStop(1, "#e4b294");
      ctx.fillStyle = headGrad;
      ctx.beginPath(); ctx.arc(11, -3, 10.6, 0, Math.PI * 2); ctx.fill();
      // Natural soft dark hair cap
      ctx.fillStyle = "#2b1911";
      ctx.beginPath(); ctx.arc(9.5, -5, 9.8, Math.PI * 0.92, Math.PI * 1.92); ctx.fill();
      // Soft cheek + expressive eye
      ctx.fillStyle = "rgba(232, 125, 135, 0.38)";
      ctx.beginPath(); ctx.arc(15, 0.5, 2.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(15.6, -4, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#2b1b12";
      ctx.beginPath(); ctx.arc(16.2, -4, 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(15.7, -4.6, 0.65, 0, Math.PI * 2); ctx.fill();

      // Draw chosen Hat right on the baby's head!
      if (this.hat && this.hat !== "none") {
        ctx.save();
        ctx.translate(10, -4);
        if (this.hat === "shades") {
          ctx.fillStyle = "#111827";
          ctx.fillRect(2, -4, 7, 4.5);
          ctx.fillStyle = "#5ef2ff";
          ctx.fillRect(3, -3, 4, 2);
        } else if (this.hat === "crown") {
          ctx.fillStyle = "#ffd166";
          ctx.beginPath();
          ctx.moveTo(-5, -8); ctx.lineTo(-4, -16); ctx.lineTo(0, -11); ctx.lineTo(3, -17); ctx.lineTo(6, -11); ctx.lineTo(8, -15); ctx.lineTo(7, -8);
          ctx.closePath(); ctx.fill();
        } else if (this.hat === "tophat") {
          ctx.fillStyle = "#1e293b";
          ctx.fillRect(-6, -11, 14, 3);
          ctx.fillRect(-4, -21, 10, 10);
          ctx.fillStyle = "#ff4d7d";
          ctx.fillRect(-4, -13, 10, 2);
        } else if (this.hat === "cowboy") {
          ctx.fillStyle = "#b45309";
          ctx.beginPath(); ctx.ellipse(1, -9, 12, 3.2, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#d97706";
          ctx.fillRect(-5, -17, 12, 8);
        } else if (this.hat === "horns") {
          ctx.fillStyle = "#ef4444";
          ctx.beginPath();
          ctx.moveTo(-2, -8); ctx.lineTo(-7, -17); ctx.lineTo(1, -10);
          ctx.moveTo(4, -8); ctx.lineTo(10, -17); ctx.lineTo(1, -10);
          ctx.fill();
        }
        ctx.restore();
      }
    } else {
      // ---- PHASE 1: SWIMMER ----
      // Fast 2-pass tapered flagellum tail (6x faster than 12 individual stroke calls!)
      const len = isHuman ? 38 : 28;
      const tailCol = this.turboTimer > 0 ? "#ff85eb" : this.color;
      ctx.strokeStyle = tailCol;
      ctx.lineCap = "round";

      ctx.beginPath();
      ctx.moveTo(-this.r * 0.85, 0);
      for (let i = 1; i <= 5; i++) {
        const t = i / 10;
        ctx.lineTo(-this.r * 0.85 - t * len, Math.sin(this.phase - i * 0.72) * (2.2 + t * 7.2));
      }
      ctx.globalAlpha = isHuman ? 0.92 : 0.62;
      ctx.lineWidth = isHuman ? 3.0 : 2.0;
      ctx.stroke();

      ctx.beginPath();
      const midY = Math.sin(this.phase - 5 * 0.72) * (2.2 + 0.5 * 7.2);
      ctx.moveTo(-this.r * 0.85 - 0.5 * len, midY);
      for (let i = 6; i <= 10; i++) {
        const t = i / 10;
        ctx.lineTo(-this.r * 0.85 - t * len, Math.sin(this.phase - i * 0.72) * (2.2 + t * 7.2));
      }
      ctx.globalAlpha = isHuman ? 0.55 : 0.35;
      ctx.lineWidth = isHuman ? 1.5 : 1.1;
      ctx.stroke();
      ctx.globalAlpha = 1;

      if (isHuman && tex) {
        const gSpr = this.turboTimer > 0 ? tex.glowTurbo : tex.glowCyan;
        ctx.drawImage(gSpr, -24, -24, 48, 48);
      }

      ctx.fillStyle = highEnergy ? "#ffd166" : "rgba(255,255,255,0.68)";
      ctx.beginPath();
      ctx.ellipse(-this.r * 0.85, 0, this.r * 0.45, this.r * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, this.r * 1.32, this.r * 0.84, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.ellipse(this.r * 0.25, -this.r * 0.2, this.r * 0.46, this.r * 0.22, -0.2, 0, Math.PI * 2);
      ctx.fill();

      if (this.hat && this.hat !== "none") {
        if (this.hat === "shades") {
          ctx.fillStyle = "#111827";
          ctx.fillRect(1, -6, 6, 4.5);
          ctx.fillRect(1, 1.5, 6, 4.5);
          ctx.fillStyle = "#5ef2ff";
          ctx.fillRect(2, -5, 3, 2);
          ctx.fillRect(2, 2.5, 3, 2);
        } else if (this.hat === "crown") {
          ctx.fillStyle = "#ffd166";
          ctx.beginPath();
          ctx.moveTo(-4, -8); ctx.lineTo(-3, -15); ctx.lineTo(0, -11); ctx.lineTo(3, -16); ctx.lineTo(5, -11); ctx.lineTo(7, -14); ctx.lineTo(6, -8);
          ctx.closePath();
          ctx.fill();
        } else if (this.hat === "tophat") {
          ctx.fillStyle = "#1e293b";
          ctx.fillRect(-5, -11, 12, 3);
          ctx.fillRect(-3, -20, 8, 9);
          ctx.fillStyle = "#ff4d7d";
          ctx.fillRect(-3, -13, 8, 2);
        } else if (this.hat === "cowboy") {
          ctx.fillStyle = "#b45309";
          ctx.beginPath();
          ctx.ellipse(1, -9, 10, 3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#d97706";
          ctx.fillRect(-4, -16, 10, 7);
        } else if (this.hat === "horns") {
          ctx.fillStyle = "#ef4444";
          ctx.beginPath();
          ctx.moveTo(-2, -7); ctx.lineTo(-6, -15); ctx.lineTo(1, -9);
          ctx.moveTo(4, -7); ctx.lineTo(9, -15); ctx.lineTo(1, -9);
          ctx.fill();
        }
      }
    }

    // Enzyme Shield bubble
    if (this.shieldTimer > 0) {
      ctx.strokeStyle = "rgba(56, 239, 125, 0.9)";
      ctx.fillStyle = "rgba(56, 239, 125, 0.16)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.r * 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Dizzy inverted-controls purple swirl
    if (this.dizzyTimer > 0) {
      ctx.strokeStyle = "#c084fc";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.r * 2.2, this.phase, this.phase + Math.PI * 1.3);
      ctx.stroke();
    }

    // Rocket-stunned / Spin-out cartoon stars!
    if (this.stunTimer > 0 || this.spinTimer > 0) {
      ctx.fillStyle = "#ffd166";
      for (let i = 0; i < 3; i++) {
        const sa = this.phase * 0.4 + (i * Math.PI * 2) / 3;
        ctx.fillRect(Math.cos(sa) * 16 - 2, Math.sin(sa) * 16 - 2, 4, 4);
      }
    }

    // Cached-width nameplate + live Emote speech bubble
    if (isHuman || this.emoteTimer > 0) {
      ctx.rotate(-drawAngle);
      if (isHuman) {
        const tw = this._labelW;
        ctx.fillStyle = "rgba(4, 18, 28, 0.72)";
        ctx.fillRect(-tw / 2, -28, tw, 15);
        ctx.font = "bold 11px system-ui";
        ctx.textAlign = "center";
        ctx.fillStyle = this.isPlayer ? "#ffffff" : this.color;
        ctx.fillText(this.label, 0, -17);
      }
      if (this.emoteTimer > 0 && this.emoteText) {
        ctx.font = "bold 12px system-ui";
        ctx.textAlign = "center";
        const ew = Math.max(46, this.emoteText.length * 7.5 + 14);
        ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
        ctx.beginPath();
        ctx.roundRect(-ew / 2, -52, ew, 20, 8);
        ctx.fill();
        ctx.fillStyle = "#081722";
        ctx.fillText(this.emoteText, 0, -38);
      }
    }

    ctx.restore();
  }
}

function generateTrack(seed = 4242, length = 18800, H = 540) {
  const rand = mulberry32(seed);
  // Complete 6-Stage Life Journey:
  // Stage 1 (0 -> eggX): 2D Bio-Sprint to the Egg -> morph into a crawling baby!
  // Stage 2 (eggX -> hospitalX): 2D Delivery Canal Crawl to St. Sprint Hospital!
  // Stage 3 (hospitalX -> exitX): 3D Hospital Escape -> dodge Doctors, Stretchers & Head Nurse!
  // Stage 4 (exitX -> bikeX): 3D Cross-Traffic Highway -> dodge Cars & Trucks from LEFT (hit = respawn!)
  // Stage 5 (bikeX -> elderX): 3D CHILD ON A BIKE -> weave past forward-moving city traffic!
  // Stage 6 (elderX -> finishX): 3D GOLDEN YEARS (Age 80->100) -> reach Pearly Gates & peacefully pass on!
  const eggX = Math.round(length * 0.16);
  const hospitalX = Math.round(length * 0.25);
  const exitX = Math.round(length * 0.44);
  const bikeX = Math.round(length * 0.63);
  const elderX = Math.round(length * 0.85);
  const finishX = length;
  const mucus = [], wbcs = [], rings = [], orbs = [], currents = [], cushions = [], bokeh = [];
  const doctors = [], stretchers = [], puddles = [], roadLanes = [], bikeTraffic = [], benches = [];

  // Stage 1 obstacles & gadgets (0 -> eggX - 360)
  for (let x = 520; x < eggX - 360; x += 225) {
    const roll = rand();
    if (roll < 0.40) {
      mucus.push({
        x: x + rand() * 80,
        y: 86 + rand() * (H - 172),
        r: 34 + rand() * 24,
        rot: rand() * Math.PI * 2
      });
    }
    if (roll > 0.22 && roll < 0.82) {
      const baseY = 96 + rand() * (H - 192);
      wbcs.push({
        x: x + 90 + rand() * 85,
        y: baseY,
        baseY,
        r: 18 + rand() * 9,
        amp: 32 + rand() * 58,
        spd: 1.3 + rand() * 1.9,
        ph: rand() * Math.PI * 2
      });
    }
    if (rand() < 0.46) {
      rings.push({ x: x + 38, y: 92 + rand() * (H - 184), r: 26 });
    }
    if (rand() < 0.72) {
      const pRoll = rand();
      const kind =
        pRoll < 0.34 ? "atp" :
        pRoll < 0.54 ? "rocket" :
        pRoll < 0.66 ? "mine" :
        pRoll < 0.76 ? "yoink" :
        pRoll < 0.85 ? "dizzy" :
        pRoll < 0.93 ? "shield" : "turbo";
      orbs.push({ x: x + 145, y: 84 + rand() * (H - 168), r: 13, kind, taken: false });
    }
    if (rand() < 0.24) {
      currents.push({
        x: x,
        y: 105 + rand() * (H - 210),
        w: 260 + rand() * 200,
        h: 64 + rand() * 22,
        strength: 125 + rand() * 55
      });
    }
  }

  // Stage 2: Uterine Tract Crawl to the Maternity Hospital (eggX + 200 -> hospitalX - 180)
  for (let x = eggX + 200; x < hospitalX - 180; x += 235) {
    if (rand() < 0.58) {
      const baseY = 105 + rand() * (H - 210);
      cushions.push({
        x: x + rand() * 75,
        y: baseY,
        baseY,
        r: 22 + rand() * 12,
        amp: 28 + rand() * 50,
        spd: 1.1 + rand() * 1.5,
        ph: rand() * Math.PI * 2
      });
    }
    if (rand() < 0.40) {
      rings.push({ x: x + 40, y: 100 + rand() * (H - 200), r: 26 });
    }
    if (rand() < 0.70) {
      const pRoll = rand();
      const kind =
        pRoll < 0.38 ? "milk" :
        pRoll < 0.54 ? "teddy" :
        pRoll < 0.70 ? "rocket" :
        pRoll < 0.82 ? "mine" : "yoink";
      orbs.push({ x: x + 135, y: 94 + rand() * (H - 188), r: 14, kind, taken: false });
    }
    if (rand() < 0.28) {
      currents.push({
        x: x,
        y: 115 + rand() * (H - 230),
        w: 240 + rand() * 170,
        h: 66 + rand() * 20,
        strength: 135 + rand() * 55
      });
    }
  }

  // Stage 3: FULL 3D HOSPITAL ESCAPE (hospitalX + 240 -> exitX - 320)
  for (let x = hospitalX + 240; x < exitX - 320; x += 245) {
    const roll = rand();
    if (roll < 0.62) {
      const baseY = 100 + rand() * (H - 200);
      doctors.push({
        x: x + rand() * 80,
        y: baseY,
        baseY,
        r: 22,
        amp: 55 + rand() * 95,
        spd: 1.15 + rand() * 1.45,
        ph: rand() * Math.PI * 2,
        stunTimer: 0
      });
    }
    if (roll > 0.45 && roll < 0.88) {
      const baseY = 105 + rand() * (H - 210);
      stretchers.push({
        x: x + 115 + rand() * 65,
        y: baseY,
        baseY,
        r: 24,
        amp: 45 + rand() * 80,
        spd: 0.9 + rand() * 1.15,
        ph: rand() * Math.PI * 2
      });
    }
    if (rand() < 0.38) {
      puddles.push({
        x: x + 45 + rand() * 80,
        y: 88 + rand() * (H - 176),
        r: 32 + rand() * 16
      });
    }
    if (rand() < 0.42) {
      rings.push({ x: x + 30, y: 94 + rand() * (H - 188), r: 28 });
    }
    if (rand() < 0.72) {
      const pRoll = rand();
      const kind =
        pRoll < 0.36 ? "milk" :
        pRoll < 0.50 ? "teddy" :
        pRoll < 0.68 ? "rocket" :
        pRoll < 0.80 ? "mine" :
        pRoll < 0.90 ? "yoink" : "dizzy";
      orbs.push({ x: x + 145, y: 88 + rand() * (H - 176), r: 16, kind, taken: false });
    }
  }

  // Stage 4: LENGTHY 3D CROSS-TRAFFIC HIGHWAY (exitX + 250 -> bikeX - 220)
  // Cars, Taxis, Vans & Semi-Trucks crossing from LEFT -> RIGHT! Hit = Ragdoll Death + Hospital Respawn!
  const carColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xf97316, 0xa855f7, 0x06b6d4, 0xfacc15];
  const medianX = Math.round((exitX + bikeX) * 0.5);
  let laneIdx = 0;
  for (let x = exitX + 250; x < bikeX - 220; x += 220) {
    if (Math.abs(x - medianX) < 130) {
      orbs.push({ x, y: H * 0.32, r: 16, kind: "teddy", taken: false });
      orbs.push({ x, y: H * 0.68, r: 16, kind: "milk", taken: false });
      continue;
    }
    const kindRoll = rand();
    const kind =
      kindRoll < 0.32 ? "truck" :
      kindRoll < 0.58 ? "taxi" :
      kindRoll < 0.80 ? "car" : "van";
    const isTruck = kind === "truck";
    const halfLen = isTruck ? 74 : (kind === "van" ? 48 : 38);
    const halfW = isTruck ? 44 : 36;
    const speed = isTruck ? (135 + rand() * 75) : (175 + rand() * 125);
    const span = H + 560;
    const count = isTruck ? 2 : (rand() < 0.5 ? 2 : 3);
    const gap = span / count;
    const basePhase = rand() * gap;
    const vehicles = [];
    for (let k = 0; k < count; k++) {
      vehicles.push({
        offset: (basePhase + k * gap + rand() * (gap * 0.22)) % span,
        halfLen,
        kind,
        color: kind === "taxi" ? 0xfacc15 : carColors[(laneIdx + k) % carColors.length]
      });
    }
    roadLanes.push({ x, halfW, speed, span, vehicles, isTruck });
    if (rand() < 0.34) {
      orbs.push({
        x: x + 108,
        y: 90 + rand() * (H - 180),
        r: 15,
        kind: rand() < 0.55 ? "milk" : (rand() < 0.8 ? "teddy" : "rocket"),
        taken: false
      });
    }
    laneIdx++;
  }

  // Stage 5: 3D CHILD ON A BIKE — 4-LANE FORWARD CITY HIGHWAY TRAFFIC (bikeX + 240 -> elderX - 220)!
  // Vehicles drive FORWARD in 4 lanes so you dodge, weave & overtake them on your bicycle!
  const bikeSpan = Math.max(1200, (elderX - 220) - (bikeX + 240));
  const bikeLaneYs = [102, 214, 326, 438];
  const bikeLaneSpeeds = [112, 138, 126, 102];
  for (let li = 0; li < 4; li++) {
    const count = Math.max(4, Math.floor(bikeSpan / 580));
    const step = bikeSpan / count;
    for (let k = 0; k < count; k++) {
      const kRoll = rand();
      const kind =
        kRoll < 0.26 ? "truck" :
        kRoll < 0.54 ? "taxi" :
        kRoll < 0.80 ? "car" : "van";
      const isTruck = kind === "truck";
      bikeTraffic.push({
        laneIdx: li,
        y: bikeLaneYs[li],
        baseX: bikeX + 240 + (k * step + rand() * (step * 0.42)) % bikeSpan,
        speed: bikeLaneSpeeds[li],
        kind,
        halfLen: isTruck ? 74 : (kind === "van" ? 48 : 38),
        halfW: isTruck ? 32 : 28,
        color: kind === "taxi" ? 0xfacc15 : carColors[(li * 3 + k) % carColors.length]
      });
    }
  }
  // Turbo floor pads & helmet shields / gadgets along the 4-lane bike highway!
  for (let x = bikeX + 320; x < elderX - 240; x += 310) {
    if (rand() < 0.52) {
      rings.push({ x, y: bikeLaneYs[Math.floor(rand() * 4)], r: 30 });
    }
    if (rand() < 0.65) {
      const pRoll = rand();
      const kind =
        pRoll < 0.34 ? "milk" :
        pRoll < 0.52 ? "teddy" :
        pRoll < 0.72 ? "rocket" :
        pRoll < 0.86 ? "yoink" : "mine";
      orbs.push({ x: x + 155, y: bikeLaneYs[Math.floor(rand() * 4)], r: 16, kind, taken: false });
    }
  }

  // Stage 6: 3D GOLDEN YEARS SUNSET PARK (elderX + 220 -> finishX - 220) -> Peaceful Age 100 Finale!
  for (let x = elderX + 220; x < finishX - 220; x += 250) {
    if (rand() < 0.68) {
      benches.push({
        x: x + rand() * 70,
        y: 96 + rand() * (H - 192),
        r: 24
      });
    }
    if (rand() < 0.48) {
      rings.push({ x: x + 120, y: 96 + rand() * (H - 192), r: 28 });
    }
    if (rand() < 0.55) {
      orbs.push({
        x: x + 145,
        y: 96 + rand() * (H - 192),
        r: 16,
        kind: rand() < 0.5 ? "milk" : (rand() < 0.8 ? "teddy" : "rocket"),
        taken: false
      });
    }
  }

  for (let i = 0; i < 120; i++) {
    bokeh.push({
      x: rand() * (length + 800),
      y: 40 + rand() * (H - 80),
      r: 2 + rand() * 14,
      depth: 0.35 + rand() * 0.55,
      alpha: 0.04 + rand() * 0.1
    });
  }

  const boss = {
    x: eggX - 250,
    y: H / 2,
    baseY: H / 2,
    r: 50,
    amp: 135,
    spd: 1.55,
    ph: rand() * Math.PI * 2,
    stunTimer: 0
  };

  const hospitalBoss = {
    x: exitX - 230,
    y: H / 2,
    baseY: H / 2,
    r: 34,
    amp: 155,
    spd: 1.45,
    ph: rand() * Math.PI * 2,
    stunTimer: 0
  };

  return {
    seed, length, eggX, hospitalX, exitX, medianX, bikeX, bikeSpan, elderX, finishX,
    egg: { x: eggX, y: H / 2, r: 66 },
    boss, hospitalBoss, mucus, wbcs, cushions, doctors, stretchers, puddles,
    roadLanes, bikeTraffic, benches, rings, orbs, currents, bokeh
  };
}
