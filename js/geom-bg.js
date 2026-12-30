// Seamless 3D geometric wireframe background on pure white
// Forms hexagons, hexagonal prisms, rectangles, cuboids, cubes, octahedra,
// triangular prisms, and morphing polyhedral lattices in a mathematically seamless loop.

export function mountGeometricBg(canvas, opts = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const PERIOD = opts.period ?? 24; // seconds for exact seamless loop
  const opacityScale = opts.opacity ?? 1.0;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- 3D Polyhedra & Shape Builders (returns { verts: [[x,y,z],...], edges: [[a,b],...] })
  function makePrism(sides, r, h, twist = 0) {
    const verts = [];
    const edges = [];
    for (let ring = 0; ring < 2; ring++) {
      const y = ring === 0 ? -h * 0.5 : h * 0.5;
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2 + (ring ? twist : 0);
        verts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
      }
    }
    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      edges.push([i, next]); // bottom polygon
      edges.push([sides + i, sides + next]); // top polygon
      edges.push([i, sides + i]); // vertical ribs
    }
    return { verts, edges };
  }

  function makeBox(w, h, d, nested = false) {
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const verts = [
      [-hw, -hh, -hd], [hw, -hh, -hd], [hw, hh, -hd], [-hw, hh, -hd],
      [-hw, -hh,  hd], [hw, -hh,  hd], [hw, hh,  hd], [-hw, hh,  hd],
    ];
    const edges = [
      [0,1],[1,2],[2,3],[3,0],
      [4,5],[5,6],[6,7],[7,4],
      [0,4],[1,5],[2,6],[3,7],
    ];
    if (nested) {
      const s = 0.54;
      const base = verts.length;
      for (let i = 0; i < 8; i++) verts.push([verts[i][0]*s, verts[i][1]*s, verts[i][2]*s]);
      for (const [a,b] of edges.slice(0, 12)) edges.push([base+a, base+b]);
      for (let i = 0; i < 8; i++) edges.push([i, base+i]);
    }
    return { verts, edges };
  }

  function makeOctahedron(r, h = r * 1.3) {
    const verts = [
      [0, h, 0], [0, -h, 0],
      [r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r],
    ];
    const edges = [
      [0,2],[0,3],[0,4],[0,5],
      [1,2],[1,3],[1,4],[1,5],
      [2,3],[3,4],[4,5],[5,2],
    ];
    return { verts, edges };
  }

  function makeHexLattice(r, depth) {
    // Double concentric hexagon with radial connectors & extruded depth
    const verts = [];
    const edges = [];
    const rings = [
      { rad: r, z: -depth * 0.5 },
      { rad: r, z:  depth * 0.5 },
      { rad: r * 0.55, z: 0 },
    ];
    for (const rg of rings) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        verts.push([Math.cos(a) * rg.rad, Math.sin(a) * rg.rad, rg.z]);
      }
    }
    for (let i = 0; i < 6; i++) {
      const n = (i + 1) % 6;
      edges.push([i, n], [6 + i, 6 + n], [12 + i, 12 + n]);
      edges.push([i, 6 + i], [i, 12 + i], [6 + i, 12 + i]);
    }
    return { verts, edges };
  }

  function makeNestedRectFrame(w, h, d) {
    // Architectural wireframe rectangle frame with diagonal cross-bracing
    const b = makeBox(w, h, d, false);
    b.edges.push([0, 2], [4, 6], [1, 5], [0, 7]);
    return b;
  }

  // Morphable 12-vertex polyhedron (morphs seamlessly: Hex Prism -> Cuboid/Rectangle -> Octahedral Prism -> Twisted Antiprism -> Hex Prism)
  function sampleMorphVerts(phase, r) {
    const p = (phase % 1 + 1) % 1;
    const states = [
      // State 0: Hexagonal prism
      Array.from({ length: 12 }, (_, idx) => {
        const top = idx >= 6 ? 1 : -1;
        const a = ((idx % 6) / 6) * Math.PI * 2;
        return [Math.cos(a) * r, top * r * 0.62, Math.sin(a) * r];
      }),
      // State 1: Elongated 3D Rectangle / Rectangular Prism
      Array.from({ length: 12 }, (_, idx) => {
        const top = idx >= 6 ? 1 : -1;
        const pts = [
          [-1.35, -0.75], [0, -0.75], [1.35, -0.75],
          [1.35,  0.75], [0,  0.75], [-1.35, 0.75],
        ];
        const [x, z] = pts[idx % 6];
        return [x * r * 0.88, top * r * 0.68, z * r * 0.88];
      }),
      // State 2: Diamond / Octahedral Star
      Array.from({ length: 12 }, (_, idx) => {
        const top = idx >= 6 ? 1 : -1;
        const i = idx % 6;
        const a = (i / 6) * Math.PI * 2 + (top > 0 ? Math.PI / 6 : 0);
        const rad = i % 2 === 0 ? r * 1.18 : r * 0.42;
        return [Math.cos(a) * rad, top * (i % 2 === 0 ? r * 0.35 : r * 1.05), Math.sin(a) * rad];
      }),
      // State 3: Triangular Prism (paired vertices)
      Array.from({ length: 12 }, (_, idx) => {
        const top = idx >= 6 ? 1 : -1;
        const i = idx % 6;
        const corner = Math.floor(i / 2);
        const a = (corner / 3) * Math.PI * 2 - Math.PI / 2;
        const a2 = (((corner + 1) % 3) / 3) * Math.PI * 2 - Math.PI / 2;
        const mix = (i % 2) * 0.36;
        const x = (Math.cos(a) * (1 - mix) + Math.cos(a2) * mix) * r * 1.15;
        const z = (Math.sin(a) * (1 - mix) + Math.sin(a2) * mix) * r * 1.15;
        return [x, top * r * 0.8, z];
      }),
    ];
    const seg = p * states.length;
    const i0 = Math.floor(seg) % states.length;
    const i1 = (i0 + 1) % states.length;
    const rawT = seg - Math.floor(seg);
    // Smooth quintic ease-in-out
    const t = rawT * rawT * rawT * (rawT * (rawT * 6 - 15) + 10);
    const out = [];
    for (let k = 0; k < 12; k++) {
      const a = states[i0][k], b = states[i1][k];
      out.push([
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
      ]);
    }
    return out;
  }

  const morphEdges = [];
  for (let i = 0; i < 6; i++) {
    const n = (i + 1) % 6;
    morphEdges.push([i, n], [6 + i, 6 + n], [i, 6 + i], [i, 6 + n]);
  }

  // Scene choreography: all integer harmonic frequencies -> 100% seamless loop over PERIOD!
  const objects = [
    { kind: 'morph', r: 1.55, x: -4.2, y: -1.6, z: -1.8, ampX: 0.55, ampY: 0.45, ampZ: 0.4, fPos: 1, rx: 1, ry: 2, rz: 1, ph: 0.0, accent: true },
    { kind: 'morph', r: 1.35, x:  4.3, y:  1.7, z: -2.2, ampX: 0.5,  ampY: 0.4,  ampZ: 0.4, fPos: 1, rx: -1, ry: 1, rz: 2, ph: 0.5, accent: true },
    { geom: makeHexLattice(1.45, 0.72),      x:  4.4, y: -2.2, z: -1.4, ampX: 0.45, ampY: 0.5,  ampZ: 0.35, fPos: 1, rx: 1, ry: 1, rz: -1, ph: 0.18, accent: true },
    { geom: makeBox(2.2, 1.15, 1.35, true),  x: -4.4, y:  2.2, z: -2.4, ampX: 0.4,  ampY: 0.35, ampZ: 0.4,  fPos: 1, rx: 1, ry: -1, rz: 1, ph: 0.33, accent: false },
    { geom: makeOctahedron(1.15, 1.55),      x:  0.1, y: -3.2, z: -2.8, ampX: 0.65, ampY: 0.28, ampZ: 0.3,  fPos: 2, rx: 2, ry: 1, rz: 0,  ph: 0.12, accent: true },
    { geom: makePrism(6, 1.05, 1.65, 0),     x: -1.9, y:  3.2, z: -3.2, ampX: 0.5,  ampY: 0.32, ampZ: 0.35, fPos: 1, rx: -1, ry: 2, rz: 1, ph: 0.62, accent: false },
    { geom: makeNestedRectFrame(2.5, 1.3, 0.8), x: 2.3, y: 3.1, z: -3.5, ampX: 0.4, ampY: 0.35, ampZ: 0.3, fPos: 1, rx: 1, ry: 1, rz: 1,  ph: 0.78, accent: false },
    { geom: makePrism(3, 1.15, 1.75, 0),     x: -5.4, y:  0.2, z: -3.8, ampX: 0.35, ampY: 0.55, ampZ: 0.3,  fPos: 1, rx: 2, ry: -1, rz: 1, ph: 0.44, accent: false },
    { geom: makePrism(5, 0.95, 1.25, Math.PI/5), x: 5.5, y: -0.1, z: -3.6, ampX: 0.35, ampY: 0.5, ampZ: 0.3, fPos: 1, rx: 1, ry: -2, rz: 1, ph: 0.86, accent: false },
    { geom: makeBox(1.5, 1.5, 1.5, false),   x:  0.0, y:  0.1, z: -5.2, ampX: 0.45, ampY: 0.35, ampZ: 0.5,  fPos: 1, rx: 1, ry: 1, rz: -1, ph: 0.25, accent: false },
  ];

  // Background architectural perspective grid lines (seamless scrolling)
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

  function rot3(p, ax, ay, az) {
    let [x, y, z] = p;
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

  function project(x, y, z, fov) {
    const camZ = 9.2;
    const dz = camZ - z;
    if (dz < 0.5) return null;
    const s = fov / dz;
    return [W * 0.5 + (x - smx * 0.32) * s, H * 0.5 + (y - smy * 0.22) * s, s, dz];
  }

  let raf = 0;
  const start = performance.now();

  function draw(now) {
    if (!reducedMotion) raf = requestAnimationFrame(draw);
    // Pause rendering completely when hidden (e.g. during active 3D surgery)
    if (opts.activeCheck && !opts.activeCheck()) return;
    const elapsed = reducedMotion ? 2.4 : (now - start) / 1000;
    const phase = (elapsed % PERIOD) / PERIOD;
    const tau = Math.PI * 2;
    const ang = phase * tau;

    smx += (mx - smx) * 0.04;
    smy += (my - smy) * 0.04;

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const fov = Math.min(W, H) * 0.92;

    // 1. Seamless scrolling ultra-minimal architectural grid
    const gridSpacing = 84;
    const shiftX = (phase * gridSpacing * 2) % gridSpacing;
    const shiftY = (phase * gridSpacing) % gridSpacing;
    ctx.strokeStyle = `rgba(17, 20, 24, ${0.028 * opacityScale})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -gridSpacing + shiftX; x < W + gridSpacing; x += gridSpacing) {
      ctx.moveTo(x, 0); ctx.lineTo(x, H);
    }
    for (let y = -gridSpacing + shiftY; y < H + gridSpacing; y += gridSpacing) {
      ctx.moveTo(0, y); ctx.lineTo(W, y);
    }
    ctx.stroke();

    // 2. Render 3D geometric wireframes & morphing shapes
    const projectedCenters = [];

    for (const o of objects) {
      const pPhase = (phase + o.ph) % 1;
      const verts = o.kind === 'morph' ? sampleMorphVerts(pPhase, o.r) : o.geom.verts;
      const edges = o.kind === 'morph' ? morphEdges : o.geom.edges;

      const ox = o.x + Math.sin(ang * o.fPos + o.ph * tau) * o.ampX;
      const oy = o.y + Math.cos(ang * o.fPos + o.ph * tau) * o.ampY;
      const oz = o.z + Math.sin(ang * o.fPos + o.ph * tau * 2) * o.ampZ;

      const ax = ang * o.rx + o.ph * tau;
      const ay = ang * o.ry + o.ph * tau * 1.3;
      const az = ang * o.rz + o.ph * tau * 0.7;

      const pts = verts.map(v => {
        const [rx, ry, rz] = rot3(v, ax, ay, az);
        return project(ox + rx, oy + ry, oz + rz, fov);
      });

      const cProj = project(ox, oy, oz, fov);
      if (cProj) projectedCenters.push(cProj);

      // Draw crisp depth-weighted institutional hairlines
      for (const [a, b] of edges) {
        const pa = pts[a], pb = pts[b];
        if (!pa || !pb) continue;
        const avgDz = (pa[3] + pb[3]) * 0.5;
        const depthFade = Math.max(0.2, Math.min(1, 1.35 - avgDz / 13.5));
        const alpha = (o.kind === 'morph' ? 0.145 : 0.105) * depthFade * opacityScale;
        ctx.strokeStyle = `rgba(17, 20, 24, ${alpha.toFixed(3)})`;
        ctx.lineWidth = (o.kind === 'morph' ? 1.05 : 0.85);
        ctx.beginPath();
        ctx.moveTo(pa[0], pa[1]);
        ctx.lineTo(pb[0], pb[1]);
        ctx.stroke();
      }

      // Draw ultra-subtle monochrome geometric vertex points
      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i];
        if (!pt) continue;
        const depthFade = Math.max(0.2, Math.min(1, 1.35 - pt[3] / 13.5));
        ctx.fillStyle = `rgba(17, 20, 24, ${(0.18 * depthFade * opacityScale).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], 1.25, 0, tau);
        ctx.fill();
      }
    }

    // 3. Delicate CAD axis/constellation lines linking adjacent 3D form centers
    ctx.lineWidth = 0.85;
    for (let i = 0; i < projectedCenters.length; i++) {
      for (let j = i + 1; j < projectedCenters.length; j++) {
        const a = projectedCenters[i], b = projectedCenters[j];
        const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const maxD = Math.min(W, H) * 0.48;
        if (dist < maxD) {
          const alpha = (1 - dist / maxD) * 0.05 * opacityScale;
          ctx.strokeStyle = `rgba(17, 20, 24, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(a[0], a[1]);
          ctx.lineTo(b[0], b[1]);
          ctx.stroke();
        }
      }
    }

    // End frame (RAF already scheduled at top when not reducedMotion)
  }

  raf = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onMove);
  };
}
