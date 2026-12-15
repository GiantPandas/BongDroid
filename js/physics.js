// AABB physics helpers: movement + collision resolution against solid rects.
// Solids may be one-way (thin floating platforms you can jump up through).

export function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * Move a body (rect with vx, vy) by dt seconds, resolving against solids.
 * Mutates the body: x, y, vx, vy, onGround, groundSolid.
 * Solids with `active: false` (e.g. a crumbled slab mid-reform) are ignored.
 * @param {object} body  {x, y, w, h, vx, vy, onGround, groundSolid}
 * @param {number} dt
 * @param {Array<object>} solids  rect-ish {x, y, w, h, oneWay?, active?}
 */
export function moveAndCollide(body, dt, solids) {
  const prevBottom = body.y + body.h;
  body.onGround = false;
  body.groundSolid = null;

  // --- X axis ---
  body.x += body.vx * dt;
  for (const s of solids) {
    if (s.active === false) continue;
    if (s.oneWay) continue;
    if (!overlap(body, s)) continue;
    if (body.vx > 0) body.x = s.x - body.w;
    else if (body.vx < 0) body.x = s.x + s.w;
    body.vx = 0;
  }

  // --- Y axis ---
  body.y += body.vy * dt;
  for (const s of solids) {
    if (s.active === false) continue;
    if (!overlap(body, s)) continue;
    if (s.oneWay) {
      // only land on it when falling onto its top from above
      if (body.vy < 0 || prevBottom > s.y + 6) continue;
      body.y = s.y - body.h;
      body.vy = 0;
      body.onGround = true;
      body.groundSolid = s;
    } else {
      if (body.vy > 0) {
        body.y = s.y - body.h;
        body.vy = 0;
        body.onGround = true;
        body.groundSolid = s;
      } else if (body.vy < 0) {
        body.y = s.y + s.h;
        body.vy = 0;
      }
    }
  }
  return body;
}

/** Simple rect factory for level data. */
export function rect(x, y, w, h, extra = {}) {
  return { x, y, w, h, ...extra };
}
