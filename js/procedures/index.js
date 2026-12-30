import { HEART_TRANSPLANT } from './heart-transplant.js';
import { CABG } from './cabg.js';

export const CASES = [HEART_TRANSPLANT, CABG];
export const getCase = (id) => CASES.find(c => c.id === id) || CASES[0];
