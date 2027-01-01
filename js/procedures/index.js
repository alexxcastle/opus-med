import { HEART_TRANSPLANT } from './heart-transplant.js';
import { CABG } from './cabg.js';
import { CAROTID_CEA } from './carotid-cea.js';
import { FEMPOP_BYPASS } from './fempop-bypass.js';
import { COARCTATION } from './coarctation.js';
import { PYLOROMYOTOMY } from './pyloromyotomy.js';
import { CHRONIC_SUBDURAL } from './chronic-subdural.js';
import { VP_SHUNT } from './vp-shunt.js';
import { ACUTE_EPIDURAL } from './acute-epidural.js';
import { buildCrisisPack } from '../scenarios.js';

function withCrises(proc) {
  const pack = buildCrisisPack(proc.id);
  return {
    ...proc,
    FAIL: { ...proc.FAIL, ...pack.FAIL },
    ACTIONS: [...proc.ACTIONS, ...pack.ACTIONS],
    SAY: { ...proc.SAY, ...pack.SAY },
    CRISIS_ORDERS: pack.ORDERS,
    CRISES: pack.CRISES,
  };
}

/**
 * Procedures with more than one technique (patch / eversion, above / below knee) are written once:
 *   - `iff: 'tech:<id>'` keeps an action only for that technique
 *   - `tech: '<id>'` does the same for an action whose `iff` is already taken by a crisis
 *   - `alt: { <id>: {...} }` overrides texts, camera or source of a shared action
 *   - prerequisites that point to an action of the other technique are dropped
 * Returns a plain procedure, so engine, HUD and report never need to know about techniques.
 */
const cache = new Map();
export function resolveTechnique(proc, id) {
  const base = proc.base || proc, T = base.techniques;
  if (!T) return base;
  const tech = T.find(t => t.id === id) || T[0], key = `${base.id}:${tech.id}`;
  if (cache.has(key)) return cache.get(key);
  const list = base.ACTIONS
    .filter(a => (!a.iff?.startsWith('tech:') || a.iff === `tech:${tech.id}`) && (!a.tech || a.tech === tech.id))
    .map(({ alt, ...a }) => { const b = { ...a, ...alt?.[tech.id] }; if (b.iff?.startsWith('tech:')) delete b.iff; return b; });
  const ids = new Set(list.map(a => a.id));
  for (const a of list) if (a.req) a.req = a.req.filter(r => ids.has(Array.isArray(r) ? r[0] : r));
  const out = { ...base, ...tech.over, ACTIONS: list, stepsCount: list.filter(a => !a.crisis).length, technique: tech.id, techLabel: tech.short, base };
  cache.set(key, out);
  return out;
}

const RAW = [HEART_TRANSPLANT, CABG, CAROTID_CEA, FEMPOP_BYPASS, COARCTATION, PYLOROMYOTOMY, CHRONIC_SUBDURAL, VP_SHUNT, ACUTE_EPIDURAL].map(withCrises);
export const CASES = RAW.map(p => (p.techniques ? { ...p, stepsCount: resolveTechnique(p).stepsCount } : p));

export const UPCOMING_CASES = [
  {
    id: 'savr',
    code: 'CASE 10',
    title: 'Surgical Aortic Valve Replacement',
    aka: 'SAVR · Prosthetic Valve',
    specialty: 'Cardiac Surgery',
    status: 'planned',
  },
  {
    id: 'pediatric-vsd',
    code: 'CASE 11',
    title: 'Pediatric VSD Patch Closure',
    aka: 'Congenital Heart Repair',
    specialty: 'Pediatric Cardiac',
    status: 'planned',
  },
  {
    id: 'type-a-dissection',
    code: 'CASE 12',
    title: 'Type A Aortic Dissection Repair',
    aka: 'Hemiarch Replacement',
    specialty: 'Vascular & Aortic',
    status: 'planned',
  },
  {
    id: 'cardiac-trauma',
    code: 'CASE 13',
    title: 'Emergency Thoracotomy & Cardiorrhaphy',
    aka: 'Penetrating Cardiac Trauma',
    specialty: 'Trauma Surgery',
    status: 'planned',
  },
];

export const getCase = (id) => CASES.find(c => c.id === id) || CASES[0];
