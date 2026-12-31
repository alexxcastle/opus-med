// Independent 3D geometric solids whose edges walk across invisible 3D lattices
// via exact 180° 3D hinge-flips around shared vertices — never flying freely.
// Forms true 3D Hexagonal Prisms, 3D Cubes, 3D Rectangular Prisms (2x1x1 / 1x2x1 / 1x1x2),
// and 3D Triangular Prisms at random new positions across the pure-white background.

export function mountGeometricBg(canvas, opts = {}) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const root = document.documentElement, ink = () => root.classList.contains('dark') ? '236, 236, 232' : '17, 20, 24';   // linee chiare nel tema scuro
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
  window.addEventListener('resize', resizeCanvas, { passive: true });

  const onMove = (e) => {
    mx = (e.clientX / Math.max(1, W) - 0.5) * 2;
    my = (e.clientY / Math.max(1, H) - 0.5) * 2;
  };
  window.addEventListener('pointermove', onMove, { passive: true });

  // =========================================================================
  // 3D Math & Projection Helpers
  // =========================================================================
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

  function easeInOut(t) {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  }

  // Exact 180° 3D hinge-flip of point A around hinge vertex B onto point C (Rodrigues)
  function flipTip3D(A, B, C, uProgress) {
    const t = easeInOut(uProgress);
    const theta = t * Math.PI; // 0 .. 180°
    const ux = A.x - B.x, uy = A.y - B.y, uz = A.z - B.z;
    const vx = C.x - B.x, vy = C.y - B.y, vz = C.z - B.z;
    const lu = Math.hypot(ux, uy, uz) || 1;
    const lv = Math.hypot(vx, vy, vz) || 1;
    const unx = ux / lu, uny = uy / lu, unz = uz / lu;
    const vnx = vx / lv, vny = vy / lv, vnz = vz / lv;

    let kx = unx + vnx, ky = uny + vny, kz = unz + vnz;
    let kLen = Math.hypot(kx, ky, kz);
    if (kLen > 1e-4) {
      kx /= kLen; ky /= kLen; kz /= kLen;
    } else {
      // Straight 180° forward flip (v = -u): pick a clean deterministic perpendicular hinge axis
      const refX = Math.abs(unx) < 0.8 ? 1 : 0;
      const refY = Math.abs(unx) < 0.8 ? 0 : 1;
      const refZ = 0.25;
      kx = uny * refZ - unz * refY;
      ky = unz * refX - unx * refZ;
      kz = unx * refY - uny * refX;
      kLen = Math.hypot(kx, ky, kz) || 1;
      kx /= kLen; ky /= kLen; kz /= kLen;
    }

    const cosT = Math.cos(theta), sinT = Math.sin(theta);
    const kDotU = kx * ux + ky * uy + kz * uz;
    const cx = ky * uz - kz * uy;
    const cy = kz * ux - kx * uz;
    const cz = kx * uy - ky * ux;

    return {
      x: B.x + ux * cosT + cx * sinT + kx * kDotU * (1 - cosT),
      y: B.y + uy * cosT + cy * sinT + ky * kDotU * (1 - cosT),
      z: B.z + uz * cosT + cz * sinT + kz * kDotU * (1 - cosT),
      lift: Math.sin(theta),
    };
  }

  // =========================================================================
  // Invisible 3D Lattice Graph Builder (Cubic, Hexagonal Prism, Triangular Prism)
  // =========================================================================
  function makeGraph3D(nodes, rawEdges, solids, camTilt) {
    const edgeMap = new Map();
    const edges = [];
    const nodeEdges = nodes.map(() => []);

    const addEdge = (a, b) => {
      if (a === b || a < 0 || b < 0) return -1;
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

    const edgeAdj = edges.map(([u, v], id) => {
      const nb = [];
      for (const e of nodeEdges[u]) if (e !== id) nb.push(e);
      for (const e of nodeEdges[v]) if (e !== id) nb.push(e);
      return nb;
    });

    const verifiedSolids = [];
    for (const edgePairs of solids) {
      const eIds = [];
      let cx = 0, cy = 0, cz = 0, ok = true;
      for (const [a, b] of edgePairs) {
        const eid = edgeMap.get(`${Math.min(a, b)}:${Math.max(a, b)}`);
        if (eid === undefined) { ok = false; break; }
        eIds.push(eid);
        cx += (nodes[a].x + nodes[b].x) * 0.5;
        cy += (nodes[a].y + nodes[b].y) * 0.5;
        cz += (nodes[a].z + nodes[b].z) * 0.5;
      }
      if (ok && eIds.length >= 6) {
        verifiedSolids.push({
          edges: eIds,
          cx: cx / eIds.length,
          cy: cy / eIds.length,
          cz: cz / eIds.length,
        });
      }
    }

    return { nodes, edges, nodeEdges, edgeAdj, solids: verifiedSolids, camTilt };
  }

  // --- 1. Invisible 3D Cubic Lattice -> 3D Cubes (12 edges) & 3D Rectangular Prisms (16 edges)
  function buildCubicLattice3D(nx, ny, nz, step, camTilt) {
    const nodes = [];
    const idOf = (x, y, z) => (z * (ny + 1) + y) * (nx + 1) + x;
    for (let z = 0; z <= nz; z++) {
      for (let y = 0; y <= ny; y++) {
        for (let x = 0; x <= nx; x++) {
          nodes.push({
            x: (x - nx * 0.5) * step,
            y: (y - ny * 0.5) * step,
            z: (z - nz * 0.5) * step,
          });
        }
      }
    }
    const rawEdges = [];
    for (let z = 0; z <= nz; z++) {
      for (let y = 0; y <= ny; y++) {
        for (let x = 0; x <= nx; x++) {
          const p = idOf(x, y, z);
          if (x < nx) rawEdges.push([p, idOf(x + 1, y, z)]);
          if (y < ny) rawEdges.push([p, idOf(x, y + 1, z)]);
          if (z < nz) rawEdges.push([p, idOf(x, y, z + 1)]);
        }
      }
    }
    const cubes = [];
    const cuboids = [];
    for (let z = 0; z < nz; z++) {
      for (let y = 0; y < ny; y++) {
        for (let x = 0; x < nx; x++) {
          const a = idOf(x, y, z), b = idOf(x + 1, y, z), c = idOf(x + 1, y + 1, z), d = idOf(x, y + 1, z);
          const e = idOf(x, y, z + 1), f = idOf(x + 1, y, z + 1), g = idOf(x + 1, y + 1, z + 1), h = idOf(x, y + 1, z + 1);
          cubes.push([
            [a, b], [b, c], [c, d], [d, a],
            [e, f], [f, g], [g, h], [h, e],
            [a, e], [b, f], [c, g], [d, h],
          ]);
          // 2x1x1 outer rectangular prism shell (exact 16 unit edges)
          if (x + 1 < nx) {
            const b2 = idOf(x + 2, y, z), c2 = idOf(x + 2, y + 1, z);
            const f2 = idOf(x + 2, y, z + 1), g2 = idOf(x + 2, y + 1, z + 1);
            cuboids.push([
              [a, b], [b, b2], [b2, c2], [c2, c], [c, d], [d, a],
              [e, f], [f, f2], [f2, g2], [g2, g], [g, h], [h, e],
              [a, e], [b2, f2], [c2, g2], [d, h],
            ]);
          }
          // 1x2x1 outer rectangular prism shell (exact 16 unit edges)
          if (y + 1 < ny) {
            const c2 = idOf(x + 1, y + 2, z), d2 = idOf(x, y + 2, z);
            const g2 = idOf(x + 1, y + 2, z + 1), h2 = idOf(x, y + 2, z + 1);
            cuboids.push([
              [a, b], [b, c], [c, c2], [c2, d2], [d2, d], [d, a],
              [e, f], [f, g], [g, g2], [g2, h2], [h2, h], [h, e],
              [a, e], [b, f], [c2, g2], [d2, h2],
            ]);
          }
        }
      }
    }
    return {
      cubeGraph: makeGraph3D(nodes, rawEdges, cubes, camTilt),
      rectGraph: makeGraph3D(nodes, rawEdges, cuboids, camTilt),
    };
  }

  // --- 2. Invisible 3D Hexagonal Prism Lattice -> 3D Hexagonal Prisms (18 edges)
  function buildHexLattice3D(qSpan, rSpan, layers, R, camTilt) {
    const sq3 = Math.sqrt(3);
    const vMap = new Map();
    const nodes = [];
    const getNode = (x, y, z) => {
      const key = `${Math.round(x * 100)}:${Math.round(y * 100)}:${Math.round(z * 100)}`;
      if (vMap.has(key)) return vMap.get(key);
      const id = nodes.length;
      nodes.push({ x, y, z });
      vMap.set(key, id);
      return id;
    };

    const rawEdges = [];
    const prisms = [];
    for (let l = 0; l < layers; l++) {
      const z0 = (l - (layers - 1) * 0.5) * R;
      const z1 = z0 + R;
      for (let q = -qSpan; q <= qSpan; q++) {
        for (let r = -rSpan; r <= rSpan; r++) {
          const cx = R * 1.5 * q;
          const cy = R * sq3 * (r + q * 0.5);
          if (Math.abs(cy) > R * sq3 * (rSpan + 0.35)) continue;
          const bot = [], top = [];
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            const px = cx + Math.cos(a) * R;
            const py = cy + Math.sin(a) * R;
            bot.push(getNode(px, py, z0));
            top.push(getNode(px, py, z1));
          }
          const eList = [];
          for (let k = 0; k < 6; k++) {
            const nk = (k + 1) % 6;
            eList.push([bot[k], bot[nk]], [top[k], top[nk]], [bot[k], top[k]]);
          }
          for (const e of eList) rawEdges.push(e);
          prisms.push(eList);
        }
      }
    }
    return makeGraph3D(nodes, rawEdges, prisms, camTilt);
  }

  // --- 3. Invisible 3D Triangular Prism Lattice -> 3D Triangular Prisms (9 edges)
  function buildTriLattice3D(uSpan, vSpan, layers, L, camTilt) {
    const h = L * Math.sqrt(3) * 0.5;
    const vMap = new Map();
    const nodes = [];
    const getNode = (u, v, l) => {
      const key = `${u}:${v}:${l}`;
      if (vMap.has(key)) return vMap.get(key);
      const id = nodes.length;
      nodes.push({
        x: (u + v * 0.5) * L,
        y: v * h,
        z: (l - layers * 0.5) * L,
      });
      vMap.set(key, id);
      return id;
    };

    const inBox = (u, v) => {
      const x = (u + v * 0.5) * L, y = v * h;
      return Math.abs(x) <= uSpan * L * 0.72 && Math.abs(y) <= vSpan * h * 0.82;
    };

    const rawEdges = [];
    const prisms = [];
    for (let l = 0; l < layers; l++) {
      for (let v = -vSpan; v <= vSpan; v++) {
        for (let u = -uSpan; u <= uSpan; u++) {
          if (!inBox(u, v)) continue;
          const tris = [];
          if (inBox(u + 1, v) && inBox(u, v + 1)) tris.push([[u, v], [u + 1, v], [u, v + 1]]);
          if (inBox(u + 1, v) && inBox(u + 1, v - 1)) tris.push([[u, v], [u + 1, v], [u + 1, v - 1]]);
          for (const tri of tris) {
            const bot = tri.map(([a, b]) => getNode(a, b, l));
            const top = tri.map(([a, b]) => getNode(a, b, l + 1));
            const eList = [
              [bot[0], bot[1]], [bot[1], bot[2]], [bot[2], bot[0]],
              [top[0], top[1]], [top[1], top[2]], [top[2], top[0]],
              [bot[0], top[0]], [bot[1], top[1]], [bot[2], top[2]],
            ];
            for (const e of eList) rawEdges.push(e);
            prisms.push(eList);
          }
        }
      }
    }
    return makeGraph3D(nodes, rawEdges, prisms, camTilt);
  }

  // Shortest edge-flip sequence between two 3D lattice edges via BFS (strictly adjacent via shared 3D vertex)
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
  // Independent 3D Ensembles (Hex Prism, Cube, Rectangular Cuboid, Tri Prism)
  // =========================================================================
  let ensembles = [];
  let solos = [];
  let simTime = 0;

  function pointToSegDist2D(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  }

  function solidScreenCenter(graph, solid, worldOff, wobble, fov) {
    return projectLatticePoint({ x: solid.cx, y: solid.cy, z: solid.cz }, graph.camTilt, worldOff, wobble, fov);
  }

  function pickSolid(graph, prev, worldOff, wobble, fov, occupiedScreens = [], minWorldDist = 2.0, maxWorldDist = 6.2) {
    const list = graph.solids;
    if (!list.length) return null;
    const minSep = Math.max(190, Math.min(W, H) * 0.36);
    const pathClear = minSep * 0.68;
    const padX = Math.max(70, W * 0.08);
    const padY = Math.max(70, H * 0.10);
    const prevScr = prev ? solidScreenCenter(graph, prev, worldOff, wobble, fov) : null;

    let best = null, bestScore = -1e9;
    const samples = Math.min(list.length, 48);
    for (let i = 0; i < samples; i++) {
      const cand = list.length <= 48 ? list[i] : list[Math.floor(Math.random() * list.length)];
      const scr = solidScreenCenter(graph, cand, worldOff, wobble, fov);
      if (!scr) continue;

      let score = Math.random() * 0.8;

      // Keep solidly inside the visible viewport
      if (scr[0] < padX || scr[0] > W - padX || scr[1] < padY || scr[1] > H - padY) {
        score -= 40;
      }

      // Hard non-overlap exclusion from all other ensembles' current/target screen footprints
      for (const occ of occupiedScreens) {
        if (!occ) continue;
        const d = Math.hypot(scr[0] - occ[0], scr[1] - occ[1]);
        if (d < minSep) {
          score -= 120 + (minSep - d) * 1.5;
        } else {
          score += Math.min(d, minSep * 1.8) * 0.008;
        }
        // Also avoid walking straight across another solid's center!
        if (prevScr) {
          const pd = pointToSegDist2D(occ[0], occ[1], prevScr[0], prevScr[1], scr[0], scr[1]);
          if (pd < pathClear) score -= 55 + (pathClear - pd) * 0.6;
        }
      }

      if (prev) {
        const wd = Math.hypot(cand.cx - prev.cx, cand.cy - prev.cy, cand.cz - prev.cz);
        if (wd < minWorldDist) score -= 25 + (minWorldDist - wd) * 10;
        else if (wd <= maxWorldDist) score += 3.5;
        else score -= (wd - maxWorldDist) * 0.8;
      }

      if (score > bestScore) { bestScore = score; best = cand; }
    }
    return best || list[0];
  }

  function otherEnsembleScreens(excludeEns, fov) {
    const out = [];
    for (const o of ensembles) {
      if (!o || o === excludeEns) continue;
      const wob = simTime * o.wobbleFreq + o.wobblePhase;
      const cur = solidScreenCenter(o.graph, o.solid, o.worldOff, wob, fov);
      if (cur) out.push(cur);
      if (o.state === 'walking' && o.prevSolid) {
        const prev = solidScreenCenter(o.graph, o.prevSolid, o.worldOff, wob, fov);
        if (prev) out.push(prev);
      }
    }
    return out;
  }

  function edgeMid3D(graph, eid) {
    const [u, v] = graph.edges[eid];
    const a = graph.nodes[u], b = graph.nodes[v];
    return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, z: (a.z + b.z) * 0.5 };
  }

  function createEnsemble(graph, initHold, worldOff, fov, occupiedScreens) {
    const wobblePhase = Math.random() * Math.PI * 2;
    const s0 = pickSolid(graph, null, worldOff, wobblePhase, fov, occupiedScreens, 0, 99);
    if (!s0) return null;
    const scr0 = solidScreenCenter(graph, s0, worldOff, wobblePhase, fov);
    if (scr0) occupiedScreens.push(scr0);
    const rods = s0.edges.map(e => ({
      edge: e,
      path: null,
      stepIdx: 0,
      flipT: 0,
      flipDur: 0.42 + Math.random() * 0.24,
      delay: 0,
      pauseBetween: 0.04 + Math.random() * 0.1,
      pauseT: 0,
    }));
    return {
      graph,
      worldOff,
      solid: s0,
      prevSolid: null,
      rods,
      state: 'hold',
      holdTimer: initHold,
      glow: 1,
      wobbleFreq: 0.14 + Math.random() * 0.08,
      wobblePhase,
    };
  }

  function startEnsembleWalk(ens, fov) {
    const wobble = simTime * ens.wobbleFreq + ens.wobblePhase;
    const occupied = otherEnsembleScreens(ens, fov);
    const nextSolid = pickSolid(ens.graph, ens.solid, ens.worldOff, wobble, fov, occupied, 2.0, 5.8);
    if (!nextSolid) return;
    ens.prevSolid = ens.solid;
    ens.solid = nextSolid;
    ens.state = 'walking';

    // Nearest-neighbor 1-to-1 edge matching so rods never tangle or cross internally!
    const remaining = nextSolid.edges.slice();
    const assigned = [];
    for (const rod of ens.rods) {
      const rm = edgeMid3D(ens.graph, rod.edge);
      let bestIdx = 0, bestD = 1e9;
      for (let i = 0; i < remaining.length; i++) {
        const tm = edgeMid3D(ens.graph, remaining[i]);
        const d = Math.hypot(rm.x - tm.x, rm.y - tm.y, rm.z - tm.z);
        if (d < bestD) { bestD = d; bestIdx = i; }
      }
      assigned.push(remaining.splice(bestIdx, 1)[0]);
    }

    ens.rods.forEach((rod, i) => {
      const dest = assigned[i];
      rod.path = bfsEdgePath(ens.graph, rod.edge, dest);
      rod.stepIdx = 0;
      rod.flipT = 0;
      rod.pauseT = 0;
      // Independent per-rod departure timing & flip cadence
      rod.delay = Math.random() * 1.45;
      rod.flipDur = 0.36 + Math.random() * 0.24;
      rod.pauseBetween = 0.03 + Math.random() * 0.10;
    });
  }

  function createSoloWalker(graph, worldOff) {
    if (!graph.edges.length) return null;
    return {
      graph,
      worldOff,
      edge: Math.floor(Math.random() * graph.edges.length),
      nextEdge: -1,
      flipT: 0,
      flipDur: 0.42 + Math.random() * 0.30,
      waitT: Math.random() * 1.5,
      wobbleFreq: 0.16,
      wobblePhase: Math.random() * Math.PI * 2,
    };
  }

  function initWorld() {
    const fov = Math.min(W, H) * 1.12;
    // Invisible 3D lattices spanning the full viewport at clear 3D architectural perspective angles
    const hexG = buildHexLattice3D(4, 2, 2, 1.08, [0.58, 0.48, 0.10]);
    const { cubeGraph, rectGraph } = buildCubicLattice3D(8, 5, 2, 1.35, [0.54, -0.58, 0.08]);
    const { cubeGraph: cubeGraph2 } = buildCubicLattice3D(8, 5, 2, 1.28, [0.48, 0.64, -0.12]);
    const triG = buildTriLattice3D(6, 4, 2, 1.48, [0.60, 0.38, -0.09]);

    const occupied = [];
    ensembles = [
      createEnsemble(hexG, 0.6 + Math.random() * 0.9, [0, 0, -1.2], fov, occupied),         // 3D Hexagonal Prism (18 edges)
      createEnsemble(rectGraph, 1.9 + Math.random() * 1.1, [0, 0, -1.4], fov, occupied),    // 3D Rectangular Cuboid (16 edges)
      createEnsemble(cubeGraph2, 1.2 + Math.random() * 1.0, [0, 0, -1.5], fov, occupied),   // 3D Cube (12 edges)
      createEnsemble(triG, 2.6 + Math.random() * 1.2, [0, 0, -1.4], fov, occupied),         // 3D Triangular Prism (9 edges)
    ].filter(Boolean);

    const soloGraphs = [hexG, cubeGraph, triG];
    solos = Array.from({ length: 4 }, (_, i) =>
      createSoloWalker(soloGraphs[i % soloGraphs.length], [0, 0, -1.3])
    ).filter(Boolean);
  }

  initWorld();

  // Project a 3D lattice point into 2D screen space with true perspective + subtle 3D depth
  function projectLatticePoint(pt, camTilt, worldOff, wobble, fov) {
    const ax = camTilt[0] + Math.sin(wobble) * 0.09;
    const ay = camTilt[1] + Math.cos(wobble * 0.85) * 0.12;
    const az = camTilt[2];
    const [rx, ry, rz] = rot3(pt.x, pt.y, pt.z, ax, ay, az);
    const wx = rx + worldOff[0];
    const wy = ry + worldOff[1];
    const wz = rz + worldOff[2];
    const camZ = 10.5;
    const dz = camZ - wz;
    if (dz < 1.2) return null;
    const s = fov / dz;
    return [W * 0.5 + (wx - smx * 0.25) * s, H * 0.5 + (wy - smy * 0.18) * s, dz];
  }

  function drawSegment3D(pA3, pB3, graph, worldOff, wobble, fov, lift = 0, settledGlow = 0) {
    const pA = projectLatticePoint(pA3, graph.camTilt, worldOff, wobble, fov);
    const pB = projectLatticePoint(pB3, graph.camTilt, worldOff, wobble, fov);
    if (!pA || !pB) return;

    const avgDz = (pA[2] + pB[2]) * 0.5;
    // Strong front-vs-back 3D depth shading so cubes, prisms & cuboids read immediately as true 3D!
    const depthShade = Math.max(0.28, Math.min(1.0, 1.55 - avgDz / 11.8));
    const alpha = (0.255 * depthShade + lift * 0.07 + settledGlow * 0.03) * opacityScale;

    ctx.strokeStyle = `rgba(${ink()}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = (1.15 + depthShade * 0.42 + lift * 0.24);
    ctx.beginPath();
    ctx.moveTo(pA[0], pA[1]);
    ctx.lineTo(pB[0], pB[1]);
    ctx.stroke();

    if (settledGlow > 0.1 || lift > 0.1) {
      const dotA = Math.max(settledGlow * 0.26, lift * 0.28) * depthShade * opacityScale;
      ctx.fillStyle = `rgba(${ink()}, ${dotA.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pA[0], pA[1], 1.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function renderFlipBetween3D(graph, eFrom, eTo, progress, worldOff, wobble, fov) {
    const [a0, b0] = graph.edges[eFrom];
    const [a1, b1] = graph.edges[eTo];
    let hinge = -1, oldTip = -1, newTip = -1;
    if (a0 === a1) { hinge = a0; oldTip = b0; newTip = b1; }
    else if (a0 === b1) { hinge = a0; oldTip = b0; newTip = a1; }
    else if (b0 === a1) { hinge = b0; oldTip = a0; newTip = b1; }
    else if (b0 === b1) { hinge = b0; oldTip = a0; newTip = a1; }
    if (hinge < 0) {
      const [u, v] = graph.edges[eTo];
      drawSegment3D(graph.nodes[u], graph.nodes[v], graph, worldOff, wobble, fov, 0, 0);
      return;
    }
    const nA = graph.nodes[oldTip];
    const nB = graph.nodes[hinge];
    const nC = graph.nodes[newTip];
    const tip = flipTip3D(nA, nB, nC, progress);
    drawSegment3D(nB, tip, graph, worldOff, wobble, fov, tip.lift, 0);
  }

  let raf = 0;
  let lastNow = performance.now();

  function draw(now) {
    if (!reducedMotion) raf = requestAnimationFrame(draw);

    if (opts.activeCheck && !opts.activeCheck()) {
      lastNow = now;
      return;
    }

    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;
    if (!reducedMotion) simTime += dt;

    const damp = 1 - Math.exp(-3.5 * dt);
    smx += (mx - smx) * damp;
    smy += (my - smy) * damp;

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';

    const fov = Math.min(W, H) * 1.12;

    // 1. Update & render each independent 3D solid ensemble
    for (const ens of ensembles) {
      const wobble = simTime * ens.wobbleFreq + ens.wobblePhase;
      if (ens.state === 'hold') {
        ens.glow = Math.min(1, ens.glow + dt * 2.2);
        if (!reducedMotion) {
          ens.holdTimer -= dt;
          if (ens.holdTimer <= 0) startEnsembleWalk(ens, fov);
        }
        for (const rod of ens.rods) {
          const [u, v] = ens.graph.edges[rod.edge];
          drawSegment3D(ens.graph.nodes[u], ens.graph.nodes[v], ens.graph, ens.worldOff, wobble, fov, 0, ens.glow);
        }
      } else {
        ens.glow = Math.max(0, ens.glow - dt * 3.0);
        let allDone = true;
        for (const rod of ens.rods) {
          const path = rod.path;
          if (!path || rod.stepIdx >= path.length - 1) {
            const [u, v] = ens.graph.edges[rod.edge];
            drawSegment3D(ens.graph.nodes[u], ens.graph.nodes[v], ens.graph, ens.worldOff, wobble, fov, 0, 0.4);
            continue;
          }
          allDone = false;
          if (!reducedMotion) {
            if (rod.delay > 0) {
              rod.delay -= dt;
              const [u, v] = ens.graph.edges[rod.edge];
              drawSegment3D(ens.graph.nodes[u], ens.graph.nodes[v], ens.graph, ens.worldOff, wobble, fov, 0, 0);
              continue;
            }
            if (rod.pauseT > 0) {
              rod.pauseT -= dt;
              const [u, v] = ens.graph.edges[rod.edge];
              drawSegment3D(ens.graph.nodes[u], ens.graph.nodes[v], ens.graph, ens.worldOff, wobble, fov, 0, 0);
              continue;
            }
            rod.flipT += dt / rod.flipDur;
            if (rod.flipT >= 1) {
              rod.stepIdx++;
              rod.edge = path[rod.stepIdx];
              rod.flipT = 0;
              rod.pauseT = rod.pauseBetween;
              const [u, v] = ens.graph.edges[rod.edge];
              drawSegment3D(ens.graph.nodes[u], ens.graph.nodes[v], ens.graph, ens.worldOff, wobble, fov, 0, 0.25);
              continue;
            }
          }
          renderFlipBetween3D(ens.graph, path[rod.stepIdx], path[rod.stepIdx + 1], rod.flipT, ens.worldOff, wobble, fov);
        }
        if (allDone) {
          ens.state = 'hold';
          ens.prevSolid = null;
          ens.holdTimer = 1.8 + Math.random() * 2.4;
        }
      }
    }

    // 2. Update & render independent solo 3D rods steering clear of assembled 3D solids
    const solidScreens = otherEnsembleScreens(null, fov);
    for (const s of solos) {
      const wobble = simTime * s.wobbleFreq + s.wobblePhase;
      if (s.nextEdge < 0) {
        const [u, v] = s.graph.edges[s.edge];
        drawSegment3D(s.graph.nodes[u], s.graph.nodes[v], s.graph, s.worldOff, wobble, fov, 0, 0);
        if (!reducedMotion) {
          s.waitT -= dt;
          if (s.waitT <= 0) {
            const adj = s.graph.edgeAdj[s.edge];
            if (adj.length) {
              // Prefer flipping onto an edge that stays outside any 3D solid's footprint
              let pick = adj[Math.floor(Math.random() * adj.length)], bestClear = -1e9;
              for (const cand of adj) {
                const mid = edgeMid3D(s.graph, cand);
                const scr = projectLatticePoint(mid, s.graph.camTilt, s.worldOff, wobble, fov);
                if (!scr) continue;
                let minD = 999;
                for (const sc of solidScreens) minD = Math.min(minD, Math.hypot(scr[0] - sc[0], scr[1] - sc[1]));
                const scVal = Math.min(minD, 180) + Math.random() * 55;
                if (scVal > bestClear) { bestClear = scVal; pick = cand; }
              }
              s.nextEdge = pick;
              s.flipT = 0;
              s.flipDur = 0.40 + Math.random() * 0.34;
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
            s.waitT = 0.14 + Math.random() * 0.65;
            const [u, v] = s.graph.edges[s.edge];
            drawSegment3D(s.graph.nodes[u], s.graph.nodes[v], s.graph, s.worldOff, wobble, fov, 0, 0);
            continue;
          }
        }
        renderFlipBetween3D(s.graph, s.edge, s.nextEdge, s.flipT, s.worldOff, wobble, fov);
      }
    }
  }

  raf = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resizeCanvas);
    window.removeEventListener('pointermove', onMove);
  };
}
