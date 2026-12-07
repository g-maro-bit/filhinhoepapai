// Controles: direcional virtual (metade esquerda da tela), pulo (metade direita) e teclado.
// Na caverna, a metade direita vira a câmera: arrastando, olha para os lados e para trás.

export function createInput(root) {
  const stick = root.querySelector('#stick');
  const knob = root.querySelector('#knob');
  const jumpBtn = root.querySelector('#jump');
  const lookPad = root.querySelector('#look'), lookKnob = root.querySelector('#look-knob');
  const RADIUS = 60, LOOK_R = 70;
  let lookMode = false, lookId = null, lox = 0, loy = 0, lx = 0, ly = 0;
  const placeLook = () => { if (lookKnob) lookKnob.style.transform = `translate(${lx * 40}px, ${ly * 40}px)`; };
  const keys = new Set();
  let stickId = null, ox = 0, oy = 0, sx = 0, sy = 0;
  const jumpIds = new Set();

  const place = () => {
    stick.style.left = ox + 'px';
    stick.style.top = oy + 'px';
    knob.style.transform = `translate(${sx * RADIUS}px, ${sy * RADIUS}px)`;
  };

  function down(e) {
    if (e.target.closest('button, input, .panel')) return;
    e.preventDefault();
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.clientX < window.innerWidth / 2 && stickId === null) {
      stickId = e.pointerId;
      ox = e.clientX; oy = e.clientY; sx = 0; sy = 0;
      stick.classList.add('on');
      place();
    } else if (e.clientX >= window.innerWidth / 2 && lookMode) {
      if (lookId === null) { lookId = e.pointerId; lox = e.clientX; loy = e.clientY; lx = 0; ly = 0; lookPad?.classList.add('on'); placeLook(); }
    } else if (e.clientX >= window.innerWidth / 2) {
      jumpIds.add(e.pointerId);
      jumpBtn.classList.add('on');
    }
  }
  function move(e) {
    if (e.pointerId === lookId) {
      lx = Math.max(-1, Math.min(1, (e.clientX - lox) / LOOK_R));
      ly = Math.max(-1, Math.min(1, (e.clientY - loy) / LOOK_R));
      placeLook();
      return;
    }
    if (e.pointerId !== stickId) return;
    let dx = (e.clientX - ox) / RADIUS, dy = (e.clientY - oy) / RADIUS;
    const m = Math.hypot(dx, dy);
    if (m > 1) { dx /= m; dy /= m; }
    sx = dx; sy = dy;
    place();
  }
  function up(e) {
    if (e.pointerId === lookId) { lookId = null; lx = 0; ly = 0; lookPad?.classList.remove('on'); placeLook(); }
    if (e.pointerId === stickId) {
      stickId = null; sx = 0; sy = 0;
      stick.classList.remove('on');
    }
    if (jumpIds.delete(e.pointerId) && jumpIds.size === 0) jumpBtn.classList.remove('on');
  }
  root.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  root.addEventListener('contextmenu', (e) => e.preventDefault());

  const MOVE_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyQ', 'KeyE'];
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (MOVE_KEYS.includes(e.code)) { keys.add(e.code); e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); jumpIds.clear(); stickId = null; sx = sy = 0; stick.classList.remove('on'); jumpBtn.classList.remove('on'); });

  return {
    read() {
      const k = (...codes) => (codes.some((c) => keys.has(c)) ? 1 : 0);
      let mx = sx + k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA');
      let my = -sy + k('ArrowUp', 'KeyW') - k('ArrowDown', 'KeyS');
      if (Math.hypot(mx, my) < 0.15) { mx = 0; my = 0; }
      // olhar: arrastar a câmera (ou Q / E no teclado)
      const lookX = Math.max(-1, Math.min(1, lx + k('KeyE') - k('KeyQ')));
      return { mx, my, jump: !lookMode && (jumpIds.size > 0 || keys.has('Space')), lookX, lookY: ly };
    },
    setLookMode(on) {
      lookMode = on;
      if (!on) { lookId = null; lx = 0; ly = 0; lookPad?.classList.remove('on'); placeLook(); }
      jumpIds.clear();
      jumpBtn.classList.remove('on');
    },
  };
}
