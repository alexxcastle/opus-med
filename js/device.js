// Dove si puo' operare: computer sempre, tablet solo se reggono, telefoni mai (restano landing, casi e hub).

// 'phone' | 'tablet' | 'computer'. Conta lo schermo, non la finestra: una finestra stretta su un computer resta un computer.
// iPad e iPhone in modalita' "sito desktop" dicono di essere un Mac, e molti tablet Android dicono Linux: li tradisce il tocco.
export function deviceKind(nav = navigator, scr = screen, mq = q => matchMedia(q).matches) {
  const ua = nav.userAgent || '', side = Math.min(scr.width || 9999, scr.height || 9999), touch = nav.maxTouchPoints > 0;
  if (/iPhone|iPod/.test(ua) || nav.userAgentData?.mobile || (/Android/.test(ua) && /Mobile/.test(ua))) return 'phone';
  const slate = /iPad|Android/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1);
  if (slate || (touch && mq('(pointer:coarse)'))) return side < 600 ? 'phone' : slate || !mq('(any-pointer:fine)') ? 'tablet' : 'computer';
  return 'computer';
}

// Il gioco avanza al massimo di 1/20 di secondo per fotogramma: sotto i 20 fotogrammi al secondo l'operazione va al rallentatore.
export const SLOW = 1000 / 20;

// Prova di velocita' sulla scena vera. `frame()` disegna un fotogramma e aspetta la scheda grafica; `ease(k)` sceglie il carico:
// 0 grafica bassa, 1 il minimo a cui il gioco scende da solo. Dice di no solo se anche il minimo e' lento due volte di fila:
// nel dubbio l'operazione parte.
export async function holdsUp(frame, ease, wait = ms => new Promise(r => setTimeout(r, ms))) {
  const median = () => { for (let i = 0; i < 3; i++) frame(); const t = []; for (let i = 0; i < 7; i++) { const a = performance.now(); frame(); t.push(performance.now() - a); } return t.sort((a, b) => a - b)[3]; };
  ease(0); if (median() <= SLOW) return true;
  ease(1); if (median() <= SLOW) return true;
  await wait(600); return median() <= SLOW;
}
