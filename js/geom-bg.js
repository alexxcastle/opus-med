// Fluid 3D architectural geometric line system on pure white.
// Independent 3D line segments lift off in a cascading wave, arch across the canvas
// ("walking" through new space by rising and stepping down), and magnetically close
// into a new 3D polyhedron at a new random location across the entire background.

export function mountGeometricBg(canvas, opts = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const opacityScale = opts.opacity ?? 1.0;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SEG_COUNT = 36; // exact segment budget for every 3D form

  function toSegments(verts, edgePairs) {
    const out = [];
    for (let i = 0; i < SEG_COUNT; i++) {
      const [a, b] = edgePairs[i % edgePairs.length];
      out.push([verts[a], verts[b]]);
    }
    return out;
  }

  // --- SHAPE 0: 3D Hexagonal Prism + Inner Concentric Hexagon + Radial Struts (36 edges)
  function buildHexPrism(r = 1.45) {
    const v = [];
    const h = r * 0.68;
    for (let ring = 0; ring < 2; ring++) {
      const y = ring === 0 ? -h : h;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        v.push([Math.cos(a) * r, y, Math.sin(a) * r]);
      }
    }
    const ir = r * 0.54, ih = h * 0.52;
    for (let ring = 0; ring < 2; ring++) {
      const y = ring === 0 ? -ih : ih;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        v.push([Math.cos(a) * ir, y, Math.sin(a) * ir]);
      }
    }
    const e = [];
    for (let i = 0; i < 6; i++) {
      const n = (i + 1) % 6;
      e.push([i, n], [6 + i, 6 + n], [i, 6 + i]);
      e.push([12 + i, 12 + n], [18 + i, 18 + n]);
      e.push([i, 12 + i]);
    }
    return toSegments(v, e);
  }

  // --- SHAPE 1: 3D Rectangular Cuboid + Nested Architectural Rectangle Frame (36 edges)
  function buildRectFrame(r = 1.45) {
    const w = r * 1.42, h = r * 0.78, d = r * 0.92;
    const box = (sx, sy, sz) => [
      [-sx, -sy, -sz], [sx, -sy, -sz], [sx, sy, -sz], [-sx, sy, -sz],
      [-sx, -sy,  sz], [sx, -sy,  sz], [sx, sy,  sz], [-sx, sy,  sz],
    ];
    const v = [...box(w, h, d), ...box(w * 0.58, h * 0.58, d * 0.58)];
    const cubeEdges = (off) => [
      [off+0,off+1],[off+1,off+2],[off+2,off+3],[off+3,off+0],
      [off+4,off+5],[off+5,off+6],[off+6,off+7],[off+7,off+4],
      [off+0,off+4],[off+1,off+5],[off+2,off+6],[off+3,off+7],
    ];
    const e = [
      ...cubeEdges(0),
      ...cubeEdges(8),
      [0,8],[1,9],[2,10],[3,11],[4,12],[5,13],[6,14],[7,15],
      [0,2],[4,6],[1,7],[3,5],
    ];
    return toSegments(v, e);
  }

  // --- SHAPE 2: 3D Octahedron + Dual Inner Diamond & Equatorial Grid (36 edges)
  function buildOctaCrystal(r = 1.45) {
    const s = r * 1.12, h = r * 1.42;
    const s2 = s * 0.52, h2 = h * 0.52;
    const v = [
      [0, h, 0], [0, -h, 0], [s, 0, 0], [0, 0, s], [-s, 0, 0], [0, 0, -s],
      [0, h2, 0], [0, -h2, 0],
      [s2*0.707, 0, s2*0.707], [-s2*0.707, 0, s2*0.707], [-s2*0.707, 0, -s2*0.707], [s2*0.707, 0, -s2*0.707],
    ];
    const e = [
      [0,2],[0,3],[0,4],[0,5],[1,2],[1,3],[1,4],[1,5],[2,3],[3,4],[4,5],[5,2],
      [6,8],[6,9],[6,10],[6,11],[7,8],[7,9],[7,10],[7,11],[8,9],[9,10],[10,11],[11,8],
      [2,8],[3,8],[3,9],[4,9],[4,10],[5,10],[5,11],[2,11],
      [0,6],[1,7],[2,4],[3,5],
    ];
    return toSegments(v, e);
  }

  // --- SHAPE 3: 3D Interlocking Triangular Prisms (36 edges)
  function buildTriLattice(r = 1.45) {
    const v = [];
    const h = r * 0.85;
    for (let p = 0; p < 2; p++) {
      const rot = p * Math.PI;
      const rad = r * (p === 0 ? 1.18 : 1.02);
      const hh = h * (p === 0 ? 1.0 : 0.72);
      for (let ring = 0; ring < 2; ring++) {
        const y = ring === 0 ? -hh : hh;
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + rot;
          v.push([Math.cos(a) * rad, y, Math.sin(a) * rad]);
        }
      }
    }
    const e = [];
    for (let p = 0; p < 2; p++) {
      const o = p * 6;
      for (let i = 0; i < 3; i++) {
        const n = (i + 1) % 3;
        e.push([o+i, o+n], [o+3+i, o+3+n], [o+i, o+3+i]);
      }
    }
    for (let i = 0; i < 3; i++) {
      const n = (i + 1) % 3;
      e.push([i, 6+i], [i, 6+n], [3+i, 9+i], [3+i, 9+n], [i, 3+n], [6+i, 9+n]);
    }
    return toSegments(v, e);
  }

  // --- SHAPE 4: 3D Nested Cube (Hypercube Frame, 36 edges)
  function buildNestedCube(r = 1.45) {
    const s1 = r * 0.94, s2 = r * 0.48;
    const mk = (s) => [
      [-s,-s,-s],[s,-s,-s],[s,s,-s],[-s,s,-s],
      [-s,-s, s],[s,-s, s],[s,s, s],[-s,s, s],
    ];
    const v = [...mk(s1), ...mk(s2)];
    const ce = (o) => [
      [o+0,o+1],[o+1,o+2],[o+2,o+3],[o+3,o+0],
      [o+4,o+5],[o+5,o+6],[o+6,o+7],[o+7,o+4],
      [o+0,o+4],[o+1,o+5],[o+2,o+6],[o+3,o+7],
    ];
    const e = [
      ...ce(0),
      ...ce(8),
      [0,8],[1,9],[2,10],[3,11],[4,12],[5,13],[6,14],[7,15],
      [0,6],[1,7],[2,4],[3,5],
    ];
    return toSegments(v, e);
  }

  function seeded(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  // Per-segment walking wave characteristics (staggered lift, gentle arc height, subtle rod tumble)
  const segSeeds = Array.from({ length: SEG_COUNT }, (_, i) => ({
    // Cascading wave order so lines step off sequentially and close into the next shape
    wave: i / SEG_COUNT,
    // Individual vertical arch variation (rising up and stepping down into the new spot)
    lift: 0.75 + seeded(i * 3 + 1) * 1.35,
    // Slight perpendicular ribbon spread while mid-stride
    side: (seeded(i * 3 + 2) - 0.5) * 1.05,
    depthArc: (seeded(i * 3 + 3) - 0.5) * 1.3,
    // Gentle organic spin of each walking rod during transit
    spinX: (seeded(i * 7 + 1) - 0.5) * Math.PI * 1.6,
    spinY: (seeded(i * 7 + 2) - 0.5) * Math.PI * 1.6,
    spinZ: (seeded(i * 7 + 3) - 0.5) * Math.PI * 1.2,
  }));

  // Smooth C2 quintic easing
  const ease = (t) => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * c * (c * (c * 6 - 15) + 10);
  };

  function rot3(x, y, z, ax, ay, az) {
    const cx = Math.cos(ax), sx = Math.sin(ax);
    let y1 = y * cx - z * sx, z1 = y * sx + z * cx;
    y = y1; z = z1;
    const cy = Math.cos(ay), sy = Math.sin(ay);
    let x1 = x * cy + z * sy; z1 = -x * sy + z * cy;
    x = x1; z = z1;
    const cz = Math.cos(az), sz = Math.sin(az);
    x1 = x * cz - y * sz; y1 = x * sz + y * cz;
    return [x1, y1, z];
  }

  let W = 0, H = 0, DPR = 1;
  let mx = 0, my = 0, smx = 0, smy = 0;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  const onMove = (e) => {
    mx = (e.clientX / Math.max(1, W) - 0.5) * 2;
    my = (e.clientY / Math.max(1, H) - 0.5) * 2;
  };
  window.addEventListener('pointermove', onMove, { passive: true });

  // Viewport-aware random roaming bounds in world space
  function roamingBounds() {
    const aspect = W / Math.max(1, H);
    const maxX = Math.max(2.3, Math.min(5.8, aspect * 3.1));
    const maxY = Math.max(2.0, Math.min(3.2, 3.1 / Math.max(0.75, Math.min(1.3, aspect))));
    return { maxX, maxY };
  }

  function pickNextPos(prev, others) {
    const { maxX, maxY } = roamingBounds();
    let best = null, bestScore = -1e9;
    for (let k = 0; k < 18; k++) {
      const x = (Math.random() * 2 - 1) * maxX;
      const y = (Math.random() * 2 - 1) * maxY;
      const z = -1.2 - Math.random() * 2.6;
      const dPrev = prev ? Math.hypot(x - prev[0], y - prev[1]) : 9;
      let dOther = 9;
      for (const o of others) {
        if (!o) continue;
        dOther = Math.min(dOther, Math.hypot(x - o[0], y - o[1]));
      }
      // Prefer meaningful strides across the background while staying spaced from sibling clusters
      const strideScore = Math.min(dPrev, 5.2) * 1.15 - Math.max(0, 2.6 - dPrev) * 3.0;
      const sepScore = Math.min(dOther, 4.5) * 1.4 - Math.max(0, 2.8 - dOther) * 3.5;
      const score = strideScore + sepScore + Math.random() * 0.6;
      if (score > bestScore) { bestScore = score; best = [x, y, z]; }
    }
    return best;
  }

  function pickNextShape(prevIdx, count) {
    let idx = Math.floor(Math.random() * count);
    if (idx === prevIdx) idx = (idx + 1 + Math.floor(Math.random() * (count - 1))) % count;
    return idx;
  }

  const shapeSets = [
    [buildHexPrism(1.48), buildRectFrame(1.42), buildOctaCrystal(1.40), buildTriLattice(1.42), buildNestedCube(1.42)],
    [buildRectFrame(1.46), buildOctaCrystal(1.42), buildHexPrism(1.46), buildNestedCube(1.40), buildTriLattice(1.40)],
    [buildOctaCrystal(1.24), buildHexPrism(1.28), buildNestedCube(1.22), buildRectFrame(1.25), buildTriLattice(1.24)],
  ];

  // Three staggered wandering clusters that walk continuously to new random points across the whole viewport
  const clusters = shapeSets.map((shapes, idx) => {
    const startPositions = [
      [-3.4, -0.8, -1.6],
      [3.3, 0.9, -2.0],
      [0.2, -2.1, -3.1],
    ];
    const p0 = startPositions[idx];
    const s0 = idx % shapes.length;
    return {
      shapes,
      stepDur: 6.4 + idx * 0.9, // seconds per walk-and-reassemble step (organic asynchronous rhythm)
      elapsed: (idx * 0.34) * (6.4 + idx * 0.9),
      shape0: s0,
      shape1: (s0 + 1) % shapes.length,
      pos0: p0.slice(),
      pos1: p0.slice(),
      rotSpeed: [
        (idx % 2 ? -1 : 1) * (0.24 + idx * 0.04),
        (idx === 2 ? -1 : 1) * (0.34 - idx * 0.03),
        0.16 + idx * 0.03,
      ],
      rotAcc: [idx * 1.1, idx * 1.9, idx * 0.7],
      permOffset: 3 + idx * 2,
      liftSign: idx === 1 ? -1 : 1, // alternating rise/drop arch direction for visual richness
    };
  });

  // Seed initial distinct walking destinations for all 3 clusters
  clusters.forEach((cl, i) => {
    const otherTargets = clusters.filter((_, j) => j !== i).map(c => c.pos1);
    cl.pos1 = pickNextPos(cl.pos0, otherTargets);
  });

  function project(x, y, z, fov) {
    const camZ = 9.0;
    const dz = camZ - z;
    if (dz < 0.6) return null;
    const s = fov / dz;
    return [W * 0.5 + (x - smx * 0.24) * s, H * 0.5 + (y - smy * 0.16) * s, dz];
  }

  let raf = 0;
  let gridT = 0;
  let lastNow = performance.now();

  function draw(now) {
    if (!reducedMotion) raf = requestAnimationFrame(draw);

    // Pause completely when hidden (e.g., active 3D surgery) so zero CPU/GPU is spent
    if (opts.activeCheck && !opts.activeCheck()) {
      lastNow = now;
      return;
    }

    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;
    if (!reducedMotion) gridT += dt;

    const tau = Math.PI * 2;
    const damp = 1 - Math.exp(-3.5 * dt);
    smx += (mx - smx) * damp;
    smy += (my - smy) * damp;

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';

    const fov = Math.min(W, H) * 0.96;

    // 1. Subtle continuous drafting grid (slightly more legible)
    const gs = 88;
    const shiftX = (gridT * 6.5) % gs;
    const shiftY = (gridT * 3.25) % gs;
    ctx.strokeStyle = `rgba(17, 20, 24, ${(0.032 * opacityScale).toFixed(4)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -gs + shiftX; x < W + gs; x += gs) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = -gs + shiftY; y < H + gs; y += gs) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();

    // 2. Render each wandering 3D cluster whose lines rise, walk across space, and close into a new shape
    for (let cIdx = 0; cIdx < clusters.length; cIdx++) {
      const cl = clusters[cIdx];
      if (!reducedMotion) {
        cl.elapsed += dt;
        cl.rotAcc[0] += cl.rotSpeed[0] * dt;
        cl.rotAcc[1] += cl.rotSpeed[1] * dt;
        cl.rotAcc[2] += cl.rotSpeed[2] * dt;

        // When a walk cycle completes, lock in the new position & shape and choose a fresh random destination!
        if (cl.elapsed >= cl.stepDur) {
          cl.elapsed -= cl.stepDur;
          cl.pos0 = cl.pos1.slice();
          cl.shape0 = cl.shape1;
          cl.shape1 = pickNextShape(cl.shape0, cl.shapes.length);
          const others = clusters.filter((_, j) => j !== cIdx).map(o => o.pos1);
          cl.pos1 = pickNextPos(cl.pos0, others);
          cl.liftSign = Math.random() < 0.5 ? 1 : -1;
          cl.permOffset = 1 + Math.floor(Math.random() * (SEG_COUNT - 2));
        }
      }

      const localU = cl.elapsed / cl.stepDur; // 0..1 within this walking migration
      const s0 = cl.shapes[cl.shape0];
      const s1 = cl.shapes[cl.shape1];

      const [rotX, rotY, rotZ] = cl.rotAcc;

      // Travel direction vector (pos0 -> pos1) so segments step smoothly along the path
      const tx = cl.pos1[0] - cl.pos0[0];
      const ty = cl.pos1[1] - cl.pos0[1];
      const tz = cl.pos1[2] - cl.pos0[2];
      const tLen = Math.hypot(tx, ty) || 1;
      const perpX = -ty / tLen;
      const perpY = tx / tLen;

      for (let i = 0; i < SEG_COUNT; i++) {
        const sd = segSeeds[i];

        // Cascading walking wave:
        //   [0 .. 0.14] calm assembled hold at pos0
        //   [0.14 + wave*0.30 .. 0.66 + wave*0.30] line rises, arches across space, lowers & locks into shape1 at pos1!
        const tStart = 0.12 + sd.wave * 0.30;
        const tSpan = 0.54;
        const w = Math.max(0, Math.min(1, (localU - tStart) / tSpan));
        const m = ease(w);

        // Smooth arch curve: 0 at pos0, peaks mid-stride (lines rise & step down across new space), 0 at pos1
        const sCurve = Math.sin(w * Math.PI);
        const arch = Math.pow(sCurve, 1.25);
        const sway = Math.sin(w * Math.PI * 2) * sCurve * 0.42;

        // World center for THIS individual line segment as it walks from pos0 to pos1
        const segOx = cl.pos0[0] + tx * m + perpX * (sd.side * arch + sway * 0.35);
        const segOy = cl.pos0[1] + ty * m - cl.liftSign * sd.lift * arch + perpY * (sd.side * arch * 0.5);
        const segOz = cl.pos0[2] + tz * m + sd.depthArc * arch;

        const [a0, b0] = s0[i];
        const destIdx = (i * 7 + cl.permOffset) % SEG_COUNT;
        const [a1, b1] = s1[destIdx];

        // Morph rod local geometry from old shape edge to new shape edge
        const ax = a0[0] + (a1[0] - a0[0]) * m;
        const ay = a0[1] + (a1[1] - a0[1]) * m;
        const az = a0[2] + (a1[2] - a0[2]) * m;
        const bx = b0[0] + (b1[0] - b0[0]) * m;
        const by = b0[1] + (b1[1] - b0[1]) * m;
        const bz = b0[2] + (b1[2] - b0[2]) * m;

        const mx0 = (ax + bx) * 0.5;
        const my0 = (ay + by) * 0.5;
        const mz0 = (az + bz) * 0.5;
        let hx = (bx - ax) * 0.5;
        let hy = (by - ay) * 0.5;
        let hz = (bz - az) * 0.5;

        // While walking mid-stride, each rod gently pivots & tilts as it rises and lands
        if (arch > 0.0005) {
          const rodScale = 1 - arch * 0.10;
          [hx, hy, hz] = rot3(
            hx * rodScale, hy * rodScale, hz * rodScale,
            sd.spinX * arch, sd.spinY * arch, sd.spinZ * arch
          );
        }

        // Rotate rod in cluster's 3D frame, then place at its walking world position
        const [paX, paY, paZ] = rot3(mx0 - hx, my0 - hy, mz0 - hz, rotX, rotY, rotZ);
        const [pbX, pbY, pbZ] = rot3(mx0 + hx, my0 + hy, mz0 + hz, rotX, rotY, rotZ);

        const pA = project(segOx + paX, segOy + paY, segOz + paZ, fov);
        const pB = project(segOx + pbX, segOy + pbY, segOz + pbZ, fov);
        if (!pA || !pB) continue;

        const avgDz = (pA[2] + pB[2]) * 0.5;
        const depthFade = Math.max(0.24, Math.min(1, 1.42 - avgDz / 13.0));
        // Slightly darker & more visible, still airy and institutional on pure white
        const formBoost = 1.0 - arch * 0.22;
        const alpha = 0.245 * depthFade * formBoost * opacityScale;

        ctx.strokeStyle = `rgba(17, 20, 24, ${alpha.toFixed(3)})`;
        ctx.lineWidth = (1.28 - arch * 0.18) * (0.82 + depthFade * 0.26);
        ctx.beginPath();
        ctx.moveTo(pA[0], pA[1]);
        ctx.lineTo(pB[0], pB[1]);
        ctx.stroke();

        // Crisp subtle vertex lock dots when closed into the new geometric form
        if (arch < 0.22 && i < 18) {
          const dotAlpha = (1 - arch / 0.22) * 0.29 * depthFade * opacityScale;
          ctx.fillStyle = `rgba(17, 20, 24, ${dotAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(pA[0], pA[1], 1.45, 0, tau);
          ctx.fill();
        }
      }
    }
  }

  raf = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onMove);
  };
}
