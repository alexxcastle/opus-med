// Fluid 3D architectural geometric line system on pure white.
// Independent 3D line segments gracefully fracture/shatter apart, stream through
// 3D space with cascading momentum, and magnetically reassemble into new 3D forms
// (hexagonal prisms, rectangular cuboids, octahedra, triangular prisms, nested cubes)
// in a mathematically seamless loop.

export function mountGeometricBg(canvas, opts = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const PERIOD = opts.period ?? 28; // seconds per full 5-form cycle (100% seamless)
  const opacityScale = opts.opacity ?? 1.0;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SEG_COUNT = 36; // exact segment budget for every 3D form

  // Helper: convert vertex list + edge index pairs into exact SEG_COUNT [pA, pB] 3D segments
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
    // Inner concentric hexagon prism (smaller radius, slightly flatter)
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
      e.push([i, n], [6 + i, 6 + n], [i, 6 + i]);          // 18 outer hex prism
      e.push([12 + i, 12 + n], [18 + i, 18 + n]);          // 12 inner hex rings
      e.push([i, 12 + i]);                                  // 6 radial struts
    }
    return toSegments(v, e); // 36 exact edges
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
      ...cubeEdges(0),  // 12 outer wide rectangular prism
      ...cubeEdges(8),  // 12 inner rectangular prism
      [0,8],[1,9],[2,10],[3,11],[4,12],[5,13],[6,14],[7,15], // 8 corner connectors
      [0,2],[4,6],[1,7],[3,5], // 4 architectural cross-braces
    ];
    return toSegments(v, e); // 36 exact edges
  }

  // --- SHAPE 2: 3D Octahedron + Dual Inner Diamond & Equatorial Grid (36 edges)
  function buildOctaCrystal(r = 1.45) {
    const s = r * 1.12, h = r * 1.42;
    const s2 = s * 0.52, h2 = h * 0.52;
    const v = [
      // Outer octahedron (0..5)
      [0, h, 0], [0, -h, 0], [s, 0, 0], [0, 0, s], [-s, 0, 0], [0, 0, -s],
      // Inner rotated octahedron (6..11)
      [0, h2, 0], [0, -h2, 0],
      [s2*0.707, 0, s2*0.707], [-s2*0.707, 0, s2*0.707], [-s2*0.707, 0, -s2*0.707], [s2*0.707, 0, -s2*0.707],
    ];
    const e = [
      // 12 outer octahedron
      [0,2],[0,3],[0,4],[0,5],[1,2],[1,3],[1,4],[1,5],[2,3],[3,4],[4,5],[5,2],
      // 12 inner octahedron
      [6,8],[6,9],[6,10],[6,11],[7,8],[7,9],[7,10],[7,11],[8,9],[9,10],[10,11],[11,8],
      // 12 crystalline facet struts connecting outer & inner
      [2,8],[3,8],[3,9],[4,9],[4,10],[5,10],[5,11],[2,11],
      [0,6],[1,7],[2,4],[3,5],
    ];
    return toSegments(v, e); // 36 exact edges
  }

  // --- SHAPE 3: 3D Interlocking Triangular Prisms (Star / Davidic 3D Prism Lattice, 36 edges)
  function buildTriLattice(r = 1.45) {
    const v = [];
    const h = r * 0.85;
    // Prism A (0..5) and inverted rotated Prism B (6..11)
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
    // 9 edges Prism A + 9 edges Prism B = 18
    for (let p = 0; p < 2; p++) {
      const o = p * 6;
      for (let i = 0; i < 3; i++) {
        const n = (i + 1) % 3;
        e.push([o+i, o+n], [o+3+i, o+3+n], [o+i, o+3+i]);
      }
    }
    // 18 interlocking cross-diagonals between the two triangular prisms
    for (let i = 0; i < 3; i++) {
      const n = (i + 1) % 3;
      e.push([i, 6+i], [i, 6+n], [3+i, 9+i], [3+i, 9+n], [i, 3+n], [6+i, 9+n]);
    }
    return toSegments(v, e); // 36 exact edges
  }

  // --- SHAPE 4: 3D Nested Cube (Hypercube / Tesseract Frame, 36 edges)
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
      ...ce(0), // 12 outer cube
      ...ce(8), // 12 inner cube
      [0,8],[1,9],[2,10],[3,11],[4,12],[5,13],[6,14],[7,15], // 8 hypercube struts
      [0,6],[1,7],[2,4],[3,5], // 4 internal symmetry axes
    ];
    return toSegments(v, e); // 36 exact edges
  }

  // Deterministic pseudo-random helper for consistent per-segment shatter vectors
  function seeded(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  // Precompute deterministic shatter trajectories & edge permutations for each segment
  const segSeeds = Array.from({ length: SEG_COUNT }, (_, i) => {
    const theta = seeded(i * 3 + 1) * Math.PI * 2;
    const phi = (seeded(i * 3 + 2) - 0.5) * Math.PI;
    const rad = 1.45 + seeded(i * 3 + 3) * 1.95;
    return {
      // Outward curved scatter vector when fractured
      dx: Math.cos(theta) * Math.cos(phi) * rad,
      dy: Math.sin(phi) * rad * 0.9,
      dz: Math.sin(theta) * Math.cos(phi) * rad,
      // Tangential swirl vector for silky curved flight paths (not straight stiff lines!)
      swx: -Math.sin(theta) * (0.55 + seeded(i * 5 + 1) * 0.7),
      swy: (seeded(i * 5 + 2) - 0.5) * 1.1,
      swz: Math.cos(theta) * (0.55 + seeded(i * 5 + 3) * 0.7),
      // Independent local tumble rotation of each detached rod
      spinX: (seeded(i * 7 + 1) - 0.5) * Math.PI * 2.2,
      spinY: (seeded(i * 7 + 2) - 0.5) * Math.PI * 2.2,
      spinZ: (seeded(i * 7 + 3) - 0.5) * Math.PI * 1.8,
      // Cascading wave delay so edges peel off & re-lock sequentially like silk
      delay: (i / SEG_COUNT) * 0.22,
    };
  });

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

  // Three staggered-phase 3D clusters flanking the viewport:
  // At any instant, one cluster is cleanly assembled while another fractures and reassembles!
  const clusters = [
    {
      shapes: [buildHexPrism(1.55), buildRectFrame(1.48), buildOctaCrystal(1.45), buildTriLattice(1.48), buildNestedCube(1.48)],
      cx: -3.95, cy: -0.35, cz: -1.6,
      driftX: 0.35, driftY: 0.32, driftZ: 0.3,
      rx: 1, ry: 2, rz: 1,
      phaseOff: 0.0,
    },
    {
      shapes: [buildRectFrame(1.52), buildOctaCrystal(1.48), buildHexPrism(1.52), buildNestedCube(1.46), buildTriLattice(1.46)],
      cx: 3.95, cy: 0.4, cz: -1.8,
      driftX: 0.38, driftY: 0.34, driftZ: 0.28,
      rx: -1, ry: 1, rz: 1,
      phaseOff: 0.42,
    },
    {
      shapes: [buildOctaCrystal(1.25), buildHexPrism(1.30), buildNestedCube(1.22), buildRectFrame(1.26), buildTriLattice(1.25)],
      cx: 0.15, cy: -2.45, cz: -3.6,
      driftX: 0.55, driftY: 0.24, driftZ: 0.32,
      rx: 1, ry: -1, rz: 1,
      phaseOff: 0.76,
    },
  ];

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

  function project(x, y, z, fov) {
    const camZ = 9.0;
    const dz = camZ - z;
    if (dz < 0.6) return null;
    const s = fov / dz;
    return [W * 0.5 + (x - smx * 0.26) * s, H * 0.5 + (y - smy * 0.18) * s, dz];
  }

  let raf = 0;
  let simTime = reducedMotion ? 1.8 : 0;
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
    if (!reducedMotion) simTime = (simTime + dt) % PERIOD;

    const phase = simTime / PERIOD; // exact [0, 1) seamless loop
    const tau = Math.PI * 2;
    const ang = phase * tau;

    // Ultra-smooth pointer parallax damping (frame-rate independent)
    const damp = 1 - Math.exp(-3.5 * dt);
    smx += (mx - smx) * damp;
    smy += (my - smy) * damp;

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';

    const fov = Math.min(W, H) * 0.96;

    // 1. Subtle seamless scrolling drafting grid
    const gs = 88;
    const shiftX = (phase * gs * 2) % gs;
    const shiftY = (phase * gs) % gs;
    ctx.strokeStyle = `rgba(17, 20, 24, ${(0.026 * opacityScale).toFixed(4)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -gs + shiftX; x < W + gs; x += gs) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = -gs + shiftY; y < H + gs; y += gs) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();

    // 2. Render each shatter-and-reassemble 3D cluster
    for (const cl of clusters) {
      const p = (phase + cl.phaseOff) % 1;
      const nShapes = cl.shapes.length;
      const scaled = p * nShapes;
      const idx0 = Math.floor(scaled) % nShapes;
      const idx1 = (idx0 + 1) % nShapes;
      const localU = scaled - Math.floor(scaled); // 0..1 within this shape transition

      const s0 = cl.shapes[idx0];
      const s1 = cl.shapes[idx1];

      // Smooth cluster center drift & whole-body periodic rotation
      const ox = cl.cx + Math.sin(ang + cl.phaseOff * tau) * cl.driftX;
      const oy = cl.cy + Math.cos(ang + cl.phaseOff * tau) * cl.driftY;
      const oz = cl.cz + Math.sin(ang * 2 + cl.phaseOff * tau) * cl.driftZ;

      const rotX = ang * cl.rx + cl.phaseOff * tau;
      const rotY = ang * cl.ry + cl.phaseOff * tau * 1.4;
      const rotZ = ang * cl.rz + cl.phaseOff * tau * 0.8;

      for (let i = 0; i < SEG_COUNT; i++) {
        const sd = segSeeds[i];

        // Transition window per segment (cascading wave: holds cleanly, then shatters, glides, and locks!)
        // Hold assembled: [0 .. 0.20], Shatter -> Glide -> Reassemble: [0.20 + delay .. 0.78 + delay]
        const tStart = 0.16 + sd.delay;
        const tSpan = 0.62;
        const rawW = (localU - tStart) / tSpan;
        const w = Math.max(0, Math.min(1, rawW));

        // Smooth morph interpolation between segment endpoints of shape idx0 and shape idx1
        const m = ease(w);

        // Smooth bell curve for fracture/dispersion (0 when assembled, peaks at 1 mid-flight, 0 when locked!)
        const sCurve = Math.sin(w * Math.PI);
        const burst = sCurve * sCurve; // C1 smooth zero-slope departure & arrival!
        const swirl = Math.sin(w * Math.PI * 2) * sCurve * 0.5;

        const [a0, b0] = s0[i];
        // Permute destination index so shattered rods weave gracefully into new edges
        const destIdx = (i * 7 + 5) % SEG_COUNT;
        const [a1, b1] = s1[destIdx];

        // Interpolated base endpoints before fracture
        const ax = a0[0] + (a1[0] - a0[0]) * m;
        const ay = a0[1] + (a1[1] - a0[1]) * m;
        const az = a0[2] + (a1[2] - a0[2]) * m;
        const bx = b0[0] + (b1[0] - b0[0]) * m;
        const by = b0[1] + (b1[1] - b0[1]) * m;
        const bz = b0[2] + (b1[2] - b0[2]) * m;

        // Midpoint & half-rod vector
        const mx0 = (ax + bx) * 0.5;
        const my0 = (ay + by) * 0.5;
        const mz0 = (az + bz) * 0.5;
        let hx = (bx - ax) * 0.5;
        let hy = (by - ay) * 0.5;
        let hz = (bz - az) * 0.5;

        // When fractured (burst > 0), detach & tumble each rod independently around its midpoint!
        if (burst > 0.0005) {
          const rodScale = 1 - burst * 0.14;
          [hx, hy, hz] = rot3(
            hx * rodScale, hy * rodScale, hz * rodScale,
            sd.spinX * burst, sd.spinY * burst, sd.spinZ * burst
          );
        }

        // Displaced midpoint along smooth curved 3D trajectory
        const fx = mx0 + sd.dx * burst + sd.swx * swirl;
        const fy = my0 + sd.dy * burst + sd.swy * swirl;
        const fz = mz0 + sd.dz * burst + sd.swz * swirl;

        // Apply cluster-level seamless 3D rotation
        const [paX, paY, paZ] = rot3(fx - hx, fy - hy, fz - hz, rotX, rotY, rotZ);
        const [pbX, pbY, pbZ] = rot3(fx + hx, fy + hy, fz + hz, rotX, rotY, rotZ);

        const pA = project(ox + paX, oy + paY, oz + paZ, fov);
        const pB = project(ox + pbX, oy + pbY, oz + pbZ, fov);
        if (!pA || !pB) continue;

        const avgDz = (pA[2] + pB[2]) * 0.5;
        const depthFade = Math.max(0.18, Math.min(1, 1.38 - avgDz / 13.0));
        // Slightly crisper when assembled, softer airy veil while shattered mid-flight
        const formBoost = 1.0 - burst * 0.28;
        const alpha = 0.175 * depthFade * formBoost * opacityScale;

        ctx.strokeStyle = `rgba(17, 20, 24, ${alpha.toFixed(3)})`;
        ctx.lineWidth = (1.15 - burst * 0.2) * (0.78 + depthFade * 0.28);
        ctx.beginPath();
        ctx.moveTo(pA[0], pA[1]);
        ctx.lineTo(pB[0], pB[1]);
        ctx.stroke();

        // Subtle vertex lock dots appear cleanly as segments assemble into the geometric form
        if (burst < 0.22 && i < 18) {
          const dotAlpha = (1 - burst / 0.22) * 0.22 * depthFade * opacityScale;
          ctx.fillStyle = `rgba(17, 20, 24, ${dotAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(pA[0], pA[1], 1.35, 0, tau);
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
