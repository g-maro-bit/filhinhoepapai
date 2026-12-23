// Toque e teclado: joystick (esquerda), sobe/desce, câmera (arrastar à direita) e botões.
const $ = (i) => document.getElementById(i);
export function criarControles(acoes) {
  const c = { x: 0, y: 0, sobe: 0, olhaX: 0, olhaY: 0, olhou: 1e9 }, k = new Set(), dedo = { st: null, al: null, ol: null }; let ox = 0, oy = 0, lx = 0, ly = 0, sx = 0, sy = 0, alv = 0;
  const st = $('stick'), kn = $('knob'), al = $('prof'), ak = $('prof-k'), R = 58;
  const val = (e) => { let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy); if (l > R) { ox += dx * (1 - R / l) * .25; oy += dy * (1 - R / l) * .25; dx *= R / l; dy *= R / l; } sx = dx / R; sy = -dy / R; kn.style.transform = `translate(${dx}px,${dy}px)`; };
  const alt = (e) => { const b = al.getBoundingClientRect(), u = Math.max(-1, Math.min(1, (b.top + b.height / 2 - e.clientY) / (b.height * .36))); alv = Math.abs(u) < .12 ? 0 : u; ak.style.transform = `translateY(${-u * b.height * .33}px)`; };
  al.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); dedo.al = e.pointerId; al.setPointerCapture?.(e.pointerId); alt(e); });
  $('toque').addEventListener('pointerdown', (e) => { e.preventDefault(); if (e.clientX < innerWidth * .42 && dedo.st === null) { dedo.st = e.pointerId; ox = e.clientX; oy = e.clientY; st.style.left = ox + 'px'; st.style.top = oy + 'px'; st.classList.add('on'); val(e); } else if (dedo.ol === null) { dedo.ol = e.pointerId; lx = e.clientX; ly = e.clientY; } });
  addEventListener('pointermove', (e) => { if (e.pointerId === dedo.st) val(e); else if (e.pointerId === dedo.al) alt(e); else if (e.pointerId === dedo.ol) { c.olhaX += (e.clientX - lx) * .0052; c.olhaY += (e.clientY - ly) * .004; lx = e.clientX; ly = e.clientY; c.olhou = 0; } });
  const solta = (e) => { if (e.pointerId === dedo.st) { dedo.st = null; sx = sy = 0; kn.style.transform = ''; st.classList.remove('on'); st.style.left = st.style.top = ''; } if (e.pointerId === dedo.al) { dedo.al = null; alv = 0; ak.style.transform = ''; } if (e.pointerId === dedo.ol) dedo.ol = null; };
  addEventListener('pointerup', solta); addEventListener('pointercancel', solta);
  for (const b of document.querySelectorAll('[data-acao]')) { b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add('ap'); acoes[b.dataset.acao]?.(); }); for (const v of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(v, () => b.classList.remove('ap')); }
  const T = { Space: 'turbo', KeyF: 'capturar', KeyE: 'toca', KeyC: 'camo', KeyQ: 'tinta', KeyX: 'braco' };
  addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT') return; if (!e.repeat && T[e.code]) { acoes[T[e.code]](); e.preventDefault(); } k.add(e.code); }); addEventListener('keyup', (e) => k.delete(e.code));
  const larga = () => { k.clear(); for (const d of ['st', 'al', 'ol']) if (dedo[d] !== null) solta({ pointerId: dedo[d] }); }; addEventListener('blur', larga); document.addEventListener('visibilitychange', larga); document.addEventListener('gesturestart', (e) => e.preventDefault()); document.addEventListener('contextmenu', (e) => e.preventDefault());
  c.ler = () => { const t = (a, b) => (k.has(a) || k.has(b) ? 1 : 0); let x = sx + t('KeyD', 'ArrowRight') - t('KeyA', 'ArrowLeft'), y = sy + t('KeyW', 'ArrowUp') - t('KeyS', 'ArrowDown'); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < .1) x = y = 0; c.x = x; c.y = y; c.sobe = Math.max(-1, Math.min(1, alv + t('KeyR', 'PageUp') - t('KeyV', 'PageDown'))); return c; };
  return c;
}
