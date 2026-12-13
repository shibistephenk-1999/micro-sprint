/**
 * cutscenes.js — 60 FPS Widescreen Animated Mini-Movie Cutscenes for Micro Sprint!
 * Plays crisp, funny cartoon animations between every life stage:
 *   1. "egg"      — Swimmer rockets into Golden Egg -> Baby Morph!
 *   2. "hospital" — Delivery Room "AAAAAHHH!!" -> Runaway Baby escapes shocked Doctor!
 *   3. "road"     — Glass Doors burst open -> Baby looks left as Semi-Truck blasts past!
 *   4. "bike"     — "10 YEARS LATER..." Time-lapse -> Kid pops a wheelie on a Bicycle!
 *   5. "elder"    — "70 YEARS LATER..." Clock spins -> Elder with glasses & cane in Sunset Park!
 *   6. "rip"      — "AGE 100 · R.I.P." -> Marble Tombstone + smiling Angel floating up to heaven!
 */
const BioCutscenes = (() => {
  let overlay = null;
  let canvas = null;
  let ctx = null;
  let skipBtn = null;
  let playing = false;
  let enabled = true;
  let activeKind = null;
  let elapsed = 0;
  let duration = 2.6;
  let color = "#5ef2ff";
  let onDoneCb = null;
  let rafId = 0;
  let lastTs = 0;

  function init() {
    overlay = document.getElementById("cutscene-overlay");
    canvas = document.getElementById("cutscene-canvas");
    skipBtn = document.getElementById("btn-skip-cutscene");
    if (!overlay || !canvas) return;
    ctx = canvas.getContext("2d");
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
    color = opts.color || "#5ef2ff";
    duration = opts.duration || 2.6;
    onDoneCb = opts.onDone || null;
    elapsed = 0;
    lastTs = 0;
    playing = true;
    overlay.classList.remove("hidden");
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(tick);
  }

  function finish() {
    if (!playing) return;
    playing = false;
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
    if (elapsed >= duration) {
      finish();
    } else {
      rafId = requestAnimationFrame(tick);
    }
  }

  function drawTitleBanner(W, H, t, eyebrow, mainTitle, accent) {
    // Cinematic top & bottom black letterbox bars
    const barH = 54;
    ctx.fillStyle = "#04070d";
    ctx.fillRect(0, 0, W, barH);
    ctx.fillRect(0, H - barH, W, barH);

    // Subtle film progress bar
    ctx.fillStyle = accent;
    ctx.fillRect(0, H - 5, W * t, 5);

    // Dramatic animated title slam in bottom letterbox / lower third
    const pop = Math.min(1, t / 0.22);
    const ease = 1 - Math.pow(1 - pop, 3);
    ctx.save();
    ctx.globalAlpha = ease;
    ctx.textAlign = "center";
    ctx.font = "800 15px system-ui, sans-serif";
    ctx.fillStyle = accent;
    ctx.fillText(eyebrow, W / 2, H - 31 + (1 - ease) * 14);
    ctx.font = "900 26px system-ui, sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(mainTitle, W / 2, H - 10 + (1 - ease) * 14);
    ctx.restore();
  }

  function drawSpeech(x, y, text, bg = "#ffffff", fg = "#111827") {
    ctx.save();
    ctx.font = "900 18px system-ui, sans-serif";
    const w = Math.max(110, ctx.measureText(text).width + 28);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 22, w, 38, 14);
    ctx.fill();
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y - 3);
    ctx.restore();
  }

  function drawCartoonBaby(x, y, scale, crying, phase) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    // Diaper body
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.ellipse(-10, 12, 22, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color;
    ctx.fillRect(-20, 4, 24, 9);
    // Crawling limbs
    const k = Math.sin(phase * 16) * 8;
    ctx.fillStyle = "#ffd5b8";
    ctx.beginPath(); ctx.arc(10 + k, 24, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(-22 - k, 24, 7, 0, Math.PI * 2); ctx.fill();
    // Big round baby head
    ctx.beginPath(); ctx.arc(18, -6, 22, 0, Math.PI * 2); ctx.fill();
    // Rosy cheek + eyes
    ctx.fillStyle = "#ff8fa3";
    ctx.beginPath(); ctx.arc(24, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#111827";
    ctx.beginPath(); ctx.arc(26, -11, 3.2, 0, Math.PI * 2); ctx.fill();
    if (crying) {
      // Open crying mouth + flying comic tear streams!
      ctx.fillStyle = "#ef4444";
      ctx.beginPath(); ctx.ellipse(28, 3, 6, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#38bdf8";
      for (let i = 0; i < 3; i++) {
        const tx = 14 - ((phase * 90 + i * 22) % 55);
        const ty = -10 + Math.sin(phase * 12 + i) * 6;
        ctx.beginPath(); ctx.arc(tx, ty, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      // Cute pacifier
      ctx.strokeStyle = color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(36, 1, 5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawFrame(t) {
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    if (activeKind === "egg") {
      // SCENE 1: Swimmer rockets into glowing Golden Egg -> Flash -> Baby Pops Out!
      const bg = ctx.createRadialGradient(W / 2, H / 2, 30, W / 2, H / 2, 520);
      bg.addColorStop(0, "#1d3557"); bg.addColorStop(1, "#050d17");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      if (t < 0.48) {
        const p = t / 0.48;
        // Glowing golden Egg on right
        const ex = W * 0.68, ey = H * 0.48;
        const eg = ctx.createRadialGradient(ex, ey, 10, ex, ey, 95);
        eg.addColorStop(0, "#fff8d6"); eg.addColorStop(0.55, "#ffd166"); eg.addColorStop(1, "rgba(255,209,102,0)");
        ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, 95, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffe58f"; ctx.beginPath(); ctx.arc(ex, ey, 58, 0, Math.PI * 2); ctx.fill();

        // Speeding swimmer rocketing straight into Egg!
        const sx = W * 0.12 + p * (ex - W * 0.12);
        const sy = ey + Math.sin(p * 18) * 14;
        ctx.strokeStyle = color; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(sx - 68, sy + Math.sin(p * 26) * 10); ctx.lineTo(sx, sy); ctx.stroke();
        ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(sx, sy, 22, 13, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        const p = (t - 0.48) / 0.52;
        // Golden sunburst + bouncing newborn baby!
        const r = 60 + p * 260;
        ctx.fillStyle = `rgba(255, 220, 120, ${Math.max(0, 0.7 - p * 0.65)})`;
        ctx.beginPath(); ctx.arc(W / 2, H * 0.46, r, 0, Math.PI * 2); ctx.fill();
        drawCartoonBaby(W / 2 - 15, H * 0.47 - Math.abs(Math.sin(p * 8)) * 18, 1.85, false, elapsed);
        drawSpeech(W / 2, H * 0.24, "👶 BABY MODE ACTIVATED!", "#fef08a");
      }
      drawTitleBanner(W, H, t, "STAGE 2 CUTSCENE", "🥚 MORPHED INTO A BABY!", "#ffd166");
      return;
    }

    if (activeKind === "hospital") {
      // SCENE 2 (3-Beat Choreography):
      // Beat 1 (0.00-0.34): Doctor holds newborn baby up proudly -> hands baby to Mom!
      // Beat 2 (0.34-0.64): Mother lovingly holds baby in her hands ("AW SO CUTE!")
      // Beat 3 (0.64-1.00): Baby leaps out of Mom's hands & bolts out the Delivery Room Door!
      ctx.fillStyle = "#e6f9f5"; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#9cd5ce"; ctx.fillRect(0, H * 0.56, W, H * 0.44);
      ctx.fillStyle = "#d8ece8"; ctx.fillRect(0, H * 0.72, W, H * 0.28);

      // Delivery Room Wall Cross + Overhead Surgical Lamp
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(W * 0.12 - 9, H * 0.20, 18, 52);
      ctx.fillRect(W * 0.12 - 26, H * 0.20 + 17, 52, 18);
      ctx.fillStyle = "#94a3b8"; ctx.fillRect(W * 0.34 - 5, 54, 10, 44);
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath(); ctx.ellipse(W * 0.34, 106, 52, 14, 0, 0, Math.PI * 2); ctx.fill();

      // Openable Delivery Room EXIT Door on the far right!
      const doorOpen = t > 0.78 ? Math.min(1, (t - 0.78) / 0.15) : 0;
      const doorX = W - 125;
      ctx.fillStyle = "#0f172a"; ctx.fillRect(doorX, H * 0.26, 84, H * 0.46); // dark hallway beyond door
      ctx.fillStyle = "#16a34a"; ctx.fillRect(doorX + 10, H * 0.18, 64, 24);
      ctx.fillStyle = "#ffffff"; ctx.font = "900 13px system-ui"; ctx.textAlign = "center";
      ctx.fillText("EXIT →", doorX + 42, H * 0.18 + 16);
      // Swinging hospital door panel
      ctx.fillStyle = "#3b82f6";
      ctx.fillRect(doorX + doorOpen * 64, H * 0.26, Math.max(12, 84 * (1 - doorOpen * 0.78)), H * 0.46);

      // Hospital Delivery Bed + Mother on Left
      const bedX = 95, bedY = H * 0.60;
      ctx.fillStyle = "#cbd5e1"; ctx.fillRect(bedX, bedY, 245, 34);
      ctx.fillStyle = "#64748b"; ctx.fillRect(bedX + 14, bedY + 34, 14, 48); ctx.fillRect(bedX + 218, bedY + 34, 14, 48);
      ctx.fillStyle = "#0ea5e9"; ctx.fillRect(bedX + 55, bedY - 32, 185, 38); // blanket
      // Mother sitting up slightly on bed with outstretched arms!
      const momX = bedX + 68, momY = bedY - 46;
      ctx.fillStyle = "#f472b6"; ctx.fillRect(momX - 20, momY + 8, 42, 42); // hospital gown
      ctx.fillStyle = "#ffd5b8"; ctx.beginPath(); ctx.arc(momX, momY - 12, 24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#3b2314"; ctx.beginPath(); ctx.arc(momX - 4, momY - 18, 25, Math.PI * 0.85, Math.PI * 2.05); ctx.fill();
      // Mother's arms reaching forward to hold the baby!
      ctx.strokeStyle = "#ffd5b8"; ctx.lineWidth = 11; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(momX + 14, momY + 18);
      ctx.lineTo(momX + 68, momY + (t > 0.66 ? -4 : 18));
      ctx.stroke();

      // Doctor standing beside bed (hands baby from right -> left to Mother!)
      const docX = bedX + 315, docY = H * 0.50;
      ctx.fillStyle = "#ffffff"; ctx.fillRect(docX - 24, docY, 48, 92);
      ctx.fillStyle = "#1e293b"; ctx.fillRect(docX - 20, docY + 92, 16, 42); ctx.fillRect(docX + 4, docY + 92, 16, 42);
      ctx.fillStyle = "#ffd5b8"; ctx.beginPath(); ctx.arc(docX, docY - 22, 22, 0, Math.PI * 2); ctx.fill();
      // Doctor's arms reaching toward Mother during handoff!
      const handReach = t < 0.34 ? (t / 0.34) : (t < 0.64 ? 1 : 0.2);
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(docX - 18, docY + 20);
      ctx.lineTo(docX - 28 - handReach * 95, docY + 14 - (t > 0.66 ? 26 : 0));
      ctx.stroke();

      // Animate the Baby through all 3 beats!
      let bx, by, bScale = 1.15;
      if (t < 0.34) {
        // Beat 1: Doctor holds baby & hands baby across to Mother's hands!
        const p = t / 0.34;
        bx = (docX - 38) - p * ((docX - 38) - (momX + 78));
        by = (docY + 8) - Math.sin(p * Math.PI) * 28;
        drawSpeech(docX + 20, H * 0.25, "👨‍⚕️ HERE IS YOUR BABY!", "#dcfce7");
        if (p < 0.55) drawSpeech(momX + 25, H * 0.25, "🗣️ AAAAAHHH!!", "#ffe4e6", "#be123c");
      } else if (t < 0.64) {
        // Beat 2: Baby nestled gently in Mother's hands — then gets sneaky!
        const p = (t - 0.34) / 0.30;
        bx = momX + 78;
        by = momY + 12 + Math.sin(p * 12) * 3;
        drawSpeech(momX + 35, H * 0.24, "🤱 AW, MY SWEET BABY!", "#fce7f3", "#9d174d");
        if (p > 0.6) drawSpeech(bx + 20, by - 44, "😈 HEHE... BYE!!", "#fef08a");
      } else {
        // Beat 3: Baby LEAPS out of Mother's hands & sprints straight out the Delivery Room Door!
        const p = (t - 0.64) / 0.36;
        const startBx = momX + 78, endBx = W - 25;
        bx = startBx + p * (endBx - startBx);
        const hop = p < 0.35 ? Math.sin((p / 0.35) * Math.PI) * 75 : Math.abs(Math.sin(p * 26)) * 14;
        by = (momY + 12) + Math.min(1, p / 0.35) * (H * 0.65 - (momY + 12)) - hop;
        bScale = 1.25;
        drawSpeech(momX + 40, H * 0.24, "😱 WAIT! COME BACK!", "#ffe4e6", "#be123c");
        drawSpeech(docX + 35, H * 0.24, "👨‍⚕️ STOP THAT BABY!!", "#fef08a");
      }

      drawCartoonBaby(bx, by, bScale, true, elapsed);
      drawTitleBanner(W, H, t, "DELIVERY ROOM CUTSCENE · STAGE 3", "🏥 ESCAPED MOM'S HANDS — RUN OUT OF THE HOSPITAL!", "#38ef7d");
      return;
    }

    if (activeKind === "road") {
      // SCENE 3: Hospital Exit Doors open -> Baby looks left -> Giant Semi-Truck blasts past!
      ctx.fillStyle = "#7dd3fc"; ctx.fillRect(0, 0, W, H * 0.52);
      ctx.fillStyle = "#1e293b"; ctx.fillRect(0, H * 0.52, W, H * 0.48);
      // Dashed yellow highway lines
      ctx.fillStyle = "#facc15";
      for (let x = 20; x < W; x += 80) ctx.fillRect(x, H * 0.72, 46, 7);

      // Baby standing nervously on sidewalk edge
      drawCartoonBaby(W * 0.5, H * 0.50, 1.35, false, elapsed);
      drawSpeech(W * 0.5, H * 0.28, "👀 LOOK LEFT!!", "#fef08a");

      // Giant Red Semi-Truck roaring across from LEFT -> RIGHT!
      const truckX = -260 + t * (W + 520);
      ctx.fillStyle = "#f8fafc"; ctx.fillRect(truckX, H * 0.56, 210, 88);
      ctx.fillStyle = "#ef4444"; ctx.fillRect(truckX, H * 0.62, 210, 22);
      ctx.fillRect(truckX + 212, H * 0.59, 72, 76);
      ctx.fillStyle = "#7dd3fc"; ctx.fillRect(truckX + 244, H * 0.61, 32, 30);
      ctx.fillStyle = "#0f172a";
      [truckX + 36, truckX + 165, truckX + 252].forEach((wx) => {
        ctx.beginPath(); ctx.arc(wx, H * 0.74, 18, 0, Math.PI * 2); ctx.fill();
      });
      if (t > 0.28 && t < 0.78) {
        drawSpeech(Math.min(W - 110, Math.max(110, truckX + 240)), H * 0.46, "🚛 HONK!!", "#facc15");
      }
      drawTitleBanner(W, H, t, "STAGE 4 · 3D HIGHWAY", "🚗 CROSS THE ROAD — DON'T GET HIT!", "#facc15");
      return;
    }

    if (activeKind === "bike") {
      // SCENE 4: "10 YEARS LATER..." -> Growth Spurt -> Kid riding Bicycle down city road!
      ctx.fillStyle = "#0ea5e9"; ctx.fillRect(0, 0, W, H * 0.55);
      ctx.fillStyle = "#334155"; ctx.fillRect(0, H * 0.55, W, H * 0.45);
      // City skyline silhouette
      ctx.fillStyle = "#1e3a5f";
      [60, 170, 290, 440, 580, 710].forEach((bx, i) => {
        const bh = 90 + (i % 3) * 45;
        ctx.fillRect(bx, H * 0.55 - bh, 82, bh);
      });

      if (t < 0.42) {
        const yr = Math.min(10, Math.max(1, Math.ceil((t / 0.42) * 10)));
        ctx.fillStyle = "rgba(4, 12, 24, 0.72)";
        ctx.fillRect(0, 0, W, H);
        ctx.textAlign = "center";
        ctx.fillStyle = "#38bdf8";
        ctx.font = "900 54px system-ui, sans-serif";
        ctx.fillText(`⏳ ${yr} YEARS LATER...`, W / 2, H * 0.48);
      } else {
        const p = (t - 0.42) / 0.58;
        const kx = -80 + p * (W + 140);
        const ky = H * 0.66;
        // Cartoon Bike + Kid popping a wheelie!
        ctx.save();
        ctx.translate(kx, ky);
        ctx.rotate(-0.14);
        ctx.strokeStyle = "#0f172a"; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(-32, 16, 22, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(32, 16, 22, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = color; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(-32, 16); ctx.lineTo(0, -14); ctx.lineTo(32, 16); ctx.moveTo(0, -14); ctx.lineTo(22, -26); ctx.stroke();
        // Kid torso & head + helmet
        ctx.fillStyle = color; ctx.fillRect(-16, -54, 28, 38);
        ctx.fillStyle = "#ffd5b8"; ctx.beginPath(); ctx.arc(2, -72, 18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#38bdf8"; ctx.beginPath(); ctx.arc(2, -76, 20, Math.PI, Math.PI * 2); ctx.fill();
        ctx.restore();
        drawSpeech(Math.min(W - 120, Math.max(120, kx)), H * 0.30, "🚲 RING-RING! OUTTA MY WAY!", "#fef08a");
      }
      drawTitleBanner(W, H, t, "STAGE 5 · AGE 10 → 79", "🚲 KID BIKE FORWARD TRAFFIC RUSH!", "#38bdf8");
      return;
    }

    if (activeKind === "elder") {
      // SCENE 5: "70 YEARS LATER..." -> Sunset Park -> Elder with white hair & walking cane!
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#7c2d12"); sky.addColorStop(0.55, "#f59e0b"); sky.addColorStop(1, "#fde68a");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "#166534"; ctx.fillRect(0, H * 0.64, W, H * 0.36);

      // Drifting autumn leaves
      ctx.fillStyle = "#ea580c";
      for (let i = 0; i < 14; i++) {
        const lx = (W - ((elapsed * 140 + i * 95) % (W + 60)));
        const ly = 70 + ((i * 53 + Math.sin(elapsed * 3 + i) * 24) % (H * 0.55));
        ctx.beginPath(); ctx.ellipse(lx, ly, 9, 4, elapsed + i, 0, Math.PI * 2); ctx.fill();
      }

      if (t < 0.38) {
        const ageNum = Math.min(80, Math.round(18 + (t / 0.38) * 62));
        ctx.fillStyle = "rgba(20, 10, 4, 0.66)"; ctx.fillRect(0, 0, W, H);
        ctx.textAlign = "center";
        ctx.fillStyle = "#fde68a";
        ctx.font = "900 54px system-ui, sans-serif";
        ctx.fillText(`🕰️ AGE ${ageNum}...`, W / 2, H * 0.48);
      } else {
        const p = (t - 0.38) / 0.62;
        const ex = W * 0.25 + p * (W * 0.48);
        const ey = H * 0.64 + Math.abs(Math.sin(p * 14)) * 4;
        // Cute hunched elder with snowy white hair & wooden cane
        ctx.save(); ctx.translate(ex, ey);
        ctx.fillStyle = "#7c3aed"; ctx.fillRect(-16, -62, 34, 46);
        ctx.fillStyle = "#ffd5b8"; ctx.beginPath(); ctx.arc(6, -78, 18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#f8fafc"; ctx.beginPath(); ctx.arc(4, -84, 19, Math.PI, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#78350f"; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(28, -42); ctx.lineTo(32, 16); ctx.stroke();
        ctx.restore();
        drawSpeech(ex, H * 0.28, "👴 MY BACK! ALMOST AT AGE 100!", "#fef3c7");
      }
      drawTitleBanner(W, H, t, "STAGE 6 · FINAL STRETCH", "👴 AGE 80+ GOLDEN YEARS!", "#f59e0b");
      return;
    }

    if (activeKind === "rip") {
      // SCENE 6 FINALE: Golden Heavenly Clouds -> R.I.P. 100 Tombstone + Angel Floating Up!
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, "#1d4ed8"); sky.addColorStop(0.55, "#93c5fd"); sky.addColorStop(1, "#fef9c3");
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

      // Fluffy clouds at bottom
      ctx.fillStyle = "#ffffff";
      [140, 290, 480, 660, 820].forEach((cx) => {
        ctx.beginPath(); ctx.arc(cx, H * 0.78, 65, 0, Math.PI * 2); ctx.fill();
      });

      // Cute Marble Tombstone
      const tx = W / 2, ty = H * 0.72;
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.arc(tx, ty - 68, 44, Math.PI, Math.PI * 2);
      ctx.lineTo(tx + 44, ty); ctx.lineTo(tx - 44, ty); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = "#334155"; ctx.textAlign = "center";
      ctx.font = "900 22px system-ui, sans-serif";
      ctx.fillText("R.I.P.", tx, ty - 56);
      ctx.font = "700 15px system-ui, sans-serif";
      ctx.fillText("AGE 100", tx, ty - 32);

      // Cute glowing little Angel rising smoothly up into heaven waving GG!
      const ay = ty - 115 - t * 125;
      ctx.save(); ctx.translate(tx, ay);
      const wingFlap = Math.sin(elapsed * 16) * 12;
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.beginPath(); ctx.ellipse(-28, -4 + wingFlap * 0.3, 22, 10, -0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(28, -4 + wingFlap * 0.3, 22, 10, 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#facc15"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(0, -28, 16, 5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      drawSpeech(tx + 125, Math.max(90, ay), "👼 GG! FULL LIFE!", "#fef08a");

      drawTitleBanner(W, H, t, "THE END · FULL CIRCLE OF LIFE", "🪦 LIVED TO AGE 100 — PEACEFUL REST!", "#facc15");
    }
  }

  return { init, play, finish, isPlaying, setEnabled, isEnabled };
})();
