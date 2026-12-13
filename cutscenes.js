/**
 * cutscenes.js — 60 FPS Shonen Anime Widescreen Cutscene Engine for Micro Sprint!
 * Combines studio-grade cel-shaded anime keyframe art with real-time sakuga effects:
 *   - 2.5D Ken Burns camera zooms, Dutch tilts, whip-pans & impact screen shakes
 *   - 2-shot edited Delivery Room breakout (Doctor hands baby to Mom -> SMASH CUT -> Baby leaps out!)
 *   - Radial manga speed-lines, white impact flash frames, floating anime petals/sparks
 *   - JoJo/Shonen Katakana SFX overlays (ゴゴゴ / ドドド / バン!!) & crisp anime subtitles
 */
const BioCutscenes = (() => {
  const ASSET_KEYS = ["egg", "hosp1", "hosp2", "road", "bike", "elder", "rip"];
  const images = {};

  let overlay = null;
  let canvas = null;
  let ctx = null;
  let skipBtn = null;
  let playing = false;
  let enabled = true;
  let activeKind = null;
  let elapsed = 0;
  let duration = 3.2;
  let accentColor = "#5ef2ff";
  let onDoneCb = null;
  let rafId = 0;
  let lastTs = 0;
  let spokenShot2 = false;
  let jaVoice = null;

  function pickJapaneseVoice() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    jaVoice = voices.find((v) => /ja/i.test(v.lang)) || null;
    return jaVoice;
  }

  function speakJP(text, rate = 1.12, pitch = 1.15) {
    if (typeof BioAudio !== "undefined" && BioAudio.muted) return;
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "ja-JP";
      u.rate = rate;
      u.pitch = pitch;
      u.volume = 0.95;
      const v = jaVoice || pickJapaneseVoice();
      if (v) u.voice = v;
      window.speechSynthesis.speak(u);
    } catch {}
  }

  function stopVoice() {
    try {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    } catch {}
  }

  // Deterministic sparks/petals pool for 60 FPS sakuga overlays
  const sparks = Array.from({ length: 34 }, (_, i) => ({
    x: (i * 97) % 960,
    y: (i * 53) % 540,
    vx: 140 + (i % 7) * 55,
    vy: -40 + (i % 5) * 24,
    r: 2 + (i % 4) * 1.4,
    ph: i * 0.7
  }));

  function preload() {
    for (const k of ASSET_KEYS) {
      const img = new Image();
      img.src = `assets/cutscenes/scene_${k}.jpg`;
      images[k] = img;
    }
  }

  function init() {
    overlay = document.getElementById("cutscene-overlay");
    canvas = document.getElementById("cutscene-canvas");
    skipBtn = document.getElementById("btn-skip-cutscene");
    if (!overlay || !canvas) return;
    ctx = canvas.getContext("2d");
    preload();
    pickJapaneseVoice();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = pickJapaneseVoice;
    }
    if (skipBtn) skipBtn.onclick = finish;
    overlay.addEventListener("click", (e) => {
      if (e.target === skipBtn) return;
      if (elapsed > 0.45) finish();
    });
  }

  function setEnabled(v) { enabled = Boolean(v); }
  function isEnabled() { return enabled; }
  function isPlaying() { return playing; }

  function play(kind, opts = {}) {
    if (!enabled || !overlay || !ctx) {
      if (opts.onDone) opts.onDone();
      return;
    }
    activeKind = kind;
    accentColor = opts.color || "#5ef2ff";
    duration = opts.duration || (kind === "hospital" ? 4.2 : 3.0);
    onDoneCb = opts.onDone || null;
    elapsed = 0;
    lastTs = 0;
    spokenShot2 = false;
    playing = true;
    overlay.classList.remove("hidden");
    // Speak dramatic Japanese anime voiceover for each stage cutscene!
    const jpLines = {
      egg: ["金の卵へ！新たな命が目覚める！", 1.15, 1.2],
      hospital: ["おめでとうございます！元気な赤ちゃんですよ！", 1.08, 1.05],
      road: ["左を見て！巨大トラックが来るぞ！", 1.18, 1.15],
      bike: ["十年後！街のハイウェイを駆け抜けろ！", 1.18, 1.25],
      elder: ["七十年後！百歳まで最後のスプリントだ！", 1.04, 0.85],
      rip: ["百歳達成！伝説の人生、お疲れ様でした！", 1.0, 1.1]
    };
    if (jpLines[kind]) speakJP(jpLines[kind][0], jpLines[kind][1], jpLines[kind][2]);
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  function finish() {
    if (!playing) return;
    playing = false;
    stopVoice();
    cancelAnimationFrame(rafId);
    if (overlay) overlay.classList.add("hidden");
    const cb = onDoneCb;
    onDoneCb = null;
    if (cb) cb();
  }

  function tick(ts) {
    if (!playing) return;
    const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
    lastTs = ts;
    elapsed += dt;
    const t = Math.min(1, elapsed / duration);
    drawFrame(t);
    if (elapsed >= duration) finish();
    else rafId = requestAnimationFrame(tick);
  }

  // Draws an anime keyframe with cinematic Ken Burns zoom, pan, tilt & camera shake
  function drawAnimeShot(key, W, H, { zoom0 = 1.04, zoom1 = 1.18, panX0 = 0, panX1 = 0, panY0 = 0, panY1 = 0, tilt = 0, shake = 0 }, p) {
    const img = images[key];
    const ease = 1 - Math.pow(1 - Math.max(0, Math.min(1, p)), 2.2);
    const zoom = zoom0 + (zoom1 - zoom0) * ease;
    const px = panX0 + (panX1 - panX0) * ease;
    const py = panY0 + (panY1 - panY0) * ease;
    const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
    const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;

    ctx.save();
    ctx.translate(W / 2 + px + sx, H / 2 + py + sy);
    if (tilt) ctx.rotate(tilt);
    ctx.scale(zoom, zoom);

    if (img && img.complete && img.naturalWidth > 0) {
      const iw = img.naturalWidth, ih = img.naturalHeight;
      const sc = Math.max(W / iw, H / ih);
      const dw = iw * sc, dh = ih * sc;
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    } else {
      const g = ctx.createRadialGradient(0, 0, 20, 0, 0, W * 0.6);
      g.addColorStop(0, "#1e293b"); g.addColorStop(1, "#050d17");
      ctx.fillStyle = g;
      ctx.fillRect(-W / 2, -H / 2, W, H);
    }
    ctx.restore();
  }

  // Classic anime radial manga speed-lines around screen edges!
  function drawSpeedLines(W, H, intensity = 0.55, col = "rgba(255,255,255,0.42)") {
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.strokeStyle = col;
    const count = 48;
    const spin = Math.floor(elapsed * 24) * 0.13;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + spin;
      const inner = 210 + ((i * 37) % 115) * (1.25 - intensity * 0.4);
      const outer = 620;
      ctx.lineWidth = (i % 3 === 0 ? 3.2 : 1.5) * intensity;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Floating Japanese Katakana anime SFX (ゴゴゴ / ドドド / バン!!)
  function drawKatakanaSFX(x, y, text, fillCol, scale = 1, jitter = 3) {
    ctx.save();
    const jx = (Math.random() - 0.5) * jitter;
    const jy = (Math.random() - 0.5) * jitter;
    ctx.translate(x + jx, y + jy);
    ctx.rotate(-0.14);
    ctx.scale(scale, scale);
    ctx.font = "900 48px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#090a0f";
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = fillCol;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  // Ambient sakuga sparks / autumn petals / glowing motes
  function drawSakugaParticles(W, H, col, mode = "spark") {
    ctx.save();
    ctx.fillStyle = col;
    for (const s of sparks) {
      const px = ((s.x + elapsed * s.vx) % (W + 40)) - 20;
      const py = ((s.y + elapsed * s.vy + Math.sin(elapsed * 4 + s.ph) * 20 + H) % (H - 110)) + 55;
      ctx.globalAlpha = 0.45 + Math.sin(elapsed * 7 + s.ph) * 0.35;
      if (mode === "petal") {
        ctx.beginPath();
        ctx.ellipse(px, py, s.r * 2.1, s.r * 0.9, elapsed * 2 + s.ph, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(px, py, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawAnimeChrome(W, H, t, epTag, jpTag, subtitle, accent) {
    // Cinematic vignette + crisp widescreen black letterbox bars
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, W * 0.65);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(0,0,0,0.48)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    const barH = 58;
    ctx.fillStyle = "#05070c";
    ctx.fillRect(0, 0, W, barH);
    ctx.fillRect(0, H - barH, W, barH);

    // Sleek glowing episode progress bar
    ctx.fillStyle = accent;
    ctx.fillRect(0, H - 4, W * t, 4);

    // Top-left Shonen Episode Slash Card
    const slide = Math.min(1, t / 0.16);
    const ease = 1 - Math.pow(1 - slide, 3);
    ctx.save();
    ctx.translate(-120 * (1 - ease), 0);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(0, 12); ctx.lineTo(295, 12); ctx.lineTo(275, 44); ctx.lineTo(0, 44); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#070b14";
    ctx.font = "900 14px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(epTag, 14, 33);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "800 14px system-ui, sans-serif";
    ctx.fillText(jpTag, 304, 33);
    ctx.restore();

    // Crisp authentic Anime Subtitle inside bottom letterbox!
    if (subtitle) {
      ctx.save();
      ctx.font = "800 22px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 6;
      ctx.strokeStyle = "#000000";
      ctx.strokeText(subtitle, W / 2, H - barH / 2 - 1);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(subtitle, W / 2, H - barH / 2 - 1);
      ctx.restore();
    }
  }

  function drawImpactFlash(W, H, amount) {
    if (amount <= 0.01) return;
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.92, amount)})`;
    ctx.fillRect(0, 0, W, H);
  }

  function drawFrame(t) {
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    if (activeKind === "egg") {
      drawAnimeShot("egg", W, H, { zoom0: 1.03, zoom1: 1.24, panX0: -24, panX1: 28, shake: t > 0.35 && t < 0.65 ? 10 : 0 }, t);
      drawSpeedLines(W, H, 0.72, "rgba(255, 232, 130, 0.42)");
      drawSakugaParticles(W, H, "#ffd166", "spark");
      if (t > 0.3) drawKatakanaSFX(W * 0.78, H * 0.30, "バァン!!", "#ffd166", 1.05, 5);
      drawImpactFlash(W, H, Math.max(0, 1 - t * 6.5) + (t > 0.42 && t < 0.56 ? (1 - Math.abs(t - 0.48) / 0.08) * 0.75 : 0));
      drawAnimeChrome(W, H, t, "STAGE 02 // AWAKENING", "第2話 · 誕生", t < 0.5 ? "「 Reaching the Golden Egg...!! 」" : "「 NEW LIFE AWAKENED — BABY MODE! 」", "#ffd166");
      return;
    }

    if (activeKind === "hospital") {
      // EPIC 2-SHOT ANIME DELIVERY BREAKOUT CUTSCENE!
      if (t < 0.48) {
        // SHOT 1: Warm dramatic anime handoff — Doctor gently hands newborn into Mother's hands!
        const p = t / 0.48;
        drawAnimeShot("hosp1", W, H, { zoom0: 1.02, zoom1: 1.15, panX0: -18, panX1: 16, panY0: 8, panY1: -8 }, p);
        drawSakugaParticles(W, H, "#fef08a", "spark");
        const sub = p < 0.52
          ? "Doctor: \"Congratulations... a strong, healthy baby!\""
          : "Mother: \"Welcome to the world, my sweet little angel...\"";
        drawImpactFlash(W, H, Math.max(0, 1 - p * 5));
        drawAnimeChrome(W, H, t, "STAGE 03 // MATERNITY WARD", "第3話 · 脱出", sub, "#38ef7d");
      } else {
        // SMASH CUT -> SHOT 2: Fierce crying anime baby LEAPS out of Mother's hands toward the Exit Door!
        if (!spokenShot2) {
          spokenShot2 = true;
          speakJP("待って！赤ちゃんが逃げた！捕まえろー！", 1.28, 1.32);
        }
        const p = (t - 0.48) / 0.52;
        const flash = Math.max(0, 1 - p * 6.5);
        drawAnimeShot("hosp2", W, H, { zoom0: 1.18, zoom1: 1.03, panX0: -32, panX1: 24, tilt: -0.025, shake: p < 0.35 ? 14 : 4 }, p);
        drawSpeedLines(W, H, 0.85, "rgba(255, 255, 255, 0.52)");
        drawSakugaParticles(W, H, "#38bdf8", "spark");
        drawKatakanaSFX(W * 0.20, H * 0.30, "ゴゴゴ!!", "#f43f5e", 1.05, 6);
        drawKatakanaSFX(W * 0.80, H * 0.34, "ドドド!", "#facc15", 0.95, 5);
        const sub = p < 0.48
          ? "Baby: \"WAAAAH!! NOT STAYING IN THIS CRIB!!\""
          : "Doctor: \"WAIT— IT JUMPED OUT OF HER HANDS!! CATCH THAT BABY!!\"";
        drawImpactFlash(W, H, flash);
        drawAnimeChrome(W, H, t, "STAGE 03 // HOSPITAL ESCAPE", "第3話 · 脱走", sub, "#f43f5e");
      }
      return;
    }

    if (activeKind === "road") {
      drawAnimeShot("road", W, H, { zoom0: 1.04, zoom1: 1.2, panX0: -35, panX1: 35, tilt: 0.015, shake: t > 0.25 && t < 0.72 ? 12 : 3 }, t);
      drawSpeedLines(W, H, 0.78, "rgba(250, 204, 21, 0.42)");
      drawSakugaParticles(W, H, "#facc15", "spark");
      drawKatakanaSFX(W * 0.78, H * 0.28, "ブォォン!!", "#facc15", 0.92, 6);
      drawImpactFlash(W, H, Math.max(0, 1 - t * 6));
      drawAnimeChrome(W, H, t, "STAGE 04 // HIGHWAY GAUNTLET", "第4話 · 横断", "「 Look LEFT! Dodge the Semi-Trucks — one hit sends you back! 」", "#facc15");
      return;
    }

    if (activeKind === "bike") {
      if (t < 0.28) {
        // Dramatic Anime Time-Skip Intertitle Card!
        const p = t / 0.28;
        ctx.fillStyle = "#050914"; ctx.fillRect(0, 0, W, H);
        drawSpeedLines(W, H, 0.4, "rgba(56, 189, 248, 0.28)");
        ctx.save();
        ctx.textAlign = "center";
        ctx.fillStyle = "#38bdf8";
        ctx.font = "900 18px system-ui, sans-serif";
        ctx.fillText("— 10 YEARS LATER —", W / 2, H * 0.40);
        ctx.fillStyle = "#ffffff";
        ctx.font = "900 56px system-ui, sans-serif";
        ctx.fillText("十年後...", W / 2, H * 0.54);
        ctx.restore();
        drawAnimeChrome(W, H, t, "STAGE 05 // TIME SKIP", "第5話 · 疾走", "「 Ten years later... time to hit the city highway! 」", "#38bdf8");
      } else {
        const p = (t - 0.28) / 0.72;
        drawAnimeShot("bike", W, H, { zoom0: 1.03, zoom1: 1.22, panX0: -26, panX1: 26, tilt: -0.02, shake: p < 0.3 ? 9 : 3 }, p);
        drawSpeedLines(W, H, 0.85, "rgba(56, 189, 248, 0.48)");
        drawSakugaParticles(W, H, "#38bdf8", "spark");
        drawKatakanaSFX(W * 0.22, H * 0.29, "ギュイーン!!", "#38bdf8", 0.9, 5);
        drawImpactFlash(W, H, Math.max(0, 1 - p * 6.5));
        drawAnimeChrome(W, H, t, "STAGE 05 // KID BIKE DRIFT", "第5話 · 疾走", "Kid: \"Watch this! Weaving straight through city traffic!\"", "#38bdf8");
      }
      return;
    }

    if (activeKind === "elder") {
      if (t < 0.26) {
        ctx.fillStyle = "#140905"; ctx.fillRect(0, 0, W, H);
        ctx.save();
        ctx.textAlign = "center";
        ctx.fillStyle = "#f59e0b";
        ctx.font = "900 18px system-ui, sans-serif";
        ctx.fillText("— 70 YEARS LATER · AGE 80+ —", W / 2, H * 0.40);
        ctx.fillStyle = "#fef3c7";
        ctx.font = "900 54px system-ui, sans-serif";
        ctx.fillText("七十年後...", W / 2, H * 0.54);
        ctx.restore();
        drawAnimeChrome(W, H, t, "STAGE 06 // GOLDEN YEARS", "最終話 · 老後", "「 Decades pass in the blink of an eye... 」", "#f59e0b");
      } else {
        const p = (t - 0.26) / 0.74;
        drawAnimeShot("elder", W, H, { zoom0: 1.04, zoom1: 1.18, panY0: 10, panY1: -12 }, p);
        drawSakugaParticles(W, H, "#f97316", "petal");
        drawKatakanaSFX(W * 0.80, H * 0.30, "ゴゴゴ...", "#fbbf24", 0.9, 2);
        drawImpactFlash(W, H, Math.max(0, 1 - p * 6));
        drawAnimeChrome(W, H, t, "STAGE 06 // GOLDEN YEARS", "最終話 · 老後", "Elder: \"Heh... my back hurts, but one last sprint to Age 100!\"", "#f59e0b");
      }
      return;
    }

    if (activeKind === "rip") {
      drawAnimeShot("rip", W, H, { zoom0: 1.02, zoom1: 1.15, panY0: 18, panY1: -22 }, t);
      drawSakugaParticles(W, H, "#fbcfe8", "petal");
      drawImpactFlash(W, H, Math.max(0, 1 - t * 4.5));
      drawAnimeChrome(W, H, t, "FINALE // AGE 100 COMPLETE", "完 · 人生終了", "「 A legendary 100-year run... Rest in Peace, Champion! 👼 」", "#facc15");
    }
  }

  return { init, play, finish, isPlaying, setEnabled, isEnabled };
})();
