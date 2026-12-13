/**
 * hospital3d.js — Low-Poly 3D Hospital Escape Renderer (Three.js WebGL)
 * Seamless Phase 3 continuation of Micro Sprint!
 * Renders the Maternity Ward, hospital corridor, animated 3D crawling babies
 * (with hats & nameplates), patrolling 3D doctors/nurses, rolling stretchers,
 * wet-floor cones, glowing milk/gadget pickups, 3D rockets/mines, glass EXIT doors,
 * and the sunny Outside World with a flashing 3D Ambulance!
 */
const Hospital3D = (() => {
  const SCALE_Z = 0.042; // 100 track px = 4.2 3D units forward (-Z)
  const HALL_HALF_W = 7.4; // Hallway playable width: -7.4 to +7.4
  const WALL_X = 9.0;
  const CEIL_Y = 7.2;

  let container = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let worldGroup = null;
  let initialized = false;
  let active = false;
  let trackRef = null;
  let logicalH = 540;

  // Dynamic 3D entity pools
  const babyMeshes = new Map(); // swimmer.id -> { root, head, armL, armR, legL, legR, shield, dizzy, label }
  let doctorMeshes = [];
  let stretcherMeshes = [];
  let pickupMeshes = []; // { orb, mesh }
  let vehicleMeshes = []; // { lane, v, mesh } — Stage 4 cross-traffic
  let bikeTrafficMeshes = []; // { tv, mesh } — Stage 5 forward-moving highway traffic!
  let bossMesh = null;
  let exitDoorL = null;
  let exitDoorR = null;
  let sirenRed = null;
  let sirenBlue = null;
  const rocketMeshes = [];
  const mineMeshes = [];
  let ecgTextures = [];

  // Shared PBR materials & procedural textures (baked once for 60/120 FPS!)
  let mats = null;

  function pbrMat(color, roughness = 0.65, metalness = 0.05, extra = {}) {
    return new THREE.MeshStandardMaterial(Object.assign({ color, roughness, metalness }, extra));
  }

  // Soft radial contact shadow texture so every character sits firmly grounded on y = 0!
  function makeContactShadowTex() {
    return makeCanvasTex(128, 128, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(0, 0, 0, 0.48)");
      g.addColorStop(0.55, "rgba(0, 0, 0, 0.22)");
      g.addColorStop(1, "rgba(0, 0, 0, 0.0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
  }

  // Realistic soft-shaded human face texture (eyes, brows, nose shadow, lips) mapped cleanly onto 3D heads!
  function makeRealisticFaceTex(kind) {
    return makeCanvasTex(256, 256, (ctx, w, h) => {
      const skinBase = kind === "elder" ? "#e8c4a8" : (kind === "baby" ? "#f7cfb6" : "#edc3a4");
      const skinShade = kind === "elder" ? "#cfa588" : "#dfb195";
      ctx.fillStyle = skinBase;
      ctx.fillRect(0, 0, w, h);
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 22, w * 0.5, h * 0.5, w * 0.52);
      grad.addColorStop(0, skinBase);
      grad.addColorStop(1, skinShade);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5, cy = h * 0.5;
      if (kind === "baby") {
        // Soft natural rosy baby cheeks
        ctx.fillStyle = "rgba(232, 125, 135, 0.32)";
        ctx.beginPath(); ctx.ellipse(cx - 38, cy + 16, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + 38, cy + 16, 18, 11, 0, 0, Math.PI * 2); ctx.fill();
        // Realistic expressive eyes
        [-28, 28].forEach((ox) => {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.ellipse(cx + ox, cy - 4, 14, 13, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#3b281c";
          ctx.beginPath(); ctx.arc(cx + ox, cy - 4, 8.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#111111";
          ctx.beginPath(); ctx.arc(cx + ox, cy - 4, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(cx + ox - 3, cy - 7, 2.6, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#5c3c28"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
          ctx.beginPath(); ctx.arc(cx + ox, cy - 8, 16, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
        });
        // Small open crying mouth
        ctx.fillStyle = "#c95b63";
        ctx.beginPath(); ctx.ellipse(cx, cy + 28, 11, 9, 0, 0, Math.PI * 2); ctx.fill();
      } else {
        // Realistic adult / doctor / elder face
        const browCol = kind === "elder" ? "#d1d5db" : "#3b2416";
        ctx.strokeStyle = browCol; ctx.lineWidth = 5; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(cx - 42, cy - 22); ctx.lineTo(cx - 12, cy - 20); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + 42, cy - 22); ctx.lineTo(cx + 12, cy - 20); ctx.stroke();
        [-26, 26].forEach((ox) => {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.ellipse(cx + ox, cy - 6, 11, 7.5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#2b1d14";
          ctx.beginPath(); ctx.arc(cx + ox, cy - 6, 5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(cx + ox - 2, cy - 8, 1.8, 0, Math.PI * 2); ctx.fill();
        });
        if (kind === "elder") {
          // Subtle silver mustache & warm smile
          ctx.strokeStyle = "#d1d5db"; ctx.lineWidth = 7;
          ctx.beginPath(); ctx.arc(cx, cy + 24, 16, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
        } else {
          ctx.strokeStyle = "#8a5244"; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(cx, cy + 22, 11, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
        }
      }
    });
  }

  function to3DX(y) {
    return ((y - logicalH * 0.5) / (logicalH * 0.5)) * HALL_HALF_W;
  }
  function to3DZ(x) {
    return -(x - (trackRef ? trackRef.hospitalX : 0)) * SCALE_Z;
  }

  function makeCanvasTex(w, h, drawFn, repeatX = 1, repeatY = 1) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    drawFn(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function buildMaterials() {
    const contactTex = makeContactShadowTex();

    const floorTex = makeCanvasTex(256, 256, (ctx, w, h) => {
      ctx.fillStyle = "#e2f1f4";
      ctx.fillRect(0, 0, w, h);
      // Clean hospital checkerboard tiles
      ctx.fillStyle = "#cde5eb";
      ctx.fillRect(0, 0, w / 2, h / 2);
      ctx.fillRect(w / 2, h / 2, w / 2, h / 2);
      ctx.strokeStyle = "rgba(100, 145, 160, 0.28)";
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, w / 2, h / 2);
      ctx.strokeRect(w / 2, 0, w / 2, h / 2);
      ctx.strokeRect(0, h / 2, w / 2, h / 2);
      ctx.strokeRect(w / 2, h / 2, w / 2, h / 2);
      // Subtle center green-yellow EXIT guide stripe
      ctx.fillStyle = "rgba(34, 197, 94, 0.14)";
      ctx.fillRect(w * 0.45, 0, w * 0.1, h);
    }, 6, 48);

    const wallTex = makeCanvasTex(256, 256, (ctx, w, h) => {
      // Upper sterile cream/white wall
      ctx.fillStyle = "#eef6f8";
      ctx.fillRect(0, 0, w, h * 0.58);
      // Mint hospital lower wainscot
      ctx.fillStyle = "#9cd5ce";
      ctx.fillRect(0, h * 0.58, w, h * 0.42);
      // Teal bumper rail
      ctx.fillStyle = "#2b7a78";
      ctx.fillRect(0, h * 0.56, w, h * 0.05);
      // Red emergency stripe
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(0, h * 0.92, w, h * 0.04);
      // Vertical panel seams
      ctx.strokeStyle = "rgba(15, 50, 60, 0.12)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
    }, 36, 1);

    const signTex = (text, bg = "#0f766e", fg = "#ffffff") => makeCanvasTex(256, 96, (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 6;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = fg;
      ctx.font = "900 34px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, w / 2, h / 2);
    });

    const crossTex = makeCanvasTex(128, 128, (ctx, w, h) => {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(w * 0.38, h * 0.14, w * 0.24, h * 0.72);
      ctx.fillRect(w * 0.14, h * 0.38, w * 0.72, h * 0.24);
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, w - 6, h - 6);
    });

    const ecgTex = makeCanvasTex(256, 128, (ctx, w, h) => {
      ctx.fillStyle = "#041614";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(34, 197, 94, 0.18)";
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      ctx.strokeStyle = "#22c55e";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 68); ctx.lineTo(52, 68); ctx.lineTo(68, 52); ctx.lineTo(82, 84);
      ctx.lineTo(98, 18); ctx.lineTo(116, 108); ctx.lineTo(132, 68); ctx.lineTo(256, 68);
      ctx.stroke();
      ctx.fillStyle = "#4ade80";
      ctx.font = "bold 20px monospace";
      ctx.fillText("BPM 168", 156, 26);
    });
    ecgTextures = [ecgTex];

    return {
      floor: pbrMat(0xffffff, 0.28, 0.08, { map: floorTex }),
      wall: pbrMat(0xffffff, 0.78, 0.02, { map: wallTex }),
      ceil: pbrMat(0xe8f4f8, 0.88, 0.0),
      lightStrip: new THREE.MeshBasicMaterial({ color: 0xf0fdff }),
      doorWood: pbrMat(0x2563eb, 0.55, 0.08),
      doorFrame: pbrMat(0x334155, 0.45, 0.35),
      cross: new THREE.MeshBasicMaterial({ map: crossTex }),
      ecg: new THREE.MeshBasicMaterial({ map: ecgTex }),
      exitSign: new THREE.MeshBasicMaterial({ map: signTex("EXIT →", "#16a34a", "#ffffff") }),
      safeSign: new THREE.MeshBasicMaterial({ map: signTex("R.I.P. · AGE 100!", "#f59e0b", "#111827") }),
      elderSign: new THREE.MeshBasicMaterial({ map: signTex("AGE 80+ GOLDEN YRS", "#d97706", "#fef3c7") }),
      bikeSign: new THREE.MeshBasicMaterial({ map: signTex("GROW UP! BIKE!", "#0284c7", "#fef08a") }),
      roadSign: new THREE.MeshBasicMaterial({ map: signTex("⚠ LOOK LEFT!", "#ca8a04", "#111827") }),
      memePoster: (() => {
        const mt = new THREE.TextureLoader().load("assets/meme2.jpg");
        if (THREE.SRGBColorSpace) mt.colorSpace = THREE.SRGBColorSpace;
        return new THREE.MeshBasicMaterial({ map: mt });
      })(),
      contactShadow: new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false }),
      babyFace: pbrMat(0xffffff, 0.62, 0.02, { map: makeRealisticFaceTex("baby") }),
      docFace: pbrMat(0xffffff, 0.65, 0.02, { map: makeRealisticFaceTex("doc") }),
      elderFace: pbrMat(0xffffff, 0.72, 0.02, { map: makeRealisticFaceTex("elder") }),
      hairDark: pbrMat(0x261811, 0.48, 0.08),
      hairBrown: pbrMat(0x4a2e1d, 0.52, 0.06),
      hairSilver: pbrMat(0xe2e8f0, 0.45, 0.12),
      jacketOrange: pbrMat(0xea580c, 0.78, 0.05),
      jacketTeal: pbrMat(0x0284c7, 0.75, 0.05),
      denim: pbrMat(0x1e3a5f, 0.88, 0.02),
      cardigan: pbrMat(0x475569, 0.88, 0.02),
      trousers: pbrMat(0x334155, 0.86, 0.02),
      scarfRed: pbrMat(0xb91c1c, 0.9, 0.0),
      shoeDark: pbrMat(0x1e293b, 0.55, 0.12),
      sneakerWhite: pbrMat(0xf1f5f9, 0.62, 0.05),
      bikeFrame: pbrMat(0x0ea5e9, 0.22, 0.78),
      bikeMetal: pbrMat(0x94a3b8, 0.25, 0.88),
      caneWood: pbrMat(0x78350f, 0.52, 0.08),
      tearCyan: new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72 }),
      parkPath: pbrMat(0xd6c7a1, 0.92, 0.0),
      woodBench: pbrMat(0x7c3f16, 0.78, 0.04),
      marble: pbrMat(0xcbd5e1, 0.42, 0.08),
      granite: pbrMat(0x64748b, 0.72, 0.06),
      goldGlow: new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.65, roughness: 0.25, metalness: 0.7 }),
      cloudWhite: pbrMat(0xffffff, 0.85, 0.0, { emissive: 0xfef9c3, emissiveIntensity: 0.18 }),
      wardSign: new THREE.MeshBasicMaterial({ map: signTex("MATERNITY", "#0284c7", "#ffffff") }),
      nurserySign: new THREE.MeshBasicMaterial({ map: signTex("NURSERY", "#db2777", "#ffffff") }),
      skin: pbrMat(0xf5cbb0, 0.62, 0.02),
      skinElder: pbrMat(0xe6c1a6, 0.72, 0.02),
      diaper: pbrMat(0xf8fafc, 0.88, 0.0),
      coat: pbrMat(0xf8fafc, 0.76, 0.02),
      scrubs: pbrMat(0x0284c7, 0.82, 0.02),
      nursePink: pbrMat(0xdb2777, 0.8, 0.02),
      chrome: pbrMat(0xcbd5e1, 0.22, 0.86),
      puddle: new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.72 }),
      coneYellow: pbrMat(0xeab308, 0.42, 0.05),
      glassDoor: new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.45 }),
      grass: pbrMat(0x2e8b47, 0.92, 0.0),
      sidewalk: pbrMat(0xcbd5e1, 0.88, 0.02),
      road: pbrMat(0x1f2937, 0.86, 0.04),
      tire: pbrMat(0x111827, 0.88, 0.06),
      headlight: new THREE.MeshBasicMaterial({ color: 0xfef9c3 }),
      taillight: new THREE.MeshBasicMaterial({ color: 0xef4444 }),
      dashWhite: new THREE.MeshBasicMaterial({ color: 0xf8fafc }),
      curbYellow: pbrMat(0xeab308, 0.75, 0.04),
      milkWhite: pbrMat(0xf0f9ff, 0.35, 0.05, { emissive: 0x38bdf8, emissiveIntensity: 0.25 }),
      padGlow: new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
      ripPlaque: new THREE.MeshBasicMaterial({ map: signTex("R.I.P. · AGE 100", "#475569", "#f8fafc") })
    };
  }

  function makeNameSprite(text, color) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 64;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "rgba(6, 18, 30, 0.78)";
    ctx.beginPath();
    ctx.roundRect(14, 10, 228, 44, 14);
    ctx.fill();
    ctx.strokeStyle = color || "#5ef2ff";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 24px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText((text || "Baby").slice(0, 14), 128, 32);
    const tex = new THREE.CanvasTexture(c);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    sp.scale.set(2.4, 0.6, 1);
    return sp;
  }

  function init(parentEl) {
    if (initialized || typeof THREE === "undefined") return false;
    container = document.createElement("div");
    container.id = "hospital-3d";
    container.className = "hospital-3d hidden";
    parentEl.insertBefore(container, parentEl.firstChild.nextSibling);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x93c5fd);
    scene.fog = new THREE.Fog(0xdbeafe, 24, 96);

    camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.2, 180);

    // Balanced 3-point realistic lighting: sky/ground fill + warm key sun + cool back rim light
    const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x475569, 0.95);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xfffbeb, 1.15);
    dir.position.set(14, 24, 16);
    scene.add(dir);
    const rim = new THREE.DirectionalLight(0xbae6fd, 0.45);
    rim.position.set(-12, 10, -18);
    scene.add(rim);

    mats = buildMaterials();
    worldGroup = new THREE.Group();
    scene.add(worldGroup);

    window.addEventListener("resize", resize);
    initialized = true;
    resize();
    return true;
  }

  function resize() {
    if (!initialized || !container || !renderer) return;
    const p = container.parentElement;
    const w = Math.max(240, p ? p.clientWidth : window.innerWidth);
    const h = Math.max(200, p ? p.clientHeight : window.innerHeight);
    camera.aspect = w / h;
    // Widen FOV slightly in portrait mode so mobile players see the entire hallway clearly!
    camera.fov = w < h ? 72 : 58;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  function clearWorld() {
    while (worldGroup.children.length) worldGroup.remove(worldGroup.children[0]);
    babyMeshes.clear();
    doctorMeshes = [];
    stretcherMeshes = [];
    pickupMeshes = [];
    vehicleMeshes = [];
    bikeTrafficMeshes = [];
    rocketMeshes.length = 0;
    mineMeshes.length = 0;
    bossMesh = null;
    exitDoorL = null;
    exitDoorR = null;
    sirenRed = null;
    sirenBlue = null;
  }

  function buildVehicleMesh(v) {
    // Realistic metallic painted 3D vehicles (faces +X driving LEFT -> RIGHT!)
    const g = new THREE.Group();
    const paint = pbrMat(v.color || 0xdc2626, 0.24, 0.42);
    const rimMat = mats.chrome;
    const wGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.34, 16);
    wGeo.rotateX(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.36, 12);
    hubGeo.rotateX(Math.PI / 2);
    const addWheel = (wx, wz) => {
      const w = new THREE.Mesh(wGeo, mats.tire); w.position.set(wx, 0.42, wz);
      const h = new THREE.Mesh(hubGeo, rimMat); h.position.set(wx, 0.42, wz);
      g.add(w, h);
    };

    if (v.kind === "truck") {
      const trailer = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.35, 2.25), pbrMat(0xf1f5f9, 0.42, 0.2));
      trailer.position.set(-0.9, 1.75, 0);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(4.44, 0.42, 2.28), paint);
      stripe.position.set(-0.9, 1.55, 0);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.95, 2.1), paint);
      cab.position.set(2.3, 1.45, 0);
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.1, 1.95), paint);
      hood.position.set(3.45, 1.0, 0);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 1.8), mats.glassDoor);
      glass.position.set(3.16, 1.85, 0);
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 2.12), rimMat);
      bumper.position.set(3.92, 0.56, 0);
      const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.32), mats.headlight);
      hlL.position.set(3.9, 0.85, -0.68);
      const hlR = hlL.clone(); hlR.position.z = 0.68;
      g.add(trailer, stripe, cab, hood, glass, bumper, hlL, hlR);
      [[-2.4, -1.05], [-2.4, 1.05], [-1.3, -1.05], [-1.3, 1.05], [2.1, -1.02], [2.1, 1.02], [3.4, -1.02], [3.4, 1.02]].forEach(([wx, wz]) => addWheel(wx, wz));
    } else if (v.kind === "van") {
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.65, 2.0), paint);
      body.position.set(0, 1.22, 0);
      const wind = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 1.72), mats.glassDoor);
      wind.position.set(1.92, 1.52, 0);
      const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.32), mats.headlight);
      hlL.position.set(1.94, 0.78, -0.65);
      const hlR = hlL.clone(); hlR.position.z = 0.65;
      g.add(body, wind, hlL, hlR);
      [[-1.2, -0.98], [-1.2, 0.98], [1.2, -0.98], [1.2, 0.98]].forEach(([wx, wz]) => addWheel(wx, wz));
    } else {
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.78, 1.85), paint);
      chassis.position.set(0, 0.74, 0);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.62, 1.58), paint);
      cabin.position.set(-0.15, 1.38, 0);
      const wind = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 1.48), mats.glassDoor);
      wind.position.set(0.66, 1.38, 0); wind.rotation.z = 0.25;
      const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.48, 1.46), mats.glassDoor);
      rearGlass.position.set(-0.96, 1.36, 0); rearGlass.rotation.z = -0.25;
      const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.3), mats.headlight);
      hlL.position.set(1.58, 0.78, -0.62);
      const hlR = hlL.clone(); hlR.position.z = 0.62;
      const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.3), mats.taillight);
      tlL.position.set(-1.58, 0.78, -0.62);
      const tlR = tlL.clone(); tlR.position.z = 0.62;
      g.add(chassis, cabin, wind, rearGlass, hlL, hlR, tlL, tlR);
      if (v.kind === "taxi") {
        const sign = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.62), mats.headlight);
        sign.position.set(-0.1, 1.8, 0);
        g.add(sign);
      }
      [[-1.0, -0.9], [-1.0, 0.9], [1.0, -0.9], [1.0, 0.9]].forEach(([wx, wz]) => addWheel(wx, wz));
    }
    worldGroup.add(g);
    return g;
  }

  // Helper: Builds a realistic smooth sculpted human head (sphere + ears + hair cap + hat mount)
  function makeSculptedHead(radius, faceMat, hairMat, skinMat, hatType = "none") {
    const g = new THREE.Group();
    const skull = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 18), faceMat);
    skull.scale.set(0.95, 1.03, 0.98);
    // Rotate sphere so painted face UVs (u=0.5, +X) face straight forward (-Z)
    skull.rotation.y = Math.PI / 2;
    g.add(skull);

    // Sculpted ears on left & right
    const earGeo = new THREE.SphereGeometry(radius * 0.22, 10, 8);
    const earL = new THREE.Mesh(earGeo, skinMat);
    earL.scale.set(0.45, 0.95, 0.75); earL.position.set(-radius * 0.92, -radius * 0.04, 0);
    const earR = earL.clone(); earR.position.x = radius * 0.92;
    g.add(earL, earR);

    // Smooth sculpted hair cap wrapping crown & back of head (realistic from behind chase cam!)
    if (hairMat) {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.05, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58),
        hairMat
      );
      cap.rotation.x = 0.28; // tilts back to cover back of skull cleanly
      cap.position.set(0, radius * 0.05, radius * 0.04);
      g.add(cap);
    }

    // Optional player-selected 3D hat cleanly fitted to head!
    if (hatType && hatType !== "none") {
      const hg = new THREE.Group();
      hg.position.set(0, radius * 0.92, 0);
      if (hatType === "crown") {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.72, radius * 0.65, radius * 0.36, 12), mats.goldGlow);
        hg.add(band);
      } else if (hatType === "tophat") {
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.05, radius * 1.05, 0.05, 18), mats.shoeDark);
        const top = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.66, radius * 0.68, radius * 0.95, 18), mats.shoeDark);
        top.position.y = radius * 0.48;
        hg.add(brim, top);
      } else if (hatType === "cowboy") {
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.3, radius * 1.35, 0.06, 18), mats.caneWood);
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius * 0.76, radius * 0.55, 16), mats.caneWood);
        crown.position.y = radius * 0.28;
        hg.add(brim, crown);
      } else if (hatType === "horns") {
        const hGeo = new THREE.ConeGeometry(radius * 0.2, radius * 0.7, 12);
        const hL = new THREE.Mesh(hGeo, mats.scarfRed); hL.position.set(-radius * 0.45, radius * 0.2, 0); hL.rotation.z = 0.32;
        const hR = hL.clone(); hR.position.x = radius * 0.45; hR.rotation.z = -0.32;
        hg.add(hL, hR);
      }
      g.add(hg);
    }
    return g;
  }

  // Helper: Realistic articulated capsule limb (pivot at top joint so swinging/crawling looks natural!)
  function makeLimb(rTop, len, mat, endMat = null, endR = null) {
    const pivot = new THREE.Group();
    const seg = new THREE.Mesh(new THREE.CapsuleGeometry(rTop, len, 8, 14), mat);
    seg.position.y = -len * 0.5 - rTop * 0.3;
    pivot.add(seg);
    if (endMat) {
      const tip = new THREE.Mesh(new THREE.SphereGeometry(endR || rTop * 1.05, 12, 10), endMat);
      tip.position.y = -len - rTop * 0.75;
      pivot.add(tip);
    }
    return pivot;
  }

  // Helper: Detailed 3D spoked bicycle wheel (spins cleanly around X axis!)
  function makeBikeWheel(radius = 0.46) {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.065, 12, 24), mats.tire);
    tire.rotation.y = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius - 0.045, 0.025, 8, 24), mats.chrome);
    rim.rotation.y = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.14, 10), mats.bikeMetal);
    hub.rotation.z = Math.PI / 2;
    wg.add(tire, rim, hub);
    const spokeGeo = new THREE.CylinderGeometry(0.01, 0.01, radius * 1.82, 5);
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(spokeGeo, mats.chrome);
      sp.rotation.x = (i * Math.PI) / 6;
      wg.add(sp);
    }
    return wg;
  }

  function buildBabyMesh(swimmer) {
    // REALISTIC SCULPTED ARTICULATED 3D CHARACTERS (Baby -> Kid on Bike -> Elderly Walker -> Marble Tombstone!)
    // Grounded cleanly on y = 0, facing forward (-Z) away from the 3rd-person chase cam — ZERO flat cutouts, ZERO Roblox cubes!
    const root = new THREE.Group();
    const accentMat = pbrMat(swimmer.color || "#0ea5e9", 0.55, 0.12);

    // Soft realistic radial ground contact shadow + subtle player ring
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), mats.contactShadow);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    root.add(sh);

    const colorRing = new THREE.Mesh(
      new THREE.RingGeometry(0.76, 0.9, 28),
      new THREE.MeshBasicMaterial({ color: swimmer.color || "#5ef2ff", side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    colorRing.rotation.x = -Math.PI / 2;
    colorRing.position.y = 0.03;
    root.add(colorRing);

    // ==================== FORM 1: REALISTIC 3D CRAWLING BABY (Stages 3 & 4) ====================
    const babyGrp = new THREE.Group();
    // Organic rounded baby torso (CapsuleGeometry tilted smoothly forward toward head at -Z!)
    const bTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.52, 12, 20), mats.skin);
    bTorso.rotation.x = -Math.PI * 0.44;
    bTorso.position.set(0, 0.56, 0.02);
    babyGrp.add(bTorso);

    // Soft sculpted white diaper wrapping lower torso + player-colored diaper trim
    const diaper = new THREE.Mesh(new THREE.SphereGeometry(0.355, 20, 16), mats.diaper);
    diaper.scale.set(1.02, 0.92, 1.15);
    diaper.position.set(0, 0.52, 0.28);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.045, 10, 22), accentMat);
    belt.position.set(0, 0.56, 0.12);
    babyGrp.add(diaper, belt);

    // Realistic rounded baby head looking forward down the corridor (-Z)
    const bHead = makeSculptedHead(0.36, mats.babyFace, mats.hairDark, mats.skin, swimmer.hat);
    bHead.position.set(0, 0.88, -0.46);
    bHead.rotation.x = -0.18; // slightly looking up ahead!
    babyGrp.add(bHead);

    // Subtle tear drops on cheeks when crying in hospital
    const tearGeo = new THREE.SphereGeometry(0.045, 8, 8);
    const tearL = new THREE.Mesh(tearGeo, mats.tearCyan); tearL.scale.set(0.7, 1.4, 0.7); tearL.position.set(-0.24, 0.82, -0.68);
    const tearR = tearL.clone(); tearR.position.x = 0.24;
    babyGrp.add(tearL, tearR);

    // Articulated chubby crawling Arms (shoulder -> arm -> hand touching floor y = 0!)
    const bArmL = makeLimb(0.105, 0.34, mats.skin, mats.skin, 0.11);
    bArmL.position.set(-0.31, 0.62, -0.26);
    const bArmR = makeLimb(0.105, 0.34, mats.skin, mats.skin, 0.11);
    bArmR.position.set(0.31, 0.62, -0.26);

    // Articulated bent crawling Legs (hip -> thigh -> knee + foot kicking behind!)
    const makeBabyLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.28, 0.48, 0.34);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.24, 8, 12), mats.skin);
      thigh.position.set(0, -0.18, 0.04);
      thigh.rotation.x = 0.22;
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.24, 8, 12), mats.skin);
      shin.position.set(0, -0.34, 0.22);
      shin.rotation.x = 1.25;
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), mats.skin);
      foot.scale.set(0.9, 0.75, 1.35);
      foot.position.set(0, -0.38, 0.42);
      hip.add(thigh, shin, foot);
      return hip;
    };
    const bLegL = makeBabyLeg(-1);
    const bLegR = makeBabyLeg(1);
    babyGrp.add(bArmL, bArmR, bLegL, bLegR);
    root.add(babyGrp);

    // ==================== FORM 2: REALISTIC 3D KID ON A RACING BICYCLE (Stage 5) ====================
    const bikeGrp = new THREE.Group();
    bikeGrp.visible = false;

    const wheelFront = makeBikeWheel(0.46);
    wheelFront.position.set(0, 0.46, -0.82);
    const wheelBack = makeBikeWheel(0.46);
    wheelBack.position.set(0, 0.46, 0.78);
    bikeGrp.add(wheelFront, wheelBack);

    // Tubular metallic diamond bicycle frame
    const frameTube = (p1, p2, r = 0.036, mat = mats.bikeFrame) => {
      const a = new THREE.Vector3(...p1), b = new THREE.Vector3(...p2);
      const len = a.distanceTo(b);
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
      cyl.position.copy(a).add(b).multiplyScalar(0.5);
      cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      return cyl;
    };
    bikeGrp.add(
      frameTube([0, 0.46, 0.78], [0, 0.48, 0.08], 0.028, mats.bikeFrame),   // chainstay
      frameTube([0, 0.46, 0.78], [0, 1.06, 0.24], 0.028, mats.bikeFrame),   // seatstay
      frameTube([0, 0.48, 0.08], [0, 1.12, 0.26], 0.038, mats.bikeFrame),   // seat tube
      frameTube([0, 0.48, 0.08], [0, 1.08, -0.58], 0.04, mats.bikeFrame),   // down tube
      frameTube([0, 1.06, 0.24], [0, 1.12, -0.56], 0.036, mats.bikeFrame),  // top tube
      frameTube([0, 0.46, -0.82], [0, 1.26, -0.52], 0.036, mats.bikeMetal), // front fork + stem
      frameTube([-0.44, 1.28, -0.5], [0.44, 1.28, -0.5], 0.028, mats.chrome) // handlebars
    );
    // Rubber grips, saddle, front headlight, glowing rear taillight
    const gripGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.16, 10);
    gripGeo.rotateZ(Math.PI / 2);
    const gripL = new THREE.Mesh(gripGeo, mats.tire); gripL.position.set(-0.42, 1.28, -0.5);
    const gripR = gripL.clone(); gripR.position.x = 0.42;
    const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 8, 12), mats.tire);
    saddle.rotation.x = Math.PI / 2; saddle.scale.set(1.1, 1, 0.55); saddle.position.set(0, 1.18, 0.28);
    const tailL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), mats.taillight);
    tailL.position.set(0, 1.12, 0.45);
    const headL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mats.headlight);
    headL.position.set(0, 1.22, -0.62);
    bikeGrp.add(gripL, gripR, saddle, tailL, headL);

    // Sculpted 3D Kid Rider leaning aerodynamically over the bike!
    const rider = new THREE.Group();
    const kTorso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.46, 10, 18), mats.jacketOrange);
    kTorso.position.set(0, 1.56, 0.08);
    kTorso.rotation.x = -0.38;
    const backpack = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.26, 8, 14), accentMat);
    backpack.scale.set(1.05, 1, 0.65);
    backpack.position.set(0, 1.62, 0.34);
    backpack.rotation.x = -0.38;
    const kHead = makeSculptedHead(0.24, mats.docFace, mats.hairDark, mats.skin, "none");
    kHead.position.set(0, 2.02, -0.14);
    // Sculpted vented aerodynamic bicycle helmet!
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.275, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      accentMat
    );
    helmet.position.set(0, 0.04, 0);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.27, 0.05, 14, 1, false, -0.6, 1.2), mats.shoeDark);
    visor.position.set(0, 0.08, -0.18);
    kHead.add(helmet, visor);

    // Arms reaching cleanly from shoulders to handlebar grips
    const kArmL = frameTube([-0.24, 1.72, -0.02], [-0.41, 1.28, -0.5], 0.072, mats.jacketOrange);
    const kArmR = frameTube([0.24, 1.72, -0.02], [0.41, 1.28, -0.5], 0.072, mats.jacketOrange);
    const kHandL = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mats.skin); kHandL.position.set(-0.41, 1.28, -0.5);
    const kHandR = kHandL.clone(); kHandR.position.x = 0.41;

    // Articulated pedaling legs!
    const kLegL = makeLimb(0.095, 0.52, mats.denim, mats.sneakerWhite, 0.11);
    kLegL.position.set(-0.19, 1.22, 0.18);
    const kLegR = makeLimb(0.095, 0.52, mats.denim, mats.sneakerWhite, 0.11);
    kLegR.position.set(0.19, 1.22, 0.18);

    rider.add(kTorso, backpack, kHead, kArmL, kArmR, kHandL, kHandR, kLegL, kLegR);
    bikeGrp.add(rider);
    root.add(bikeGrp);

    // ==================== FORM 3: REALISTIC 3D ELDERLY WALKER WITH CANE (Stage 6) ====================
    const elderGrp = new THREE.Group();
    elderGrp.visible = false;

    // Slightly stooped tailored cardigan torso (LatheGeometry silhouette — zero cubes!)
    const eTorsoPts = [
      new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.27, 0.05),
      new THREE.Vector2(0.31, 0.35), new THREE.Vector2(0.29, 0.72),
      new THREE.Vector2(0.16, 0.88), new THREE.Vector2(0.0, 0.90)
    ];
    const eTorso = new THREE.Mesh(new THREE.LatheGeometry(eTorsoPts, 20), mats.cardigan);
    eTorso.position.set(0, 0.96, 0.04);
    eTorso.rotation.x = -0.18; // authentic gentle stooped posture!
    const eScarf = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.065, 10, 20), mats.scarfRed);
    eScarf.rotation.x = Math.PI / 2 - 0.15;
    eScarf.position.set(0, 1.78, -0.05);
    const eScarfTail = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.38, 6, 10), mats.scarfRed);
    eScarfTail.position.set(0.14, 1.56, 0.24);
    eScarfTail.rotation.x = 0.28;
    const eHead = makeSculptedHead(0.26, mats.elderFace, mats.hairSilver, mats.skinElder, swimmer.hat);
    eHead.position.set(0, 2.04, -0.14);

    // Articulated walking legs grounded at y = 0!
    const eLegL = makeLimb(0.105, 0.74, mats.trousers, mats.shoeDark, 0.12);
    eLegL.position.set(-0.15, 0.98, 0.04);
    const eLegR = makeLimb(0.105, 0.74, mats.trousers, mats.shoeDark, 0.12);
    eLegR.position.set(0.15, 0.98, 0.04);

    // Articulated arms — Right arm carries curved wooden walking cane touching the ground!
    const eArmL = makeLimb(0.085, 0.56, mats.cardigan, mats.skinElder, 0.08);
    eArmL.position.set(-0.32, 1.72, -0.02);
    const eArmR = makeLimb(0.085, 0.52, mats.cardigan, mats.skinElder, 0.08);
    eArmR.position.set(0.32, 1.72, -0.02);
    eArmR.rotation.x = 0.42;
    const cane = new THREE.Group();
    const caneShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 1.15, 10), mats.caneWood);
    caneShaft.position.set(0, -0.58, 0);
    const caneHook = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.026, 8, 14, Math.PI), mats.caneWood);
    caneHook.rotation.y = Math.PI / 2;
    cane.add(caneShaft, caneHook);
    cane.position.set(0.02, -0.58, -0.08);
    cane.rotation.x = -0.42;
    eArmR.add(cane);

    elderGrp.add(eTorso, eScarf, eScarfTail, eHead, eLegL, eLegR, eArmL, eArmR);
    root.add(elderGrp);

    // ==================== FORM 4: REALISTIC MARBLE TOMBSTONE + GOLDEN HALO (Age 100 Finale) ====================
    const ripGrp = new THREE.Group();
    ripGrp.visible = false;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.26, 0.78), mats.granite);
    plinth.position.y = 0.13;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.38, 0.36), mats.marble);
    slab.position.y = 0.95;
    const archTop = new THREE.Mesh(new THREE.CylinderGeometry(0.61, 0.61, 0.36, 22), mats.marble);
    archTop.rotation.x = Math.PI / 2;
    archTop.position.y = 1.64;
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.42), mats.ripPlaque);
    plaque.position.set(0, 1.25, 0.19);
    const plaqueBack = plaque.clone();
    plaqueBack.rotation.y = Math.PI;
    plaqueBack.position.z = -0.19;
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.055, 12, 28), mats.goldGlow);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 2.65;
    ripGrp.add(plinth, slab, archTop, plaque, plaqueBack, halo);
    root.add(ripGrp);

    // Subtle speed boost aura ring around character when boosting!
    const boostAura = new THREE.Mesh(
      new THREE.TorusGeometry(1.02, 0.06, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 })
    );
    boostAura.rotation.x = Math.PI / 2;
    boostAura.position.set(0, 0.25, 0);
    boostAura.visible = false;
    root.add(boostAura);

    // Translucent shield dome
    const shield = new THREE.Mesh(
      new THREE.SphereGeometry(1.38, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0x38ef7d, transparent: true, opacity: 0.18, wireframe: true })
    );
    shield.position.set(0, 1.05, 0);
    shield.visible = false;
    root.add(shield);

    // Floating nameplate
    const label = makeNameSprite(swimmer.label, swimmer.color);
    label.position.set(0, 2.75, 0);
    root.add(label);

    // Floating crying badge shown while escaping the 3D hospital!
    const cryBadge = makeNameSprite("😭 WAAAH!!", "#38bdf8");
    cryBadge.position.set(0, 2.18, 0);
    cryBadge.scale.set(1.85, 0.46, 1);
    cryBadge.visible = false;
    root.add(cryBadge);

    worldGroup.add(root);
    return {
      root, babyGrp, bikeGrp, elderGrp, ripGrp, activeForm: "baby",
      bHead, bArmL, bArmR, bLegL, bLegR, tearL, tearR,
      wheelFront, wheelBack, kLegL, kLegR,
      eArmL, eArmR, eLegL, eLegR, eScarfTail, halo,
      boostAura, shield, label, cryBadge
    };
  }

  function buildDoctorMesh(isNurse, isBoss = false) {
    // REALISTIC SCULPTED ARTICULATED 3D HOSPITAL DOCTOR / NURSE / HEAD NURSE BOSS!
    const g = new THREE.Group();
    const scale = isBoss ? 1.48 : 1.05;

    const sh = new THREE.Mesh(new THREE.PlaneGeometry(2.1 * scale, 2.1 * scale), mats.contactShadow);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    g.add(sh);

    const body = new THREE.Group();
    body.scale.setScalar(scale);

    // Flared tailored white lab coat (or pink/teal scrubs for Nurse/Boss) using smooth LatheGeometry!
    const coatMat = isBoss ? mats.nursePink : (isNurse ? mats.scrubs : mats.coat);
    const pantsMat = isBoss ? mats.coat : mats.scrubs;
    const coatPts = [
      new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.42, 0.04),
      new THREE.Vector2(0.35, 0.55), new THREE.Vector2(0.33, 1.05),
      new THREE.Vector2(0.18, 1.24), new THREE.Vector2(0.0, 1.26)
    ];
    const coat = new THREE.Mesh(new THREE.LatheGeometry(coatPts, 20), coatMat);
    coat.position.y = 0.78;
    body.add(coat);

    // Realistic curved stethoscope around neck!
    const steth = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 18), mats.shoeDark);
    steth.rotation.x = Math.PI / 2 - 0.18;
    steth.position.set(0, 1.98, 0.02);
    body.add(steth);

    // Smooth sculpted human head + glasses / nurse cap!
    const head = makeSculptedHead(0.28, mats.docFace, isNurse ? mats.hairBrown : mats.hairDark, mats.skin, "none");
    head.position.set(0, 2.26, 0);
    if (isNurse || isBoss) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.12), mats.coat);
      cap.position.set(0, 0.28, -0.02);
      const redCross = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.14), mats.scarfRed);
      const redCross2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.14), mats.scarfRed);
      cap.add(redCross, redCross2);
      head.add(cap);
    }
    body.add(head);

    // Articulated striding legs & reaching arms grounded cleanly at y = 0!
    const legL = makeLimb(0.11, 0.72, pantsMat, mats.sneakerWhite, 0.12);
    legL.position.set(-0.17, 0.94, 0);
    const legR = makeLimb(0.11, 0.72, pantsMat, mats.sneakerWhite, 0.12);
    legR.position.set(0.17, 0.94, 0);

    const armL = makeLimb(0.09, 0.62, coatMat, mats.skin, 0.085);
    armL.position.set(-0.38, 1.88, 0);
    const armR = makeLimb(0.09, 0.62, coatMat, mats.skin, 0.085);
    armR.position.set(0.38, 1.88, 0);

    body.add(legL, legR, armL, armR);
    g.add(body);

    const alert = makeNameSprite(isBoss ? "🚨 HEAD NURSE BOSS!" : (isNurse ? "👩‍⚕️ NURSE" : "👨‍⚕️ DOCTOR"), "#ef4444");
    alert.position.set(0, 2.85 * scale + 0.35, 0);
    alert.scale.set(isBoss ? 2.8 : 2.0, isBoss ? 0.68 : 0.5, 1);
    g.add(alert);

    worldGroup.add(g);
    return { g, body, armL, armR, legL, legR, scale };
  }

  function buildStretcherMesh() {
    const g = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 1.2), mats.chrome);
    frame.position.y = 0.85;
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.26, 1.08), mats.diaper);
    mattress.position.y = 1.06;
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.72), mats.scrubs);
    pillow.position.set(-0.7, 1.24, 0);
    g.add(frame, mattress, pillow);
    // 4 wheels/legs
    [[-0.9, -0.45], [0.9, -0.45], [-0.9, 0.45], [0.9, 0.45]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.85, 8), mats.chrome);
      leg.position.set(lx, 0.42, lz);
      g.add(leg);
    });
    // IV drip pole
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.3, 6), mats.chrome);
    pole.position.set(0.95, 1.85, -0.45);
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.36, 0.12), mats.glassDoor);
    bag.position.set(0.95, 2.75, -0.45);
    g.add(pole, bag);
    worldGroup.add(g);
    return g;
  }

  function buildTrackScene(track, swimmers, H) {
    if (!initialized) return;
    trackRef = track;
    logicalH = H;
    clearWorld();

    const hospLen = Math.max(36, (track.exitX - track.hospitalX) * SCALE_Z);
    const total3DLen = Math.max(hospLen + 40, (track.finishX - track.hospitalX) * SCALE_Z);
    const exitZ = -hospLen;
    const finishZ = -total3DLen;

    // 1. Hospital Corridor Floor, Walls, Ceiling (0 -> exitZ)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(WALL_X * 2, hospLen + 10), mats.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, -hospLen / 2 + 4);
    worldGroup.add(floor);

    const wallGeo = new THREE.PlaneGeometry(hospLen + 10, CEIL_Y);
    const leftWall = new THREE.Mesh(wallGeo, mats.wall);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-WALL_X, CEIL_Y / 2, -hospLen / 2 + 4);
    const rightWall = new THREE.Mesh(wallGeo, mats.wall);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(WALL_X, CEIL_Y / 2, -hospLen / 2 + 4);
    worldGroup.add(leftWall, rightWall);

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(WALL_X * 2, hospLen + 10), mats.ceil);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, CEIL_Y, -hospLen / 2 + 4);
    worldGroup.add(ceil);

    // 1b. MATERNITY DELIVERY ROOM START SCENE (z = +2.4, right where your baby bursts out!)
    const delivGrp = new THREE.Group();
    delivGrp.position.set(0, 0, 2.4);
    // Steel delivery bed + crisp mattress + privacy maternity blanket
    const bedBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 4.4), mats.chrome);
    bedBase.position.y = 0.45;
    const bedMat = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.35, 4.2), mats.diaper);
    bedMat.position.y = 1.05;
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.52, 2.6), mats.scrubs);
    blanket.position.set(0, 1.38, -0.55);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.32, 0.85), mats.diaper);
    pillow.position.set(0, 1.38, 1.45);
    // Cartoon Mom head & hair resting on the delivery bed pillow
    const momHead = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), mats.skin);
    momHead.position.set(0, 1.82, 1.38);
    const momHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.49, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.65),
      new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.8 })
    );
    momHair.position.set(0, 1.88, 1.46);
    const momBubble = makeNameSprite("🗣️ AAAAAHHH!!", "#f43f5e");
    momBubble.position.set(0, 2.95, 1.2);
    momBubble.scale.set(2.9, 0.72, 1);
    // Delivery Room Doctor standing right beside the bed yelling to catch the runaway baby!
    const docStand = buildDoctorMesh(false, false).g;
    docStand.position.set(2.8, 0, -1.2);
    docStand.rotation.y = -0.6;
    const dBubble = makeNameSprite("👨‍⚕️ CATCH IT!!", "#f59e0b");
    dBubble.position.set(0, 3.65, 0); dBubble.scale.set(2.4, 0.6, 1);
    docStand.add(dBubble);
    // Overhead round hospital delivery room lamp
    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.1, 8), mats.chrome);
    lampStem.position.set(0, CEIL_Y - 1.05, 0);
    const lampHead = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.28, 14), mats.lightStrip);
    lampHead.position.set(0, CEIL_Y - 2.1, 0);
    delivGrp.add(bedBase, bedMat, blanket, pillow, momHead, momHair, momBubble, docStand, lampStem, lampHead);
    worldGroup.add(delivGrp);

    // 2. Repeating Fluorescent Ceiling Lights, Ward Doors, Red Crosses, ECG Monitors & EXIT Signs
    const lightGeo = new THREE.BoxGeometry(4.4, 0.12, 1.4);
    const doorGeo = new THREE.BoxGeometry(0.18, 4.3, 2.4);
    const signGeo = new THREE.PlaneGeometry(2.6, 0.95);
    const ecgGeo = new THREE.PlaneGeometry(2.2, 1.15);
    const crossGeo = new THREE.PlaneGeometry(1.5, 1.5);
    const memeGeo = new THREE.PlaneGeometry(4.4, 3.6);
    const memeFrameGeo = new THREE.BoxGeometry(0.14, 3.85, 4.65);

    for (let z = -4; z > exitZ + 6; z -= 14) {
      const fl = new THREE.Mesh(lightGeo, mats.lightStrip);
      fl.position.set(0, CEIL_Y - 0.08, z);
      worldGroup.add(fl);

      const dL = new THREE.Mesh(doorGeo, mats.doorWood);
      dL.position.set(-WALL_X + 0.1, 2.15, z - 2);
      const dR = new THREE.Mesh(doorGeo, mats.doorWood);
      dR.position.set(WALL_X - 0.1, 2.15, z - 6);
      worldGroup.add(dL, dR);

      // Giant Framed Custom Meme Posters decorating BOTH Left & Right Hospital Corridor Walls!
      const frameL = new THREE.Mesh(memeFrameGeo, mats.doorFrame);
      frameL.position.set(-WALL_X + 0.08, 3.45, z - 8.5);
      const posterL = new THREE.Mesh(memeGeo, mats.memePoster);
      posterL.rotation.y = Math.PI / 2;
      posterL.position.set(-WALL_X + 0.18, 3.45, z - 8.5);

      const frameR = new THREE.Mesh(memeFrameGeo, mats.doorFrame);
      frameR.position.set(WALL_X - 0.08, 3.45, z - 11.5);
      const posterR = new THREE.Mesh(memeGeo, mats.memePoster);
      posterR.rotation.y = -Math.PI / 2;
      posterR.position.set(WALL_X - 0.18, 3.45, z - 11.5);
      worldGroup.add(frameL, posterL, frameR, posterR);

      if (Math.abs(Math.round(z)) % 28 < 14) {
        const ex = new THREE.Mesh(signGeo, mats.exitSign);
        ex.position.set(0, CEIL_Y - 0.85, z);
        worldGroup.add(ex);
      }

      const cr = new THREE.Mesh(crossGeo, mats.cross);
      cr.rotation.y = Math.PI / 2;
      cr.position.set(-WALL_X + 0.12, 4.9, z - 2);
      const mon = new THREE.Mesh(ecgGeo, mats.ecg);
      mon.rotation.y = -Math.PI / 2;
      mon.position.set(WALL_X - 0.12, 4.1, z - 1);
      worldGroup.add(cr, mon);

      const ws = new THREE.Mesh(signGeo, Math.abs(z) % 28 < 14 ? mats.wardSign : mats.nurserySign);
      ws.rotation.y = Math.PI / 2;
      ws.position.set(-WALL_X + 0.15, 5.8, z - 2);
      worldGroup.add(ws);
    }

    // 3. GIANT GLASS HOSPITAL EXIT DOORS AT exitZ!
    const headerBar = new THREE.Mesh(new THREE.BoxGeometry(WALL_X * 2, 1.7, 0.8), mats.doorFrame);
    headerBar.position.set(0, CEIL_Y - 0.85, exitZ);
    worldGroup.add(headerBar);

    const bigExit = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.35), mats.exitSign);
    bigExit.position.set(0, CEIL_Y - 0.85, exitZ + 0.45);
    worldGroup.add(bigExit);

    exitDoorL = new THREE.Mesh(new THREE.BoxGeometry(4.4, 5.5, 0.2), mats.glassDoor);
    exitDoorL.position.set(-2.25, 2.75, exitZ);
    exitDoorR = new THREE.Mesh(new THREE.BoxGeometry(4.4, 5.5, 0.2), mats.glassDoor);
    exitDoorR.position.set(2.25, 2.75, exitZ);
    worldGroup.add(exitDoorL, exitDoorR);

    // Hospital Exterior Sidewalk & Parked Ambulance on the right shoulder
    const sidewalkOut = new THREE.Mesh(new THREE.PlaneGeometry(90, 9), mats.sidewalk);
    sidewalkOut.rotation.x = -Math.PI / 2;
    sidewalkOut.position.set(0, 0.01, exitZ - 4.5);
    worldGroup.add(sidewalkOut);

    // Yellow "LOOK LEFT!" Road Warning Sign right outside the hospital!
    const warnPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 8), mats.chrome);
    warnPost.position.set(-7.5, 1.6, exitZ - 6.8);
    const warnSign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.15), mats.roadSign);
    warnSign.position.set(-7.5, 3.2, exitZ - 6.68);
    worldGroup.add(warnPost, warnSign);

    // Parked 3D Ambulance on the hospital driveway shoulder!
    const amb = new THREE.Group();
    amb.position.set(11.5, 0, exitZ - 4.2);
    amb.rotation.y = -0.25;
    const ambBody = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.6, 2.6), mats.diaper);
    ambBody.position.y = 1.75;
    const ambStripe = new THREE.Mesh(new THREE.BoxGeometry(5.86, 0.42, 2.66), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    ambStripe.position.y = 1.4;
    const ambCab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.9, 2.45), mats.diaper);
    ambCab.position.set(-3.4, 1.38, 0);
    const ambWind = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 2.1), mats.glassDoor);
    ambWind.position.set(-4.26, 1.8, 0);
    sirenRed = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.72), new THREE.MeshBasicMaterial({ color: 0xff2244 }));
    sirenRed.position.set(-3.1, 2.48, -0.5);
    sirenBlue = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.72), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    sirenBlue.position.set(-3.1, 2.48, 0.5);
    amb.add(ambBody, ambStripe, ambCab, ambWind, sirenRed, sirenBlue);
    worldGroup.add(amb);

    // 4. STAGE 4: LENGTHY 3D CROSS-TRAFFIC HIGHWAY (exitZ - 9 -> bikeZ + 3)!
    const bikeZ = to3DZ(track.bikeX);
    const roadLen = Math.max(20, (track.bikeX - track.exitX) * SCALE_Z - 10);
    const roadMidZ = exitZ - 8.5 - roadLen / 2;
    const highway = new THREE.Mesh(new THREE.PlaneGeometry(92, roadLen + 2), mats.road);
    highway.rotation.x = -Math.PI / 2;
    highway.position.set(0, 0, roadMidZ);
    worldGroup.add(highway);

    // Playable Crosswalk Yellow Side Curbs guiding babies straight across the cross-traffic highway!
    const curbL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, roadLen + 2), mats.curbYellow);
    curbL.position.set(-WALL_X + 0.5, 0.09, roadMidZ);
    const curbR = curbL.clone();
    curbR.position.x = WALL_X - 0.5;
    worldGroup.add(curbL, curbR);

    // Safe Green/Concrete Center Median Island halfway across Stage 4!
    if (track.medianX) {
      const medZ = to3DZ(track.medianX);
      const med = new THREE.Mesh(new THREE.BoxGeometry(92, 0.22, 6.2), mats.sidewalk);
      med.position.set(0, 0.11, medZ);
      const medGrass = new THREE.Mesh(new THREE.BoxGeometry(90, 0.26, 3.6), mats.grass);
      medGrass.position.set(0, 0.13, medZ);
      worldGroup.add(med, medGrass);
    }

    // Stage 4 White Dashed Lane Dividers + Cross-Traffic Cars & Trucks (LEFT -> RIGHT)!
    function addMemeBillboard(bx, bz, faceDir) {
      const bb = new THREE.Group();
      bb.position.set(bx, 0, bz);
      bb.rotation.y = faceDir; // Angled nicely toward oncoming camera!
      const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 5.2, 8), mats.chrome);
      postL.position.set(-2.4, 2.6, 0);
      const postR = postL.clone(); postR.position.x = 2.4;
      const boardBack = new THREE.Mesh(new THREE.BoxGeometry(7.6, 5.4, 0.35), mats.doorFrame);
      boardBack.position.set(0, 6.4, 0);
      const boardFace = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.0), mats.memePoster);
      boardFace.position.set(0, 6.4, 0.2);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.22, 0.7), mats.lightStrip);
      topBar.position.set(0, 9.2, 0.2);
      bb.add(postL, postR, boardBack, boardFace, topBar);
      worldGroup.add(bb);
    }

    // Giant Meme Billboards towering along BOTH sides of the Stage 4 Cross-Traffic Highway!
    for (let z = exitZ - 16; z > bikeZ + 10; z -= 26) {
      addMemeBillboard(-WALL_X - 5.2, z, 0.38);
      addMemeBillboard(WALL_X + 5.2, z - 12, -0.38);
    }

    if (track.roadLanes) {
      const dashGeo = new THREE.PlaneGeometry(2.6, 0.24);
      for (const lane of track.roadLanes) {
        const lz = to3DZ(lane.x);
        for (let dx = -34; dx <= 34; dx += 6.2) {
          const d = new THREE.Mesh(dashGeo, mats.dashWhite);
          d.rotation.x = -Math.PI / 2;
          d.position.set(dx, 0.03, lz + 4.4);
          worldGroup.add(d);
        }
        for (const v of lane.vehicles) {
          const vm = buildVehicleMesh(v);
          vm.position.set(0, 0, lz);
          vehicleMeshes.push({ lane, v, mesh: vm });
        }
      }
    }

    // 5. STAGE 5 TRANSITION ARCHWAY AT bikeZ ("GROW UP! GRAB YOUR BIKE!")
    const pillarGeo = new THREE.BoxGeometry(0.9, 6.8, 0.9);
    const bikeArchMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.45, roughness: 0.3 });
    const bpL = new THREE.Mesh(pillarGeo, bikeArchMat); bpL.position.set(-8.2, 3.4, bikeZ);
    const bpR = new THREE.Mesh(pillarGeo, bikeArchMat); bpR.position.set(8.2, 3.4, bikeZ);
    const bArchTop = new THREE.Mesh(new THREE.BoxGeometry(17.4, 1.4, 0.9), bikeArchMat);
    bArchTop.position.set(0, 6.7, bikeZ);
    const bBanner = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 1.5), mats.bikeSign);
    bBanner.position.set(0, 6.7, bikeZ + 0.52);
    const bikePad = new THREE.Mesh(new THREE.PlaneGeometry(92, 8), mats.sidewalk);
    bikePad.rotation.x = -Math.PI / 2; bikePad.position.set(0, 0.03, bikeZ);
    worldGroup.add(bpL, bpR, bArchTop, bBanner, bikePad);

    // 6. STAGE 5: 4-LANE FORWARD CITY HIGHWAY (bikeZ -> elderZ)!
    const elderZ = to3DZ(track.elderX || track.finishX);
    const bikeRoadLen = Math.max(40, ((track.elderX || track.finishX) - track.bikeX) * SCALE_Z);
    const bikeMidZ = bikeZ - bikeRoadLen / 2;
    const cityRoad = new THREE.Mesh(new THREE.PlaneGeometry(WALL_X * 2, bikeRoadLen + 6), mats.road);
    cityRoad.rotation.x = -Math.PI / 2;
    cityRoad.position.set(0, 0, bikeMidZ);
    worldGroup.add(cityRoad);

    // Sidewalks & green strips on both sides of the 4-lane forward city highway
    const swGeo = new THREE.PlaneGeometry(26, bikeRoadLen + 6);
    const swL = new THREE.Mesh(swGeo, mats.sidewalk);
    swL.rotation.x = -Math.PI / 2; swL.position.set(-WALL_X - 13, 0.04, bikeMidZ);
    const swR = new THREE.Mesh(swGeo, mats.sidewalk);
    swR.rotation.x = -Math.PI / 2; swR.position.set(WALL_X + 13, 0.04, bikeMidZ);
    worldGroup.add(swL, swR);

    // 3 Vertical White Dashed Lane Dividers splitting the highway into 4 Forward Lanes!
    const vDashGeo = new THREE.PlaneGeometry(0.24, 3.2);
    const laneDivXs = [-4.4, 0, 4.4];
    for (let z = bikeZ - 6; z > elderZ + 4; z -= 7.5) {
      for (const lx of laneDivXs) {
        const vd = new THREE.Mesh(vDashGeo, mats.dashWhite);
        vd.rotation.x = -Math.PI / 2;
        vd.position.set(lx, 0.04, z);
        worldGroup.add(vd);
      }
    }

    // Colorful Low-Poly City Buildings & Roadside Trees lining the Bike Highway!
    const bColors = [0x64748b, 0x475569, 0x3b82f6, 0x0d9488, 0xd97706, 0x7c3aed];
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a });
    const autumnLeafMat = new THREE.MeshStandardMaterial({ color: 0xf97316 });
    let bi = 0;
    for (let z = bikeZ - 12; z > elderZ + 8; z -= 18) {
      const hL = 9 + (bi % 4) * 4.5;
      const hR = 11 + ((bi + 2) % 4) * 4.2;
      const bL = new THREE.Mesh(
        new THREE.BoxGeometry(8, hL, 11),
        new THREE.MeshStandardMaterial({ color: bColors[bi % bColors.length], roughness: 0.7 })
      );
      bL.position.set(-WALL_X - 7.5, hL / 2, z);
      const bR = new THREE.Mesh(
        new THREE.BoxGeometry(8, hR, 11),
        new THREE.MeshStandardMaterial({ color: bColors[(bi + 3) % bColors.length], roughness: 0.7 })
      );
      bR.position.set(WALL_X + 7.5, hR / 2, z);
      // Trees on sidewalk curb
      const trL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.8, 6), trunkMat);
      trL.position.set(-WALL_X - 1.8, 0.9, z + 5);
      const lfL = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.8, 7), leafMat);
      lfL.position.set(-WALL_X - 1.8, 2.9, z + 5);
      const trR = trL.clone(); trR.position.x = WALL_X + 1.8;
      const lfR = lfL.clone(); lfR.position.x = WALL_X + 1.8;
      worldGroup.add(bL, bR, trL, lfL, trR, lfR);
      // Giant Glowing Meme Highway Billboards along Stage 5 Bike Traffic Road!
      if (bi % 2 === 0) addMemeBillboard(-WALL_X - 3.6, z - 8, 0.34);
      else addMemeBillboard(WALL_X + 3.6, z - 8, -0.34);
      bi++;
    }

    // Build all Stage 5 Forward-Moving Cars, Taxis, Vans & Semi-Trucks (facing -Z forward!)
    if (track.bikeTraffic) {
      for (const tv of track.bikeTraffic) {
        const vm = buildVehicleMesh(tv);
        vm.rotation.y = Math.PI / 2; // Point vehicle nose straight FORWARD down -Z!
        vm.position.set(to3DX(tv.y), 0, to3DZ(tv.baseX));
        bikeTrafficMeshes.push({ tv, mesh: vm });
      }
    }

    // 7. STAGE 6: GOLDEN YEARS SUNSET PARK (elderZ -> finishZ) -> PEACEFUL PEARLY GATES AT AGE 100!
    const elderArchMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.4, roughness: 0.35 });
    const epL = new THREE.Mesh(pillarGeo, elderArchMat); epL.position.set(-8.2, 3.4, elderZ);
    const epR = new THREE.Mesh(pillarGeo, elderArchMat); epR.position.set(8.2, 3.4, elderZ);
    const eArchTop = new THREE.Mesh(new THREE.BoxGeometry(17.4, 1.4, 0.9), elderArchMat);
    eArchTop.position.set(0, 6.7, elderZ);
    const eBanner = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 1.5), mats.elderSign);
    eBanner.position.set(0, 6.7, elderZ + 0.52);
    worldGroup.add(epL, epR, eArchTop, eBanner);

    const elderLen = Math.max(24, (track.finishX - (track.elderX || track.bikeX)) * SCALE_Z);
    const elderMidZ = elderZ - elderLen / 2;
    const parkGrass = new THREE.Mesh(new THREE.PlaneGeometry(110, elderLen + 50), mats.grass);
    parkGrass.rotation.x = -Math.PI / 2; parkGrass.position.set(0, 0.01, elderMidZ - 18);
    const parkLane = new THREE.Mesh(new THREE.PlaneGeometry(WALL_X * 2, elderLen + 6), mats.parkPath);
    parkLane.rotation.x = -Math.PI / 2; parkLane.position.set(0, 0.03, elderMidZ);
    worldGroup.add(parkGrass, parkLane);

    // Golden autumn trees lining Sunset Park
    for (let z = elderZ - 8; z > finishZ + 4; z -= 14) {
      const trL = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 2.2, 7), trunkMat);
      trL.position.set(-WALL_X - 2.6, 1.1, z);
      const lfL = new THREE.Mesh(new THREE.ConeGeometry(1.7, 3.5, 8), autumnLeafMat);
      lfL.position.set(-WALL_X - 2.6, 3.4, z);
      const trR = trL.clone(); trR.position.x = WALL_X + 2.6;
      const lfR = lfL.clone(); lfR.position.x = WALL_X + 2.6;
      worldGroup.add(trL, lfL, trR, lfR);
    }

    // 3D Wooden Park Benches in Sunset Park (obstacles for Stage 6!)
    if (track.benches) {
      for (const b of track.benches) {
        const bg = new THREE.Group();
        bg.position.set(to3DX(b.y), 0, to3DZ(b.x));
        const seat = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 0.9), mats.woodBench); seat.position.y = 0.65;
        const back = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.72, 0.16), mats.woodBench); back.position.set(0, 1.05, -0.38);
        const legL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.65, 0.8), mats.chrome); legL.position.set(-0.95, 0.32, 0);
        const legR = legL.clone(); legR.position.x = 0.95;
        bg.add(seat, back, legL, legR);
        worldGroup.add(bg);
      }
    }

    // PEARLY GOLDEN GATES & FLUFFY HEAVENLY CLOUDS AT finishZ (AGE 100 PEACEFUL END!)
    const pMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, metalness: 0.6, roughness: 0.2 });
    const pL = new THREE.Mesh(pillarGeo, pMat); pL.position.set(-8.2, 3.4, finishZ);
    const pR = new THREE.Mesh(pillarGeo, pMat); pR.position.set(8.2, 3.4, finishZ);
    const archTop = new THREE.Mesh(new THREE.BoxGeometry(17.4, 1.5, 0.9), pMat);
    archTop.position.set(0, 6.7, finishZ);
    const safeBanner = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 1.6), mats.safeSign);
    safeBanner.position.set(0, 6.7, finishZ + 0.52);
    worldGroup.add(pL, pR, archTop, safeBanner);
    [[-6.5, 1.2, -3], [-3.2, 0.9, -6], [0, 1.4, -8], [3.5, 1.0, -5], [6.8, 1.3, -3]].forEach(([cx, cy, dz]) => {
      const cl = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 10), mats.cloudWhite);
      cl.scale.set(1.5, 0.7, 1.2);
      cl.position.set(cx, cy, finishZ + dz);
      worldGroup.add(cl);
    });

    // 4. Phase 3 Wet-Floor Puddles + Yellow Caution Cones
    if (track.puddles) {
      const coneGeo = new THREE.ConeGeometry(0.42, 0.95, 4);
      for (const pd of track.puddles) {
        const px = to3DX(pd.y), pz = to3DZ(pd.x);
        const rad = Math.max(1.2, pd.r * 0.042);
        const puddle = new THREE.Mesh(new THREE.CircleGeometry(rad, 16), mats.puddle);
        puddle.rotation.x = -Math.PI / 2;
        puddle.position.set(px, 0.04, pz);
        const cone = new THREE.Mesh(coneGeo, mats.coneYellow);
        cone.position.set(px + rad * 0.55, 0.48, pz);
        worldGroup.add(puddle, cone);
      }
    }

    // 5. Phase 3 Floor Speed Pads (from track.rings inside hospital!)
    for (const ring of track.rings) {
      if (ring.x < track.hospitalX) continue;
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.6), mats.padGlow);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(to3DX(ring.y), 0.05, to3DZ(ring.x));
      worldGroup.add(pad);
    }

    // 6. Phase 3 Pickups (Glowing 3D Milk Bottles, Teddy Shields, Chaos Crates!)
    const orbColors = {
      milk: 0x38bdf8, teddy: 0xf472b6, rocket: 0xff5e3a,
      mine: 0xa3e635, yoink: 0x60a5fa, dizzy: 0xc084fc, atp: 0xfacc15
    };
    for (const orb of track.orbs) {
      if (orb.x < track.hospitalX) continue;
      const col = orbColors[orb.kind] || 0x38bdf8;
      const geo = orb.kind === "milk"
        ? new THREE.CylinderGeometry(0.24, 0.28, 0.92, 10)
        : new THREE.OctahedronGeometry(0.52, 0);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.2
      }));
      m.position.set(to3DX(orb.y), 0.85, to3DZ(orb.x));
      worldGroup.add(m);
      pickupMeshes.push({ orb, mesh: m });
    }

    // 7. Patrolling 3D Doctors & Nurses
    if (track.doctors) {
      track.doctors.forEach((doc, idx) => {
        const dm = buildDoctorMesh(idx % 2 === 1, false);
        dm.g.position.set(to3DX(doc.y), 0, to3DZ(doc.x));
        doctorMeshes.push({ doc, ...dm });
      });
    }

    // 8. Rolling 3D Stretchers
    if (track.stretchers) {
      track.stretchers.forEach((st) => {
        const sm = buildStretcherMesh();
        sm.position.set(to3DX(st.y), 0, to3DZ(st.x));
        stretcherMeshes.push({ st, mesh: sm });
      });
    }

    // 9. Hospital Exit Boss: HEAD NURSE RATCHET!
    if (track.hospitalBoss) {
      bossMesh = buildDoctorMesh(true, true);
      bossMesh.g.position.set(to3DX(track.hospitalBoss.y), 0, to3DZ(track.hospitalBoss.x));
    }

    // 10. All Crawling 3D Babies (Player + Friends + AI!)
    for (const s of swimmers) {
      babyMeshes.set(s.id, buildBabyMesh(s));
    }
  }

  function setActive(on) {
    if (!initialized) return;
    active = Boolean(on);
    container.classList.toggle("hidden", !active);
    if (active) resize();
  }

  function isActive() { return active; }

  function render(elapsed, focusSwimmer, swimmers, rockets, mines, shakeMag) {
    if (!initialized || !active || !trackRef) return;

    // Sync all 3D crawling babies
    for (const s of swimmers) {
      let bm = babyMeshes.get(s.id);
      if (!bm) { bm = buildBabyMesh(s); babyMeshes.set(s.id, bm); }
      const inHosp = s.x >= trackRef.hospitalX - 180;
      bm.root.visible = inHosp;
      if (!inHosp) continue;

      const isRip = Boolean(s.finished && s.x >= trackRef.finishX - 20);
      const isOld = !isRip && Boolean(s.isOld || (trackRef.elderX && s.x >= trackRef.elderX));
      const isKid = !isRip && !isOld && Boolean(s.isKid || (trackRef.bikeX && s.x >= trackRef.bikeX));
      const form = isRip ? "rip" : (isOld ? "elder" : (isKid ? "bike" : "baby"));
      if (bm.activeForm !== form) {
        bm.activeForm = form;
        bm.babyGrp.visible = form === "baby";
        bm.bikeGrp.visible = form === "bike";
        bm.elderGrp.visible = form === "elder";
        bm.ripGrp.visible = form === "rip";
        bm.label.position.y = form === "baby" ? 2.2 : (form === "rip" ? 3.35 : 2.95);
      }

      const steerYaw = Math.max(-0.42, Math.min(0.42, -s.vy * 0.0014));
      const bankRoll = Math.max(-0.22, Math.min(0.22, -s.vy * 0.0008));

      if (s.deadTimer > 0) {
        // Realistic airborne tumble when clipped by a highway car or semi-truck!
        const frac = s.deadTimer / 1.15;
        const arcY = Math.sin(frac * Math.PI) * 3.4;
        bm.root.position.set(to3DX(s.y), arcY, to3DZ(s.x));
        bm.babyGrp.rotation.set(s.spinAngle * 0.9, s.spinAngle * 0.7, s.spinAngle * 0.6);
      } else {
        bm.root.position.set(to3DX(s.y), 0, to3DZ(s.x));
        const activeGrp = bm[form + "Grp"];
        if (s.spinTimer > 0 && !isRip) {
          activeGrp.rotation.set(0, s.spinAngle, 0);
        } else if (isRip) {
          activeGrp.rotation.set(0, 0, 0);
          bm.halo.position.y = 2.65 + Math.sin(elapsed * 3.5) * 0.12;
          bm.halo.rotation.z = elapsed * 1.4;
        } else {
          // Grounded upright 3D posture turning smoothly into steering direction!
          activeGrp.rotation.set(0, steerYaw, isKid ? bankRoll : bankRoll * 0.35);
        }

        // Authentic per-stage skeletal limb animation!
        if (form === "baby") {
          const crawl = Math.sin(elapsed * 14 + s.phase);
          bm.bArmL.rotation.x = crawl * 0.68;
          bm.bArmR.rotation.x = -crawl * 0.68;
          bm.bLegL.rotation.x = -crawl * 0.58;
          bm.bLegR.rotation.x = crawl * 0.58;
          bm.bHead.rotation.y = Math.sin(elapsed * 7 + s.phase) * 0.1;
          bm.babyGrp.position.y = Math.abs(crawl) * 0.06;
        } else if (form === "bike") {
          const wheelSpd = Math.max(4, s.vx * 0.045);
          bm.wheelFront.rotation.x -= wheelSpd * 0.016;
          bm.wheelBack.rotation.x -= wheelSpd * 0.016;
          const pedal = elapsed * 11 + s.phase;
          bm.kLegL.rotation.x = Math.sin(pedal) * 0.45 - 0.15;
          bm.kLegR.rotation.x = -Math.sin(pedal) * 0.45 - 0.15;
          bm.bikeGrp.position.y = Math.abs(Math.sin(pedal)) * 0.03;
        } else if (form === "elder") {
          const step = Math.sin(elapsed * 7.5 + s.phase);
          bm.eLegL.rotation.x = step * 0.48;
          bm.eLegR.rotation.x = -step * 0.48;
          bm.eArmL.rotation.x = -step * 0.38;
          bm.eArmR.rotation.x = 0.42 + step * 0.18;
          bm.eScarfTail.rotation.x = 0.28 + Math.sin(elapsed * 6) * 0.12;
          bm.elderGrp.position.y = Math.abs(step) * 0.05;
        }
      }

      const isCryingInHosp = form === "baby" && s.inHospital && !s.onRoad && !s.finished && s.deadTimer <= 0;
      bm.tearL.visible = isCryingInHosp;
      bm.tearR.visible = isCryingInHosp;
      if (bm.boostAura) {
        const boostingNow = !isRip && (s.boosting || s.boostTimer > 0 || s.turboTimer > 0);
        bm.boostAura.visible = boostingNow;
        if (boostingNow) {
          const pulse = 1 + Math.sin(elapsed * 22) * 0.12;
          bm.boostAura.scale.set(pulse, pulse, 1);
        }
      }
      if (bm.cryBadge) {
        bm.cryBadge.visible = isCryingInHosp;
        if (isCryingInHosp) {
          bm.cryBadge.position.y = 1.88 + Math.abs(Math.sin(elapsed * 8 + s.phase)) * 0.12;
        }
      }
      bm.shield.visible = s.shieldTimer > 0;
    }

    // Sync patrolling sculpted 3D Doctors & Nurses (facing oncoming racers +Z & striding smoothly!)
    for (const dm of doctorMeshes) {
      const stunned = dm.doc.stunTimer > 0;
      const stride = Math.sin(elapsed * 10 + dm.doc.ph);
      const dirX = Math.cos(elapsed * dm.doc.spd + dm.doc.ph);
      dm.g.position.set(to3DX(dm.doc.y), 0, to3DZ(dm.doc.x));
      if (stunned) {
        dm.body.rotation.y += 0.24;
        dm.body.rotation.z = 0.35;
      } else {
        dm.body.rotation.z = 0;
        dm.body.rotation.y = Math.PI + (dirX >= 0 ? 0.42 : -0.42);
        dm.legL.rotation.x = stride * 0.55;
        dm.legR.rotation.x = -stride * 0.55;
        dm.armL.rotation.x = 0.85 + stride * 0.35;
        dm.armR.rotation.x = 0.85 - stride * 0.35;
        dm.body.position.y = Math.abs(stride) * 0.06;
      }
    }

    // Sync rolling stretchers
    for (const sm of stretcherMeshes) {
      sm.mesh.position.set(to3DX(sm.st.y), 0, to3DZ(sm.st.x));
    }

    // Sync Stage 4 Highway Cars, Taxis, Vans & Semi-Trucks crossing LEFT -> RIGHT!
    for (const vm of vehicleMeshes) {
      const vy = -240 + ((vm.v.offset + elapsed * vm.lane.speed) % vm.lane.span);
      vm.mesh.position.x = to3DX(vy);
    }

    // Sync Stage 5 Forward-Moving City Highway Traffic (driving straight ahead down -Z)!
    const bikeSpan = trackRef.bikeSpan || 3600;
    const startB = trackRef.bikeX + 240;
    for (const bm of bikeTrafficMeshes) {
      const vx = startB + (((bm.tv.baseX - startB) + elapsed * bm.tv.speed) % bikeSpan);
      bm.mesh.position.z = to3DZ(vx);
    }

    // Sync Giant Sculpted 3D Head Nurse Boss (facing oncoming babies +Z!)
    if (bossMesh && trackRef.hospitalBoss) {
      const hb = trackRef.hospitalBoss;
      const stride = Math.sin(elapsed * 9 + hb.ph);
      bossMesh.g.position.set(to3DX(hb.y), 0, to3DZ(hb.x));
      if (hb.stunTimer > 0) {
        bossMesh.body.rotation.y += 0.28;
        bossMesh.body.rotation.z = 0.35;
      } else {
        bossMesh.body.rotation.z = 0;
        bossMesh.body.rotation.y = Math.PI + Math.sin(elapsed * 2.5) * 0.28;
        bossMesh.legL.rotation.x = stride * 0.52;
        bossMesh.legR.rotation.x = -stride * 0.52;
        bossMesh.armL.rotation.x = 0.95 + stride * 0.35;
        bossMesh.armR.rotation.x = 0.95 - stride * 0.35;
        bossMesh.body.position.y = Math.abs(stride) * 0.08;
      }
    }

    // Bob & spin 3D pickups
    for (const pm of pickupMeshes) {
      pm.mesh.visible = !pm.orb.taken;
      if (!pm.orb.taken) {
        pm.mesh.rotation.y = elapsed * 2.8;
        pm.mesh.position.y = 0.78 + Math.sin(elapsed * 4.5 + pm.orb.x) * 0.18;
      }
    }

    // Sync flying 3D Homing Rockets
    while (rocketMeshes.length < rockets.length) {
      const rm = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 1.35, 8),
        new THREE.MeshBasicMaterial({ color: 0xff5e3a })
      );
      rm.rotation.x = -Math.PI / 2;
      worldGroup.add(rm);
      rocketMeshes.push(rm);
    }
    for (let i = 0; i < rocketMeshes.length; i++) {
      const rk = rockets[i];
      if (rk && rk.x >= trackRef.hospitalX - 100) {
        rocketMeshes[i].visible = true;
        rocketMeshes[i].position.set(to3DX(rk.y), 0.75, to3DZ(rk.x));
      } else {
        rocketMeshes[i].visible = false;
      }
    }

    // Sync dropped 3D Slime Mines
    while (mineMeshes.length < mines.length) {
      const mm = new THREE.Mesh(
        new THREE.SphereGeometry(0.5, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xa3e635, emissive: 0x65a30d, emissiveIntensity: 0.5 })
      );
      worldGroup.add(mm);
      mineMeshes.push(mm);
    }
    for (let i = 0; i < mineMeshes.length; i++) {
      const mn = mines[i];
      if (mn && mn.x >= trackRef.hospitalX - 100) {
        mineMeshes[i].visible = true;
        mineMeshes[i].position.set(to3DX(mn.y), 0.32, to3DZ(mn.x));
      } else {
        mineMeshes[i].visible = false;
      }
    }

    // Auto-slide Hospital Exit Doors open as any baby approaches track.exitX!
    if (exitDoorL && exitDoorR && focusSwimmer) {
      const distToExit = trackRef.exitX - focusSwimmer.x;
      const openAmt = Math.max(0, Math.min(1, 1 - distToExit / 480));
      exitDoorL.position.x = -2.25 - openAmt * 3.8;
      exitDoorR.position.x = 2.25 + openAmt * 3.8;
    }

    // Flash parked Ambulance red/blue sirens!
    if (sirenRed && sirenBlue) {
      const flash = Math.floor(elapsed * 7) % 2 === 0;
      sirenRed.material.color.setHex(flash ? 0xff1e42 : 0x450a0a);
      sirenBlue.material.color.setHex(flash ? 0x0c4a6e : 0x38bdf8);
    }

    // Smooth 3rd-person Chase Camera (tailored per stage: Hospital -> High Highway Crossing -> Fast Kid Bike Cam!)
    const fx = focusSwimmer ? to3DX(focusSwimmer.y) : 0;
    const fz = focusSwimmer ? to3DZ(focusSwimmer.x) : 0;
    const onBike = focusSwimmer && trackRef.bikeX && focusSwimmer.x >= trackRef.bikeX - 40;
    const onHighway = !onBike && focusSwimmer && focusSwimmer.x >= trackRef.exitX - 80;
    const sx = shakeMag > 0.2 ? (Math.random() - 0.5) * shakeMag * 0.04 : 0;
    const sy = shakeMag > 0.2 ? (Math.random() - 0.5) * shakeMag * 0.04 : 0;
    const camY = onBike ? 5.6 : (onHighway ? 7.2 : 4.45);
    const camBack = onBike ? 8.8 : (onHighway ? 9.6 : 7.2);
    camera.position.set(fx * (onBike ? 0.72 : 0.62) + sx, camY + sy, fz + camBack);
    camera.lookAt(fx * 0.52, onBike ? 1.35 : 0.95, fz - (onBike ? 18.0 : (onHighway ? 15.0 : 12.0)));

    renderer.render(scene, camera);
  }

  return { init, buildTrackScene, setActive, isActive, render, resize };
})();
