// Offscreen Procedural Texture & Sprite Cache (High Definition, Ultra Low CPU)
const BioTextures = (() => {
  const cache = {};

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return [c, c.getContext("2d")];
  }

  function buildFluidPattern() {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.clearRect(0, 0, 256, 256);
    // Soft microscopic cellular rings & micro-specks
    for (let i = 0; i < 42; i++) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      const r = 6 + (i % 5) * 4;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, "rgba(110, 235, 255, 0.045)");
      g.addColorStop(0.7, "rgba(60, 175, 220, 0.025)");
      g.addColorStop(1, "rgba(60, 175, 220, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 90; i++) {
      const x = (i * 59 + 17) % 256;
      const y = (i * 97 + 31) % 256;
      ctx.fillStyle = "rgba(180, 245, 255, 0.05)";
      ctx.fillRect(x, y, 1.5, 1.5);
    }
    return c;
  }

  function buildTissueWall(isBottom) {
    const W = 512, H = 64;
    const [c, ctx] = makeCanvas(W, H);

    // Organic undulating membrane contour (seamless tileable sine wave)
    ctx.beginPath();
    if (!isBottom) {
      ctx.moveTo(0, 0);
      for (let x = 0; x <= W; x += 8) {
        const t = (x / W) * Math.PI * 2;
        const y = 30 + Math.sin(t * 2) * 7 + Math.cos(t * 5) * 3;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, 0);
    } else {
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 8) {
        const t = (x / W) * Math.PI * 2;
        const y = H - (30 + Math.sin(t * 2 + 1.2) * 7 + Math.cos(t * 5) * 3);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
    }
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, isBottom ? H : 0, 0, isBottom ? 0 : H);
    grad.addColorStop(0, "#1c0d24");
    grad.addColorStop(0.55, "#3a1b42");
    grad.addColorStop(0.88, "#6a2e63");
    grad.addColorStop(1, "rgba(255, 140, 185, 0.72)");
    ctx.fillStyle = grad;
    ctx.fill();

    // Subsurface cellular bubbles inside the tissue wall
    ctx.save();
    ctx.clip();
    for (let x = 16; x < W; x += 28) {
      const cy = isBottom ? H - 14 - (x % 16) : 14 + (x % 16);
      const r = 10 + (x % 7);
      const cg = ctx.createRadialGradient(x - 2, cy - 2, 1, x, cy, r);
      cg.addColorStop(0, "rgba(255, 180, 210, 0.28)");
      cg.addColorStop(0.7, "rgba(155, 65, 130, 0.22)");
      cg.addColorStop(1, "rgba(40, 12, 50, 0)");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(x, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Glowing translucent rim line
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const t = (x / W) * Math.PI * 2;
      const y = !isBottom
        ? 30 + Math.sin(t * 2) * 7 + Math.cos(t * 5) * 3
        : H - (30 + Math.sin(t * 2 + 1.2) * 7 + Math.cos(t * 5) * 3);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(255, 165, 205, 0.55)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    return c;
  }

  function buildMucusSprite() {
    const S = 140, cx = S / 2, cy = S / 2;
    const [c, ctx] = makeCanvas(S, S);
    const lobes = 9;
    ctx.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const r = 48 + Math.sin(a * lobes) * 6 + Math.cos(a * 3 + 1) * 5;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    const g = ctx.createRadialGradient(cx - 12, cy - 14, 6, cx, cy, 58);
    g.addColorStop(0, "rgba(215, 255, 110, 0.55)");
    g.addColorStop(0.55, "rgba(130, 205, 50, 0.34)");
    g.addColorStop(1, "rgba(70, 140, 35, 0.14)");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(195, 255, 95, 0.65)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Suspended gel bubbles + specular gloss
    const bubbles = [[-16, -10, 9], [14, -14, 6], [8, 16, 11], [-14, 14, 5], [20, 4, 5]];
    for (const [bx, by, br] of bubbles) {
      ctx.fillStyle = "rgba(235, 255, 175, 0.25)";
      ctx.beginPath();
      ctx.arc(cx + bx, cy + by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.beginPath();
      ctx.arc(cx + bx - br * 0.3, cy + by - br * 0.3, br * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    return c;
  }

  function buildWbcSprite() {
    const S = 110, cx = S / 2, cy = S / 2;
    const [c, ctx] = makeCanvas(S, S);

    // Outer danger aura
    const aura = ctx.createRadialGradient(cx, cy, 20, cx, cy, 52);
    aura.addColorStop(0, "rgba(255, 85, 125, 0.35)");
    aura.addColorStop(1, "rgba(255, 85, 125, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    ctx.fill();

    // Amoeba pseudopod membrane
    ctx.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const r = 34 + Math.sin(a * 8) * 6 + Math.cos(a * 5) * 3;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    const g = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, 40);
    g.addColorStop(0, "#ffe4ec");
    g.addColorStop(0.55, "#ff7c9c");
    g.addColorStop(1, "#c72c58");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 225, 235, 0.85)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Multi-lobed purple nucleus inside the white blood cell
    ctx.fillStyle = "rgba(115, 25, 85, 0.72)";
    [[-8, -4, 9], [7, -6, 8], [2, 8, 9]].forEach(([nx, ny, nr]) => {
      ctx.beginPath();
      ctx.arc(cx + nx, cy + ny, nr, 0, Math.PI * 2);
      ctx.fill();
    });
    // Specular highlight
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.ellipse(cx - 11, cy - 13, 8, 4, -0.5, 0, Math.PI * 2);
    ctx.fill();
    return c;
  }

  function buildEggSprite() {
    const S = 240, cx = S / 2, cy = S / 2;
    const [c, ctx] = makeCanvas(S, S);

    // Radiant golden-rose outer glow
    const halo = ctx.createRadialGradient(cx, cy, 45, cx, cy, 118);
    halo.addColorStop(0, "rgba(255, 238, 175, 0.95)");
    halo.addColorStop(0.52, "rgba(255, 190, 95, 0.55)");
    halo.addColorStop(0.78, "rgba(255, 125, 155, 0.22)");
    halo.addColorStop(1, "rgba(255, 125, 155, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
    ctx.fill();

    // Corona radiata (ring of soft glowing follicular cells)
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const rx = cx + Math.cos(a) * 74;
      const ry = cy + Math.sin(a) * 74;
      const cg = ctx.createRadialGradient(rx, ry, 2, rx, ry, 16);
      cg.addColorStop(0, "rgba(255, 245, 210, 0.7)");
      cg.addColorStop(1, "rgba(255, 170, 120, 0)");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(rx, ry, 16, 0, Math.PI * 2);
      ctx.fill();
    }

    // Zona pellucida translucent shell
    const core = ctx.createRadialGradient(cx - 16, cy - 18, 8, cx, cy, 62);
    core.addColorStop(0, "#ffffff");
    core.addColorStop(0.32, "#fff3b8");
    core.addColorStop(0.72, "#ffbd59");
    core.addColorStop(1, "#ff7b89");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 66, 0, Math.PI * 2);
    ctx.stroke();

    // Inner iridescent nucleus
    const nuc = ctx.createRadialGradient(cx - 6, cy - 6, 2, cx, cy, 24);
    nuc.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    nuc.addColorStop(1, "rgba(255, 145, 120, 0.25)");
    ctx.fillStyle = nuc;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    return c;
  }

  function buildPowerupSprite(kind) {
    const S = 52, cx = S / 2, cy = S / 2;
    const [c, ctx] = makeCanvas(S, S);
    const palette = {
      atp: ["#fff5b8", "#ffd166", "rgba(255, 209, 102, 0)", "+"],
      shield: ["#d6ffff", "#38ef7d", "rgba(56, 239, 125, 0)", "S"],
      turbo: ["#ffd6ff", "#ff4fd8", "rgba(255, 79, 216, 0)", "⚡"],
      rocket: ["#ffe4c4", "#ff5e3a", "rgba(255, 94, 58, 0)", "🚀"],
      mine: ["#e4ffba", "#84e82c", "rgba(132, 232, 44, 0)", "🟢"],
      yoink: ["#d4ecff", "#3b82f6", "rgba(59, 130, 246, 0)", "🧲"],
      dizzy: ["#f0d4ff", "#a855f7", "rgba(168, 85, 247, 0)", "🌀"]
    }[kind];

    const g = ctx.createRadialGradient(cx, cy, 3, cx, cy, 24);
    g.addColorStop(0, palette[0]);
    g.addColorStop(0.45, palette[1]);
    g.addColorStop(1, palette[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#081722";
    const isEmoji = ["rocket", "mine", "yoink", "dizzy"].includes(kind);
    ctx.font = isEmoji ? "13px system-ui" : "bold 12px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(palette[3], cx, cy + 0.5);
    return c;
  }

  function buildBossSprite(stunned = false) {
    const S = 180, cx = S / 2, cy = S / 2;
    const [c, ctx] = makeCanvas(S, S);

    // Menacing pulsing red-purple outer aura
    const aura = ctx.createRadialGradient(cx, cy, 34, cx, cy, 86);
    aura.addColorStop(0, stunned ? "rgba(255, 209, 102, 0.45)" : "rgba(255, 45, 95, 0.48)");
    aura.addColorStop(1, "rgba(255, 45, 95, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 86, 0, Math.PI * 2);
    ctx.fill();

    // Giant bumpy macrophage boss body
    ctx.beginPath();
    for (let i = 0; i <= 84; i++) {
      const a = (i / 84) * Math.PI * 2;
      const r = 56 + Math.sin(a * 11) * 8 + Math.cos(a * 5) * 4;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(cx - 14, cy - 14, 10, cx, cy, 66);
    g.addColorStop(0, stunned ? "#fff1c2" : "#ffd1df");
    g.addColorStop(0.5, stunned ? "#ff9f43" : "#ff4d7d");
    g.addColorStop(1, stunned ? "#a64417" : "#8f133b");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 235, 240, 0.9)";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Goofy angry (or X-X stunned!) cartoon eyes + grin
    if (stunned) {
      ctx.strokeStyle = "#2b0915";
      ctx.lineWidth = 4;
      [[-18, -10], [18, -10]].forEach(([ex, ey]) => {
        ctx.beginPath();
        ctx.moveTo(cx + ex - 8, cy + ey - 8); ctx.lineTo(cx + ex + 8, cy + ey + 8);
        ctx.moveTo(cx + ex + 8, cy + ey - 8); ctx.lineTo(cx + ex - 8, cy + ey + 8);
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.arc(cx, cy + 20, 12, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Big cartoon white eyeballs + angry eyebrows
      [[-18, -8], [18, -8]].forEach(([ex, ey]) => {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(cx + ex, cy + ey, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#190610";
        ctx.beginPath();
        ctx.arc(cx + ex - 3, cy + ey, 6, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.strokeStyle = "#2b0915";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 32, cy - 23); ctx.lineTo(cx - 6, cy - 15);
      ctx.moveTo(cx + 32, cy - 23); ctx.lineTo(cx + 6, cy - 15);
      ctx.stroke();
      // Tooth grin
      ctx.fillStyle = "#2b0915";
      ctx.beginPath();
      ctx.arc(cx, cy + 16, 18, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx - 10, cy + 16, 7, 6);
      ctx.fillRect(cx + 3, cy + 16, 7, 6);
    }
    return c;
  }

  function buildStage2Pickup(kind) {
    const S = 52, cx = S / 2, cy = S / 2;
    const [c, ctx] = makeCanvas(S, S);
    const isMilk = kind === "milk";
    const g = ctx.createRadialGradient(cx, cy, 3, cx, cy, 24);
    g.addColorStop(0, isMilk ? "#ffffff" : "#ffe4f2");
    g.addColorStop(0.5, isMilk ? "#7dd3fc" : "#f472b6");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = "14px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(isMilk ? "🍼" : "🧸", cx, cy + 1);
    return c;
  }

  function buildCushionSprite() {
    const S = 110, cx = S / 2, cy = S / 2;
    const [c, ctx] = makeCanvas(S, S);
    const g = ctx.createRadialGradient(cx - 10, cy - 10, 6, cx, cy, 46);
    g.addColorStop(0, "#ffe4ef");
    g.addColorStop(0.55, "#f48fb1");
    g.addColorStop(1, "#ad3a68");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 225, 240, 0.85)";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.ellipse(cx - 12, cy - 14, 11, 5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    return c;
  }

  function buildWorldPortalSprite() {
    const W = 220, H = 540, cx = 135, cy = H / 2;
    const [c, ctx] = makeCanvas(W, H);
    // Warm golden sunlit sky emerging into the outside world!
    const sky = ctx.createLinearGradient(20, 0, W, 0);
    sky.addColorStop(0, "rgba(255, 235, 180, 0)");
    sky.addColorStop(0.38, "rgba(255, 244, 200, 0.88)");
    sky.addColorStop(0.7, "#7dd3fc");
    sky.addColorStop(1, "#38bdf8");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Bright golden sun + soft white clouds
    const sun = ctx.createRadialGradient(cx + 35, 120, 8, cx + 35, 120, 68);
    sun.addColorStop(0, "#ffffff");
    sun.addColorStop(0.4, "#fde047");
    sun.addColorStop(1, "rgba(253, 224, 71, 0)");
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(cx + 35, 120, 68, 0, Math.PI * 2);
    ctx.fill();

    // Fluffy clouds
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    [[145, 230, 22], [170, 226, 26], [192, 232, 20], [130, 380, 20], [156, 376, 24], [180, 382, 18]].forEach(([x, y, r]) => {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });

    // Green grass meadow strip at bottom right
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.ellipse(175, H - 35, 105, 58, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp vertical glowing threshold line
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(88, 36);
    ctx.lineTo(88, H - 36);
    ctx.stroke();
    return c;
  }

  function buildRingSprite() {
    const W = 56, H = 84, cx = W / 2, cy = H / 2;
    const [c, ctx] = makeCanvas(W, H);
    // Pre-baked soft cyan glow (replaces expensive per-frame shadowBlur!)
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 38);
    g.addColorStop(0, "rgba(94, 242, 255, 0.36)");
    g.addColorStop(0.65, "rgba(94, 242, 255, 0.12)");
    g.addColorStop(1, "rgba(94, 242, 255, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 24, 38, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#5ef2ff";
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 11, 26, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(220, 253, 255, 0.92)";
    ctx.font = "bold 16px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("»", cx, cy);
    return c;
  }

  function buildSwimmerGlow(rgbaInner) {
    const S = 56, cx = S / 2, cy = S / 2;
    const [c, ctx] = makeCanvas(S, S);
    const g = ctx.createRadialGradient(cx, cy, 3, cx, cy, 26);
    g.addColorStop(0, rgbaInner);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
    return c;
  }

  function init() {
    if (cache.ready) return cache;
    cache.fluid = buildFluidPattern();
    cache.wallTop = buildTissueWall(false);
    cache.wallBottom = buildTissueWall(true);
    cache.mucus = buildMucusSprite();
    cache.wbc = buildWbcSprite();
    cache.egg = buildEggSprite();
    cache.atp = buildPowerupSprite("atp");
    cache.shield = buildPowerupSprite("shield");
    cache.turbo = buildPowerupSprite("turbo");
    cache.rocket = buildPowerupSprite("rocket");
    cache.mine = buildPowerupSprite("mine");
    cache.yoink = buildPowerupSprite("yoink");
    cache.dizzy = buildPowerupSprite("dizzy");
    cache.boss = buildBossSprite(false);
    cache.bossStun = buildBossSprite(true);
    cache.milk = buildStage2Pickup("milk");
    cache.teddy = buildStage2Pickup("teddy");
    cache.cushion = buildCushionSprite();
    cache.portal = buildWorldPortalSprite();
    cache.ring = buildRingSprite();
    cache.glowCyan = buildSwimmerGlow("rgba(94, 242, 255, 0.42)");
    cache.glowTurbo = buildSwimmerGlow("rgba(255, 79, 216, 0.58)");
    cache.ready = true;
    return cache;
  }

  return { init, get: () => cache };
})();
