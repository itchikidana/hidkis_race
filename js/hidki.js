/* Hidki's look, shared by both games.
   Drawn from the family's sketch (assets/hidki-drawing.webp): a small round body with six
   bulb-tipped lobes and a dark-ink outline. The lobes turn together as he moves, like a
   rolling star. His dot eyes and half-circle smile never move or turn.
   All sizes are at scale 1; callers scale the canvas to make him bigger or smaller. */
window.HidkiArt = (() => {
  'use strict';

  const C = {
    ink: '#1f2a5c',            // the pen outline from the drawing
    fill1: '#e6ffb0', fill2: '#8fe070', fill3: '#45b85a',
    blush: 'rgba(255,120,150,0.5)',
  };
  const BODY_R = 21;
  const LOBE_NECK = 11, LOBE_TIP = 12.5, OUTLINE = 3.5;
  // Lobe directions measured from the drawing, in degrees clockwise from straight up.
  const LOBE_DIRS = [10, 80, 150, 200, 260, 310];
  const LOBE_LENS = [42, 42, 40, 40, 40, 40];
  // Body centre to the bottom of a lobe pointing straight down.
  const FOOT_OFFSET = Math.max(...LOBE_LENS) + LOBE_TIP + OUTLINE;

  // a = spin angle. Increasing a turns the lobes clockwise (rolling to the right).
  function lobes(a) {
    return LOBE_DIRS.map((d, i) => ({ px: 0, py: 0, ang: Math.PI - (d * Math.PI) / 180 - a, len: LOBE_LENS[i] }));
  }

  // How far below the body centre the lowest lobe reaches right now.
  function bottom(ls) {
    let m = 0;
    for (const l of ls) m = Math.max(m, Math.cos(l.ang) * l.len);
    return m + LOBE_TIP + OUTLINE;
  }

  function silhouette(ctx, ls, pad, style) {
    ctx.strokeStyle = style; ctx.fillStyle = style; ctx.lineCap = 'round';
    ctx.lineWidth = LOBE_NECK + pad * 2;
    for (const l of ls) {
      const ex = l.px + Math.sin(l.ang) * l.len, ey = l.py + Math.cos(l.ang) * l.len;
      ctx.beginPath(); ctx.moveTo(l.px * 0.3, l.py * 0.3); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.beginPath(); ctx.arc(ex, ey, LOBE_TIP + pad, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0, 0, BODY_R + pad, 0, Math.PI * 2); ctx.fill();
  }

  // The green body: ink outline, gradient fill merged into one shape, and shine spots.
  function body(ctx, ls) {
    silhouette(ctx, ls, OUTLINE, C.ink);
    const g = ctx.createRadialGradient(-10, -14, 4, 0, 0, 58);
    g.addColorStop(0, C.fill1); g.addColorStop(0.45, C.fill2); g.addColorStop(1, C.fill3);
    silhouette(ctx, ls, 0, g);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(-9, -12, 8, 4.5, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (const l of ls) {
      const ex = l.px + Math.sin(l.ang) * l.len, ey = l.py + Math.cos(l.ang) * l.len;
      ctx.beginPath(); ctx.arc(ex - 4, ey - 4, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // facing = 1 looks right, -1 looks left.
  function face(ctx, facing = 1) {
    ctx.save();
    if (facing < 0) ctx.scale(-1, 1);
    // two small dot eyes, close together, as in the drawing
    for (const ex of [-3, 9]) {
      ctx.fillStyle = C.ink;
      ctx.beginPath(); ctx.ellipse(ex, -5, 3.4, 4.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ex + 1.1, -6.4, 1.2, 0, Math.PI * 2); ctx.fill();
    }
    // cheeks
    ctx.fillStyle = C.blush;
    ctx.beginPath(); ctx.ellipse(-10, 5, 4.5, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(16, 5, 4.5, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    // half-circle smile
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(3, 3.5, 6, 0.08, Math.PI - 0.08); ctx.stroke();
    ctx.restore();
  }

  // Everything at once, centred at (0,0) of the current transform. Used by the menu.
  function draw(ctx, a, facing = 1) {
    const ls = lobes(a);
    body(ctx, ls);
    face(ctx, facing);
  }

  return { C, BODY_R, LOBE_TIP, OUTLINE, FOOT_OFFSET, lobes, bottom, silhouette, body, face, draw };
})();
