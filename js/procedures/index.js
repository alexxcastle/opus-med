import { HEART_TRANSPLANT } from './heart-transplant.js';
import { CABG } from './cabg.js';
import { buildCrisisPack } from '../scenarios.js';

function withCrises(proc) {
  const pack = buildCrisisPack(proc.id);
  return {
    ...proc,
    FAIL: { ...proc.FAIL, ...pack.FAIL },
    ACTIONS: [...proc.ACTIONS, ...pack.ACTIONS],
    SAY: { ...proc.SAY, ...pack.SAY },
    CRISIS_ORDERS: pack.ORDERS,
  };
}

export const CASES = [withCrises(HEART_TRANSPLANT), withCrises(CABG)];

export const UPCOMING_CASES = [
  {
    id: 'savr',
    code: 'CASE 03',
    title: 'Surgical Aortic Valve Replacement',
    aka: 'SAVR · Prosthetic Valve',
    specialty: 'Cardiac Surgery',
    status: 'planned',
  },
  {
    id: 'pediatric-vsd',
    code: 'CASE 04',
    title: 'Pediatric VSD Patch Closure',
    aka: 'Congenital Heart Repair',
    specialty: 'Pediatric Cardiac',
    status: 'planned',
  },
  {
    id: 'type-a-dissection',
    code: 'CASE 05',
    title: 'Type A Aortic Dissection Repair',
    aka: 'Hemiarch Replacement',
    specialty: 'Vascular & Aortic',
    status: 'planned',
  },
  {
    id: 'cardiac-trauma',
    code: 'CASE 06',
    title: 'Emergency Thoracotomy & Cardiorrhaphy',
    aka: 'Penetrating Cardiac Trauma',
    specialty: 'Trauma Surgery',
    status: 'planned',
  },
  {
    id: 'epidural-hematoma',
    code: 'CASE 07',
    title: 'Acute Epidural Hematoma Evacuation',
    aka: 'Trauma Craniotomy',
    specialty: 'Neurosurgery',
    status: 'planned',
  },
];

export const getCase = (id) => CASES.find(c => c.id === id) || CASES[0];
