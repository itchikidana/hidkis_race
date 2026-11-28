/* יוצור — the second character, drawn from the family's sketch (assets/yotzor-drawing.jpg):
   an oval head with one big eye, a big smile, a curl of hair and an antenna with a ball;
   an oval body with two dots and a belly button; little wings; stick arms and legs with
   round hands and feet. His arms and legs swing as he runs, his wings flap and his antenna
   bounces. His face stays the same.
   The origin (0,0) is the middle of his body. Sizes are at scale 1. */
window.YotzorArt = (() => {
  'use strict';

  const C = {
    ink: '#1f2a5c',            // the pen outline, same as Hidki's
    fill1: '#d9f3ff', fill2: '#8fd3ff', fill3: '#4fa8de',
    wing: 'rgba(235,242,255,0.85)', wingLine: '#8a94b5',
    blush: 'rgba(255,120,150,0.45)',
  };
  const BODY_RX = 15, BODY_RY = 24;
  const HEAD = { x: 0, y: -60, rx: 22, ry: 30 };
  const HIP_Y = 19, LEG = 32, FOOT_R = 6.5;
  const SHOULDER = { x: 12, y: -12 }, ARM = 30, HAND_R = 6;
  const OUTLINE = 3;
  // Body centre to the bottom of a foot when the leg points straight down.
  const FOOT_OFFSET = HIP_Y + LEG + FOOT_R + OUTLINE / 2;
  const TOP = -118; // top of the antenna ball, for placing things above him

  // Leg angles for a running phase (0 = straight down; positive swings forward).
  function legAngles(phase) {
    const s = Math.sin(phase * 1.6);
    return [s * 0.75, -s * 0.75];
  }
  // How far below the body centre the lowest foot reaches right now.
  function bottom(phase) {
    const [a, b] = legAngles(phase);
    return HIP_Y + Math.max(Math.cos(a), Math.cos(b)) * LEG + FOOT_R + OUTLINE / 2;
  }

  function limb(ctx, x0, y0, ang, len, r) {
    const ex = x0 + Math.sin(ang) * len, ey = y0 + Math.cos(ang) * len;
    ctx.strokeStyle = C.ink; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = C.ink;
    ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(ex - r * 0.3, ey - r * 0.35, r * 0.35, 0, Math.PI * 2); ctx.fill();
  }

  function wing(ctx, side, flap) {
    // angular, pencil-like wings behind the shoulders, as in the drawing
    ctx.save();
    ctx.translate(side * 8, -16);
    ctx.rotate(side * (-0.15 + flap));
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(side * 26, -10);
    ctx.lineTo(side * 34, 18);
    ctx.lineTo(side * 22, 8);
    ctx.lineTo(side * 18, 26);
    ctx.closePath();
    ctx.fillStyle = C.wing; ctx.fill();
    ctx.strokeStyle = C.wingLine; ctx.lineWidth = 1.6; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
  }

  function fillGrad(ctx, cx, cy, r) {
    const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, 2, cx, cy, r * 1.15);
    g.addColorStop(0, C.fill1); g.addColorStop(0.5, C.fill2); g.addColorStop(1, C.fill3);
    return g;
  }

  // phase: running phase (same value the race uses for Hidki's spin). t: time in seconds.
  // sx, sy: squash and stretch around the feet.
  function draw(ctx, phase, t, sx = 1, sy = 1) {
    const [legA, legB] = legAngles(phase);
    const armSwing = Math.sin(phase * 1.6) * 0.6;
    const flap = Math.sin(t * 9) * 0.18;
    const foot = bottom(phase);

    ctx.save();
    ctx.translate(0, foot); ctx.scale(sx, sy); ctx.translate(0, -foot);

    wing(ctx, -1, flap);
    wing(ctx, 1, -flap);

    // back arm and leg
    limb(ctx, -SHOULDER.x, SHOULDER.y, -0.55 - armSwing, ARM, HAND_R);
    limb(ctx, -7, HIP_Y, legB, LEG, FOOT_R);

    // body
    ctx.beginPath(); ctx.ellipse(0, 0, BODY_RX, BODY_RY, 0, 0, Math.PI * 2);
    ctx.fillStyle = fillGrad(ctx, 0, 0, BODY_RY); ctx.fill();
    ctx.strokeStyle = C.ink; ctx.lineWidth = OUTLINE; ctx.stroke();
    // two dots, belly button and a little mark
    ctx.fillStyle = C.ink;
    ctx.beginPath(); ctx.arc(-6, -13, 2, 0, Math.PI * 2); ctx.arc(6, -13, 2, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(2, 5, 4.5, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(2, 5, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(4, 14); ctx.lineTo(6, 13.5); ctx.stroke();

    // front leg and arm
    limb(ctx, 7, HIP_Y, legA, LEG, FOOT_R);
    limb(ctx, SHOULDER.x, SHOULDER.y, 0.55 + armSwing, ARM, HAND_R);

    // antenna (bounces a little)
    const ax = Math.sin(t * 7) * 3, ay = HEAD.y - HEAD.ry;
    ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, ay + 2); ctx.quadraticCurveTo(ax * 0.3, ay - 12, ax, ay - 22); ctx.stroke();
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(ax, ay - 25, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.arc(ax - 1.6, ay - 26.6, 1.6, 0, Math.PI * 2); ctx.fill();

    // head
    ctx.beginPath(); ctx.ellipse(HEAD.x, HEAD.y, HEAD.rx, HEAD.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = fillGrad(ctx, HEAD.x, HEAD.y, HEAD.ry); ctx.fill();
    ctx.strokeStyle = C.ink; ctx.lineWidth = OUTLINE; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.ellipse(-9, -76, 6, 3.5, -0.6, 0, Math.PI * 2); ctx.fill();

    // curl of hair on the left of the head
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-25, -50); ctx.quadraticCurveTo(-30, -76, -12, -86); ctx.stroke();

    ctx.restore();
    face(ctx, foot, sx, sy);
  }

  // One big eye and a big smile; drawn after the body so they always look the same.
  function face(ctx, foot, sx, sy) {
    ctx.save();
    ctx.translate(0, foot); ctx.scale(sx, sy); ctx.translate(0, -foot);
    // eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(2, -66, 9.5, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = C.ink;
    ctx.beginPath(); ctx.ellipse(3.5, -65, 6.3, 7.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(4.5, -66, 1.8, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    // cheeks
    ctx.fillStyle = C.blush;
    ctx.beginPath(); ctx.ellipse(-12, -50, 4, 2.4, 0, 0, Math.PI * 2); ctx.ellipse(17, -50, 3.6, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    // big smile, higher on the right as in the drawing
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-8, -54); ctx.quadraticCurveTo(-7, -38, 4, -39); ctx.quadraticCurveTo(15, -40, 15, -63); ctx.stroke();
    ctx.restore();
  }

  return { C, FOOT_OFFSET, TOP, bottom, draw };
})();
