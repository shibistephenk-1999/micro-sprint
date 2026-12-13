(() => {
  const canvas = document.getElementById("canvas");
  // Standard GPU-accelerated VSync 2D context (avoid desynchronized:true which stutters on Windows hybrid GPUs!)
  const ctx = canvas.getContext("2d", { alpha: false }) || canvas.getContext("2d");
  const radar = document.getElementById("radar");
  const rctx = radar.getContext("2d");
  const stage = canvas.parentElement;

  // Logical track height is fixed at 540 so multiplayer physics match across all laptop sizes;
  // internal raster height capped at 640px and GPU-upscaled cleanly by CSS to fill 100% of any screen at 60/120 FPS!
  const H = 540;
  let W = 960;
  let bgGrad = null;
  let bgGradPhase2 = null;

  function resizeCanvas() {
    const rect = stage.getBoundingClientRect();
    const cssW = Math.max(320, rect.width || window.innerWidth);
    const cssH = Math.max(240, rect.height || (window.innerHeight - 54));
    const aspect = cssW / cssH;
    // On narrow portrait phones, widen logical view W so swimmer & upcoming hazards stay clearly visible!
    const minLogicalW = 540;
    const renderH = Math.min(640, Math.round(cssH));
    const renderW = Math.round(renderH * aspect);
    canvas.width = renderW;
    canvas.height = renderH;
    const baseScale = renderH / H;
    const rawW = renderW / baseScale;
    const scale = rawW < minLogicalW ? (renderW / minLogicalW) : baseScale;
    W = renderW / scale;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, "#100c20");
    bgGrad.addColorStop(0.22, "#072033");
    bgGrad.addColorStop(0.5, "#0a334c");
    bgGrad.addColorStop(0.78, "#072033");
    bgGrad.addColorStop(1, "#100c20");

    // Warm rosy-golden Phase 2 uterine tract canal gradient
    bgGradPhase2 = ctx.createLinearGradient(0, 0, 0, H);
    bgGradPhase2.addColorStop(0, "#240d1e");
    bgGradPhase2.addColorStop(0.22, "#461836");
    bgGradPhase2.addColorStop(0.5, "#642648");
    bgGradPhase2.addColorStop(0.78, "#461836");
    bgGradPhase2.addColorStop(1, "#240d1e");
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  if (typeof Hospital3D !== "undefined") Hospital3D.init(stage);
  if (typeof BioCutscenes !== "undefined") BioCutscenes.init();

  const tex = BioTextures.init();

  // Preload custom meme background image (served to all global players!)
  let showMemes = true;
  const memeImg = new Image();
  memeImg.src = "assets/meme2.jpg";

  const COLORS = ["#5ef2ff", "#ffd166", "#ff6b9d", "#38ef7d", "#ff9f43", "#b980ff"];
  const HATS = [
    ["none", "None"],
    ["shades", "🕶️ Shades"],
    ["crown", "👑 Crown"],
    ["tophat", "🎩 Top Hat"],
    ["cowboy", "🤠 Cowboy"],
    ["horns", "😈 Horns"]
  ];
  const EMOTES = ["BYE! 👋", "EZ 😎", "NOOO! 😭", "BONK! 💀"];
  const GADGET_LABELS = {
    rocket: "🚀 ROCKET",
    mine: "🟢 SLIME MINE",
    yoink: "🧲 YOINK",
    dizzy: "🌀 DIZZY"
  };
  let myColor = COLORS[0];
  let myHat = "none";

  const ui = {
    rank: document.getElementById("hud-rank"),
    age: document.getElementById("hud-age"),
    time: document.getElementById("hud-time"),
    fpsBtn: document.getElementById("btn-fps-cap"),
    net: document.getElementById("hud-net"),
    hudUsers: document.getElementById("hud-users"),
    menuUsers: document.getElementById("menu-users"),
    rocketPill: document.getElementById("hud-rocket"),
    stamina: document.getElementById("stamina-p1"),
    boostHud: document.getElementById("boost-hud"),
    boostHudFill: document.getElementById("boost-hud-fill"),
    boostPct: document.getElementById("boost-pct"),
    touchHud: document.getElementById("touch-hud"),
    joyZone: document.getElementById("joy-zone"),
    joyBase: document.getElementById("joy-base"),
    joyKnob: document.getElementById("joy-knob"),
    tBoost: document.getElementById("t-boost"),
    tFire: document.getElementById("t-fire"),
    btnTouchToggle: document.getElementById("btn-touch-toggle"),
    chaosBanner: document.getElementById("chaos-banner"),
    emoteBar: document.getElementById("emote-bar"),
    hatPicker: document.getElementById("hat-picker"),
    endAwards: document.getElementById("end-awards"),
    countdown: document.getElementById("countdown-banner"),
    briefingCard: document.getElementById("briefing-card"),
    bigCount: document.getElementById("big-count"),
    countdownNum: document.getElementById("countdown-num"),
    countdownUnit: document.getElementById("countdown-unit"),
    countdownBar: document.getElementById("countdown-bar"),
    btnSkipCd: document.getElementById("btn-skip-cd"),
    start: document.getElementById("overlay-start"),
    guide: document.getElementById("overlay-guide"),
    lobby: document.getElementById("overlay-lobby"),
    end: document.getElementById("overlay-end"),
    name: document.getElementById("input-name"),
    swatches: document.getElementById("color-swatches"),
    menuNet: document.getElementById("menu-net-status"),
    menuErr: document.getElementById("menu-error"),
    customSrvRow: document.getElementById("custom-srv-row"),
    inputSrv: document.getElementById("input-server"),
    inputCode: document.getElementById("input-code"),
    inputPass: document.getElementById("input-pass"),
    btnCreate: document.getElementById("btn-create"),
    btnQuick: document.getElementById("btn-quick"),
    btnJoin: document.getElementById("btn-join"),
    lobbyTag: document.getElementById("lobby-type-tag"),
    lobbyCode: document.getElementById("lobby-code"),
    lobbyCount: document.getElementById("lobby-count"),
    lobbyToast: document.getElementById("lobby-toast"),
    lobbyRoster: document.getElementById("lobby-roster"),
    hostControls: document.getElementById("host-controls"),
    chkAiFill: document.getElementById("chk-aifill"),
    selStartStage: document.getElementById("sel-start-stage"),
    selLength: document.getElementById("sel-length"),
    btnLobbyStart: document.getElementById("btn-lobby-start"),
    waitHost: document.getElementById("wait-host-msg"),
    btnCopy: document.getElementById("btn-copy-link"),
    endTitle: document.getElementById("end-title"),
    endStats: document.getElementById("end-stats"),
    endBoard: document.getElementById("end-leaderboard"),
    btnSpectate: document.getElementById("btn-spectate"),
    specBar: document.getElementById("spectate-bar"),
    specName: document.getElementById("spec-name"),
    btnMemes: document.getElementById("btn-memes"),
    btnScenes: document.getElementById("btn-scenes"),
    mute: document.getElementById("btn-mute")
  };

  // Build color picker swatches
  COLORS.forEach((col, idx) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "swatch" + (idx === 0 ? " active" : "");
    b.style.background = col;
    b.style.color = col;
    b.onclick = () => {
      myColor = col;
      ui.swatches.querySelectorAll(".swatch").forEach((s) => s.classList.remove("active"));
      b.classList.add("active");
      syncProfile();
    };
    ui.swatches.appendChild(b);
  });

  // Build hat picker buttons
  HATS.forEach(([id, label], idx) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "hat-btn" + (idx === 0 ? " active" : "");
    b.textContent = label;
    b.onclick = () => {
      myHat = id;
      ui.hatPicker.querySelectorAll(".hat-btn").forEach((el) => el.classList.remove("active"));
      b.classList.add("active");
      syncProfile();
    };
    ui.hatPicker.appendChild(b);
  });

  const keys = new Set();
  const touchInput = { x: 0, y: 0, boost: false, joyId: null, originX: 0, originY: 0, boostIds: new Set() };
  let isTouchDevice = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0) || window.matchMedia("(pointer: coarse)").matches;
  if (ui.btnTouchToggle) ui.btnTouchToggle.textContent = isTouchDevice ? "📱 Pad: ON" : "📱 Pad: OFF";
  let isMultiplayer = false;
  let lastSoloStage = "full"; // full | hospital | bike
  let cutscenePause = false;
  let hospBannerTimer = null;
  let currentRoom = null;
  let state = "menu"; // menu | lobby | countdown | playing | ended | spectating
  let track = generateTrack(4242, 9600, H);
  let swimmers = [];
  let remoteMap = {};
  let player = null;
  let rockets = [];
  let mines = [];
  let beams = [];
  let particles = [];
  let callouts = [];
  let activeChaosEvent = null;
  let lastChaosSlot = -1;
  let camX = 0;
  let prevCamX = 0;
  let elapsed = 0;
  let countdownLeft = 0;
  let countdownTotal = 10.0;
  let lastBeepInt = 11;
  let goHideTimer = null;
  let shakeMag = 0;
  let lastTs = 0;
  let lastRenderTs = 0;
  let physicsAccum = 0;
  const FIXED_DT = 1 / 120; // 120Hz deterministic physics simulation!
  const FPS_CAPS = [60, 120, 0]; // 0 = Native Monitor Refresh
  let fpsCapIndex = 0; // Default locked 60 FPS (click HUD pill to switch to 120 FPS or Auto)
  let boostSoundCooldown = 0;
  let babyCryCooldown = 0;
  let fpsFrames = 0;
  let fpsAccum = 0;
  let hudAccum = 0;
  let pendingRoomFromUrl = new URLSearchParams(location.search).get("room");
  let serverResults = [];
  let allFinished = false;
  let spectateTarget = null;

  function playerName() {
    return (ui.name.value || "Speedy").trim().slice(0, 16) || "Speedy";
  }

  function syncProfile() {
    MicroNet.send({ t: "profile", name: playerName(), color: myColor, hat: myHat });
  }
  ui.name.addEventListener("change", syncProfile);

  function showError(msg) {
    ui.menuErr.textContent = msg;
    ui.menuErr.classList.remove("hidden");
    setTimeout(() => ui.menuErr.classList.add("hidden"), 4500);
  }

  function burst(x, y, color, count = 20) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 55 + Math.random() * 230;
      particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.55 + Math.random() * 0.5,
        r: 2 + Math.random() * 3,
        color
      });
    }
  }

  function addCallout(x, y, text, color) {
    callouts.push({ x, y, text, color, life: 0.9 });
  }

  function findNearestTarget(shooter) {
    let bestAhead = null, bestAheadDist = Infinity;
    let bestAny = null, bestAnyDist = Infinity;
    for (const s of swimmers) {
      if (s === shooter || s.finished) continue;
      const dx = s.x - shooter.x;
      const dy = s.y - shooter.y;
      const d = Math.hypot(dx, dy);
      if (dx > -10 && d < bestAheadDist) {
        bestAhead = s;
        bestAheadDist = d;
      }
      if (d < bestAnyDist) {
        bestAny = s;
        bestAnyDist = d;
      }
    }
    return bestAhead || bestAny;
  }

  function spawnRocket(shooter, explicitTargetId, fromNetwork = false) {
    let target = null;
    if (explicitTargetId) {
      target = swimmers.find((s) => s.id === explicitTargetId && !s.finished) || null;
    }
    if (!target) target = findNearestTarget(shooter);
    if (!target) return;

    rockets.push({
      ownerId: shooter ? shooter.id : "remote",
      x: (shooter ? shooter.x : 0) + 14,
      y: shooter ? shooter.y : 270,
      prevX: (shooter ? shooter.x : 0) + 14,
      prevY: shooter ? shooter.y : 270,
      vx: 360,
      vy: 0,
      target,
      life: 4.5
    });

    if (shooter && shooter.isPlayer) {
      BioAudio.rocketLaunch();
      addCallout(shooter.x, shooter.y - 22, `🚀 LOCKED: ${target.label}!`, "#ff7b54");
      if (isMultiplayer && !fromNetwork) {
        MicroNet.send({ t: "rocket", x: Math.round(shooter.x), y: Math.round(shooter.y), targetId: target.id });
      }
    }
  }

  function findLeader(excludeSwimmer) {
    let best = null;
    for (const s of swimmers) {
      if (s === excludeSwimmer || s.finished) continue;
      if (!best || s.x > best.x) best = s;
    }
    return best;
  }

  function dropSlimeMine(owner, x, y, fromNetwork = false) {
    mines.push({
      ownerId: owner ? owner.id : "remote",
      x, y, r: 28, life: 16.0, armedIn: 0.35
    });
    if (owner && owner.isPlayer) {
      BioAudio.boing();
      addCallout(owner.x, owner.y - 22, "🟢 SLIME TRAP DROPPED!", "#b7f554");
      if (isMultiplayer && !fromNetwork) {
        MicroNet.send({ t: "mine", x: Math.round(x), y: Math.round(y) });
      }
    }
  }

  function triggerLeaderYoink(shooter, explicitTargetId, fromNetwork = false) {
    let target = explicitTargetId
      ? swimmers.find((s) => s.id === explicitTargetId && !s.finished)
      : findLeader(shooter);
    if (!target || (shooter && shooter.x > target.x + 25 && !explicitTargetId)) {
      // Already in 1st place -> mini self-sling burst!
      if (shooter && shooter.isPlayer) {
        shooter.boostTimer = Math.max(shooter.boostTimer, 0.8);
        BioAudio.yoink();
        addCallout(shooter.x, shooter.y - 22, "🧲 SELF SLING!", "#60a5fa");
      }
      return;
    }

    beams.push({ from: shooter, to: target, life: 0.65, color: "#60a5fa" });
    if (shooter) {
      shooter.vx = Math.max(shooter.vx, 390);
      shooter.boostTimer = Math.max(shooter.boostTimer, 0.65);
    }
    if (target.shieldTimer > 0) {
      target.shieldTimer = 0;
      if (target.isPlayer) {
        BioAudio.shieldBreak();
        addCallout(target.x, target.y - 22, "SHIELD BLOCKED YOINK!", "#38ef7d");
      }
    } else if (target.turboTimer <= 0) {
      target.vx = -110;
      target.stunTimer = Math.max(target.stunTimer, 1.5);
      target.triggerSpinOut(1.3);
      target.stats.bullied++;
      if (shooter && shooter.stats) shooter.stats.hits++;
      if (target.isPlayer) {
        BioAudio.whistle();
        const q = BioAudio.animeHitQuip("rocket");
        shakeMag = Math.max(shakeMag, 10);
        addCallout(target.x, target.y - 24, q, "#60a5fa");
        showHospitalBanner(q, 2100);
      } else if (shooter && shooter.isPlayer) {
        BioAudio.yoink();
        addCallout(target.x, target.y - 24, `🧲 YOINKED ${target.label}!`, "#60a5fa");
      }
      burst(target.x, target.y, "#60a5fa", 16);
    }

    if (shooter && shooter.isPlayer && isMultiplayer && !fromNetwork) {
      MicroNet.send({ t: "yoink", targetId: target.id });
    }
  }

  function triggerDizzyCloud(shooter, explicitTargetId, fromNetwork = false) {
    let target = explicitTargetId
      ? swimmers.find((s) => s.id === explicitTargetId && !s.finished)
      : findNearestTarget(shooter);
    if (!target) return;

    beams.push({ from: shooter, to: target, life: 0.55, color: "#c084fc" });
    if (target.shieldTimer > 0) {
      target.shieldTimer = 0;
      if (target.isPlayer) {
        BioAudio.shieldBreak();
        addCallout(target.x, target.y - 22, "SHIELD BLOCKED DIZZY!", "#38ef7d");
      }
    } else if (target.turboTimer <= 0) {
      target.dizzyTimer = 3.2;
      target.triggerSpinOut(0.9);
      target.stats.bullied++;
      if (shooter && shooter.stats) shooter.stats.hits++;
      if (target.isPlayer) {
        BioAudio.dizzy();
        const q = BioAudio.animeHitQuip("rocket");
        shakeMag = Math.max(shakeMag, 7);
        addCallout(target.x, target.y - 24, q, "#c084fc");
        showHospitalBanner(q, 2100);
      } else if (shooter && shooter.isPlayer) {
        BioAudio.dizzy();
        addCallout(target.x, target.y - 24, `🌀 DIZZIED ${target.label}!`, "#c084fc");
      }
      burst(target.x, target.y, "#c084fc", 16);
    }

    if (shooter && shooter.isPlayer && isMultiplayer && !fromNetwork) {
      MicroNet.send({ t: "dizzy", targetId: target.id });
    }
  }

  function useGadget(shooter, kind) {
    if (kind === "rocket") spawnRocket(shooter, null, false);
    else if (kind === "mine") dropSlimeMine(shooter, shooter.x - 24, shooter.y, false);
    else if (kind === "yoink") triggerLeaderYoink(shooter, null, false);
    else if (kind === "dizzy") triggerDizzyCloud(shooter, null, false);
  }

  function showHospitalBanner(text, dur = 3600) {
    ui.chaosBanner.textContent = text;
    ui.chaosBanner.classList.remove("hidden");
    clearTimeout(hospBannerTimer);
    hospBannerTimer = setTimeout(() => {
      if (!activeChaosEvent) ui.chaosBanner.classList.add("hidden");
    }, dur);
  }

  function playStageCutscene(kind, soloDur, mpDur, onDone) {
    if (typeof BioCutscenes === "undefined" || !BioCutscenes.isEnabled()) {
      if (onDone) onDone();
      return;
    }
    // Use the FULL smooth anime cutscene duration in BOTH Solo and Multiplayer (never rushed!)
    const dur = Math.max(soloDur || 3.2, mpDur || 3.2);
    if (!isMultiplayer) {
      cutscenePause = true;
    } else if (player) {
      // Safely hold local racer shielded at the checkpoint while watching so you never drive into cars/skip!
      player.shieldTimer = Math.max(player.shieldTimer, dur + 2.0);
    }
    BioCutscenes.play(kind, {
      color: myColor,
      duration: dur,
      onDone: () => {
        cutscenePause = false;
        if (isMultiplayer && player) {
          player.shieldTimer = Math.max(player.shieldTimer, 1.8);
        }
        if (onDone) onDone();
      }
    });
  }

  const eventsApi = {
    get isMultiplayer() { return isMultiplayer; },
    get chaosEvent() { return activeChaosEvent; },
    get elapsed() { return elapsed; },
    burst,
    callout: addCallout,
    banner: showHospitalBanner,
    spawnRocket,
    useGadget,
    shake: (mag) => { shakeMag = Math.max(shakeMag, mag); },
    onBabyMorph: (sw) => {
      if (sw.isPlayer) playStageCutscene("egg", 3.2, 3.2);
    },
    onEnterHospital: (sw) => {
      if (sw.isPlayer) {
        if (typeof Hospital3D !== "undefined") Hospital3D.setActive(true);
        // Dramatic delivery scream + 2-Shot Shonen Anime Doctor-to-Mom & Baby Escape Cutscene!
        BioAudio.birthScream();
        setTimeout(() => BioAudio.babyCry(true), 2300);
        babyCryCooldown = 5.4;
        shakeMag = Math.max(shakeMag, 11);
        playStageCutscene("hospital", 5.0, 5.0, () => {
          babyCryCooldown = 0.5;
          showHospitalBanner("🏥 ESCAPED MOM'S HANDS! RUN OUT OF THE HOSPITAL! 😭🚨", 4000);
        });
      }
    },
    onEnterRoad: (sw) => {
      if (sw.isPlayer) {
        BioAudio.honk();
        shakeMag = Math.max(shakeMag, 7);
        playStageCutscene("road", 3.2, 3.2, () => {
          showHospitalBanner("🚗 WATCH LEFT FOR CARS & TRUCKS — CROSS TO SAFETY! 🚦", 4600);
        });
      }
    },
    onRoadDeath: (sw, kind) => {
      if (sw.isPlayer) {
        const q = BioAudio.animeHitQuip(kind === "truck" ? "truck" : "car");
        showHospitalBanner(
          `${q} · RESPAWNING AT HOSPITAL DOOR... 🏥`,
          1850
        );
      }
    },
    onRoadRespawn: (sw) => {
      if (sw.isPlayer) {
        BioAudio.squeak();
        showHospitalBanner("🏥 RESPAWNED OUTSIDE HOSPITAL — CROSS THE HIGHWAY AGAIN! 🚗", 2800);
      }
    },
    onGrowToKid: (sw) => {
      if (sw.isPlayer) {
        BioAudio.levelUp();
        shakeMag = Math.max(shakeMag, 8);
        playStageCutscene("bike", 3.3, 3.3, () => {
          showHospitalBanner("🚲 GREW UP INTO A KID! WEAVE PAST FORWARD TRAFFIC! 🏁", 4400);
        });
      }
    },
    onGrowOld: (sw) => {
      if (sw.isPlayer) {
        BioAudio.levelUp();
        playStageCutscene("elder", 3.5, 3.5, () => {
          showHospitalBanner("👴 AGE 80+ GOLDEN YEARS! WALK TO THE PEARLY GATES AT AGE 100! ☁️", 4400);
        });
      }
    }
  };

  function startMatch({ multiplayer, seed, trackLength, aiFill, roster, startStage = "full" }) {
    isMultiplayer = multiplayer;
    MicroNet.send({ t: "activity", playing: true });
    if (!multiplayer) lastSoloStage = startStage;
    track = generateTrack(seed, trackLength || 18800, H);
    const start3D = startStage === "hospital" || startStage === "bike";
    swimmers = [];
    remoteMap = {};
    rockets = [];
    mines = [];
    beams = [];
    particles = [];
    callouts = [];
    activeChaosEvent = null;
    lastChaosSlot = -1;
    ui.chaosBanner.classList.add("hidden");
    ui.emoteBar.classList.add("hidden");
    ui.boostHud.classList.add("hidden");
    ui.touchHud.classList.add("hidden");
    touchInput.x = 0; touchInput.y = 0; touchInput.boost = false; touchInput.joyId = null;
    serverResults = [];
    allFinished = false;
    spectateTarget = null;
    camX = startStage === "bike" ? track.bikeX : (startStage === "hospital" ? track.hospitalX : 0);
    prevCamX = camX;
    physicsAccum = 0;
    elapsed = 0;
    shakeMag = 0;
    cutscenePause = false;
    if (typeof BioCutscenes !== "undefined") BioCutscenes.finish(true);
    babyCryCooldown = startStage === "hospital" ? 0.65 : 1.65;
    countdownTotal = 10.0;
    countdownLeft = countdownTotal;
    lastBeepInt = 11;

    // Fix: Solo mode MUST always match "local" even when connected to the multiplayer server!
    const myId = multiplayer ? (MicroNet.getId() || "local") : "local";
    const humanList = multiplayer
      ? roster
      : [{ id: "local", name: playerName(), color: myColor, hat: myHat }];

    const aiNeeded = multiplayer ? (aiFill ? Math.max(0, 10 - humanList.length) : 0) : 5;
    const totalRacers = humanList.length + aiNeeded;
    const rand = mulberry32(seed + 77);
    const aiHats = ["none", "shades", "horns", "cowboy", "tophat", "crown"];
    const startX = startStage === "bike" ? track.bikeX + 35 : (startStage === "hospital" ? track.hospitalX + 45 : 120);

    // Spawn humans evenly across lanes
    humanList.forEach((h, i) => {
      const y = totalRacers > 1 ? 76 + (i * (H - 152)) / (totalRacers - 1) : H * 0.5;
      const isMe = h.id === myId;
      const sw = new Swimmer(h.id, startX, y, {
        isPlayer: isMe,
        isRemote: !isMe,
        label: isMe ? `${h.name} (YOU)` : h.name,
        color: h.color,
        hat: h.hat || "none",
        phase: rand()
      });
      if (start3D) {
        sw.isBaby = true;
        sw.inHospital = true;
        sw.r = 13;
        if (startStage === "bike") { sw.onRoad = true; sw.isKid = true; }
      }
      swimmers.push(sw);
      if (isMe) player = sw;
      else remoteMap[h.id] = sw;
    });

    // Spawn deterministic AI agents
    for (let i = 0; i < aiNeeded; i++) {
      const slot = humanList.length + i;
      const y = totalRacers > 1 ? 76 + (slot * (H - 152)) / (totalRacers - 1) : H * 0.5;
      const aiSw = new Swimmer("ai-" + i, startX - 24 + rand() * 34, y, {
        label: "A" + (i + 1),
        hat: aiHats[Math.floor(rand() * aiHats.length)],
        aiVariance: rand(),
        phase: rand()
      });
      if (start3D) {
        aiSw.isBaby = true;
        aiSw.inHospital = true;
        aiSw.r = 11;
        if (startStage === "bike") { aiSw.onRoad = true; aiSw.isKid = true; }
      }
      swimmers.push(aiSw);
    }

    if (typeof Hospital3D !== "undefined") {
      Hospital3D.buildTrackScene(track, swimmers, H);
      Hospital3D.setActive(start3D);
    }

    clearTimeout(goHideTimer);
    state = "countdown";
    ui.start.classList.add("hidden");
    ui.guide.classList.add("hidden");
    ui.lobby.classList.add("hidden");
    ui.end.classList.add("hidden");
    ui.specBar.classList.add("hidden");
    ui.btnSpectate.classList.add("hidden");
    ui.countdown.classList.remove("hidden", "final-3");
    ui.briefingCard.classList.remove("hidden");
    ui.bigCount.classList.add("hidden");
    ui.countdownNum.textContent = "10";
    ui.countdownUnit.textContent = "SEC";
    ui.countdownBar.style.width = "100%";
    // Allow skip-to-3-2-1 in Solo mode (in Multiplayer everyone stays synced for the full 10s!)
    ui.btnSkipCd.classList.toggle("hidden", multiplayer);
    BioAudio.init();
  }

  function getPlayerInput() {
    const moveRight = keys.has("KeyD") || keys.has("ArrowRight");
    const moveLeft = keys.has("KeyA") || keys.has("ArrowLeft");
    const moveUp = keys.has("KeyW") || keys.has("ArrowUp");
    const moveDown = keys.has("KeyS") || keys.has("ArrowDown");
    const wantBoost = keys.has("ShiftLeft") || keys.has("ShiftRight") || touchInput.boost;

    // In 3D Hospital Chase Cam: A/D or Stick Left/Right steers across hallway, W/S or Stick Up/Down accelerates/brakes!
    if (typeof Hospital3D !== "undefined" && Hospital3D.isActive()) {
      const kbSteer = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
      const kbFwd = (moveUp ? 1 : 0) - (moveDown ? 1 : 0);
      const joyFwd = -touchInput.y;
      const fwd = kbFwd !== 0 ? kbFwd : (Math.abs(joyFwd) > 0.12 ? joyFwd : 0.65);
      return {
        x: fwd,
        y: kbSteer !== 0 ? kbSteer : touchInput.x,
        boost: wantBoost
      };
    }

    const kbX = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
    const kbY = (moveDown ? 1 : 0) - (moveUp ? 1 : 0);
    return {
      x: kbX !== 0 ? kbX : touchInput.x,
      y: kbY !== 0 ? kbY : touchInput.y,
      boost: wantBoost
    };
  }

  function safeColor(c) {
    return /^#[0-9a-fA-F]{6}$/.test(c || "") ? c : "#eaf8ff";
  }

  function ordinal(n) {
    if (!n) return "—";
    const s = ["th", "st", "nd", "rd"], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }

  function renderAwards(rows) {
    ui.endAwards.textContent = "";
    const finished = rows.filter((r) => r.status === "finished" && r.stats);
    if (!finished.length) return;
    const awards = [];
    const topHits = [...finished].sort((a, b) => (b.stats.hits || 0) - (a.stats.hits || 0))[0];
    if (topHits && (topHits.stats.hits || 0) > 0) awards.push(`🎯 Sniper: ${topHits.name} (${topHits.stats.hits})`);
    const topMucus = [...finished].sort((a, b) => (b.stats.mucus || 0) - (a.stats.mucus || 0))[0];
    if (topMucus && (topMucus.stats.mucus || 0) > 0) awards.push(`🟢 Slime Magnet: ${topMucus.name}`);
    const topBullied = [...finished].sort((a, b) => (b.stats.bullied || 0) - (a.stats.bullied || 0))[0];
    if (topBullied && (topBullied.stats.bullied || 0) > 0) awards.push(`💀 Most Bullied: ${topBullied.name}`);
    const topTaunts = [...finished].sort((a, b) => (b.stats.taunts || 0) - (a.stats.taunts || 0))[0];
    if (topTaunts && (topTaunts.stats.taunts || 0) > 0) awards.push(`🗣️ Trash Talker: ${topTaunts.name}`);

    awards.forEach((txt) => {
      const chip = document.createElement("span");
      chip.className = "award-chip";
      chip.textContent = txt;
      ui.endAwards.appendChild(chip);
    });
  }

  function renderLeaderboard(rows) {
    ui.endBoard.textContent = "";
    const myId = MicroNet.getId() || "local";
    rows.forEach((r, i) => {
      const div = document.createElement("div");
      div.className = "lb-row" + (r.id === myId ? " me" : "") + (r.status === "racing" ? " racing" : "");
      const placeNum = r.status === "racing" ? null : (r.place || (i + 1));
      const medal = placeNum === 1 ? "🥇 " : placeNum === 2 ? "🥈 " : placeNum === 3 ? "🥉 " : "";
      const placeTxt = placeNum ? `${medal}${ordinal(placeNum)}` : "⏳";

      const left = document.createElement("span");
      left.className = "lb-left";
      const posBadge = document.createElement("span");
      posBadge.className = "lb-place";
      posBadge.textContent = placeTxt;
      const nameEl = document.createElement("b");
      nameEl.style.color = safeColor(r.color);
      nameEl.textContent = r.name;
      left.append(posBadge, nameEl);

      const right = document.createElement("span");
      right.className = r.status === "racing" ? "lb-racing" : "lb-time";
      right.textContent = r.status === "racing" || !r.time ? "Still racing..." : `${r.time.toFixed(2)}s`;
      div.append(left, right);
      ui.endBoard.appendChild(div);
    });
    renderAwards(rows);
  }

  function getSpectatableRacers() {
    // Prioritize still-racing human friends first, then unfinished AI racers
    const activeHumans = swimmers.filter((s) => s.isRemote && !s.finished && !serverResults.some((r) => r.id === s.id && r.status === "finished"));
    const activeAis = swimmers.filter((s) => !s.isPlayer && !s.isRemote && !s.finished);
    return [...activeHumans, ...activeAis];
  }

  function refreshSpectateButton() {
    const canSpec = getSpectatableRacers().length > 0 && !allFinished;
    ui.btnSpectate.classList.toggle("hidden", !canSpec);
  }

  function updateSpectateHud() {
    if (!spectateTarget) return;
    ui.specName.textContent = spectateTarget.label;
    ui.specName.style.color = safeColor(spectateTarget.color);
  }

  function enterSpectateMode() {
    const pool = getSpectatableRacers();
    if (!pool.length) return;
    if (!spectateTarget || !pool.includes(spectateTarget)) spectateTarget = pool[0];
    state = "spectating";
    ui.end.classList.add("hidden");
    ui.specBar.classList.remove("hidden");
    updateSpectateHud();
  }

  function cycleSpectate(dir) {
    const pool = getSpectatableRacers();
    if (!pool.length) return;
    const idx = pool.indexOf(spectateTarget);
    spectateTarget = pool[(idx + dir + pool.length) % pool.length];
    updateSpectateHud();
  }

  function exitSpectateToLeaderboard() {
    state = "ended";
    ui.specBar.classList.add("hidden");
    if (isMultiplayer) {
      updateMultiplayerEndHeader();
      renderLeaderboard(serverResults);
    }
    refreshSpectateButton();
    ui.end.classList.remove("hidden");
  }

  function updateMultiplayerEndHeader() {
    if (!isMultiplayer || (state !== "ended" && state !== "spectating")) return;
    const myId = MicroNet.getId();
    const myRow = serverResults.find((r) => r.id === myId);
    const finCount = serverResults.filter((r) => r.status === "finished").length;
    const total = serverResults.length || (currentRoom ? currentRoom.players.length : 1);
    const myPlace = myRow && myRow.place ? ordinal(myRow.place) : null;

    if (myPlace === "1st") ui.endTitle.textContent = "🪦 R.I.P. (Age 100) — 1st Place Full Life! 👼🏆";
    else if (myPlace) ui.endTitle.textContent = `🪦 R.I.P. (Age 100) — ${myPlace} Place! 👼`;
    else ui.endTitle.textContent = "🪦 R.I.P. — Lived a Full 100-Year Life! 👼";

    const myTimeStr = myRow && myRow.time ? `${myRow.time.toFixed(2)}s` : `${player.finishTime.toFixed(2)}s`;
    ui.endStats.textContent = allFinished || finCount >= total
      ? `Final Leaderboard · Your Time: ${myTimeStr}`
      : `Your Time: ${myTimeStr} · Live Leaderboard (${finCount}/${total} finished — updating...)`;
    refreshSpectateButton();
  }

  function finishLocalRace(winnerSwimmer) {
    state = "ended";
    MicroNet.send({ t: "activity", playing: false });
    ui.specBar.classList.add("hidden");
    burst(track.finishX, player ? player.y : H / 2, "#ffd166", 45);
    burst(track.finishX, player ? player.y : H / 2, "#7dd3fc", 30);
    BioAudio.angelHarp();

    if (isMultiplayer) {
      // Optimistic row until server broadcasts the authoritative 'fin' leaderboard
      if (!serverResults.some((r) => r.id === MicroNet.getId() && r.status === "finished")) {
        const myId = MicroNet.getId();
        const existingFinished = serverResults.filter((r) => r.status === "finished");
        const nextPlace = existingFinished.length + 1;
        const optimistic = [
          ...existingFinished,
          { place: nextPlace, id: myId, name: playerName(), color: myColor, time: player.finishTime, status: "finished" },
          ...serverResults.filter((r) => r.id !== myId && r.status === "racing")
        ];
        serverResults = optimistic;
      }
      updateMultiplayerEndHeader();
      renderLeaderboard(serverResults);
      refreshSpectateButton();
      playStageCutscene("rip", 2.3, 2.0, () => ui.end.classList.remove("hidden"));
      return;
    }

    // Sort finished racers by exact finishTime first, then any still-racing bots by distance!
    const sorted = [...swimmers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.x - a.x;
    });
    const rows = sorted.map((s, idx) => ({
      place: s.finished ? idx + 1 : null,
      id: s.id,
      name: s.label,
      color: s.color,
      stats: s.stats,
      status: s.finished ? "finished" : "racing",
      time: s.finished ? s.finishTime : null
    }));
    const myRank = sorted.indexOf(player) + 1;
    ui.endTitle.textContent = myRank === 1
      ? "🪦 R.I.P. (Age 100) — 1st Place Full Life! 👼🏆"
      : `🪦 R.I.P. (Age 100) — Finished ${ordinal(myRank)}! 👼`;
    ui.endStats.textContent = `Lived to Age 100 · Placed ${ordinal(myRank)} of ${swimmers.length} · Time: ${player.finishTime.toFixed(2)}s`;
    renderLeaderboard(rows);
    refreshSpectateButton();
    playStageCutscene("rip", 3.6, 3.6, () => ui.end.classList.remove("hidden"));
  }

  function update(dt) {
    if (cutscenePause) return;
    if (shakeMag > 0) shakeMag = Math.max(0, shakeMag - 26 * dt);

    // 10-second Pre-Race Briefing Countdown -> automatically switches to clear 3-2-1-GO over live track!
    if (state === "countdown") {
      countdownLeft -= dt;
      const pct = Math.max(0, Math.min(100, (countdownLeft / countdownTotal) * 100));
      ui.countdownBar.style.width = `${pct.toFixed(1)}%`;
      const ceilVal = Math.ceil(countdownLeft);
      if (ceilVal <= 3 && ceilVal >= 1) {
        ui.briefingCard.classList.add("hidden");
        ui.bigCount.classList.remove("hidden");
        ui.countdown.classList.add("final-3");
      }
      if (ceilVal < lastBeepInt && ceilVal >= 1) {
        lastBeepInt = ceilVal;
        ui.countdownNum.textContent = String(ceilVal);
        ui.bigCount.textContent = String(ceilVal);
        if (ceilVal <= 3) BioAudio.beep(false);
      }
      if (countdownLeft <= 0) {
        state = "playing";
        ui.briefingCard.classList.add("hidden");
        ui.bigCount.classList.remove("hidden");
        ui.countdown.classList.add("final-3");
        ui.bigCount.textContent = "GO!";
        ui.countdownBar.style.width = "0%";
        ui.emoteBar.classList.remove("hidden");
        ui.boostHud.classList.remove("hidden");
        if (isTouchDevice) ui.touchHud.classList.remove("hidden");
        BioAudio.beep(true);
        // If starting directly in 3D Hospital Escape, trigger the delivery scream + 2-shot anime escape cutscene right on GO!
        if (player && player.inHospital && !player.onRoad) {
          BioAudio.birthScream();
          setTimeout(() => BioAudio.babyCry(true), 1900);
          babyCryCooldown = 4.6;
          playStageCutscene("hospital", 5.0, 5.0, () => {
            babyCryCooldown = 0.5;
            showHospitalBanner("🏥 ESCAPED MOM'S HANDS! RUN OUT OF THE HOSPITAL! 😭🚨", 3800);
          });
        }
        goHideTimer = setTimeout(() => {
          if (state === "playing") ui.countdown.classList.add("hidden");
        }, 480);
      }
      return;
    }

    if (state !== "playing" && state !== "spectating" && state !== "ended") return;
    const isPostFinish = state === "spectating" || state === "ended";
    elapsed += dt;
    if (boostSoundCooldown > 0) boostSoundCooldown -= dt;

    // CONTINUOUS non-stop hilarious "WAAAAH!" baby crying throughout the entire 3D Hospital Escape!
    if (state === "playing" && player && player.inHospital && !player.onRoad && !player.finished) {
      babyCryCooldown -= dt;
      if (babyCryCooldown <= 0) {
        BioAudio.babyCry(false);
        babyCryCooldown = 1.05 + Math.random() * 0.25;
      }
    }

    // Deterministic Mid-Race Chaos Events every 12 seconds (all friends get the exact same event!)
    const chaosTypes = [
      ["caffeine", "☕ CAFFEINE RUSH! HYPER-SPEED + INFINITE ATP!"],
      ["wave", "🌊 TURBO TIDAL WAVE! SURF THE CURRENT!"],
      ["stampede", "🦠 IMMUNE STAMPEDE! WATCH OUT FOR HYPER WBCs!"]
    ];
    const slot = Math.floor(elapsed / 12);
    const inSlot = elapsed % 12;
    if (slot >= 1 && inSlot < 5.5) {
      const pick = chaosTypes[(track.seed + slot) % chaosTypes.length];
      activeChaosEvent = pick[0];
      if (slot !== lastChaosSlot) {
        lastChaosSlot = slot;
        ui.chaosBanner.textContent = pick[1];
        ui.chaosBanner.classList.remove("hidden");
        BioAudio.chaosEvent();
      }
    } else if (activeChaosEvent) {
      activeChaosEvent = null;
      ui.chaosBanner.classList.add("hidden");
    }

    // Patrolling macrophages (speed up wildly during IMMUNE STAMPEDE!)
    const wbcMult = activeChaosEvent === "stampede" ? 2.15 : 1.0;
    for (const w of track.wbcs) {
      w.y = w.baseY + Math.sin(elapsed * w.spd * wbcMult + w.ph) * w.amp;
    }

    // Phase 2 bouncing pink canal cushions
    if (track.cushions) {
      for (const cu of track.cushions) {
        cu.y = cu.baseY + Math.sin(elapsed * cu.spd + cu.ph) * cu.amp;
      }
    }

    // Mega-Macrophage Boss patrolling in front of the Egg
    if (track.boss) {
      if (track.boss.stunTimer > 0) {
        track.boss.stunTimer = Math.max(0, track.boss.stunTimer - dt);
      } else {
        track.boss.y = track.boss.baseY + Math.sin(elapsed * track.boss.spd + track.boss.ph) * track.boss.amp;
      }
    }

    // Phase 3 (3D Hospital): Patrolling Doctors, Rolling Stretchers & Head Nurse Ratchet!
    if (track.doctors) {
      for (const doc of track.doctors) {
        if (doc.stunTimer > 0) doc.stunTimer = Math.max(0, doc.stunTimer - dt);
        else doc.y = doc.baseY + Math.sin(elapsed * doc.spd + doc.ph) * doc.amp;
      }
    }
    if (track.stretchers) {
      for (const st of track.stretchers) {
        st.y = st.baseY + Math.sin(elapsed * st.spd + st.ph) * st.amp;
      }
    }
    if (track.hospitalBoss) {
      if (track.hospitalBoss.stunTimer > 0) {
        track.hospitalBoss.stunTimer = Math.max(0, track.hospitalBoss.stunTimer - dt);
      } else {
        track.hospitalBoss.y = track.hospitalBoss.baseY + Math.sin(elapsed * track.hospitalBoss.spd + track.hospitalBoss.ph) * track.hospitalBoss.amp;
      }
    }

    let firstFinisher = null;
    let playerJustFinished = false;
    const mpCutsceneHold = isMultiplayer && typeof BioCutscenes !== "undefined" && BioCutscenes.isPlaying();
    for (const s of swimmers) {
      if (isPostFinish && (s.isPlayer || s.finished)) continue;
      if (mpCutsceneHold && s.isPlayer) {
        // Safely hold the local racer in place during their multiplayer cutscene so they don't drive blindly into cars or skip checkpoints!
        s.prevX = s.x; s.prevY = s.y; s.vx = 0; s.vy = 0;
        continue;
      }
      const inp = s.isPlayer ? getPlayerInput() : null;
      if (s.isPlayer && inp.boost && s.stamina > 12 && boostSoundCooldown <= 0) {
        BioAudio.boost();
        boostSoundCooldown = 0.22;
      }
      s.update(dt, inp, track, swimmers, H, eventsApi);

      // Subtle wake bubbles when boosting
      if ((s.boosting || s.turboTimer > 0) && Math.random() < 0.35) {
        particles.push({
          x: s.x - 16,
          y: s.y + (Math.random() - 0.5) * 10,
          vx: -40 - Math.random() * 40,
          vy: (Math.random() - 0.5) * 25,
          life: 0.38,
          r: 1.5 + Math.random() * 2,
          color: s.turboTimer > 0 ? "#ff85eb" : "#8cf6ff"
        });
      }

      // Final Finish Line: Crossing the Victory Finish Archway at track.finishX!
      if (!s.finished && s.x >= track.finishX) {
        s.finished = true;
        s.finishTime = elapsed;
        if (!firstFinisher) firstFinisher = s;
        if (s.isPlayer) {
          playerJustFinished = true;
          ui.emoteBar.classList.add("hidden");
          ui.boostHud.classList.add("hidden");
          ui.touchHud.classList.add("hidden");
          if (isMultiplayer) {
            MicroNet.send({ t: "done", time: elapsed, stats: s.stats });
          }
        } else if (!isMultiplayer && state === "playing") {
          // Announce which bot finished 1st/2nd/3rd without ever stopping your practice run!
          const placeNum = swimmers.filter((x) => x.finished).length;
          showHospitalBanner(`🏁 ${s.label} finished ${ordinal(placeNum)} (${elapsed.toFixed(1)}s) — Keep going!`, 2600);
        }
      }
    }

    // Send 20Hz compact state packet to global server while still racing
    if (state === "playing" && isMultiplayer && player) {
      MicroNet.sendState(dt, player);
    }

    // Smooth camera: follow local player while racing, or follow spectated friend after finishing!
    prevCamX = camX;
    let focusSwimmer = player;
    if (state === "spectating") {
      const pool = getSpectatableRacers();
      if (!pool.length) {
        exitSpectateToLeaderboard();
      } else {
        if (!spectateTarget || !pool.includes(spectateTarget)) {
          spectateTarget = pool[0];
          updateSpectateHud();
        }
        focusSwimmer = spectateTarget;
      }
    }
    const desiredCam = focusSwimmer
      ? Math.max(0, Math.min(Math.max(0, track.length - W + 220), focusSwimmer.x - W * 0.24))
      : camX;
    camX += (desiredCam - camX) * (1 - Math.exp(-14 * dt));

    // Keep 3D Hospital view synced with whichever racer the camera is watching (Player or Spectated friend!)
    if (typeof Hospital3D !== "undefined" && focusSwimmer) {
      const should3D = focusSwimmer.x >= track.hospitalX;
      if (Hospital3D.isActive() !== should3D) Hospital3D.setActive(should3D);
    }

    // Update Homing Rockets (curves smoothly toward locked nearest rival!)
    for (let i = rockets.length - 1; i >= 0; i--) {
      const rk = rockets[i];
      rk.prevX = rk.x;
      rk.prevY = rk.y;
      rk.life -= dt;
      if (rk.life <= 0) {
        rockets.splice(i, 1);
        continue;
      }
      if (!rk.target || rk.target.finished) {
        rk.target = findNearestTarget({ id: rk.ownerId, x: rk.x, y: rk.y });
      }
      const spd = 490;
      if (rk.target) {
        const dx = rk.target.x - rk.x;
        const dy = rk.target.y - rk.y;
        const dist = Math.hypot(dx, dy) || 1;
        const dvx = (dx / dist) * spd;
        const dvy = (dy / dist) * spd;
        const turn = 1 - Math.exp(-11 * dt);
        rk.vx += (dvx - rk.vx) * turn;
        rk.vy += (dvy - rk.vy) * turn;
      }
      rk.x += rk.vx * dt;
      rk.y += rk.vy * dt;

      // Fiery exhaust smoke particle
      if (Math.random() < 0.55) {
        particles.push({
          x: rk.x - 8,
          y: rk.y + (Math.random() - 0.5) * 4,
          vx: -rk.vx * 0.15,
          vy: (Math.random() - 0.5) * 30,
          life: 0.28,
          r: 2.4,
          color: Math.random() < 0.5 ? "#ff9f43" : "#ff5e3a"
        });
      }

      // Check if rocket blasts the Mega-Macrophage Boss OR Hospital Head Nurse / Doctors!
      if (track.boss && track.boss.stunTimer <= 0) {
        const bdx = track.boss.x - rk.x, bdy = track.boss.y - rk.y;
        if (bdx * bdx + bdy * bdy < (track.boss.r + 14) * (track.boss.r + 14)) {
          rockets.splice(i, 1);
          track.boss.stunTimer = 4.2;
          burst(track.boss.x, track.boss.y, "#ffd166", 28);
          BioAudio.boing();
          addCallout(track.boss.x, track.boss.y - 54, "💫 BOSS BONKED! GO GO GO!", "#ffd166");
          continue;
        }
      }
      if (track.hospitalBoss && track.hospitalBoss.stunTimer <= 0) {
        const hdx = track.hospitalBoss.x - rk.x, hdy = track.hospitalBoss.y - rk.y;
        if (hdx * hdx + hdy * hdy < (track.hospitalBoss.r + 16) * (track.hospitalBoss.r + 16)) {
          rockets.splice(i, 1);
          track.hospitalBoss.stunTimer = 4.5;
          BioAudio.boing();
          showHospitalBanner("💥 HEAD NURSE BONKED! RUN FOR THE EXIT! 🚪", 2600);
          continue;
        }
      }
      if (track.doctors) {
        let hitDoc = false;
        for (const doc of track.doctors) {
          if (doc.stunTimer > 0) continue;
          const ddx = doc.x - rk.x, ddy = doc.y - rk.y;
          if (ddx * ddx + ddy * ddy < (doc.r + 14) * (doc.r + 14)) {
            rockets.splice(i, 1);
            doc.stunTimer = 3.8;
            BioAudio.boing();
            showHospitalBanner("💥 DOCTOR BONKED! KEEP CRAWLING! 👶", 1800);
            hitDoc = true;
            break;
          }
        }
        if (hitDoc) continue;
      }

      // Check impact against target (or any rival in path)
      let hitSwimmer = null;
      for (const s of swimmers) {
        if (s.id === rk.ownerId || s.finished) continue;
        const dx = s.x - rk.x, dy = s.y - rk.y;
        if (dx * dx + dy * dy < (s.r + 11) * (s.r + 11)) {
          hitSwimmer = s;
          break;
        }
      }
      if (hitSwimmer) {
        rockets.splice(i, 1);
        burst(rk.x, rk.y, "#ff5e3a", 22);
        burst(rk.x, rk.y, "#ffd166", 12);
        if (hitSwimmer.shieldTimer > 0) {
          hitSwimmer.shieldTimer = 0;
          if (hitSwimmer.isPlayer) {
            BioAudio.shieldBreak();
            addCallout(hitSwimmer.x, hitSwimmer.y - 22, "SHIELD BLOCKED ROCKET!", "#38ef7d");
          }
        } else if (hitSwimmer.turboTimer <= 0) {
          hitSwimmer.stunTimer = 2.6;
          hitSwimmer.triggerSpinOut(1.8);
          hitSwimmer.vx = Math.min(hitSwimmer.vx, 85);
          hitSwimmer.stats.bullied++;
          const shooterObj = swimmers.find((s) => s.id === rk.ownerId);
          if (shooterObj) shooterObj.stats.hits++;
          if (hitSwimmer.isPlayer || rk.ownerId === player.id) {
            BioAudio.rocketHit();
            BioAudio.whistle();
            let msg = "💥 DIRECT HIT!";
            if (hitSwimmer.isPlayer) {
              shakeMag = Math.max(shakeMag, 12);
              msg = BioAudio.animeHitQuip("rocket");
              showHospitalBanner(msg, 2200);
            }
            addCallout(hitSwimmer.x, hitSwimmer.y - 24, msg, "#ff5e3a");
          }
        }
      }
    }

    // Update Dropped Slime Mines (sticky sabotage traps!)
    for (let i = mines.length - 1; i >= 0; i--) {
      const m = mines[i];
      m.life -= dt;
      if (m.armedIn > 0) m.armedIn -= dt;
      if (m.life <= 0) { mines.splice(i, 1); continue; }
      if (m.armedIn > 0) continue;
      for (const s of swimmers) {
        if (s.finished || s.turboTimer > 0) continue;
        if (s.id === m.ownerId && m.life > 14.5) continue;
        const dx = s.x - m.x, dy = s.y - m.y;
        if (dx * dx + dy * dy < (s.r + m.r) * (s.r + m.r)) {
          mines.splice(i, 1);
          burst(m.x, m.y, "#b7f554", 18);
          if (s.shieldTimer > 0) {
            s.shieldTimer = 0;
            if (s.isPlayer) { BioAudio.shieldBreak(); addCallout(s.x, s.y - 20, "SHIELDED SLIME!", "#38ef7d"); }
          } else {
            s.stunTimer = Math.max(s.stunTimer, 2.0);
            s.triggerSpinOut(1.35);
            s.vx = Math.min(s.vx, 90);
            s.stats.mucus++;
            s.stats.bullied++;
            const ownerObj = swimmers.find((o) => o.id === m.ownerId);
            if (ownerObj && ownerObj !== s) ownerObj.stats.hits++;
            if (s.isPlayer) {
              BioAudio.boing();
              const q = BioAudio.animeHitQuip("slip");
              shakeMag = Math.max(shakeMag, 8);
              addCallout(s.x, s.y - 22, q, "#b7f554");
              showHospitalBanner(q, 2100);
            }
          }
          break;
        }
      }
    }

    // Decay Yoink / Dizzy tether beams
    for (let i = beams.length - 1; i >= 0; i--) {
      beams[i].life -= dt;
      if (beams[i].life <= 0) beams.splice(i, 1);
    }

    // Particles & callouts
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = callouts.length - 1; i >= 0; i--) {
      const c = callouts[i];
      c.y -= 28 * dt; c.life -= dt;
      if (c.life <= 0) callouts.splice(i, 1);
    }

    // Throttle DOM HUD text updates to ~15Hz so 120fps canvas never stalls on DOM layout!
    hudAccum += dt;
    if (hudAccum >= 0.065) {
      hudAccum = 0;
      const sorted = [...swimmers].sort((a, b) => b.x - a.x);
      const rank = sorted.indexOf(player) + 1;
      ui.rank.textContent = `Rank: ${rank} / ${swimmers.length}`;
      if (ui.age && player && track) {
        let ageTxt = "🧬 Age 0";
        if (player.finished) ageTxt = "🪦 R.I.P. 100";
        else if (player.isOld && track.elderX) {
          const pOld = Math.max(0, Math.min(1, (player.x - track.elderX) / Math.max(1, track.finishX - track.elderX)));
          ageTxt = `👴 Age ${Math.min(99, 80 + Math.floor(pOld * 20))}`;
        } else if (player.isKid && track.bikeX) {
          const pKid = Math.max(0, Math.min(1, (player.x - track.bikeX) / Math.max(1, (track.elderX || track.finishX) - track.bikeX)));
          ageTxt = `🚲 Age ${10 + Math.floor(pKid * 69)}`;
        } else if (player.onRoad) ageTxt = "🚗 Age 1";
        else if (player.inHospital) ageTxt = "😭 Newborn";
        else if (player.isBaby) ageTxt = "👶 Baby";
        ui.age.textContent = ageTxt;
      }
      ui.time.textContent = `${elapsed.toFixed(1)}s`;
      const pct = Math.round(player.stamina);
      ui.stamina.style.width = `${pct}%`;
      ui.boostHudFill.style.width = `${pct}%`;
      ui.boostPct.textContent = activeChaosEvent === "caffeine" ? "∞ MAX" : `${pct}%`;
      ui.boostHud.classList.toggle("active", player.boosting || activeChaosEvent === "caffeine");
      if (player.items.length > 0) {
        const nextKind = player.items[0];
        const extra = player.items.length > 1 ? ` +1` : "";
        ui.rocketPill.textContent = `${GADGET_LABELS[nextKind] || "🚀"}${extra} [Click/Space/R]`;
        ui.rocketPill.classList.remove("hidden");
        const iconMap = { rocket: "🚀", mine: "🟢", yoink: "🧲", dizzy: "🌀" };
        ui.tFire.firstChild.textContent = iconMap[nextKind] || "🚀";
        ui.tFire.classList.remove("hidden");
      } else {
        ui.rocketPill.classList.add("hidden");
        ui.tFire.classList.add("hidden");
      }
      drawRadar();
    }

    // NEVER interrupt unfinished players in EITHER Solo or Multiplayer — wait until YOU finish to show the leaderboard!
    if (state === "playing" && playerJustFinished) {
      finishLocalRace(player);
    }
  }

  function drawRadar() {
    rctx.clearRect(0, 0, radar.width, radar.height);
    // Center track line + Mid-Race Egg Checkpoint marker!
    rctx.strokeStyle = "rgba(94, 242, 255, 0.25)";
    rctx.lineWidth = 2;
    rctx.beginPath();
    rctx.moveTo(6, 11);
    rctx.lineTo(radar.width - 8, 11);
    rctx.stroke();

    const eggMarkerX = 6 + (track.eggX / track.finishX) * (radar.width - 14);
    rctx.fillStyle = "#ffd166";
    rctx.beginPath();
    rctx.arc(eggMarkerX, 11, 3.2, 0, Math.PI * 2);
    rctx.fill();

    const hospMarkerX = 6 + (track.hospitalX / track.finishX) * (radar.width - 14);
    rctx.fillStyle = "#ffffff";
    rctx.fillRect(hospMarkerX - 4, 7, 8, 8);
    rctx.fillStyle = "#ef4444";
    rctx.fillRect(hospMarkerX - 1, 8, 2, 6);
    rctx.fillRect(hospMarkerX - 3, 10, 6, 2);

    const exitMarkerX = 6 + (track.exitX / track.finishX) * (radar.width - 14);
    rctx.fillStyle = "#facc15";
    rctx.fillRect(exitMarkerX - 2, 5, 4, 12);

    if (track.bikeX) {
      const bikeMarkerX = 6 + (track.bikeX / track.finishX) * (radar.width - 14);
      rctx.fillStyle = "#38bdf8";
      rctx.beginPath();
      rctx.arc(bikeMarkerX, 11, 3.4, 0, Math.PI * 2);
      rctx.fill();
    }
    if (track.elderX) {
      const elderMarkerX = 6 + (track.elderX / track.finishX) * (radar.width - 14);
      rctx.fillStyle = "#c084fc";
      rctx.beginPath();
      rctx.arc(elderMarkerX, 11, 3.4, 0, Math.PI * 2);
      rctx.fill();
    }

    for (const s of swimmers) {
      const pct = Math.max(0, Math.min(1, s.x / track.length));
      const rx = 6 + pct * (radar.width - 14);
      const ry = 4 + (s.y / H) * 14;
      rctx.fillStyle = s.isPlayer ? "#ffffff" : s.isRemote ? s.color : "rgba(170,220,240,0.45)";
      rctx.beginPath();
      rctx.arc(rx, ry, s.isPlayer ? 4 : s.isRemote ? 3.2 : 2, 0, Math.PI * 2);
      rctx.fill();
    }
  }

  function draw(alpha = 1) {
    // When in 3D Hospital Escape phase, render Three.js 3D world cleanly at 60/120 FPS!
    if (typeof Hospital3D !== "undefined" && Hospital3D.isActive()) {
      const focus = state === "spectating" && spectateTarget ? spectateTarget : player;
      Hospital3D.render(elapsed, focus, swimmers, rockets, mines, shakeMag);
      return;
    }

    const rCamX = prevCamX + (camX - prevCamX) * alpha;
    ctx.save();
    if (shakeMag > 0.2) {
      ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
    }

    // Phase 1 deep blue-teal fluid -> seamlessly transitions at track.eggX into warm rosy Phase 2 canal!
    const splitX = track.eggX - rCamX;
    if (splitX > 0) {
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, Math.min(W, splitX), H);
    }
    if (splitX < W) {
      ctx.fillStyle = bgGradPhase2;
      ctx.fillRect(Math.max(0, splitX), 0, W - Math.max(0, splitX), H);
    }

    // Parallax Tiled Custom Meme Background (visible to all global players!)
    if (showMemes && memeImg.complete && memeImg.naturalWidth) {
      const mH = H - 104;
      const mW = Math.round(mH * (memeImg.naturalWidth / memeImg.naturalHeight));
      const step = mW + 36;
      ctx.save();
      ctx.globalAlpha = 0.28;
      const shift = -((rCamX * 0.42) % step);
      for (let mx = shift - step; mx < W + step; mx += step) {
        ctx.drawImage(memeImg, mx, 52, mW, mH);
      }
      ctx.restore();
    }

    // Soft caustic light rays (4 lightweight translucent quads)
    ctx.fillStyle = "rgba(110, 240, 255, 0.035)";
    for (let i = 0; i < 4; i++) {
      const rx = ((i * 340 - rCamX * 0.22 + elapsed * 14) % (W + 320)) - 140;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 85, 0);
      ctx.lineTo(rx + 185, H);
      ctx.lineTo(rx + 80, H);
      ctx.closePath();
      ctx.fill();
    }

    // Parallax micro-vesicle bokeh (batched into 1 single path!)
    ctx.fillStyle = "rgba(145, 238, 255, 0.075)";
    ctx.beginPath();
    for (let i = 0; i < track.bokeh.length; i += 2) {
      const b = track.bokeh[i];
      const bx = b.x - rCamX * b.depth;
      if (bx < -20 || bx > W + 20) continue;
      ctx.moveTo(bx + b.r, b.y);
      ctx.arc(bx, b.y, b.r, 0, Math.PI * 2);
    }
    ctx.fill();

    // Jet-stream current tunnels (fast vector chevrons — zero slow fillText glyph shaping!)
    ctx.strokeStyle = "rgba(155, 250, 255, 0.45)";
    ctx.lineWidth = 2;
    for (const cur of track.currents) {
      const cx = cur.x - rCamX;
      if (cx + cur.w < -40 || cx > W + 40) continue;
      const top = cur.y - cur.h / 2;
      ctx.fillStyle = "rgba(94, 242, 255, 0.11)";
      ctx.fillRect(cx, top, cur.w, cur.h);
      const offset = (elapsed * 140) % 44;
      ctx.beginPath();
      for (let x = 22 + offset; x < cur.w - 22; x += 44) {
        const px = cx + x;
        ctx.moveTo(px - 5, cur.y - 6);
        ctx.lineTo(px + 2, cur.y);
        ctx.lineTo(px - 5, cur.y + 6);
      }
      ctx.stroke();
    }

    // Organic Mucus Bio-Gel Pockets (pre-baked high-detail sprite)
    for (const m of track.mucus) {
      const mx = m.x - rCamX;
      if (mx < -90 || mx > W + 90) continue;
      const size = m.r * 2.4;
      ctx.drawImage(tex.mucus, mx - size / 2, m.y - size / 2, size, size);
    }

    // Pre-baked Glowing Slipstream Rings
    for (const r of track.rings) {
      const rx = r.x - rCamX;
      if (rx < -45 || rx > W + 45) continue;
      ctx.drawImage(tex.ring, rx - 28, r.y - 42, 56, 84);
    }

    // Power-up Orbs (ATP, Shield, Turbo)
    for (const o of track.orbs) {
      if (o.taken) continue;
      const ox = o.x - rCamX;
      if (ox < -30 || ox > W + 30) continue;
      const bob = Math.sin(elapsed * 4.5 + o.x * 0.02) * 3.5;
      const spr = tex[o.kind] || tex.atp;
      ctx.drawImage(spr, ox - 20, o.y + bob - 20, 40, 40);
    }

    // Patrolling Macrophage White Blood Cells (direct fast blit — no per-entity save/rotate!)
    for (const w of track.wbcs) {
      const wx = w.x - rCamX;
      if (wx < -65 || wx > W + 65) continue;
      const size = w.r * 2.9;
      ctx.drawImage(tex.wbc, wx - size / 2, w.y - size / 2, size, size);
    }

    // Dropped Slime Mines (pulsing green traps!)
    for (const m of mines) {
      const mx = m.x - rCamX;
      if (mx < -60 || mx > W + 60) continue;
      const sz = m.r * 2.3 * (1 + Math.sin(elapsed * 8) * 0.06);
      ctx.drawImage(tex.mucus, mx - sz / 2, m.y - sz / 2, sz, sz);
      ctx.strokeStyle = "rgba(215, 255, 90, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, m.y, m.r * 0.85, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Mega-Macrophage Final Gatekeeper Boss right before the Egg!
    if (track.boss) {
      const bx = track.boss.x - rCamX;
      if (bx > -120 && bx < W + 120) {
        const bSpr = track.boss.stunTimer > 0 ? tex.bossStun : tex.boss;
        ctx.drawImage(bSpr, bx - 90, track.boss.y - 90, 180, 180);
      }
    }

    // Phase 2 Bouncy Pink Canal Cushions
    if (track.cushions) {
      for (const cu of track.cushions) {
        const cx = cu.x - rCamX;
        if (cx < -65 || cx > W + 65) continue;
        const sz = cu.r * 2.55;
        ctx.drawImage(tex.cushion, cx - sz / 2, cu.y - sz / 2, sz, sz);
      }
    }

    // Egg Transformation Checkpoint (Mid-Race: turns every swimmer into a crawling baby!)
    const ex = track.egg.x - rCamX;
    if (ex > -160 && ex < W + 200) {
      const pulse = 1 + Math.sin(elapsed * 3.5) * 0.04;
      const sz = 235 * pulse;
      ctx.drawImage(tex.egg, ex - sz / 2, track.egg.y - sz / 2, sz, sz);
      ctx.font = "bold 12px system-ui";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff3b8";
      ctx.fillText("🥚 BABY TRANSFORM CHECKPOINT", ex, 58);
    }

    // 3D HOSPITAL DELIVERY PORTAL (crossing this swoops seamlessly into 3D Hospital Escape!)
    const hx = track.hospitalX - rCamX;
    if (hx > -240 && hx < W + 260) {
      ctx.drawImage(tex.portal, hx - 88, 0, 220, H);
      ctx.font = "bold 15px system-ui";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.fillText("🏥 ENTER 3D HOSPITAL ESCAPE 🚪", hx + 20, 62);
    }

    // Sculpted Cellular Tissue Walls (Top & Bottom, seamless repeating cached strips)
    const wallShift = -((rCamX) % 512);
    for (let wx = wallShift - 512; wx < W + 512; wx += 512) {
      ctx.drawImage(tex.wallTop, wx, 0);
      ctx.drawImage(tex.wallBottom, wx, H - 64);
    }

    // Swimmers with sub-frame interpolation (AI first, remote friends, then local player on top)
    for (const s of swimmers) if (!s.isPlayer && !s.isRemote) s.draw(ctx, rCamX, W, tex, alpha);
    for (const s of swimmers) if (s.isRemote) s.draw(ctx, rCamX, W, tex, alpha);
    if (player) player.draw(ctx, rCamX, W, tex, alpha);

    // Yoink / Dizzy Tether Beams
    for (const bm of beams) {
      if (!bm.from || !bm.to) continue;
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = 4;
      ctx.globalAlpha = Math.max(0, bm.life * 1.5);
      ctx.beginPath();
      ctx.moveTo(bm.from.x - rCamX, bm.from.y);
      ctx.lineTo(bm.to.x - rCamX, bm.to.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Target lock-on reticle when holding a Rocket, Yoink, or Dizzy gadget!
    if (player && player.items.length > 0 && state === "playing") {
      const activeKind = player.items[0];
      const lock = activeKind === "yoink" ? findLeader(player)
        : (activeKind === "rocket" || activeKind === "dizzy") ? findNearestTarget(player) : null;
      if (lock) {
        const lx = (lock.prevX + (lock.x - lock.prevX) * alpha) - rCamX;
        const ly = lock.prevY + (lock.y - lock.prevY) * alpha;
        if (lx > -20 && lx < W + 20) {
          ctx.strokeStyle = activeKind === "yoink" ? "#60a5fa" : activeKind === "dizzy" ? "#c084fc" : "#ff5e3a";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(lx, ly, 17, 0, Math.PI * 2);
          ctx.moveTo(lx - 22, ly); ctx.lineTo(lx - 13, ly);
          ctx.moveTo(lx + 13, ly); ctx.lineTo(lx + 22, ly);
          ctx.moveTo(lx, ly - 22); ctx.lineTo(lx, ly - 13);
          ctx.moveTo(lx, ly + 13); ctx.lineTo(lx, ly + 22);
          ctx.stroke();
        }
      }
    }

    // Blazing Homing Rockets in flight
    for (const rk of rockets) {
      const rx = (rk.prevX + (rk.x - rk.prevX) * alpha) - rCamX;
      const ry = rk.prevY + (rk.y - rk.prevY) * alpha;
      if (rx < -40 || rx > W + 40) continue;
      const ang = Math.atan2(rk.vy, rk.vx);
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(ang);
      // Flame cone
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.moveTo(-10, -4); ctx.lineTo(-20 - Math.random() * 5, 0); ctx.lineTo(-10, 4);
      ctx.closePath();
      ctx.fill();
      // Rocket body
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(12, 0); ctx.lineTo(2, -5); ctx.lineTo(-10, -4); ctx.lineTo(-10, 4); ctx.lineTo(2, 5);
      ctx.closePath();
      ctx.fill();
      // Red nose cone & fins
      ctx.fillStyle = "#ff4d30";
      ctx.beginPath();
      ctx.moveTo(13, 0); ctx.lineTo(4, -4.5); ctx.lineTo(4, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const pt of particles) {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillRect(pt.x - rCamX - pt.r, pt.y - pt.r, pt.r * 2, pt.r * 2);
    }
    ctx.globalAlpha = 1;

    // Floating power-up / draft callouts
    if (callouts.length) {
      ctx.font = "bold 13px system-ui";
      ctx.textAlign = "center";
      for (const c of callouts) {
        ctx.globalAlpha = Math.max(0, c.life);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, c.x - rCamX, c.y);
      }
      ctx.globalAlpha = 1;
    }

    // Speed lines along screen edges when boosting / turbo
    if (player && (player.turboTimer > 0 || player.boostTimer > 0)) {
      ctx.strokeStyle = player.turboTimer > 0 ? "rgba(255, 79, 216, 0.28)" : "rgba(94, 242, 255, 0.22)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ly = 55 + ((i * 57 + Math.floor(elapsed * 90)) % (H - 110));
        const lx = W - ((elapsed * 920 + i * 210) % (W + 140));
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + 65, ly);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  function loop(ts) {
    requestAnimationFrame(loop);

    const cap = FPS_CAPS[fpsCapIndex];
    if (cap > 0 && lastRenderTs) {
      const minMs = 1000 / cap - 1.2; // slight VSync tolerance so 60Hz/120Hz never skips a beat
      if (ts - lastRenderTs < minMs) return;
    }

    const rawDt = lastTs ? (ts - lastTs) / 1000 : FIXED_DT;
    lastTs = ts;
    lastRenderTs = ts;

    // Fixed-timestep 120Hz physics accumulator (decouples movement from frame rate!)
    physicsAccum = Math.min(0.08, physicsAccum + Math.min(0.05, Math.max(0, rawDt)));
    while (physicsAccum >= FIXED_DT) {
      update(FIXED_DT);
      physicsAccum -= FIXED_DT;
    }
    const alpha = (state === "playing" || state === "spectating") ? physicsAccum / FIXED_DT : 1;

    draw(alpha);

    fpsFrames++;
    fpsAccum += rawDt;
    if (fpsAccum >= 0.5) {
      const fps = Math.round(fpsFrames / fpsAccum);
      const capLabel = cap ? `${cap}` : "Max";
      ui.fpsBtn.textContent = `${fps} FPS · Cap ${capLabel}`;
      fpsFrames = 0;
      fpsAccum = 0;
    }
  }

  // ---- Multiplayer WebSocket Event Handlers ----
  function setMpButtonsEnabled(ok) {
    ui.btnCreate.disabled = !ok;
    ui.btnQuick.disabled = !ok;
    ui.btnJoin.disabled = !ok;
  }

  MicroNet.on("status", ({ state: st }) => {
    if (st === "connected") {
      ui.net.textContent = "Online";
      ui.net.className = "pill net-pill online";
      ui.menuNet.textContent = "● Connected to Global Multiplayer Server";
      ui.menuNet.className = "mp-badge";
      setMpButtonsEnabled(true);
    } else if (st === "connecting") {
      ui.net.textContent = "Connecting...";
      ui.net.className = "pill net-pill offline";
      ui.menuNet.textContent = "Connecting to multiplayer server...";
      ui.menuNet.className = "mp-badge offline";
      setMpButtonsEnabled(false);
    } else {
      ui.net.textContent = "Offline (Solo)";
      ui.net.className = "pill net-pill offline";
      ui.menuNet.textContent = "Server offline — run server.py or set Server URL (Solo ready!)";
      ui.menuNet.className = "mp-badge offline";
      setMpButtonsEnabled(false);
    }
  });

  function updateLiveUsersUI(msg) {
    const on = Math.max(1, Number(msg.online) || 1);
    const pl = Math.max(0, Number(msg.playing) || 0);
    const rm = Math.max(0, Number(msg.rooms) || 0);
    const txt = pl > 0 ? `🟢 ${on} Online · ${pl} Playing` : `🟢 ${on} Online`;
    const tip = `${on} connected browser(s) · ${pl} actively racing · ${rm} active room(s)`;
    if (ui.hudUsers) { ui.hudUsers.textContent = txt; ui.hudUsers.title = tip; }
    if (ui.menuUsers) { ui.menuUsers.textContent = txt; ui.menuUsers.title = tip; }
  }
  MicroNet.on("stats", updateLiveUsersUI);

  MicroNet.on("welcome", (msg) => {
    updateLiveUsersUI(msg);
    syncProfile();
    MicroNet.send({ t: "activity", playing: state === "playing" || state === "countdown" });
    if (pendingRoomFromUrl) {
      const code = pendingRoomFromUrl.toUpperCase();
      pendingRoomFromUrl = null;
      ui.inputCode.value = code;
      MicroNet.send({ t: "join", code, password: ui.inputPass.value.trim() });
    }
  });

  MicroNet.on("ping", (ms) => {
    if (MicroNet.isConnected()) {
      ui.net.textContent = `Online · ${ms}ms`;
    }
  });

  MicroNet.on("err", ({ msg, needPassword, code }) => {
    if (needPassword && code) {
      ui.inputCode.value = code;
      ui.inputPass.focus();
      showError(`Room ${code} requires a password — enter it above and click Join Room.`);
    } else {
      showError(msg);
    }
  });

  let prevLobbyIds = new Set();
  let lobbyToastTimer = null;

  MicroNet.on("room", (room) => {
    const prevIds = prevLobbyIds;
    const nextIds = new Set(room.players.map((p) => p.id));
    if (currentRoom && currentRoom.code === room.code) {
      const joined = room.players.find((p) => !prevIds.has(p.id));
      if (joined) {
        ui.lobbyToast.textContent = `+ ${joined.name} joined!`;
        clearTimeout(lobbyToastTimer);
        lobbyToastTimer = setTimeout(() => { ui.lobbyToast.textContent = ""; }, 3500);
      } else if (nextIds.size < prevIds.size) {
        ui.lobbyToast.textContent = "A player left the room";
        clearTimeout(lobbyToastTimer);
        lobbyToastTimer = setTimeout(() => { ui.lobbyToast.textContent = ""; }, 3000);
      }
    } else {
      ui.lobbyToast.textContent = "";
    }
    prevLobbyIds = nextIds;

    currentRoom = room;
    if (room.phase === "lobby") {
      state = "lobby";
      if (typeof Hospital3D !== "undefined") Hospital3D.setActive(false);
      ui.start.classList.add("hidden");
      ui.end.classList.add("hidden");
      ui.specBar.classList.add("hidden");
      ui.lobby.classList.remove("hidden");
    }
    ui.lobbyTag.textContent = room.public
      ? "PUBLIC GLOBAL LOBBY"
      : room.hasPassword ? "🔒 PRIVATE PASSWORD ROOM" : "PRIVATE FRIENDS ROOM";
    ui.lobbyCode.textContent = room.code;
    ui.lobbyCount.textContent = `Players in Room (${room.players.length} / 12)`;
    ui.chkAiFill.checked = room.aiFill;
    if (ui.selStartStage) ui.selStartStage.value = room.startStage || "full";
    ui.selLength.value = String(room.trackLength);

    const myId = MicroNet.getId();
    const isHost = room.hostId === myId;
    ui.hostControls.style.opacity = isHost ? "1" : "0.6";
    ui.chkAiFill.disabled = !isHost;
    if (ui.selStartStage) ui.selStartStage.disabled = !isHost;
    ui.selLength.disabled = !isHost;
    ui.btnLobbyStart.classList.toggle("hidden", !isHost);
    ui.waitHost.classList.toggle("hidden", isHost);

    ui.lobbyRoster.textContent = "";
    room.players.forEach((p) => {
      const el = document.createElement("div");
      el.className = "roster-item" + (p.id === myId ? " me" : "");
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = safeColor(p.color);
      const nameSpan = document.createElement("span");
      nameSpan.textContent = p.id === myId ? `${p.name} (You)` : p.name;
      el.append(dot, nameSpan);
      if (p.isHost) {
        const crown = document.createElement("span");
        crown.className = "host-crown";
        crown.textContent = "★ Host";
        el.appendChild(crown);
      }
      ui.lobbyRoster.appendChild(el);
    });
  });

  MicroNet.on("left", () => {
    currentRoom = null;
    state = "menu";
    if (typeof Hospital3D !== "undefined") Hospital3D.setActive(false);
    ui.lobby.classList.add("hidden");
    ui.end.classList.add("hidden");
    ui.start.classList.remove("hidden");
  });

  MicroNet.on("start", (msg) => {
    startMatch({
      multiplayer: true,
      seed: msg.seed,
      trackLength: msg.trackLength,
      aiFill: msg.aiFill,
      startStage: msg.startStage || "full",
      roster: msg.players
    });
  });

  MicroNet.on("s", (msg) => {
    if (!msg.p) return;
    for (const [cid, arr] of Object.entries(msg.p)) {
      const rem = remoteMap[cid];
      if (rem) rem.applyNetSnapshot(arr);
    }
  });

  MicroNet.on("rocket", (msg) => {
    if (state !== "playing" && state !== "spectating" && state !== "ended") return;
    const fakeShooter = remoteMap[msg.ownerId] || { id: msg.ownerId, x: msg.x, y: msg.y, isPlayer: false };
    spawnRocket(fakeShooter, msg.targetId, true);
    BioAudio.rocketLaunch();
  });

  MicroNet.on("mine", (msg) => {
    if (state !== "playing" && state !== "spectating" && state !== "ended") return;
    dropSlimeMine({ id: msg.ownerId, isPlayer: false }, msg.x, msg.y, true);
  });

  MicroNet.on("yoink", (msg) => {
    if (state !== "playing" && state !== "spectating" && state !== "ended") return;
    const shooter = remoteMap[msg.ownerId] || { id: msg.ownerId, x: 0, y: 270, isPlayer: false };
    triggerLeaderYoink(shooter, msg.targetId, true);
  });

  MicroNet.on("dizzy", (msg) => {
    if (state !== "playing" && state !== "spectating" && state !== "ended") return;
    const shooter = remoteMap[msg.ownerId] || { id: msg.ownerId, x: 0, y: 270, isPlayer: false };
    triggerDizzyCloud(shooter, msg.targetId, true);
  });

  MicroNet.on("emote", (msg) => {
    const sw = remoteMap[msg.ownerId];
    if (sw && EMOTES[msg.idx]) {
      sw.showEmote(EMOTES[msg.idx]);
      BioAudio.emote();
    }
  });

  MicroNet.on("fin", ({ results }) => {
    serverResults = results || [];
    // Mark finished remote swimmers so spectator camera auto-switches to still-racing friends
    for (const r of serverResults) {
      if (r.status === "finished" && remoteMap[r.id]) {
        remoteMap[r.id].finished = true;
      }
    }
    if (state === "ended") {
      updateMultiplayerEndHeader();
      renderLeaderboard(serverResults);
    } else if (state === "spectating") {
      updateMultiplayerEndHeader();
      const pool = getSpectatableRacers();
      if (spectateTarget && !pool.includes(spectateTarget) && pool.length) {
        spectateTarget = pool[0];
        updateSpectateHud();
      }
    }
  });

  MicroNet.on("over", ({ results }) => {
    serverResults = results || [];
    allFinished = true;
    if (state === "ended") {
      updateMultiplayerEndHeader();
      renderLeaderboard(serverResults);
    } else if (state === "spectating") {
      // Brief pause to watch the last friend cross the Egg, then show final podium!
      setTimeout(() => {
        if (state === "spectating") exitSpectateToLeaderboard();
      }, 900);
    }
  });

  function tryUseActiveGadget() {
    if (state === "playing" && player && player.items.length > 0) {
      const kind = player.items.shift();
      useGadget(player, kind);
      return true;
    }
    return false;
  }

  function triggerEmote(idx) {
    if ((state !== "playing" && state !== "spectating") || !player || !EMOTES[idx]) return;
    player.showEmote(EMOTES[idx]);
    player.stats.taunts++;
    BioAudio.emote();
    if (isMultiplayer) MicroNet.send({ t: "emote", idx });
  }

  // Exact mobile viewport height lock (prevents bottom browser bar from cutting off joystick/boost!)
  function syncViewportHeight() {
    const vh = Math.floor(window.visualViewport ? window.visualViewport.height : window.innerHeight);
    if (vh > 100) {
      document.documentElement.style.setProperty("--app-h", `${vh}px`);
      requestAnimationFrame(() => {
        resizeCanvas();
        if (typeof Hospital3D !== "undefined") Hospital3D.resize();
      });
    }
  }
  syncViewportHeight();
  window.addEventListener("resize", syncViewportHeight);
  window.addEventListener("orientationchange", () => setTimeout(syncViewportHeight, 120));
  if (window.visualViewport) window.visualViewport.addEventListener("resize", syncViewportHeight);

  // ---- Multi-Touch Floating Left-Half Analog Stick & Action Buttons ----
  // Touch anywhere on the left half of the arena to spawn/drag the joystick cleanly
  // (avoids browser edge-back swipe, pull-to-refresh, and long-press menu blocking!)
  function getJoyRadius() {
    return Math.max(36, (ui.joyBase.offsetWidth || 102) * 0.42);
  }
  function updateJoyPos(clientX, clientY) {
    const maxR = getJoyRadius();
    let dx = clientX - touchInput.originX;
    let dy = clientY - touchInput.originY;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    ui.joyKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    const norm = Math.min(1, dist / maxR);
    if (norm < 0.1) {
      touchInput.x = 0;
      touchInput.y = 0;
    } else {
      // Smooth boosted curve so slight thumb movement steers responsively
      const boosted = Math.min(1, (norm - 0.1) / 0.72);
      const scale = boosted / (dist || 1);
      touchInput.x = dx * scale;
      touchInput.y = dy * scale;
    }
  }
  function startJoyAt(id, clientX, clientY) {
    touchInput.joyId = id;
    const zRect = ui.joyZone.getBoundingClientRect();
    const half = (ui.joyBase.offsetWidth || 102) / 2;
    const localX = Math.max(half, Math.min(zRect.width - half, clientX - zRect.left));
    const localY = Math.max(half, Math.min(zRect.height - half, clientY - zRect.top));
    touchInput.originX = zRect.left + localX;
    touchInput.originY = zRect.top + localY;
    ui.joyBase.style.left = `${(localX - half).toFixed(0)}px`;
    ui.joyBase.style.top = `${(localY - half).toFixed(0)}px`;
    ui.joyBase.style.bottom = "auto";
    ui.joyBase.classList.add("active");
    updateJoyPos(clientX, clientY);
  }
  function resetJoy() {
    touchInput.joyId = null;
    touchInput.x = 0;
    touchInput.y = 0;
    ui.joyKnob.style.transform = "translate(0px, 0px)";
    ui.joyBase.classList.remove("active");
    ui.joyBase.style.left = "";
    ui.joyBase.style.top = "";
    ui.joyBase.style.bottom = "";
  }
  window.addEventListener("touchstart", () => {
    if (!isTouchDevice) {
      isTouchDevice = true;
      if (ui.btnTouchToggle) ui.btnTouchToggle.textContent = "📱 Pad: ON";
      if (state === "playing") ui.touchHud.classList.remove("hidden");
    }
  }, { passive: true, once: true });

  // Prevent mobile long-press context menu from interrupting touch controls
  ui.touchHud.addEventListener("contextmenu", (e) => e.preventDefault());

  ui.joyZone.addEventListener("touchstart", (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (touchInput.joyId === null && e.changedTouches.length) {
      const t = e.changedTouches[0];
      startJoyAt(t.identifier, t.clientX, t.clientY);
    }
  }, { passive: false });

  // Track drag & release on WINDOW so dragging anywhere on screen NEVER loses your thumb!
  window.addEventListener("touchmove", (e) => {
    if (touchInput.joyId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier === touchInput.joyId) {
        e.preventDefault();
        updateJoyPos(t.clientX, t.clientY);
        break;
      }
    }
  }, { passive: false });

  function handleWindowTouchEnd(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === touchInput.joyId) resetJoy();
      if (touchInput.boostIds.delete(t.identifier) && touchInput.boostIds.size === 0) {
        touchInput.boost = false;
        ui.tBoost.classList.remove("pressed");
      }
    }
  }
  window.addEventListener("touchend", handleWindowTouchEnd, { passive: true });
  window.addEventListener("touchcancel", handleWindowTouchEnd, { passive: true });

  // Pointer fallback (for tablets / styluses / Chrome Desktop-mode touch devices)
  ui.joyZone.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") return; // already handled cleanly by Touch Events
    e.preventDefault();
    e.stopPropagation();
    if (touchInput.joyId === null) {
      ui.joyZone.setPointerCapture?.(e.pointerId);
      startJoyAt("p-" + e.pointerId, e.clientX, e.clientY);
    }
  });
  ui.joyZone.addEventListener("pointermove", (e) => {
    if (touchInput.joyId === "p-" + e.pointerId) {
      e.preventDefault();
      updateJoyPos(e.clientX, e.clientY);
    }
  });
  ui.joyZone.addEventListener("pointerup", (e) => {
    if (touchInput.joyId === "p-" + e.pointerId) resetJoy();
  });
  ui.joyZone.addEventListener("pointercancel", (e) => {
    if (touchInput.joyId === "p-" + e.pointerId) resetJoy();
  });

  ui.tBoost.addEventListener("touchstart", (e) => {
    e.preventDefault();
    e.stopPropagation();
    for (const t of e.changedTouches) touchInput.boostIds.add(t.identifier);
    touchInput.boost = true;
    ui.tBoost.classList.add("pressed");
  }, { passive: false });
  ui.tBoost.addEventListener("mousedown", (e) => {
    e.stopPropagation();
    touchInput.boost = true;
    ui.tBoost.classList.add("pressed");
  });
  window.addEventListener("mouseup", () => {
    if (touchInput.boostIds.size === 0 && touchInput.boost) {
      touchInput.boost = false;
      ui.tBoost.classList.remove("pressed");
    }
  });

  ui.tFire.addEventListener("touchstart", (e) => {
    e.preventDefault();
    e.stopPropagation();
    ui.tFire.classList.add("pressed");
    tryUseActiveGadget();
  }, { passive: false });
  ui.tFire.addEventListener("touchend", (e) => {
    e.stopPropagation();
    ui.tFire.classList.remove("pressed");
  });
  ui.tFire.addEventListener("touchcancel", () => ui.tFire.classList.remove("pressed"));
  ui.tFire.addEventListener("mousedown", (e) => {
    e.stopPropagation();
    tryUseActiveGadget();
  });

  if (ui.btnTouchToggle) {
    ui.btnTouchToggle.onclick = () => {
      isTouchDevice = !isTouchDevice;
      ui.btnTouchToggle.textContent = isTouchDevice ? "📱 Pad: ON" : "📱 Pad: OFF";
      if (state === "playing") ui.touchHud.classList.toggle("hidden", !isTouchDevice);
      else ui.touchHud.classList.add("hidden");
    };
  }

  // ---- UI & Keyboard Bindings ----
  canvas.addEventListener("mousedown", (e) => {
    if (e.button === 0) tryUseActiveGadget();
  });

  ui.emoteBar.querySelectorAll(".emote-btn").forEach((btn) => {
    btn.onclick = () => triggerEmote(Number(btn.dataset.emote));
  });

  window.addEventListener("keydown", (e) => {
    if (document.activeElement && document.activeElement.tagName === "INPUT") return;
    if (typeof BioCutscenes !== "undefined" && BioCutscenes.isPlaying()) {
      if (e.code === "Space" || e.code === "Enter" || e.code === "Escape") {
        e.preventDefault();
        BioCutscenes.finish();
      }
      return;
    }
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if ((e.code === "KeyR" || e.code === "Space") && !e.repeat) {
      tryUseActiveGadget();
    }
    if (!e.repeat && ["Digit1", "Digit2", "Digit3", "Digit4"].includes(e.code)) {
      triggerEmote(Number(e.code.slice(-1)) - 1);
    }
    if (state === "spectating" && !e.repeat) {
      if (e.code === "ArrowLeft" || e.code === "KeyA") cycleSpectate(-1);
      if (e.code === "ArrowRight" || e.code === "KeyD") cycleSpectate(1);
    }
    if (e.code === "KeyM") {
      BioAudio.muted = !BioAudio.muted;
      ui.mute.textContent = BioAudio.muted ? "🔇 M" : "🔊 M";
    }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));

  let pendingSoloAfterGuide = false;
  let seenGuide = false;
  try { seenGuide = localStorage.getItem("micro_sprint_guide_seen") === "1"; } catch {}

  function openGuide(startSoloOnClose = false) {
    pendingSoloAfterGuide = startSoloOnClose;
    ui.guide.classList.remove("hidden");
  }
  function closeGuide() {
    seenGuide = true;
    try { localStorage.setItem("micro_sprint_guide_seen", "1"); } catch {}
    ui.guide.classList.add("hidden");
    if (pendingSoloAfterGuide) {
      pendingSoloAfterGuide = false;
      startMatch({ multiplayer: false, seed: Math.floor(Math.random() * 999999), trackLength: 9600, aiFill: true, roster: [] });
    }
  }

  document.getElementById("btn-solo").onclick = () => {
    startMatch({ multiplayer: false, seed: Math.floor(Math.random() * 999999), trackLength: 18800, aiFill: true, startStage: "full", roster: [] });
  };
  const btnSoloHosp = document.getElementById("btn-solo-hospital");
  if (btnSoloHosp) {
    btnSoloHosp.onclick = () => {
      startMatch({ multiplayer: false, seed: Math.floor(Math.random() * 999999), trackLength: 18800, aiFill: true, startStage: "hospital", roster: [] });
    };
  }
  const btnSoloBike = document.getElementById("btn-solo-bike");
  if (btnSoloBike) {
    btnSoloBike.onclick = () => {
      startMatch({ multiplayer: false, seed: Math.floor(Math.random() * 999999), trackLength: 18800, aiFill: true, startStage: "bike", roster: [] });
    };
  }
  ui.btnSkipCd.onclick = () => {
    ui.btnSkipCd.blur();
    if (!isMultiplayer && state === "countdown") {
      // Collapse briefing and continue cleanly through 3 -> 2 -> 1 -> GO!
      if (countdownLeft > 3.0) {
        countdownLeft = 3.0;
        lastBeepInt = 4;
      }
      ui.briefingCard.classList.add("hidden");
      ui.bigCount.classList.remove("hidden");
      ui.countdown.classList.add("final-3");
      ui.bigCount.textContent = String(Math.max(1, Math.ceil(countdownLeft)));
    }
  };
  document.getElementById("btn-menu-guide").onclick = () => openGuide(false);
  document.getElementById("btn-guide").onclick = () => {
    if (ui.guide.classList.contains("hidden")) openGuide(false);
    else closeGuide();
  };
  document.getElementById("btn-guide-go").onclick = closeGuide;
  ui.btnCreate.onclick = () => {
    syncProfile();
    MicroNet.send({ t: "create", public: false, password: ui.inputPass.value.trim() });
  };
  ui.btnQuick.onclick = () => { syncProfile(); MicroNet.send({ t: "quick" }); };
  ui.btnJoin.onclick = () => {
    const code = ui.inputCode.value.trim().toUpperCase();
    if (!code) return showError("Enter a room key first.");
    syncProfile();
    MicroNet.send({ t: "join", code, password: ui.inputPass.value.trim() });
  };
  document.getElementById("btn-custom-srv").onclick = () => ui.customSrvRow.classList.toggle("hidden");
  document.getElementById("btn-connect-srv").onclick = () => MicroNet.connect(ui.inputSrv.value);

  ui.chkAiFill.onchange = () => MicroNet.send({ t: "config", aiFill: ui.chkAiFill.checked });
  if (ui.selStartStage) {
    ui.selStartStage.onchange = () => MicroNet.send({ t: "config", startStage: ui.selStartStage.value });
  }
  ui.selLength.onchange = () => MicroNet.send({ t: "config", trackLength: Number(ui.selLength.value) });
  ui.btnLobbyStart.onclick = () => MicroNet.send({ t: "start" });
  document.getElementById("btn-lobby-leave").onclick = () => MicroNet.send({ t: "leave" });
  ui.btnCopy.onclick = async () => {
    if (!currentRoom) return;
    const url = MicroNet.getInviteUrl(currentRoom.code);
    try {
      await navigator.clipboard.writeText(url);
      ui.btnCopy.textContent = "✓ Copied Link!";
      setTimeout(() => (ui.btnCopy.textContent = "📋 Copy Invite Link"), 1800);
    } catch {
      prompt("Share this global room link with friends:", url);
    }
  };

  ui.btnSpectate.onclick = enterSpectateMode;
  document.getElementById("btn-spec-prev").onclick = () => cycleSpectate(-1);
  document.getElementById("btn-spec-next").onclick = () => cycleSpectate(1);
  document.getElementById("btn-spec-lb").onclick = exitSpectateToLeaderboard;

  document.getElementById("btn-again").onclick = () => {
    ui.specBar.classList.add("hidden");
    if (!isMultiplayer) {
      startMatch({ multiplayer: false, seed: Math.floor(Math.random() * 999999), trackLength: 18800, aiFill: true, startStage: lastSoloStage, roster: [] });
    } else if (currentRoom && currentRoom.hostId === MicroNet.getId()) {
      MicroNet.send({ t: "lobby" });
    } else {
      ui.end.classList.add("hidden");
      ui.lobby.classList.remove("hidden");
    }
  };
  document.getElementById("btn-menu").onclick = () => {
    if (isMultiplayer) MicroNet.send({ t: "leave" });
    MicroNet.send({ t: "activity", playing: false });
    state = "menu";
    if (typeof Hospital3D !== "undefined") Hospital3D.setActive(false);
    ui.specBar.classList.add("hidden");
    ui.end.classList.add("hidden");
    ui.lobby.classList.add("hidden");
    ui.emoteBar.classList.add("hidden");
    ui.boostHud.classList.add("hidden");
    ui.touchHud.classList.add("hidden");
    ui.start.classList.remove("hidden");
  };
  document.getElementById("btn-restart").onclick = () => {
    if (!isMultiplayer && state !== "menu") {
      startMatch({ multiplayer: false, seed: Math.floor(Math.random() * 999999), trackLength: 18800, aiFill: true, startStage: lastSoloStage, roster: [] });
    } else if (isMultiplayer && currentRoom && currentRoom.hostId === MicroNet.getId()) {
      MicroNet.send({ t: "lobby" });
    }
  };
  ui.fpsBtn.onclick = () => {
    fpsCapIndex = (fpsCapIndex + 1) % FPS_CAPS.length;
    const cap = FPS_CAPS[fpsCapIndex];
    ui.fpsBtn.textContent = `Cap: ${cap ? cap + " FPS" : "Max"}`;
  };
  ui.btnMemes.onclick = () => {
    showMemes = !showMemes;
    ui.btnMemes.textContent = showMemes ? "🖼️ Memes: ON" : "🖼️ Memes: OFF";
  };
  if (ui.btnScenes) {
    ui.btnScenes.onclick = () => {
      if (typeof BioCutscenes === "undefined") return;
      const next = !BioCutscenes.isEnabled();
      BioCutscenes.setEnabled(next);
      ui.btnScenes.textContent = next ? "🎬 Scenes: ON" : "🎬 Scenes: OFF";
    };
  }
  document.getElementById("btn-full").onclick = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  };
  ui.mute.onclick = () => {
    BioAudio.muted = !BioAudio.muted;
    ui.mute.textContent = BioAudio.muted ? "🔇 M" : "🔊 M";
  };

  // Auto-connect to multiplayer server (falls back cleanly to Solo if offline)
  MicroNet.connect();
  requestAnimationFrame(loop);
})();
