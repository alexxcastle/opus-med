// Ultra-minimal bottom-right cookie & local storage notice for Opus Med.
// Zero ad/tracking cookies — only essential browser storage for progress & settings.
import { sfx } from './sfx.js';

const CONSENT_KEY = 'opusmed-v1-cookie';

export function mountCookieBanner({ hideWhenOperating = false } = {}) {
  try {
    if (localStorage.getItem(CONSENT_KEY) || sessionStorage.getItem(CONSENT_KEY)) return;
  } catch { /* noop */ }

  if (!document.getElementById('om-cookie-css')) {
    const st = document.createElement('style');
    st.id = 'om-cookie-css';
    st.textContent = `
      .om-ck{position:fixed;right:16px;bottom:16px;z-index:60;width:min(328px,calc(100vw - 32px));padding:13px 15px;border-radius:12px;background:rgba(255,255,255,0.95);color:#111418;border:1px solid rgba(17,20,24,0.14);box-shadow:0 16px 40px rgba(13,17,23,0.14);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);font-family:Archivo,system-ui,-apple-system,sans-serif;display:grid;gap:10px;opacity:0;transform:translateY(8px);animation:omCkIn .28s cubic-bezier(.22,1,.36,1) .55s forwards}
      @keyframes omCkIn{to{opacity:1;transform:translateY(0)}}
      .om-ck.out{animation:omCkOut .18s ease forwards}
      @keyframes omCkOut{to{opacity:0;transform:translateY(6px)}}
      .om-ck-h{display:flex;justify-content:space-between;align-items:center;gap:8px}
      .om-ck-h b{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#111418}
      .om-ck-h span{font-size:10.5px;font-weight:700;color:#55606d}
      .om-ck p{margin:0;font-size:12.5px;line-height:1.45;color:#374151}
      .om-ck a{color:inherit;text-underline-offset:2px}
      .om-ck-row{display:flex;justify-content:flex-end;gap:6px}
      .om-ck button{min-height:30px;padding:4px 11px;border-radius:7px;font:inherit;font-size:12px;font-weight:700;cursor:pointer;backdrop-filter:none;transition:background .12s,border-color .12s}
      .om-ck .ck-no{background:transparent;border:1px solid rgba(17,20,24,0.15);color:#55606d}
      .om-ck .ck-no:hover{background:#f3f4f6;color:#111418;border-color:rgba(17,20,24,0.3)}
      .om-ck .ck-ok{background:#111418;border:1px solid #111418;color:#ffffff}
      .om-ck .ck-ok:hover{background:#242b33;border-color:#242b33}
      @media(max-width:560px){.om-ck{left:12px;right:12px;bottom:12px;width:auto}}
      body.om-ck-hide-or:not(.menu):not(.boot) .om-ck{display:none}
    `;
    document.head.appendChild(st);
  }

  if (hideWhenOperating) document.body.classList.add('om-ck-hide-or');

  const el = document.createElement('aside');
  el.className = 'om-ck';
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', 'Cookie and storage notice');
  el.innerHTML = `
    <div class="om-ck-h"><b>Cookies &amp; Storage</b><span>Essential only</span></div>
    <p>No ads or tracking cookies. This browser keeps your progress, your settings and, if you join, your forum sign-in. <a href="/privacy">What happens to the rest</a></p>
    <div class="om-ck-row">
      <button type="button" class="ck-no">Decline</button>
      <button type="button" class="ck-ok">Accept</button>
    </div>
  `;

  const dismiss = (accepted) => {
    sfx.click();
    try {
      if (accepted) localStorage.setItem(CONSENT_KEY, 'accepted');
      else sessionStorage.setItem(CONSENT_KEY, 'declined');
    } catch { /* noop */ }
    el.classList.add('out');
    setTimeout(() => el.remove(), 190);
  };

  el.querySelector('.ck-ok').onclick = () => dismiss(true);
  el.querySelector('.ck-no').onclick = () => dismiss(false);
  document.body.appendChild(el);
}
