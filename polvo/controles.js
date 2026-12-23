// Toque e teclado: joystick (esquerda), câmera (arrastar à direita; olhar para cima sobe, para baixo desce) e botões.
const $ = (i) => document.getElementById(i);
export function criarControles(acoes) {
  const c = { x: 0, y: 0, sobe: 0, olhaX: 0, olhaY: 0, olhou: 1e9, puxa: 0 }, k = new Set(), dedo = { st: null, ol: null }; let ox = 0, oy = 0, lx = 0, ly = 0, sx = 0, sy = 0, py = 0;
  const st = $('stick'), kn = $('knob'), R = 58;
  const val = (e) => { let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy); if (l > R) { ox += dx * (1 - R / l) * .25; oy += dy * (1 - R / l) * .25; dx *= R / l; dy *= R / l; } sx = dx / R; sy = -dy / R; kn.style.transform = `translate(${dx}px,${dy}px)`; };
  $('toque').addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.isPrimary) soltaDedos(); if (e.clientX < innerWidth * .42 && dedo.st === null) { dedo.st = e.pointerId; ox = e.clientX; oy = e.clientY; st.style.left = ox + 'px'; st.style.top = oy + 'px'; st.classList.add('on'); val(e); } else if (dedo.ol === null) { dedo.ol = e.pointerId; lx = e.clientX; ly = py = e.clientY; } });
  addEventListener('pointermove', (e) => { if (e.pointerId === dedo.st) val(e); else if (e.pointerId === dedo.ol) { c.olhaX += (e.clientX - lx) * .0052; c.olhaY += (e.clientY - ly) * .004; lx = e.clientX; ly = e.clientY; py = Math.max(ly - 90, Math.min(ly + 90, py)); const d = py - ly; c.puxa = Math.sign(d) * Math.max(0, Math.abs(d) - 18) / 72; c.olhou = 0; } }); // arrastar para cima sobe, para baixo desce, enquanto o dedo segura
  const solta = (e) => { if (e.pointerId === dedo.st) { dedo.st = null; sx = sy = 0; kn.style.transform = ''; st.classList.remove('on'); st.style.left = st.style.top = ''; } if (e.pointerId === dedo.ol) { dedo.ol = null; c.puxa = 0; } };
  addEventListener('pointerup', solta); addEventListener('pointercancel', solta);
  for (const b of document.querySelectorAll('[data-acao]')) { b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add('ap'); acoes[b.dataset.acao]?.(); }); for (const v of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(v, () => b.classList.remove('ap')); }
  const T = { Space: 'turbo', KeyF: 'capturar', KeyE: 'toca', KeyC: 'camo', KeyQ: 'tinta', KeyX: 'braco' };
  addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; if (!e.repeat && T[e.code]) { acoes[T[e.code]](); e.preventDefault(); } k.add(e.code); }); addEventListener('keyup', (e) => k.delete(e.code));
  const soltaDedos = () => { for (const d of ['st', 'ol']) if (dedo[d] !== null) solta({ pointerId: dedo[d] }); }, larga = () => { k.clear(); soltaDedos(); }; addEventListener('blur', larga); document.addEventListener('visibilitychange', larga); document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('contextmenu', (e) => e.preventDefault());
  c.ler = () => { const t = (a, b) => (k.has(a) || k.has(b) ? 1 : 0); let x = sx + t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft'), y = sy + t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown'); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < .1) x = y = 0; c.x = x; c.y = y; c.sobe = Math.max(-1, Math.min(1, t('KeyR', 'PageUp') - t('KeyV', 'PageDown'))); return c; };
  return c;
}
