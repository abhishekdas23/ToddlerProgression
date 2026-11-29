import type { Particle } from '../physics/engine2d';

export function drawSkyAndVolcano(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  groundY: number,
  moonMode = false
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  if (moonMode) {
    sky.addColorStop(0, '#131d47');
    sky.addColorStop(1, '#2b3f7e');
  } else {
    sky.addColorStop(0, '#5ec8ff');
    sky.addColorStop(1, '#c9f4ff');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Sun or Moon
  ctx.save();
  ctx.fillStyle = moonMode ? '#f6f3c2' : '#ffe156';
  ctx.beginPath();
  ctx.arc(w - 92, 66, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Soft drifting clouds
  ctx.save();
  ctx.fillStyle = moonMode ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.82)';
  for (let i = 0; i < 3; i++) {
    const cx = ((i * w * 0.36 + timeSec * (12 + i * 4)) % (w + 140)) - 70;
    const cy = 54 + i * 24;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.arc(cx + 22, cy - 8, 28, 0, Math.PI * 2);
    ctx.arc(cx + 46, cy, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Friendly cartoon volcano silhouette
  const vx = w * 0.18;
  ctx.save();
  ctx.fillStyle = moonMode ? '#3b3355' : '#8b5e3c';
  ctx.beginPath();
  ctx.moveTo(vx - 115, groundY);
  ctx.lineTo(vx - 26, groundY - 125);
  ctx.lineTo(vx + 26, groundY - 125);
  ctx.lineTo(vx + 115, groundY);
  ctx.closePath();
  ctx.fill();

  // Lava rim
  ctx.fillStyle = '#ff6b35';
  ctx.beginPath();
  ctx.ellipse(vx, groundY - 124, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Gentle smoke puffs
  const puffY = groundY - 142 - ((timeSec * 22) % 36);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.arc(vx + Math.sin(timeSec * 2) * 8, puffY, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rolling prehistoric hills & lush ground
  ctx.fillStyle = moonMode ? '#2f5d62' : '#55c57a';
  ctx.beginPath();
  ctx.ellipse(w * 0.65, groundY + 12, w * 0.45, 58, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = moonMode ? '#24464b' : '#3fb967';
  ctx.fillRect(0, groundY, w, h - groundY);
  ctx.fillStyle = moonMode ? '#3a6f75' : '#65d685';
  ctx.fillRect(0, groundY, w, 10);
}

export function drawRaptor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  opts: {
    scale?: number;
    squashX?: number;
    squashY?: number;
    lookAtX?: number;
    lookAtY?: number;
    mood?: 'happy' | 'curious' | 'celebrate';
    facingLeft?: boolean;
  } = {}
): void {
  const scale = opts.scale ?? 1;
  const sx = (opts.squashX ?? 1) * (opts.facingLeft ? -1 : 1) * scale;
  const sy = (opts.squashY ?? 1) * scale;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sx, sy);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 28, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tail
  ctx.fillStyle = '#2ec46b';
  ctx.beginPath();
  ctx.moveTo(-14, -22);
  ctx.quadraticCurveTo(-48, -28, -50, -40);
  ctx.quadraticCurveTo(-34, -10, -10, -10);
  ctx.closePath();
  ctx.fill();

  // Spikes
  ctx.fillStyle = '#ff9f1c';
  const spikes = [
    [-22, -26],
    [-12, -40],
    [-2, -56],
  ];
  for (const [px, py] of spikes) {
    ctx.beginPath();
    ctx.moveTo(px - 6, py + 8);
    ctx.lineTo(px, py - 5);
    ctx.lineTo(px + 6, py + 8);
    ctx.closePath();
    ctx.fill();
  }

  // Legs
  ctx.fillStyle = '#209c53';
  ctx.beginPath();
  ctx.roundRect(-14, -14, 11, 16, 5);
  ctx.roundRect(4, -14, 11, 16, 5);
  ctx.fill();

  // Body & belly
  ctx.fillStyle = '#2ec46b';
  ctx.beginPath();
  ctx.ellipse(0, -28, 22, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#b7f7c4';
  ctx.beginPath();
  ctx.ellipse(5, -24, 12, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = '#2ec46b';
  ctx.beginPath();
  ctx.arc(14, -52, 19, 0, Math.PI * 2);
  ctx.fill();

  // Eye with gentle pupil tracking
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(21, -56, 7.5, 0, Math.PI * 2);
  ctx.fill();

  let pupilDx = 2;
  let pupilDy = 0;
  if (opts.lookAtX !== undefined && opts.lookAtY !== undefined) {
    const angle = Math.atan2(opts.lookAtY - (y - 56), (opts.lookAtX - x) * (opts.facingLeft ? -1 : 1));
    pupilDx = Math.cos(angle) * 3;
    pupilDy = Math.sin(angle) * 3;
  }
  ctx.fillStyle = '#192231';
  ctx.beginPath();
  ctx.arc(21 + pupilDx, -56 + pupilDy, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Mouth expression
  ctx.strokeStyle = '#192231';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (opts.mood === 'curious') {
    ctx.arc(24, -44, 4, 0, Math.PI * 2);
  } else if (opts.mood === 'celebrate') {
    ctx.arc(22, -46, 7, 0.1 * Math.PI, 0.9 * Math.PI);
  } else {
    ctx.moveTo(16, -45);
    ctx.quadraticCurveTo(24, -40, 30, -46);
  }
  ctx.stroke();

  // Curious head-scratch arm when wrong hop happens
  if (opts.mood === 'curious') {
    ctx.strokeStyle = '#209c53';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(8, -34);
    ctx.lineTo(10, -68);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawTriceratops(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  happy = true
): void {
  ctx.save();
  ctx.translate(x, y);

  // Frill
  ctx.fillStyle = '#7b5cff';
  ctx.beginPath();
  ctx.arc(10, -40, 26, Math.PI * 0.7, Math.PI * 1.9);
  ctx.fill();

  // Body
  ctx.fillStyle = '#9b7dff';
  ctx.beginPath();
  ctx.ellipse(-8, -24, 28, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = '#6f4de8';
  ctx.beginPath();
  ctx.roundRect(-26, -12, 12, 14, 5);
  ctx.roundRect(2, -12, 12, 14, 5);
  ctx.fill();

  // Head
  ctx.fillStyle = '#9b7dff';
  ctx.beginPath();
  ctx.ellipse(22, -32, 19, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3 Iconic Horns!
  ctx.fillStyle = '#fff5cc';
  const horns: [number, number, number, number, number, number][] = [
    [22, -45, 34, -60, 30, -42],
    [12, -46, 20, -62, 22, -45],
    [35, -36, 46, -43, 38, -29],
  ];
  for (const [x1, y1, x2, y2, x3, y3] of horns) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.closePath();
    ctx.fill();
  }

  // Eye
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(25, -35, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#192231';
  ctx.beginPath();
  ctx.arc(27, -35, 3, 0, Math.PI * 2);
  ctx.fill();

  // Smile
  ctx.strokeStyle = '#192231';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  if (happy) {
    ctx.moveTo(22, -25);
    ctx.quadraticCurveTo(30, -19, 36, -26);
  } else {
    ctx.moveTo(24, -24);
    ctx.lineTo(34, -24);
  }
  ctx.stroke();

  ctx.restore();
}

export function drawWeightBoulder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  value: number,
  showDots: boolean
): void {
  const isTen = value === 10;
  const isFive = value === 5;
  const r = isTen ? 28 : isFive ? 22 : 14;

  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = isTen ? '#ffb703' : isFive ? '#fb8500' : '#4cc9f0';
  ctx.strokeStyle = isTen ? '#b56500' : isFive ? '#9e4700' : '#1b7fa3';
  ctx.lineWidth = 3;

  ctx.beginPath();
  if (isTen) {
    ctx.roundRect(-r, -r, r * 2, r * 2, 12);
  } else {
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();

  // Gloss highlight
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(-r * 0.3, -r * 0.35, r * 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Numeral
  ctx.fillStyle = '#1a202c';
  ctx.font = `800 ${isTen ? 24 : isFive ? 20 : 15}px "Baloo 2", "Fredoka", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(value), 0, 1);

  if (showDots && isTen) {
    ctx.fillStyle = '#fff9db';
    for (let i = 0; i < 10; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      ctx.beginPath();
      ctx.arc(-16 + col * 8, row === 0 ? -19 : 19, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawParticles(ctx: CanvasRenderingContext2D, particles: readonly Particle[]): void {
  for (const p of particles) {
    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.translate(p.x, p.y);
    if (p.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === 'rect') {
      ctx.rotate(p.life * 6);
      ctx.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
    } else {
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
        const px = Math.cos(a) * p.size * 0.65;
        const py = Math.sin(a) * p.size * 0.65;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}
