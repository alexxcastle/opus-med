// Independent 3D 180°-hinge-flipping geometric lines on invisible lattices.
// Multiple independent ensembles & solo walkers operate on hidden Hexagonal,
// Square/Rectangular, and Triangular grids across the pure-white background.
// Never flying or floating: every rod stays pinned at a grid vertex and flips
// 180° out of the plane in true 3D perspective onto the opposite/adjacent edge,
// stepping asynchronously until rods close together into a new geometric form
// in a new location.

export function mountGeometricBg(canvas, opts = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const opacityScale = opts.opacity ?? 1.0;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let W = 0, H = 0, DPR = 1;
  let mx = 0, my = 0, smx = 0, smy = 0;

  function resizeCanvas() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
  }
  resizeCanvas();

  const onMove = (e) => {
    mx = (e.clientX / Math.max(1, W) - 0.5) * 2;
    my = (e.clientY / Math.max(1, H) - 0.5) * 2;
  };
  window.addEventListener('pointermove', onMove, { passive: true });

  // =========================================================================
  // Invisible Lattice Graph Builder (Hexagonal, Square/Rect, Triangular)
  // =========================================================================
  function makeGraph(nodes, rawEdges, polygons) {
    const edgeMap = new Map();
    const edges = [];
    const nodeEdges = nodes.map(() => []);

    const addEdge = (a, b) => {
      if (a === b) return -1;
      const u = Math.min(a, b), v = Math.max(a, b);
      const key = `${u}:${v}`;
      if (edgeMap.has(key)) return edgeMap.get(key);
      const id = edges.length;
      edges.push([u, v]);
      edgeMap.set(key, id);
      nodeEdges[u].push(id);
      nodeEdges[v].push(id);
      return id;
    };

    for (const [a, b] of rawEdges) addEdge(a, b);

    // Precompute edge adjacency (two edges are adjacent iff they share a hinge vertex)
    const edgeAdj = edges.map(([u, v], id) => {
      const nb = [];
      for (const e of nodeEdges[u]) if (e !== id) nb.push(e);
      for (const e of nodeEdges[v]) if (e !== id) nb.push(e);
      return nb;
    });

    // Convert polygon vertex cycles into verified edge-index lists + centroid
    const polys = [];
    for (const cycle of polygons) {
      const eList = [];
      let cx = 0, cy = 0, ok = true;
      for (let i = 0; i < cycle.length; i++) {
        const a = cycle[i], b = cycle[(i + 1) % cycle.length];
        const eid = edgeMap.get(`${Math.min(a, b)}:${Math.max(a, b)}`);
        if (eid === undefined) { ok = false; break; }
        eList.push(eid);
        cx += nodes[a].x;
        cy += nodes[a].y;
      }
      if (ok && eList.length >= 3) {
        polys.push({ edges: eList, cx: cx / cycle.length, cy: cy / cycle.length });
      }
    }

    return { nodes, edges, nodeEdges, edgeAdj, polys };
  }

  function buildSquareGrid(L, offX = 0, offY = 0) {
    const pad = L * 0.6;
    const cols = Math.max(4, Math.floor((W - pad * 2) / L));
    const rows = Math.max(4, Math.floor((H - pad * 2) / L));
    const x0 = (W - cols * L) * 0.5 + offX;
    const y0 = (H - rows * L) * 0.5 + offY;
    const nodes = [];
    const idx = (c, r) => r * (cols + 1) + c;
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        nodes.push({ x: x0 + c * L, y: y0 + r * L });
      }
    }
    const rawEdges = [];
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        if (c < cols) rawEdges.push([idx(c, r), idx(c + 1, r)]);
        if (r < rows) rawEdges.push([idx(c, r), idx(c, r + 1)]);
      }
    }
    const squares = [];
    const rects = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        squares.push([idx(c, r), idx(c + 1, r), idx(c + 1, r + 1), idx(c, r + 1)]);
        if (c + 1 < cols) {
          rects.push([
            idx(c, r), idx(c + 1, r), idx(c + 2, r),
            idx(c + 2, r + 1), idx(c + 1, r + 1), idx(c, r + 1),
          ]);
        }
        if (r + 1 < rows) {
          rects.push([
            idx(c, r), idx(c + 1, r), idx(c + 1, r + 1),
            idx(c + 1, r + 2), idx(c, r + 2), idx(c, r + 1),
          ]);
        }
      }
    }
    return {
      sqGraph: makeGraph(nodes, rawEdges, squares),
      rectGraph: makeGraph(nodes, rawEdges, rects.length ? rects : squares),
    };
  }

  function buildHexGrid(L) {
    const sq3 = Math.sqrt(3);
    const vMap = new Map();
    const nodes = [];
    const getNode = (x, y) => {
      const key = `${Math.round(x * 2)}:${Math.round(y * 2)}`;
      if (vMap.has(key)) return vMap.get(key);
      const id = nodes.length;
      nodes.push({ x, y });
      vMap.set(key, id);
      return id;
    };

    const rawEdges = [];
    const polygons = [];
    const qMax = Math.ceil(W / (L * 1.5)) + 1;
    const rMax = Math.ceil(H / (L * sq3)) + 2;
    const margin = L * 0.45;

    for (let q = -qMax; q <= qMax; q++) {
      for (let r = -rMax; r <= rMax; r++) {
        const cx = W * 0.5 + L * 1.5 * q;
        const cy = H * 0.5 + L * sq3 * (r + q * 0.5);
        if (cx < margin || cx > W - margin || cy < margin || cy > H - margin) continue;
        const cycle = [];
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          cycle.push(getNode(cx + Math.cos(a) * L, cy + Math.sin(a) * L));
        }
        for (let k = 0; k < 6; k++) rawEdges.push([cycle[k], cycle[(k + 1) % 6]]);
        polygons.push(cycle);
      }
    }
    return makeGraph(nodes, rawEdges, polygons);
  }

  function buildTriGrid(L) {
    const h = L * Math.sqrt(3) * 0.5;
    const vMap = new Map();
    const nodes = [];
    const getNode = (u, v) => {
      const key = `${u}:${v}`;
      if (vMap.has(key)) return vMap.get(key);
      const x = W * 0.5 + (u + v * 0.5) * L;
      const y = H * 0.5 + v * h;
      const id = nodes.length;
      nodes.push({ x, y });
      vMap.set(key, id);
      return id;
    };

    const uSpan = Math.ceil(W / L) + 3;
    const vSpan = Math.ceil(H / h) + 2;
    const inBounds = (u, v) => {
      const x = W * 0.5 + (u + v * 0.5) * L;
      const y = H * 0.5 + v * h;
      return x > L * 0.4 && x < W - L * 0.4 && y > L * 0.4 && y < H - L * 0.4;
    };

    const rawEdges = [];
    const polygons = [];
    for (let v = -vSpan; v <= vSpan; v++) {
      for (let u = -uSpan; u <= uSpan; u++) {
        if (!inBounds(u, v)) continue;
        // Up/down equilateral triangles and 4-edge diamonds
        if (inBounds(u + 1, v) && inBounds(u, v + 1)) {
          const a = getNode(u, v), b = getNode(u + 1, v), c = getNode(u, v + 1);
          rawEdges.push([a, b], [b, c], [c, a]);
          polygons.push([a, b, c]);
          if (inBounds(u + 1, v - 1)) {
            const d = getNode(u + 1, v - 1);
            rawEdges.push([a, d], [d, b]);
            // 4-edge rhombus/diamond made of 2 triangles
            polygons.push([a, d, b, c]);
          }
        }
        if (inBounds(u + 1, v) && inBounds(u + 1, v - 1)) {
          const a = getNode(u, v), b = getNode(u + 1, v), c = getNode(u + 1, v - 1);
          rawEdges.push([a, b], [b, c], [c, a]);
          polygons.push([a, b, c]);
        }
      }
    }
    return makeGraph(nodes, rawEdges, polygons);
  }

  // Shortest edge-flip sequence between two grid edges via BFS (always adjacent via shared vertex!)
  function bfsEdgePath(graph, startEdge, endEdge) {
    if (startEdge === endEdge) return [startEdge];
    const n = graph.edges.length;
    const prev = new Int32Array(n).fill(-1);
    const vis = new Uint8Array(n);
    const q = new Int32Array(n);
    let head = 0, tail = 0;
    vis[startEdge] = 1;
    q[tail++] = startEdge;
    while (head < tail) {
      const cur = q[head++];
      const adj = graph.edgeAdj[cur];
      for (let i = 0; i < adj.length; i++) {
        const nx = adj[i];
        if (vis[nx]) continue;
        vis[nx] = 1;
        prev[nx] = cur;
        if (nx === endEdge) {
          const path = [];
          for (let p = nx; p !== -1; p = prev[p]) path.push(p);
          path.reverse();
          return path;
        }
        q[tail++] = nx;
      }
    }
    return [startEdge];
  }

  // =========================================================================
  // Exact 180° 3D Hinge-Flip Geometry (Rodrigues around shared vertex bisector)
  // =========================================================================
  function easeInOut(t) {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  }

  function project3D(x, y, z) {
    const camZ = 680;
    const dz = camZ - z;
    if (dz < 80) return [x, y, 1];
    const s = camZ / dz;
    const px = W * 0.5 + (x - W * 0.5 - smx * 16) * s;
    const py = H * 0.5 + (y - H * 0.5 - smy * 11) * s;
    return [px, py, s];
  }

  function drawHingeFlipRod(ax, ay, bx, by, cx, cy, uProgress) {
    // Rod starts flat on (B -> A) at u=0, hinges at B, rotates 180° out of the plane (+Z),
    // and lands flat on (B -> C) at u=1.
    const t = easeInOut(uProgress);
    const theta = t * Math.PI; // 0 .. 180°
    const ux = ax - bx, uy = ay - by;
    const vx = cx - bx, vy = cy - by;
    const lu = Math.hypot(ux, uy) || 1;
    const lv = Math.hypot(vx, vy) || 1;
    const unx = ux / lu, uny = uy / lu;
    const vnx = vx / lv, vny = vy / lv;

    // Bisector axis k in XY plane through hinge B
    let kx = unx + vnx, ky = uny + vny;
    const kLen = Math.hypot(kx, ky);
    if (kLen > 1e-4) {
      kx /= kLen; ky /= kLen;
    } else {
      // Straight 180° forward flip: hinge perpendicular to rod in XY plane
      kx = uny; ky = -unx;
    }
    // Guarantee k × u points toward +Z (lifts OUT toward the viewer, never behind paper)
    if (kx * uy - ky * ux < 0) { kx = -kx; ky = -ky; }

    const cosT = Math.cos(theta), sinT = Math.sin(theta);
    const kDotU = kx * ux + ky * uy;
    const rx = ux * cosT + kx * kDotU * (1 - cosT);
    const ry = uy * cosT + ky * kDotU * (1 - cosT);
    const rz = (kx * uy - ky * ux) * sinT; // >= 0, peaks at theta = 90°!

    const tipX = bx + rx;
    const tipY = by + ry;
    const tipZ = rz;

    const lift = Math.sin(theta); // 0 when flat, 1 at 90° apex

    // Ultra-subtle ground shadow on z=0 while lifting so the 180° 3D flip reads unmistakably
    if (lift > 0.03) {
      const sB = project3D(bx, by, 0);
      const sT = project3D(tipX + lift * 4, tipY + lift * 6, 0);
      ctx.strokeStyle = `rgba(17, 20, 24, ${(0.055 * lift * opacityScale).toFixed(4)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sB[0], sB[1]);
      ctx.lineTo(sT[0], sT[1]);
      ctx.stroke();
    }

    const pB = project3D(bx, by, 0);
    const pT = project3D(tipX, tipY, tipZ);

    // Slightly darker & crisper when lifting toward viewer
    const alpha = (0.245 + lift * 0.085) * opacityScale;
    ctx.strokeStyle = `rgba(17, 20, 24, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.32 + lift * 0.34;
    ctx.beginPath();
    ctx.moveTo(pB[0], pB[1]);
    ctx.lineTo(pT[0], pT[1]);
    ctx.stroke();

    // Subtle hinge pin dot while flipping
    if (lift > 0.04) {
      ctx.fillStyle = `rgba(17, 20, 24, ${(0.28 * lift * opacityScale).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pB[0], pB[1], 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawFlatEdge(graph, edgeId, settledGlow = 0) {
    const [u, v] = graph.edges[edgeId];
    const pA = project3D(graph.nodes[u].x, graph.nodes[u].y, 0);
    const pB = project3D(graph.nodes[v].x, graph.nodes[v].y, 0);
    const alpha = (0.235 + settledGlow * 0.045) * opacityScale;
    ctx.strokeStyle = `rgba(17, 20, 24, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(pA[0], pA[1]);
    ctx.lineTo(pB[0], pB[1]);
    ctx.stroke();

    if (settledGlow > 0.05) {
      ctx.fillStyle = `rgba(17, 20, 24, ${(0.26 * settledGlow * opacityScale).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pA[0], pA[1], 1.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // =========================================================================
  // Independent Ensembles (Hexagon, Rectangle, Square, Triangle) + Solo Walkers
  // =========================================================================
  let ensembles = [];
  let solos = [];

  function pickPoly(graph, prevPoly, minDist = 180, maxDist = 480, exactEdges = 0) {
    const pool = exactEdges ? graph.polys.filter(p => p.edges.length === exactEdges) : graph.polys;
    const list = pool.length ? pool : graph.polys;
    if (!list.length) return null;
    let best = list[Math.floor(Math.random() * list.length)];
    let bestScore = -1e9;
    for (let i = 0; i < 24; i++) {
      const cand = list[Math.floor(Math.random() * list.length)];
      if (!prevPoly) return cand;
      const d = Math.hypot(cand.cx - prevPoly.cx, cand.cy - prevPoly.cy);
      const inRange = d >= minDist && d <= maxDist ? 2.5 : -Math.abs(d - (minDist + maxDist) * 0.5) / 220;
      const score = inRange + Math.random() * 0.9;
      if (score > bestScore) { bestScore = score; best = cand; }
    }
    return best;
  }

  function createEnsemble(graph, exactEdges, initHold) {
    const p0 = pickPoly(graph, null, 0, 9999, exactEdges);
    if (!p0) return null;
    const rods = p0.edges.map(e => ({
      edge: e,
      path: null,
      stepIdx: 0,
      flipT: 0,
      flipDur: 0.42 + Math.random() * 0.24,
      delay: 0,
      pauseBetween: 0.04 + Math.random() * 0.09,
      pauseT: 0,
    }));
    return {
      graph,
      exactEdges,
      poly: p0,
      rods,
      state: 'hold', // 'hold' | 'walking'
      holdTimer: initHold,
      glow: 1,
    };
  }

  function startEnsembleWalk(ens) {
    const minD = Math.min(W, H) * 0.22;
    const maxD = Math.min(W, H) * 0.56;
    const nextPoly = pickPoly(ens.graph, ens.poly, minD, maxD, ens.exactEdges);
    if (!nextPoly) return;
    ens.poly = nextPoly;
    ens.state = 'walking';

    // Pair current rod edges to target polygon edges greedily (closest) so paths flow cleanly
    const targetEdges = nextPoly.edges.slice();
    for (let i = targetEdges.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [targetEdges[i], targetEdges[j]] = [targetEdges[j], targetEdges[i]];
    }

    ens.rods.forEach((rod, i) => {
      const dest = targetEdges[i % targetEdges.length];
      const path = bfsEdgePath(ens.graph, rod.edge, dest);
      rod.path = path;
      rod.stepIdx = 0;
      rod.flipT = 0;
      rod.pauseT = 0;
      // Independent per-rod departure delay & flip speed (never moving in lockstep!)
      rod.delay = Math.random() * 1.45;
      rod.flipDur = 0.38 + Math.random() * 0.26;
      rod.pauseBetween = 0.03 + Math.random() * 0.12;
    });
  }

  function createSoloWalker(graph) {
    if (!graph.edges.length) return null;
    const e = Math.floor(Math.random() * graph.edges.length);
    return {
      graph,
      edge: e,
      nextEdge: -1,
      flipT: 0,
      flipDur: 0.44 + Math.random() * 0.32,
      waitT: Math.random() * 1.6,
    };
  }

  function initWorld() {
    const unit = Math.max(46, Math.min(68, Math.min(W, H) * 0.068));
    const hexG = buildHexGrid(unit * 0.92);
    const { sqGraph, rectGraph } = buildSquareGrid(unit * 1.02, 0, 0);
    const { sqGraph: sqGraph2 } = buildSquareGrid(unit * 0.86, unit * 0.42, unit * 0.31);
    const triG = buildTriGrid(unit * 1.08);

    // 4 completely independent geometric ensembles (each with its own invisible grid & clock!)
    ensembles = [
      createEnsemble(hexG, 6, 0.7 + Math.random() * 0.9),          // Hexagon walking on invisible hex grid
      createEnsemble(rectGraph, 6, 2.1 + Math.random() * 1.1),     // Rectangle walking on invisible square grid
      createEnsemble(triG, 3, 1.3 + Math.random() * 1.0),          // Triangle walking on invisible triangular grid
      createEnsemble(sqGraph2, 4, 3.0 + Math.random() * 1.2),      // Square walking on offset square grid
      createEnsemble(triG, 4, 0.3 + Math.random() * 0.8),          // Diamond/Rhombus walking on triangular grid
    ].filter(Boolean);

    // 6 independent solo rods endlessly 180°-flipping across the invisible grids
    const grids = [hexG, sqGraph, triG];
    solos = Array.from({ length: 6 }, (_, i) => createSoloWalker(grids[i % grids.length])).filter(Boolean);
  }

  initWorld();

  let resizeTimer = 0;
  const onResize = () => {
    resizeCanvas();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(initWorld, 180);
  };
  window.addEventListener('resize', onResize, { passive: true });

  // Draw one step of a 180° flip between two adjacent edges sharing a hinge vertex
  function renderFlipBetween(graph, eFrom, eTo, progress) {
    const [a0, b0] = graph.edges[eFrom];
    const [a1, b1] = graph.edges[eTo];
    let hinge = -1, oldTip = -1, newTip = -1;
    if (a0 === a1) { hinge = a0; oldTip = b0; newTip = b1; }
    else if (a0 === b1) { hinge = a0; oldTip = b0; newTip = a1; }
    else if (b0 === a1) { hinge = b0; oldTip = a0; newTip = b1; }
    else if (b0 === b1) { hinge = b0; oldTip = a0; newTip = a1; }
    if (hinge < 0) {
      drawFlatEdge(graph, eTo, 0);
      return;
    }
    const nA = graph.nodes[oldTip];
    const nB = graph.nodes[hinge];
    const nC = graph.nodes[newTip];
    drawHingeFlipRod(nA.x, nA.y, nB.x, nB.y, nC.x, nC.y, progress);
  }

  let raf = 0;
  let lastNow = performance.now();

  function draw(now) {
    if (!reducedMotion) raf = requestAnimationFrame(draw);

    // Pause completely when hidden (e.g., during active 3D surgery)
    if (opts.activeCheck && !opts.activeCheck()) {
      lastNow = now;
      return;
    }

    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;

    const damp = 1 - Math.exp(-3.5 * dt);
    smx += (mx - smx) * damp;
    smy += (my - smy) * damp;

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';

    // 1. Update & render each independent ensemble
    for (const ens of ensembles) {
      if (ens.state === 'hold') {
        ens.glow = Math.min(1, ens.glow + dt * 2.2);
        if (!reducedMotion) {
          ens.holdTimer -= dt;
          if (ens.holdTimer <= 0) startEnsembleWalk(ens);
        }
        for (const rod of ens.rods) drawFlatEdge(ens.graph, rod.edge, ens.glow);
      } else {
        ens.glow = Math.max(0, ens.glow - dt * 3.0);
        let allDone = true;
        for (const rod of ens.rods) {
          const path = rod.path;
          if (!path || rod.stepIdx >= path.length - 1) {
            drawFlatEdge(ens.graph, rod.edge, 0.35);
            continue;
          }
          allDone = false;
          if (!reducedMotion) {
            if (rod.delay > 0) {
              rod.delay -= dt;
              drawFlatEdge(ens.graph, rod.edge, 0);
              continue;
            }
            if (rod.pauseT > 0) {
              rod.pauseT -= dt;
              drawFlatEdge(ens.graph, rod.edge, 0);
              continue;
            }
            rod.flipT += dt / rod.flipDur;
            if (rod.flipT >= 1) {
              rod.stepIdx++;
              rod.edge = path[rod.stepIdx];
              rod.flipT = 0;
              rod.pauseT = rod.pauseBetween;
              drawFlatEdge(ens.graph, rod.edge, 0.25);
              continue;
            }
          }
          renderFlipBetween(ens.graph, path[rod.stepIdx], path[rod.stepIdx + 1], rod.flipT);
        }
        if (allDone) {
          ens.state = 'hold';
          ens.holdTimer = 1.6 + Math.random() * 2.4; // independent random hold before next migration
        }
      }
    }

    // 2. Update & render independent solo 180°-flipping rods
    for (const s of solos) {
      if (s.nextEdge < 0) {
        drawFlatEdge(s.graph, s.edge, 0);
        if (!reducedMotion) {
          s.waitT -= dt;
          if (s.waitT <= 0) {
            const adj = s.graph.edgeAdj[s.edge];
            if (adj.length) {
              s.nextEdge = adj[Math.floor(Math.random() * adj.length)];
              s.flipT = 0;
              s.flipDur = 0.42 + Math.random() * 0.34;
            } else {
              s.waitT = 1.0;
            }
          }
        }
      } else {
        if (!reducedMotion) {
          s.flipT += dt / s.flipDur;
          if (s.flipT >= 1) {
            s.edge = s.nextEdge;
            s.nextEdge = -1;
            s.waitT = 0.12 + Math.random() * 0.65;
            drawFlatEdge(s.graph, s.edge, 0);
            continue;
          }
        }
        renderFlipBetween(s.graph, s.edge, s.nextEdge, s.flipT);
      }
    }
  }

  raf = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(resizeTimer);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onMove);
  };
}
