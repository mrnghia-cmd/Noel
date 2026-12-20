import * as THREE from "three";

/**
 * Deterministic pseudo-random helper for repeatable procedural textures.
 */
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Draws a rounded rectangle path on a 2D canvas context.
 */
function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * Wraps text into at most 2 balanced lines if a long name exceeds maxWidth.
 */
function layoutSignLines(ctx, text, maxWidth) {
  const trimmed = text.trim();
  if (!trimmed) return { lines: [], fontSize: 108 };

  let fontSize = 112;
  const minSingleLine = 66;
  ctx.font = `bold ${fontSize}px "Times New Roman", Times, serif`;

  while (fontSize > minSingleLine && ctx.measureText(trimmed).width > maxWidth) {
    fontSize -= 4;
    ctx.font = `bold ${fontSize}px "Times New Roman", Times, serif`;
  }

  if (ctx.measureText(trimmed).width <= maxWidth) {
    return { lines: [trimmed], fontSize };
  }

  // Try splitting into 2 balanced lines at a space
  const words = trimmed.split(/\s+/);
  if (words.length >= 2) {
    let bestSplit = 1;
    let bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(" ");
      const b = words.slice(i).join(" ");
      const diff = Math.abs(a.length - b.length);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestSplit = i;
      }
    }
    const line1 = words.slice(0, bestSplit).join(" ");
    const line2 = words.slice(bestSplit).join(" ");
    fontSize = 82;
    ctx.font = `bold ${fontSize}px "Times New Roman", Times, serif`;
    while (
      fontSize > 42 &&
      (ctx.measureText(line1).width > maxWidth || ctx.measureText(line2).width > maxWidth)
    ) {
      fontSize -= 3;
      ctx.font = `bold ${fontSize}px "Times New Roman", Times, serif`;
    }
    return { lines: [line1, line2], fontSize };
  }

  // Single very long unbroken token: shrink to fit
  while (fontSize > 36 && ctx.measureText(trimmed).width > maxWidth) {
    fontSize -= 3;
    ctx.font = `bold ${fontSize}px "Times New Roman", Times, serif`;
  }
  return { lines: [trimmed], fontSize };
}

/**
 * High-resolution wooden plaque painter (1280x512) with wood grain + live Vietnamese Times New Roman lettering.
 * Returns { map, emissiveMap, updateText(name) }.
 */
export function createWoodSignPainter(maxAnisotropy = 4) {
  const W = 1280;
  const H = 512;

  // Pre-render the static wood grain base to an offscreen canvas so live typing is instant.
  const baseCanvas = document.createElement("canvas");
  baseCanvas.width = W;
  baseCanvas.height = H;
  const bctx = baseCanvas.getContext("2d");

  const rand = seededRandom(20261225);

  // Deep walnut/oak wood background gradient
  const bgGrad = bctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, "#4b2c19");
  bgGrad.addColorStop(0.5, "#3d2213");
  bgGrad.addColorStop(1, "#2f190d");
  bctx.fillStyle = bgGrad;
  bctx.fillRect(0, 0, W, H);

  // Horizontal organic wood grain fibers
  for (let i = 0; i < 240; i++) {
    const yBase = rand() * H;
    const thickness = 1 + rand() * 4.5;
    const alpha = 0.04 + rand() * 0.09;
    bctx.strokeStyle = rand() > 0.45 ? `rgba(22, 10, 4, ${alpha})` : `rgba(116, 74, 42, ${alpha * 0.7})`;
    bctx.lineWidth = thickness;
    bctx.beginPath();
    bctx.moveTo(0, yBase);
    const amp = 4 + rand() * 14;
    const freq = 0.003 + rand() * 0.008;
    const phase = rand() * Math.PI * 2;
    for (let x = 0; x <= W; x += 32) {
      bctx.lineTo(x, yBase + Math.sin(x * freq + phase) * amp);
    }
    bctx.stroke();
  }

  // Subtle wood knots
  for (let k = 0; k < 3; k++) {
    const kx = 140 + rand() * (W - 280);
    const ky = 70 + rand() * (H - 140);
    const kr = 28 + rand() * 34;
    const knot = bctx.createRadialGradient(kx, ky, 2, kx, ky, kr);
    knot.addColorStop(0, "rgba(24, 11, 5, 0.35)");
    knot.addColorStop(0.6, "rgba(40, 20, 10, 0.14)");
    knot.addColorStop(1, "rgba(40, 20, 10, 0)");
    bctx.fillStyle = knot;
    bctx.save();
    bctx.translate(kx, ky);
    bctx.scale(2.1, 0.7);
    bctx.beginPath();
    bctx.arc(0, 0, kr, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();
  }

  // Subtle inner carved border groove & warm edge vignette
  const vig = bctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, W * 0.62);
  vig.addColorStop(0, "rgba(255, 220, 175, 0.06)");
  vig.addColorStop(1, "rgba(12, 5, 2, 0.42)");
  bctx.fillStyle = vig;
  bctx.fillRect(0, 0, W, H);

  bctx.strokeStyle = "rgba(18, 8, 3, 0.65)";
  bctx.lineWidth = 6;
  roundRectPath(bctx, 28, 28, W - 56, H - 56, 36);
  bctx.stroke();

  bctx.strokeStyle = "rgba(232, 194, 134, 0.24)";
  bctx.lineWidth = 2.5;
  roundRectPath(bctx, 35, 35, W - 70, H - 70, 30);
  bctx.stroke();

  // Small decorative brass rivets on left and right sides
  for (const rx of [78, W - 78]) {
    const ry = H / 2;
    const brass = bctx.createRadialGradient(rx - 3, ry - 3, 2, rx, ry, 14);
    brass.addColorStop(0, "#ffe8a6");
    brass.addColorStop(0.55, "#c5933a");
    brass.addColorStop(1, "#5c3e12");
    bctx.fillStyle = brass;
    bctx.beginPath();
    bctx.arc(rx, ry, 13, 0, Math.PI * 2);
    bctx.fill();
  }

  // Live display canvas + emissive mask canvas
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const emCanvas = document.createElement("canvas");
  emCanvas.width = W;
  emCanvas.height = H;
  const ectx = emCanvas.getContext("2d");

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.magFilter = THREE.LinearFilter;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = maxAnisotropy;

  function updateText(rawName) {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(baseCanvas, 0, 0);

    ectx.fillStyle = "#000000";
    ectx.fillRect(0, 0, W, H);

    const text = (rawName ?? "").trim();
    if (text.length > 0) {
      const maxWidth = W - 230;
      const { lines, fontSize } = layoutSignLines(ctx, text, maxWidth);
      const lineHeight = fontSize * 1.18;
      const totalH = lines.length * lineHeight;
      const startY = H / 2 - totalH / 2 + lineHeight / 2;

      for (const targetCtx of [ctx, ectx]) {
        targetCtx.font = `bold ${fontSize}px "Times New Roman", Times, serif`;
        targetCtx.textAlign = "center";
        targetCtx.textBaseline = "middle";
      }

      lines.forEach((line, idx) => {
        const y = startY + idx * lineHeight;

        // Carved dark recess shadow under text on color map
        ctx.save();
        ctx.shadowColor = "rgba(12, 5, 1, 0.85)";
        ctx.shadowBlur = 8;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = "#1b0c04";
        ctx.fillText(line, W / 2, y + 3);
        ctx.restore();

        // Warm cream-gold lettering (#FFF1C9 -> #F6D88C)
        const textGrad = ctx.createLinearGradient(0, y - fontSize * 0.5, 0, y + fontSize * 0.5);
        textGrad.addColorStop(0, "#FFF7DF");
        textGrad.addColorStop(0.55, "#F9E3A6");
        textGrad.addColorStop(1, "#E7C273");
        ctx.save();
        ctx.shadowColor = "rgba(255, 224, 150, 0.28)";
        ctx.shadowBlur = 10;
        ctx.fillStyle = textGrad;
        ctx.fillText(line, W / 2, y);
        ctx.restore();

        // Subtle self-illumination map so cream-gold text stays readable even in moonlight mode
        ectx.save();
        ectx.fillStyle = "#9e8148";
        ectx.fillText(line, W / 2, y);
        ectx.restore();
      });
    }

    map.needsUpdate = true;
    emissiveMap.needsUpdate = true;
  }

  updateText("");
  return { map, emissiveMap, updateText };
}

/**
 * Procedural hardwood plank floor texture + roughness map.
 */
export function createWoodFloorTextures(maxAnisotropy = 4) {
  const size = 1024;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext("2d");

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext("2d");

  const rand = seededRandom(88421);
  const planks = 8;
  const plankH = size / planks;

  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    const jointOffset = Math.floor(rand() * size);
    const segments = [
      { x: 0, w: jointOffset },
      { x: jointOffset, w: size - jointOffset },
    ];

    for (const seg of segments) {
      if (seg.w <= 2) continue;
      const tone = 38 + Math.floor(rand() * 20);
      const r = tone + 28;
      const g = Math.floor(tone * 0.78) + 8;
      const b = Math.floor(tone * 0.45);
      ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      ctx.fillRect(seg.x, y0, seg.w, plankH);

      const roughVal = 115 + Math.floor(rand() * 45);
      rctx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
      rctx.fillRect(seg.x, y0, seg.w, plankH);

      // Wood grain lines per plank
      for (let gLine = 0; gLine < 26; gLine++) {
        const gy = y0 + rand() * plankH;
        const alpha = 0.06 + rand() * 0.1;
        ctx.strokeStyle = rand() > 0.5 ? `rgba(20, 10, 4, ${alpha})` : `rgba(115, 76, 44, ${alpha * 0.7})`;
        ctx.lineWidth = 1 + rand() * 2.2;
        ctx.beginPath();
        ctx.moveTo(seg.x, gy);
        for (let gx = seg.x; gx <= seg.x + seg.w; gx += 40) {
          ctx.lineTo(gx, gy + Math.sin(gx * 0.015 + gLine) * 2.5);
        }
        ctx.stroke();
      }
    }

    // Horizontal plank seam
    ctx.fillStyle = "rgba(15, 8, 4, 0.75)";
    ctx.fillRect(0, y0, size, 3);
    rctx.fillStyle = "rgb(235, 235, 235)";
    rctx.fillRect(0, y0, size, 3);

    // Vertical end joint
    ctx.fillRect(jointOffset, y0, 3, plankH);
    rctx.fillRect(jointOffset, y0, 3, plankH);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.4, 2.4);
  map.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2.4, 2.4);
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, roughnessMap };
}

/**
 * Cozy woven circular rug texture under the Christmas tree.
 */
export function createRugTexture(maxAnisotropy = 4) {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const cx = size / 2;
  const cy = size / 2;
  const rand = seededRandom(55123);

  ctx.fillStyle = "#5c2726";
  ctx.fillRect(0, 0, size, size);

  // Concentric braided wool rings
  const rings = [
    { r: 510, color: "#6b2626" },
    { r: 472, color: "#c9b393" },
    { r: 446, color: "#7e2d2c" },
    { r: 416, color: "#d7c5a9" },
    { r: 345, color: "#8c3532" },
    { r: 270, color: "#b69871" },
    { r: 195, color: "#6a2727" },
    { r: 115, color: "#c8b290" },
  ];

  for (const ring of rings) {
    ctx.fillStyle = ring.color;
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine woven knit speckles
  for (let i = 0; i < 6500; i++) {
    const angle = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 498;
    const x = cx + Math.cos(angle) * rad;
    const y = cy + Math.sin(angle) * rad;
    ctx.strokeStyle = rand() > 0.5 ? "rgba(255,245,230,0.09)" : "rgba(25,10,8,0.12)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, angle - 0.04, angle + 0.04);
    ctx.stroke();
    if (i % 5 === 0) {
      ctx.fillStyle = "rgba(255,240,220,0.04)";
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;
  return map;
}

/**
 * Warm dark matte plaster wall texture.
 */
export function createWallTexture(maxAnisotropy = 4) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const rand = seededRandom(11923);

  ctx.fillStyle = "#2b211e";
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 3;
    ctx.fillStyle = rand() > 0.5 ? "rgba(255, 225, 195, 0.028)" : "rgba(10, 6, 5, 0.045)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  map.anisotropy = maxAnisotropy;
  return map;
}

/**
 * Festive crimson & gold patterned wrapping paper for the single gift box.
 */
export function createGiftWrapTexture(maxAnisotropy = 4) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, "#9e1c26");
  grad.addColorStop(0.5, "#b3212d");
  grad.addColorStop(1, "#89151e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle gold diagonal lattice + small stars
  ctx.strokeStyle = "rgba(246, 206, 120, 0.22)";
  ctx.lineWidth = 2;
  const step = 64;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, size);
    ctx.lineTo(i + size, 0);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(255, 228, 158, 0.42)";
  for (let y = 32; y < size; y += step) {
    for (let x = 32; x < size; x += step) {
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.5, 1.5);
  map.anisotropy = maxAnisotropy;
  return map;
}

/**
 * Distinct luxury wrapping paper textures for the 3 additional gift choice boxes.
 * variant: "ysl" | "bag" | "bracelet"
 */
export function createChoiceWrapTexture(variant, maxAnisotropy = 4) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (variant === "ysl") {
    // Velvet obsidian black & champagne-gold couture stripe
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, "#171419");
    grad.addColorStop(0.5, "#241f27");
    grad.addColorStop(1, "#120f14");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = "rgba(232, 195, 108, 0.24)";
    ctx.lineWidth = 3;
    for (let i = -size; i < size * 2; i += 48) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(248, 220, 146, 0.34)";
    for (let y = 24; y < size; y += 64) {
      for (let x = 24; x < size; x += 64) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (variant === "bag") {
    // Deep emerald green & soft gold woven chevron/grid
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, "#134739");
    grad.addColorStop(0.5, "#195c49");
    grad.addColorStop(1, "#0f382d");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.strokeStyle = "rgba(238, 214, 158, 0.22)";
    ctx.lineWidth = 2;
    for (let p = 0; p < size; p += 48) {
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255, 240, 200, 0.14)";
    ctx.lineWidth = 1.5;
    for (let i = -size; i < size * 2; i += 96) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + size, size);
      ctx.stroke();
    }
  } else {
    // Pearl blush-ivory & delicate rose-gold sparkle dots
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, "#f2e1d9");
    grad.addColorStop(0.5, "#ead2c8");
    grad.addColorStop(1, "#dfc0b5");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = "rgba(196, 122, 108, 0.28)";
    for (let y = 20; y < size; y += 44) {
      const offset = (Math.floor(y / 44) % 2) * 22;
      for (let x = offset; x < size; x += 44) {
        ctx.beginPath();
        ctx.arc(x, y, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = "rgba(255, 250, 245, 0.35)";
    ctx.lineWidth = 1.5;
    for (let i = -size; i < size * 2; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, size);
      ctx.lineTo(i + size, 0);
      ctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1.2, 1.2);
  map.anisotropy = maxAnisotropy;
  return map;
}

/**
 * Crisp boutique gift tag rendered as CanvasTexture (512x192) for the front of each choice box.
 */
export function createGiftTagTexture(label, theme = "dark", maxAnisotropy = 4) {
  const W = 512;
  const H = 192;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  const emCanvas = document.createElement("canvas");
  emCanvas.width = W;
  emCanvas.height = H;
  const ectx = emCanvas.getContext("2d");

  const bg = theme === "ysl" ? "#19151c" : theme === "bag" ? "#fff6e5" : "#fffaf7";
  const border = theme === "ysl" ? "#e4be66" : theme === "bag" ? "#c29340" : "#b8685c";
  const fg = theme === "ysl" ? "#fce4a4" : theme === "bag" ? "#113e30" : "#5e211e";

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  roundRectPath(ctx, 12, 12, W - 24, H - 24, 24);
  ctx.stroke();

  ctx.strokeStyle = border;
  ctx.lineWidth = 3;
  roundRectPath(ctx, 26, 26, W - 52, H - 52, 16);
  ctx.stroke();

  ctx.font = `bold 86px "Times New Roman", Times, serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = fg;
  ctx.fillText(label, W / 2, H / 2 + 2);

  ectx.fillStyle = "#000000";
  ectx.fillRect(0, 0, W, H);
  ectx.fillStyle = theme === "ysl" ? "#100d12" : "#221b17";
  ectx.fillRect(20, 20, W - 40, H - 40);
  ectx.font = `bold 86px "Times New Roman", Times, serif`;
  ectx.textAlign = "center";
  ectx.textBaseline = "middle";
  ectx.fillStyle = theme === "ysl" ? "#8c7036" : theme === "bag" ? "#1a3c30" : "#3a1b19";
  ectx.fillText(label, W / 2, H / 2 + 2);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = maxAnisotropy;

  return { map, emissiveMap };
}

/**
 * Soft radial glow sprite texture for LED halos, star aura, and moonlight.
 */
export function createGlowTexture() {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.22, "rgba(255, 255, 255, 0.68)");
  grad.addColorStop(0.55, "rgba(255, 255, 255, 0.18)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft translucent snowflake sprite texture for outdoor falling snow.
 */
export function createSnowflakeTexture() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(245, 250, 255, 0.95)");
  grad.addColorStop(0.45, "rgba(220, 238, 255, 0.58)");
  grad.addColorStop(1, "rgba(200, 225, 255, 0)");

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
