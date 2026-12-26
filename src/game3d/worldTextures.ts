import * as THREE from "three";

export interface WorldTextureBundle {
  terrainAlbedo: THREE.CanvasTexture;
  terrainNormal: THREE.CanvasTexture;
  terrainRoughness: THREE.CanvasTexture;
  ballastAlbedo: THREE.CanvasTexture;
  ballastNormal: THREE.CanvasTexture;
  sleeperAlbedo: THREE.CanvasTexture;
  steelAlbedo: THREE.CanvasTexture;
  steelNormal: THREE.CanvasTexture;
  steelRoughness: THREE.CanvasTexture;
  ruinAlbedo: THREE.CanvasTexture;
  ruinNormal: THREE.CanvasTexture;
  ruinEmissive: THREE.CanvasTexture;
  shipHullAlbedo: THREE.CanvasTexture;
  concreteAlbedo: THREE.CanvasTexture;
  concreteNormal: THREE.CanvasTexture;
  abyssAlbedo: THREE.CanvasTexture;
  abyssRoughness: THREE.CanvasTexture;
  snowflakeTex: THREE.CanvasTexture;
  spindriftTex: THREE.CanvasTexture;
  glowHaloTex: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2(x: number, y: number, seed = 0): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function tileNoise(u: number, v: number, freq: number, seed = 0): number {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % freq) + freq) % freq;
  const x1 = (x0 + 1) % freq;
  const y0 = ((iy % freq) + freq) % freq;
  const y1 = (y0 + 1) % freq;
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

function tileFbm(u: number, v: number, baseFreq: number, octaves: number, seed = 0): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = baseFreq;
  for (let o = 0; o < octaves; o++) {
    sum += amp * tileNoise(u, v, f, seed + o * 17);
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

function heightToNormalCanvas(heights: Float32Array, size: number, strength: number): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const at = (x: number, y: number) => heights[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = at(x - 1, y - 1);
      const t = at(x, y - 1);
      const tr = at(x + 1, y - 1);
      const l = at(x - 1, y);
      const r = at(x + 1, y);
      const bl = at(x - 1, y + 1);
      const b = at(x, y + 1);
      const br = at(x + 1, y + 1);
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);
      const idx = (y * size + x) * 4;
      data[idx + 0] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

function finishTexture(
  cv: HTMLCanvasElement,
  aniso: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

function makeTerrainMaps(aniso: number): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 256;
  const heights = new Float32Array(size * size);
  const albCv = document.createElement("canvas");
  albCv.width = size;
  albCv.height = size;
  const albCtx = albCv.getContext("2d")!;
  const albImg = albCtx.createImageData(size, size);

  const roughCv = document.createElement("canvas");
  roughCv.width = size;
  roughCv.height = size;
  const roughCtx = roughCv.getContext("2d")!;
  const roughImg = roughCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      // Wind-carved sastrugi ridges + rock/ice stratification
      const warp = tileFbm(u, v, 4, 3, 11) * 0.14;
      const sastrugi = Math.sin((v * 7.0 + warp * 8.0 + u * 1.5) * Math.PI * 2) * 0.5 + 0.5;
      const fine = tileFbm(u, v, 12, 3, 47);
      const ridge = Math.pow(sastrugi, 1.5) * 0.52 + fine * 0.48;
      const crack = Math.abs(tileFbm(u + 0.2, v, 8, 3, 83) - 0.5);
      const isIceSeam = crack < 0.045;
      const h = ridge - (isIceSeam ? 0.18 : 0);
      heights[y * size + x] = h;

      const idx = (y * size + x) * 4;
      // Keep albedo bright neutral-cool so vertex colors tint cleanly per continent
      const sparkle = hash2(x, y, 91) > 0.985 ? 24 : 0;
      const base = 186 + h * 62 + sparkle;
      if (isIceSeam) {
        albImg.data[idx + 0] = Math.min(255, Math.round(base * 0.78));
        albImg.data[idx + 1] = Math.min(255, Math.round(base * 0.92));
        albImg.data[idx + 2] = Math.min(255, Math.round(base * 1.04));
      } else {
        albImg.data[idx + 0] = Math.min(255, Math.round(base * 0.96));
        albImg.data[idx + 1] = Math.min(255, Math.round(base * 0.98));
        albImg.data[idx + 2] = Math.min(255, Math.round(base * 1.0));
      }
      albImg.data[idx + 3] = 255;

      // Roughness: glassy ice seams (0.20) vs crystalline snow crust (0.72-0.92)
      const rVal = isIceSeam ? 52 : Math.round(172 + (1 - ridge) * 65 - (sparkle > 0 ? 110 : 0));
      roughImg.data[idx + 0] = rVal;
      roughImg.data[idx + 1] = rVal;
      roughImg.data[idx + 2] = rVal;
      roughImg.data[idx + 3] = 255;
    }
  }
  albCtx.putImageData(albImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  const normCv = heightToNormalCanvas(heights, size, 2.8);

  return {
    albedo: finishTexture(albCv, aniso, true, 1, 1),
    normal: finishTexture(normCv, aniso, false, 1, 1),
    roughness: finishTexture(roughCv, aniso, false, 1, 1),
  };
}

function makeBallastMaps(aniso: number): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 256;
  const heights = new Float32Array(size * size);
  const cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const edgeFrost = Math.pow(Math.abs(v - 0.5) * 2, 2.2);
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const gravel = tileNoise(u, v, 32, 3) * 0.55 + tileNoise(u, v, 64, 9) * 0.45;
      const chunk = tileNoise(u, v, 16, 17);
      const h = gravel * 0.65 + chunk * 0.35;
      heights[y * size + x] = h;

      // Dark oily center trackbed, crushed basalt stones, snow-drifted shoulders
      const frost = Math.min(1, Math.max(0, edgeFrost * 0.92 + (chunk - 0.52) * 0.55));
      const stone = 36 + h * 46;
      const r = stone * (1 - frost) + 188 * frost;
      const g = (stone + 4) * (1 - frost) + 206 * frost;
      const b = (stone + 10) * (1 - frost) + 224 * frost;
      const idx = (y * size + x) * 4;
      img.data[idx + 0] = Math.round(r);
      img.data[idx + 1] = Math.round(g);
      img.data[idx + 2] = Math.round(b);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const normCv = heightToNormalCanvas(heights, size, 3.6);
  return {
    albedo: finishTexture(cv, aniso, true, 1, 1),
    normal: finishTexture(normCv, aniso, false, 1, 1),
  };
}

function makeSleeperMap(aniso: number): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 64;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = "#222932";
  ctx.fillRect(0, 0, 256, 64);

  // Subtle wood/concrete grain lines
  for (let i = 0; i < 64; i += 2) {
    const shade = 26 + Math.round(hash2(i, 3, 5) * 18);
    ctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 9})`;
    ctx.fillRect(0, i, 256, 2);
  }
  // Steel tie plates & bolts near rail seats
  ctx.fillStyle = "#3f4c58";
  ctx.fillRect(42, 8, 28, 48);
  ctx.fillRect(186, 8, 28, 48);
  ctx.fillStyle = "#6e8091";
  for (const px of [48, 62, 192, 206]) {
    ctx.fillRect(px, 14, 4, 6);
    ctx.fillRect(px, 44, 4, 6);
  }
  // Frost dusting on outer ends
  const gL = ctx.createLinearGradient(0, 0, 42, 0);
  gL.addColorStop(0, "rgba(182,204,224,0.52)");
  gL.addColorStop(1, "rgba(182,204,224,0)");
  ctx.fillStyle = gL;
  ctx.fillRect(0, 0, 42, 64);
  const gR = ctx.createLinearGradient(256, 0, 214, 0);
  gR.addColorStop(0, "rgba(182,204,224,0.52)");
  gR.addColorStop(1, "rgba(182,204,224,0)");
  ctx.fillStyle = gR;
  ctx.fillRect(214, 0, 42, 64);

  return finishTexture(cv, aniso, true, 1, 1);
}

function makeViaductSteelMaps(aniso: number): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 256;
  const heights = new Float32Array(size * size);
  const cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext("2d")!;

  ctx.fillStyle = "#2b3642";
  ctx.fillRect(0, 0, size, size);

  // Plate seams, vertical stiffeners, rust streaks, frost ledges
  for (let x = 0; x < size; x += 64) {
    ctx.fillStyle = "#1c242d";
    ctx.fillRect(x, 0, 4, size);
    ctx.fillStyle = "#3e4d5d";
    ctx.fillRect(x + 4, 0, 6, size);
    // Rust drip streaks
    const rg = ctx.createLinearGradient(x + 6, 0, x + 6, size * 0.7);
    rg.addColorStop(0, "rgba(116,66,44,0.34)");
    rg.addColorStop(1, "rgba(116,66,44,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(x + 4, 0, 12, size * 0.7);
  }
  // Horizontal flange bands
  ctx.fillStyle = "#3b4958";
  ctx.fillRect(0, 0, size, 22);
  ctx.fillRect(0, size - 22, size, 22);
  // Frost buildup on top flange
  const fg = ctx.createLinearGradient(0, 0, 0, 38);
  fg.addColorStop(0, "rgba(195,216,235,0.68)");
  fg.addColorStop(1, "rgba(195,216,235,0)");
  ctx.fillStyle = fg;
  ctx.fillRect(0, 0, size, 38);

  // Rivet rows
  ctx.fillStyle = "#5c6f82";
  for (let x = 10; x < size; x += 16) {
    ctx.beginPath();
    ctx.arc(x, 12, 2.2, 0, Math.PI * 2);
    ctx.arc(x, size - 12, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Subtle metallic wear noise
  for (let i = 0; i < 900; i++) {
    const px = Math.floor(hash2(i, 1, 21) * size);
    const py = Math.floor(hash2(i, 2, 21) * size);
    ctx.fillStyle = i % 3 === 0 ? "rgba(200,220,240,0.06)" : "rgba(12,18,24,0.1)";
    ctx.fillRect(px, py, 3, 2);
  }

  const rCv = document.createElement("canvas");
  rCv.width = size;
  rCv.height = size;
  const rCtx = rCv.getContext("2d")!;
  rCtx.fillStyle = "#8a8a8a";
  rCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "#e0e0e0"; // frost band is matte
  rCtx.fillRect(0, 0, size, 28);
  rCtx.fillStyle = "#505050"; // metal flanges & rivets glossier
  for (let x = 0; x < size; x += 64) {
    rCtx.fillRect(x + 4, 24, 6, size - 48);
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = 0.5 + tileNoise(x / size, y / size, 16, 4) * 0.08;
      if (y < 22 || y > size - 22) h += 0.25;
      if (x % 64 < 4) h -= 0.28;
      else if (x % 64 < 10) h += 0.22;
      heights[y * size + x] = h;
    }
  }
  const normCv = heightToNormalCanvas(heights, size, 3.0);

  return {
    albedo: finishTexture(cv, aniso, true, 1, 1),
    normal: finishTexture(normCv, aniso, false, 1, 1),
    roughness: finishTexture(rCv, aniso, false, 1, 1),
  };
}

function makeRuinFacadeMaps(aniso: number): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const size = 256;
  const heights = new Float32Array(size * size);
  const cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext("2d")!;

  const emCv = document.createElement("canvas");
  emCv.width = size;
  emCv.height = size;
  const emCtx = emCv.getContext("2d")!;
  emCtx.fillStyle = "#000000";
  emCtx.fillRect(0, 0, size, size);

  ctx.fillStyle = "#36414d";
  ctx.fillRect(0, 0, size, size);

  // Brutalist/modernist spandrels + shattered frosted windows
  const cols = 8;
  const rows = 12;
  const cw = size / cols;
  const rh = size / rows;
  for (let r = 0; r < rows; r++) {
    // Concrete floor slab ledge with frost line
    ctx.fillStyle = "#485666";
    ctx.fillRect(0, r * rh, size, 5);
    ctx.fillStyle = "rgba(186,208,228,0.52)";
    ctx.fillRect(0, r * rh, size, 2);
    for (let c = 0; c < cols; c++) {
      const wx = c * cw + 4;
      const wy = r * rh + 6;
      const ww = cw - 8;
      const wh = rh - 8;
      const seedVal = hash2(c, r, 73);
      if (seedVal < 0.055) {
        // Rare faint amber/cyan emergency interior window glow
        ctx.fillStyle = "#a87938";
        ctx.fillRect(wx, wy, ww, wh);
        emCtx.fillStyle = seedVal < 0.03 ? "#d88a2e" : "#4ea6c8";
        emCtx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
      } else if (seedVal < 0.42) {
        // Shattered dark interior void
        ctx.fillStyle = "#10161e";
        ctx.fillRect(wx, wy, ww, wh);
      } else {
        // Frosted ice-sheathed reflective pane
        const g = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
        g.addColorStop(0, "#243444");
        g.addColorStop(0.55, "#425c73");
        g.addColorStop(1, "#1b2836");
        ctx.fillStyle = g;
        ctx.fillRect(wx, wy, ww, wh);
      }
    }
  }
  // Vertical soot & ice weathering streaks
  for (let i = 0; i < 36; i++) {
    const sx = hash2(i, 4, 19) * size;
    const sw = 2 + hash2(i, 5, 19) * 6;
    ctx.fillStyle = i % 2 === 0 ? "rgba(18,24,32,0.22)" : "rgba(195,216,236,0.16)";
    ctx.fillRect(sx, 0, sw, size);
  }

  for (let y = 0; y < size; y++) {
    const ry = y % rh;
    for (let x = 0; x < size; x++) {
      const rx = x % cw;
      const isMullion = ry < 6 || rx < 4 || rx > cw - 4;
      heights[y * size + x] = isMullion ? 0.82 : 0.25 + tileNoise(x / size, y / size, 24, 6) * 0.1;
    }
  }
  const normCv = heightToNormalCanvas(heights, size, 3.2);

  return {
    albedo: finishTexture(cv, aniso, true, 1, 1),
    normal: finishTexture(normCv, aniso, false, 1, 1),
    emissive: finishTexture(emCv, aniso, true, 1, 1),
  };
}

function makeShipHullMap(aniso: number): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 256;
  cv.height = 128;
  const ctx = cv.getContext("2d")!;
  // Upper dark naval steel
  ctx.fillStyle = "#26313d";
  ctx.fillRect(0, 0, 256, 82);
  // Oxidized crimson hull lower band
  ctx.fillStyle = "#5a2a24";
  ctx.fillRect(0, 82, 256, 46);
  // White boot-top waterline stripe
  ctx.fillStyle = "#94a6b8";
  ctx.fillRect(0, 78, 256, 5);
  // Welded steel plates & rust streaks
  ctx.strokeStyle = "rgba(14,19,24,0.45)";
  ctx.lineWidth = 1.5;
  for (let x = 0; x < 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
    // Rust cascade
    const g = ctx.createLinearGradient(x, 10, x, 118);
    g.addColorStop(0, "rgba(138,68,38,0.42)");
    g.addColorStop(1, "rgba(138,68,38,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x + 2, 10, 9, 108);
  }
  // Portholes
  for (let x = 18; x < 250; x += 32) {
    ctx.fillStyle = "#101720";
    ctx.beginPath();
    ctx.arc(x, 34, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#6c7f92";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  // Heavy frost lip on top rail
  const fg = ctx.createLinearGradient(0, 0, 0, 24);
  fg.addColorStop(0, "rgba(202,222,238,0.72)");
  fg.addColorStop(1, "rgba(202,222,238,0)");
  ctx.fillStyle = fg;
  ctx.fillRect(0, 0, 256, 24);
  return finishTexture(cv, aniso, true, 1, 1);
}

function makeConcreteTunnelMaps(aniso: number): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 256;
  const heights = new Float32Array(size * size);
  const cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = "#2b3540";
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 32) {
    ctx.fillStyle = "#1f2730";
    ctx.fillRect(0, y, size, 3);
    ctx.fillStyle = "rgba(175,198,218,0.14)";
    ctx.fillRect(0, y + 3, size, 3);
  }
  for (let x = 0; x < size; x += 64) {
    ctx.fillStyle = "#212a34";
    ctx.fillRect(x, 0, 3, size);
  }
  // Subtle aggregate speckle
  for (let i = 0; i < 1600; i++) {
    const px = Math.floor(hash2(i, 1, 37) * size);
    const py = Math.floor(hash2(i, 2, 37) * size);
    ctx.fillStyle = i % 2 === 0 ? "rgba(210,226,240,0.06)" : "rgba(10,14,18,0.12)";
    ctx.fillRect(px, py, 2, 2);
  }
  // Hazard stripe band near bottom
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, size - 26, size, 16);
  ctx.clip();
  ctx.fillStyle = "#b87f2c";
  ctx.fillRect(0, size - 26, size, 16);
  ctx.fillStyle = "#192028";
  for (let x = -32; x < size + 32; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, size - 26);
    ctx.lineTo(x + 14, size - 26);
    ctx.lineTo(x + 2, size - 10);
    ctx.lineTo(x - 12, size - 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = 0.5 + tileNoise(x / size, y / size, 24, 15) * 0.14;
      if (y % 32 < 3 || x % 64 < 3) h -= 0.28;
      heights[y * size + x] = h;
    }
  }
  return {
    albedo: finishTexture(cv, aniso, true, 1, 1),
    normal: finishTexture(heightToNormalCanvas(heights, size, 2.5), aniso, false, 1, 1),
  };
}

function makeAbyssMaps(aniso: number): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 256;
  const cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext("2d")!;
  const img = ctx.createImageData(size, size);

  const rCv = document.createElement("canvas");
  rCv.width = size;
  rCv.height = size;
  const rCtx = rCv.getContext("2d")!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const n1 = tileFbm(u, v, 5, 4, 61);
      const lead = Math.abs(tileFbm(u * 1.0, v * 1.0, 4, 3, 29) - 0.5);
      const isCrevasse = lead < 0.055;
      const idx = (y * size + x) * 4;
      if (isCrevasse) {
        // Deep glacial teal-blue ice fissures
        const glow = 1 - lead / 0.055;
        img.data[idx + 0] = Math.round(18 + glow * 34);
        img.data[idx + 1] = Math.round(52 + glow * 72);
        img.data[idx + 2] = Math.round(78 + glow * 88);
        const rv = Math.round(38 + (1 - glow) * 40);
        rImg.data[idx + 0] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
      } else {
        // Sea-ice pack ridges & snow mist
        const shade = 44 + n1 * 68;
        img.data[idx + 0] = Math.round(shade * 0.78);
        img.data[idx + 1] = Math.round(shade * 0.94);
        img.data[idx + 2] = Math.round(shade * 1.12);
        const rv = Math.round(165 + n1 * 70);
        rImg.data[idx + 0] = rv;
        rImg.data[idx + 1] = rv;
        rImg.data[idx + 2] = rv;
      }
      img.data[idx + 3] = 255;
      rImg.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  return {
    albedo: finishTexture(cv, aniso, true, 7, 6),
    roughness: finishTexture(rCv, aniso, false, 7, 6),
  };
}

function makeSnowflakeSprite(): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 64;
  cv.height = 64;
  const ctx = cv.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.32, "rgba(232,244,255,0.88)");
  g.addColorStop(0.68, "rgba(192,220,244,0.30)");
  g.addColorStop(1, "rgba(192,220,244,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  // Subtle 6-point crystalline star core
  ctx.save();
  ctx.translate(32, 32);
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -18);
    ctx.stroke();
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSpindriftSprite(): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext("2d")!;
  const lobes = [
    [64, 64, 52, 0.42],
    [42, 68, 38, 0.34],
    [88, 60, 40, 0.34],
    [56, 50, 34, 0.28],
    [74, 76, 36, 0.26],
  ];
  for (const [cx, cy, r, a] of lobes) {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    g.addColorStop(0, `rgba(224,238,250,${a})`);
    g.addColorStop(0.55, `rgba(176,200,222,${a * 0.48})`);
    g.addColorStop(1, "rgba(160,184,208,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGlowHaloSprite(): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.22, "rgba(255,244,224,0.68)");
  g.addColorStop(0.55, "rgba(210,228,250,0.20)");
  g.addColorStop(1, "rgba(180,210,245,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWorldTextures(maxAnisotropy: number): WorldTextureBundle {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));
  const terrain = makeTerrainMaps(aniso);
  const ballast = makeBallastMaps(aniso);
  const sleeperAlbedo = makeSleeperMap(aniso);
  const steel = makeViaductSteelMaps(aniso);
  const ruin = makeRuinFacadeMaps(aniso);
  const shipHullAlbedo = makeShipHullMap(aniso);
  const concrete = makeConcreteTunnelMaps(aniso);
  const abyss = makeAbyssMaps(aniso);
  const snowflakeTex = makeSnowflakeSprite();
  const spindriftTex = makeSpindriftSprite();
  const glowHaloTex = makeGlowHaloSprite();

  const all: THREE.Texture[] = [
    terrain.albedo,
    terrain.normal,
    terrain.roughness,
    ballast.albedo,
    ballast.normal,
    sleeperAlbedo,
    steel.albedo,
    steel.normal,
    steel.roughness,
    ruin.albedo,
    ruin.normal,
    ruin.emissive,
    shipHullAlbedo,
    concrete.albedo,
    concrete.normal,
    abyss.albedo,
    abyss.roughness,
    snowflakeTex,
    spindriftTex,
    glowHaloTex,
  ];

  return {
    terrainAlbedo: terrain.albedo,
    terrainNormal: terrain.normal,
    terrainRoughness: terrain.roughness,
    ballastAlbedo: ballast.albedo,
    ballastNormal: ballast.normal,
    sleeperAlbedo,
    steelAlbedo: steel.albedo,
    steelNormal: steel.normal,
    steelRoughness: steel.roughness,
    ruinAlbedo: ruin.albedo,
    ruinNormal: ruin.normal,
    ruinEmissive: ruin.emissive,
    shipHullAlbedo,
    concreteAlbedo: concrete.albedo,
    concreteNormal: concrete.normal,
    abyssAlbedo: abyss.albedo,
    abyssRoughness: abyss.roughness,
    snowflakeTex,
    spindriftTex,
    glowHaloTex,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
