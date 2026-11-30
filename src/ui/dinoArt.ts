import type { Particle } from '../physics/engine2d';

function drawPalmTree(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  scale: number,
  timeSec: number,
  flip = 1
): void {
  ctx.save();
  ctx.translate(baseX, baseY);
  ctx.scale(flip * scale, scale);
  const sway = Math.sin(timeSec * 1.4 + baseX * 0.01) * 4;

  // Curved segmented trunk
  ctx.strokeStyle = '#8c5a32';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(14, -55, 24 + sway * 0.4, -110);
  ctx.stroke();

  ctx.strokeStyle = '#a97142';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-2, -6);
  ctx.quadraticCurveTo(10, -55, 21 + sway * 0.4, -108);
  ctx.stroke();

  // Layered lush palm fronds
  const topX = 24 + sway * 0.4;
  const topY = -110;
  const fronds: Array<[number, number, string]> = [
    [-58, -16, '#229954'],
    [-46, -42, '#2ecc71'],
    [12, -52, '#27ae60'],
    [60, -28, '#2ecc71'],
    [54, 6, '#1e8449'],
  ];
  for (const [dx, dy, color] of fronds) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(topX + dx * 0.55, topY + dy - 18, topX + dx + sway * 0.6, topY + dy + 8);
    ctx.quadraticCurveTo(topX + dx * 0.45, topY + dy + 2, topX, topY + 6);
    ctx.closePath();
    ctx.fill();
  }

  // Coconuts
  ctx.fillStyle = '#6e3f1d';
  ctx.beginPath();
  ctx.arc(topX - 4, topY + 7, 5, 0, Math.PI * 2);
  ctx.arc(topX + 6, topY + 8, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function drawSkyAndVolcano(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  timeSec: number,
  groundY: number,
  moonMode = false
): void {
  // 1. Multi-stop storybook sky
  const sky = ctx.createLinearGradient(0, 0, 0, groundY);
  if (moonMode) {
    sky.addColorStop(0, '#0f173d');
    sky.addColorStop(0.55, '#1e2f6b');
    sky.addColorStop(1, '#3b5299');
  } else {
    sky.addColorStop(0, '#3ab4f2');
    sky.addColorStop(0.55, '#8ee0ff');
    sky.addColorStop(1, '#fff6d6');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Twinkling stars in Moon Mode
  if (moonMode) {
    ctx.save();
    for (let i = 0; i < 24; i++) {
      const sx = ((i * 197 + 41) % w);
      const sy = ((i * 89 + 23) % Math.max(80, groundY - 40));
      const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(timeSec * 2.2 + i));
      ctx.fillStyle = `rgba(255, 250, 210, ${twinkle.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3) + 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Radiant Sun / Moon with soft glow & rotating rays
  const sunX = w - 92;
  const sunY = 66;
  ctx.save();
  const halo = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 76);
  if (moonMode) {
    halo.addColorStop(0, 'rgba(255, 249, 196, 0.55)');
    halo.addColorStop(1, 'rgba(255, 249, 196, 0)');
  } else {
    halo.addColorStop(0, 'rgba(255, 232, 102, 0.65)');
    halo.addColorStop(1, 'rgba(255, 232, 102, 0)');
  }
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 76, 0, Math.PI * 2);
  ctx.fill();

  if (!moonMode) {
    ctx.translate(sunX, sunY);
    ctx.rotate(timeSec * 0.14);
    ctx.fillStyle = 'rgba(255, 240, 145, 0.35)';
    for (let i = 0; i < 10; i++) {
      ctx.rotate((Math.PI * 2) / 10);
      ctx.beginPath();
      ctx.moveTo(-5, -34);
      ctx.lineTo(0, -52);
      ctx.lineTo(5, -34);
      ctx.closePath();
      ctx.fill();
    }
    ctx.setTransform(ctx.getTransform());
  }
  ctx.restore();

  ctx.save();
  ctx.fillStyle = moonMode ? '#fef9c3' : '#ffe14d';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 29, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3. Soft storybook layered clouds
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const cx = ((i * w * 0.29 + timeSec * (8 + i * 3)) % (w + 180)) - 90;
    const cy = 50 + (i % 2) * 32;
    ctx.fillStyle = moonMode ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.arc(cx + 22, cy - 10, 28, 0, Math.PI * 2);
    ctx.arc(cx + 48, cy - 4, 24, 0, Math.PI * 2);
    ctx.arc(cx + 66, cy + 4, 17, 0, Math.PI * 2);
    ctx.fill();
    if (!moonMode) {
      ctx.fillStyle = 'rgba(219, 244, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(cx + 32, cy + 12, 42, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 4. Distant misty mountains
  ctx.save();
  ctx.fillStyle = moonMode ? '#273669' : '#7dd3c8';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.quadraticCurveTo(w * 0.14, groundY - 95, w * 0.32, groundY - 22);
  ctx.quadraticCurveTo(w * 0.54, groundY - 110, w * 0.76, groundY - 25);
  ctx.quadraticCurveTo(w * 0.9, groundY - 82, w, groundY - 12);
  ctx.lineTo(w, groundY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 5. Storybook cartoon volcano with warm glow & gentle smoke rings
  const vx = w * 0.2;
  ctx.save();
  const volGrad = ctx.createLinearGradient(vx, groundY - 125, vx, groundY);
  volGrad.addColorStop(0, moonMode ? '#4a3d69' : '#9c6644');
  volGrad.addColorStop(1, moonMode ? '#2f2745' : '#6f4528');
  ctx.fillStyle = volGrad;
  ctx.beginPath();
  ctx.moveTo(vx - 110, groundY);
  ctx.quadraticCurveTo(vx - 48, groundY - 65, vx - 24, groundY - 118);
  ctx.lineTo(vx + 24, groundY - 118);
  ctx.quadraticCurveTo(vx + 48, groundY - 65, vx + 110, groundY);
  ctx.closePath();
  ctx.fill();

  // Molten lava rim & trickle
  ctx.fillStyle = '#ff6b35';
  ctx.beginPath();
  ctx.ellipse(vx, groundY - 117, 25, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffbe0b';
  ctx.beginPath();
  ctx.ellipse(vx, groundY - 117, 15, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft rising puffs
  for (let p = 0; p < 2; p++) {
    const phase = (timeSec * 0.45 + p * 0.5) % 1;
    const py = groundY - 130 - phase * 42;
    const px = vx + Math.sin(timeSec * 2 + p * 3) * 8;
    ctx.fillStyle = `rgba(255, 255, 255, ${(0.55 * (1 - phase)).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(px, py, 10 + phase * 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 6. Lush rolling mid-ground hills & palm trees
  ctx.fillStyle = moonMode ? '#2b5863' : '#5bd17c';
  ctx.beginPath();
  ctx.ellipse(w * 0.28, groundY + 14, w * 0.42, 52, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = moonMode ? '#224a54' : '#46c169';
  ctx.beginPath();
  ctx.ellipse(w * 0.74, groundY + 18, w * 0.46, 62, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Swaying palms at left & right edges
  drawPalmTree(ctx, w * 0.04, groundY + 6, 0.82, timeSec, 1);
  drawPalmTree(ctx, w * 0.95, groundY + 6, 0.9, timeSec + 1.5, -1);

  // Foreground meadow gradient
  const groundGrad = ctx.createLinearGradient(0, groundY, 0, h);
  if (moonMode) {
    groundGrad.addColorStop(0, '#2c5e63');
    groundGrad.addColorStop(1, '#1a3b40');
  } else {
    groundGrad.addColorStop(0, '#52cc6b');
    groundGrad.addColorStop(1, '#2da44e');
  }
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, groundY, w, h - groundY);

  // Sunlit grass highlight rim
  ctx.fillStyle = moonMode ? '#3d7980' : '#7ae582';
  ctx.fillRect(0, groundY, w, 9);

  // Cute tiny storybook wildflowers along meadow edge
  if (!moonMode) {
    const flowerColors = ['#fff066', '#ff8fab', '#ffffff', '#ffd166'];
    for (let i = 0; i < 8; i++) {
      const fx = w * (0.08 + i * 0.12);
      const fy = groundY + 18 + (i % 2) * 14;
      ctx.fillStyle = flowerColors[i % flowerColors.length];
      ctx.beginPath();
      ctx.arc(fx, fy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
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
    timeSec?: number;
  } = {}
): void {
  const scale = opts.scale ?? 1;
  const t = opts.timeSec ?? 0;
  const celebrateHop = opts.mood === 'celebrate' ? Math.abs(Math.sin(t * 9)) * 16 : 0;
  const idleBreathe = Math.sin(t * 3.2) * 0.025;
  const sx = (opts.squashX ?? 1 - idleBreathe) * (opts.facingLeft ? -1 : 1) * scale;
  const sy = (opts.squashY ?? 1 + idleBreathe) * scale;

  ctx.save();
  ctx.translate(x, y);

  // Soft ground shadow (shrinks slightly when jumping in celebration)
  ctx.fillStyle = 'rgba(15, 35, 25, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 5, Math.max(16, 32 * scale - celebrateHop * 0.4), 8 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -celebrateHop);
  ctx.scale(sx, sy);

  // Shaded body gradient
  const bodyGrad = ctx.createLinearGradient(-20, -68, 22, -4);
  bodyGrad.addColorStop(0, '#5ce67e');
  bodyGrad.addColorStop(0.55, '#2ec46b');
  bodyGrad.addColorStop(1, '#1d964f');

  // Expressive tail with gentle wag
  const wag = Math.sin(t * 4.5) * 4;
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-14, -24);
  ctx.quadraticCurveTo(-50, -26 + wag, -54, -44 + wag);
  ctx.quadraticCurveTo(-36, -6, -10, -10);
  ctx.closePath();
  ctx.fill();

  // Warm tangerine crest spikes
  ctx.fillStyle = '#ff9f1c';
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 1.6;
  const spikes: Array<[number, number]> = [
    [-25, -28],
    [-15, -42],
    [-4, -58],
    [6, -70],
  ];
  for (const [px, py] of spikes) {
    ctx.beginPath();
    ctx.moveTo(px - 6, py + 9);
    ctx.quadraticCurveTo(px, py - 7, px + 6, py + 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Sturdy legs & toes
  ctx.fillStyle = '#1b8a48';
  ctx.beginPath();
  ctx.roundRect(-16, -15, 13, 18, 6);
  ctx.roundRect(4, -15, 13, 18, 6);
  ctx.fill();

  // Plump friendly body
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, -30, 24, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft creamy belly
  const bellyGrad = ctx.createLinearGradient(0, -42, 0, -10);
  bellyGrad.addColorStop(0, '#e8ffcb');
  bellyGrad.addColorStop(1, '#b7f7c4');
  ctx.fillStyle = bellyGrad;
  ctx.beginPath();
  ctx.ellipse(6, -26, 13, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute dappled spots on back
  ctx.fillStyle = 'rgba(20, 110, 58, 0.35)';
  ctx.beginPath();
  ctx.arc(-13, -34, 4.5, 0, Math.PI * 2);
  ctx.arc(-8, -22, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Cute waving front arm
  ctx.strokeStyle = '#1f9d55';
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (opts.mood === 'celebrate') {
    ctx.moveTo(14, -34);
    ctx.lineTo(28, -50 - Math.sin(t * 14) * 5);
  } else if (opts.mood === 'curious') {
    ctx.moveTo(10, -34);
    ctx.lineTo(8, -68);
  } else {
    ctx.moveTo(14, -32);
    ctx.lineTo(26, -27);
  }
  ctx.stroke();

  // Big adorable cartoon head
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(15, -55, 22, 20, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Rosy cheek blush
  ctx.fillStyle = 'rgba(255, 120, 150, 0.45)';
  ctx.beginPath();
  ctx.ellipse(16, -47, 6.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute nostril
  ctx.fillStyle = '#156d38';
  ctx.beginPath();
  ctx.arc(31, -55, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Glossy eye with occasional natural blink & pointer tracking
  const blinking = Math.sin(t * 1.1) > 0.985;
  if (blinking) {
    ctx.strokeStyle = '#182436';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(21, -58, 6, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(21, -59, 8.5, 0, Math.PI * 2);
    ctx.fill();

    let pupilDx = 2;
    let pupilDy = 0;
    if (opts.lookAtX !== undefined && opts.lookAtY !== undefined) {
      const angle = Math.atan2(opts.lookAtY - (y - 59), (opts.lookAtX - x) * (opts.facingLeft ? -1 : 1));
      pupilDx = Math.cos(angle) * 3.2;
      pupilDy = Math.sin(angle) * 3.2;
    }
    ctx.fillStyle = '#162030';
    ctx.beginPath();
    ctx.arc(21 + pupilDx, -59 + pupilDy, 4.4, 0, Math.PI * 2);
    ctx.fill();

    // Specular eye sparkle
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(22.5 + pupilDx * 0.7, -60.8 + pupilDy * 0.7, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive storybook mouth
  ctx.strokeStyle = '#182436';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (opts.mood === 'curious') {
    ctx.arc(26, -46, 4.2, 0, Math.PI * 2);
    ctx.stroke();
  } else if (opts.mood === 'celebrate') {
    ctx.fillStyle = '#ff6b8b';
    ctx.arc(24, -48, 8, 0.05 * Math.PI, 0.95 * Math.PI);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.moveTo(18, -47);
    ctx.quadraticCurveTo(26, -40, 34, -48);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawTriceratops(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  happy = true,
  timeSec = 0
): void {
  const bob = happy ? Math.abs(Math.sin(timeSec * 5)) * 4 : 0;
  ctx.save();
  ctx.translate(x, y - bob);

  // Scalloped royal frill
  const frillGrad = ctx.createRadialGradient(8, -42, 6, 8, -42, 30);
  frillGrad.addColorStop(0, '#9d7dff');
  frillGrad.addColorStop(1, '#6842e3');
  ctx.fillStyle = frillGrad;
  ctx.beginPath();
  ctx.arc(10, -40, 27, Math.PI * 0.7, Math.PI * 1.9);
  ctx.fill();

  // Frill dots
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(-6, -52, 4, 0, Math.PI * 2);
  ctx.arc(4, -60, 4, 0, Math.PI * 2);
  ctx.arc(18, -60, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Shaded body
  const bodyGrad = ctx.createLinearGradient(-30, -46, 20, -4);
  bodyGrad.addColorStop(0, '#b69cff');
  bodyGrad.addColorStop(1, '#7c57f2');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(-8, -24, 29, 21, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.fillStyle = '#6842e3';
  ctx.beginPath();
  ctx.roundRect(-27, -13, 13, 15, 6);
  ctx.roundRect(2, -13, 13, 15, 6);
  ctx.fill();

  // Head
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(22, -32, 20, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3 Iconic Shaded Ivory Horns
  ctx.fillStyle = '#fff8dc';
  ctx.strokeStyle = '#d4b46a';
  ctx.lineWidth = 1.5;
  const horns: [number, number, number, number, number, number][] = [
    [22, -45, 35, -62, 30, -42],
    [12, -46, 20, -64, 22, -45],
    [35, -36, 47, -44, 38, -29],
  ];
  for (const [x1, y1, x2, y2, x3, y3] of horns) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Rosy cheek
  ctx.fillStyle = 'rgba(255, 130, 170, 0.45)';
  ctx.beginPath();
  ctx.ellipse(21, -27, 5.5, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glossy eye with catchlight
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(26, -35, 6.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#182436';
  ctx.beginPath();
  ctx.arc(28, -35, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(29.2, -36.4, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Smile
  ctx.strokeStyle = '#182436';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (happy) {
    ctx.moveTo(22, -25);
    ctx.quadraticCurveTo(30, -18, 37, -26);
  } else {
    ctx.moveTo(24, -24);
    ctx.lineTo(34, -24);
  }
  ctx.stroke();

  ctx.restore();
}

export function drawOrange(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  opts: { scale?: number; glowing?: boolean; shadow?: boolean } = {}
): void {
  const s = opts.scale ?? 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  if (opts.glowing) {
    ctx.fillStyle = 'rgba(255, 224, 102, 0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, radius + 8, 0, Math.PI * 2);
    ctx.fill();
  }

  if (opts.shadow !== false) {
    ctx.fillStyle = 'rgba(70, 35, 10, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.92, radius * 0.85, radius * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Juicy spherical orange gradient
  const grad = ctx.createRadialGradient(
    -radius * 0.34,
    -radius * 0.36,
    radius * 0.14,
    0,
    0,
    radius
  );
  grad.addColorStop(0, '#ffe066');
  grad.addColorStop(0.35, '#ff9f1c');
  grad.addColorStop(0.85, '#f97316');
  grad.addColorStop(1, '#c2410c');

  ctx.fillStyle = grad;
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle citrus dimples
  ctx.fillStyle = 'rgba(180, 65, 10, 0.22)';
  const dots: Array<[number, number]> = [
    [radius * 0.36, radius * 0.2],
    [radius * 0.18, radius * 0.48],
    [radius * 0.52, -radius * 0.08],
    [-radius * 0.3, radius * 0.38],
  ];
  for (const [dx, dy] of dots) {
    ctx.beginPath();
    ctx.arc(dx, dy, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy shine highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.34, -radius * 0.34, radius * 0.26, radius * 0.16, -0.55, 0, Math.PI * 2);
  ctx.fill();

  // Stem & bright green leaf
  ctx.strokeStyle = '#6b4226';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -radius + 2);
  ctx.lineTo(2, -radius - 7);
  ctx.stroke();

  ctx.fillStyle = '#22c55e';
  ctx.strokeStyle = '#15803d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(2, -radius - 3);
  ctx.quadraticCurveTo(radius * 0.52, -radius - 13, radius * 0.62, -radius - 2);
  ctx.quadraticCurveTo(radius * 0.26, -radius + 3, 2, -radius - 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawPicnicBasket(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  count: number,
  highlight: boolean
): void {
  ctx.save();

  // Soft shadow
  ctx.fillStyle = 'rgba(20, 45, 30, 0.18)';
  ctx.beginPath();
  ctx.roundRect(x + 4, y + 8, w, h, 28);
  ctx.fill();

  // Warm woven basket base
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#fff4d6');
  grad.addColorStop(1, '#f4c675');
  ctx.fillStyle = grad;
  ctx.strokeStyle = highlight ? '#ff6b35' : '#b4691e';
  ctx.lineWidth = highlight ? 6 : 5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 28);
  ctx.fill();
  ctx.stroke();

  // Subtle woven lines
  ctx.strokeStyle = 'rgba(180, 105, 30, 0.16)';
  ctx.lineWidth = 2;
  for (let gy = y + 26; gy < y + h - 14; gy += 24) {
    ctx.beginPath();
    ctx.moveTo(x + 14, gy);
    ctx.lineTo(x + w - 14, gy);
    ctx.stroke();
  }

  // Cheerful red-and-white gingham picnic rim across top edge
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.roundRect(x + 12, y - 6, w - 24, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (let sx = x + 22; sx < x + w - 28; sx += 26) {
    ctx.fillRect(sx, y - 5, 12, 12);
  }

  // Big clear count badge
  const bx = x + w * 0.5;
  const by = y - 16;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ea580c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(bx - 52, by - 20, 104, 40, 20);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#162436';
  ctx.font = '800 24px "Baloo 2", "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`🍊 ${count}`, bx, by + 1);

  ctx.restore();
}

export function drawDinoBag(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  currentCount: number,
  targetCount: number,
  highlight: boolean,
  timeSec: number
): void {
  ctx.save();

  if (highlight) {
    const pulse = 6 + Math.sin(timeSec * 8) * 4;
    ctx.fillStyle = 'rgba(255, 224, 102, 0.45)';
    ctx.beginPath();
    ctx.roundRect(x - pulse, y - pulse, w + pulse * 2, h + pulse * 2, 34);
    ctx.fill();
  }

  // Soft drop shadow
  ctx.fillStyle = 'rgba(15, 35, 50, 0.2)';
  ctx.beginPath();
  ctx.roundRect(x + 5, y + 8, w, h, 30);
  ctx.fill();

  // Backpack straps
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(x + w * 0.24, y - 22, w * 0.52, 34, 16);
  ctx.stroke();

  // Teal storybook dino backpack body
  const bagGrad = ctx.createLinearGradient(x, y, x, y + h);
  bagGrad.addColorStop(0, '#5ce1e6');
  bagGrad.addColorStop(0.5, '#22b8cf');
  bagGrad.addColorStop(1, '#10899e');
  ctx.fillStyle = bagGrad;
  ctx.strokeStyle = highlight ? '#ffca28' : '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 30);
  ctx.fill();
  ctx.stroke();

  // Open mouth inner pocket (shows oranges sitting snugly inside!)
  ctx.fillStyle = '#0e697a';
  ctx.beginPath();
  ctx.roundRect(x + 12, y + 18, w - 24, h - 34, 22);
  ctx.fill();

  // Stitched inner border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.setLineDash([7, 6]);
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x + 16, y + 22, w - 32, h - 42, 18);
  ctx.stroke();
  ctx.setLineDash([]);

  // Clear count / target pill at top of Dino's bag
  const bx = x + w * 0.5;
  const by = y - 16;
  const matched = currentCount === targetCount;
  const tooMany = currentCount > targetCount;

  ctx.fillStyle = matched ? '#dcfce7' : tooMany ? '#fef3c7' : '#ffffff';
  ctx.strokeStyle = matched ? '#16a34a' : tooMany ? '#f59e0b' : '#0284c7';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(bx - 64, by - 20, 128, 40, 20);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#162436';
  ctx.font = '800 24px "Baloo 2", "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`🎒 ${currentCount} / ${targetCount}`, bx, by + 1);

  ctx.restore();
}

export function drawGuidedArrow(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  timeSec: number
): void {
  const midX = (fromX + toX) * 0.5;
  const midY = Math.min(fromY, toY) - 65;

  ctx.save();
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const inv = 1 - t;
    const px = inv * inv * fromX + 2 * inv * t * midX + t * t * toX;
    const py = inv * inv * fromY + 2 * inv * t * midY + t * t * toY;
    const wave = (timeSec * 2.2 - t) % 1;
    const alpha = 0.25 + 0.65 * Math.max(0, Math.sin(wave * Math.PI));
    ctx.fillStyle = `rgba(255, 193, 7, ${alpha.toFixed(2)})`;
    ctx.strokeStyle = `rgba(234, 88, 12, ${(alpha * 0.85).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, 5 + (i === 10 ? 3 : 0), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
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
  const r = isTen ? 28 : isFive ? 22 : 15;

  ctx.save();
  ctx.translate(x, y);

  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.2);
  if (isTen) {
    grad.addColorStop(0, '#fff07c');
    grad.addColorStop(0.55, '#ffb703');
    grad.addColorStop(1, '#d97706');
  } else if (isFive) {
    grad.addColorStop(0, '#ffd199');
    grad.addColorStop(0.55, '#fb8500');
    grad.addColorStop(1, '#c2410c');
  } else {
    grad.addColorStop(0, '#a5f3fc');
    grad.addColorStop(0.55, '#38bdf8');
    grad.addColorStop(1, '#0284c7');
  }

  ctx.fillStyle = grad;
  ctx.strokeStyle = isTen ? '#92400e' : isFive ? '#9a3412' : '#0369a1';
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
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.beginPath();
  ctx.arc(-r * 0.32, -r * 0.34, r * 0.24, 0, Math.PI * 2);
  ctx.fill();

  // Numeral
  ctx.fillStyle = '#162436';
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
