export function createControls(canvas) {
  const keys = new Set();
  const stick = document.getElementById('stick'), knob = document.getElementById('knob');
  const joy = { x: 0, y: 0 };
  let yaw = 0, drag = null;

  addEventListener('keydown', e => { if (!e.target.closest?.('input,button,select')) keys.add(e.code); });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  const moveStick = e => {
    const r = stick.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / 40, y = (e.clientY - r.top - r.height / 2) / 40;
    const len = Math.max(1, Math.hypot(x, y));
    joy.x = x / len; joy.y = y / len;
    knob.style.transform = `translate(${joy.x * 35}px, ${joy.y * 35}px)`;
  };
  const stopStick = () => { joy.x = joy.y = 0; knob.style.transform = ''; };
  stick.addEventListener('pointerdown', e => { stick.setPointerCapture(e.pointerId); moveStick(e); });
  stick.addEventListener('pointermove', e => stick.hasPointerCapture(e.pointerId) && moveStick(e));
  stick.addEventListener('pointerup', stopStick);
  stick.addEventListener('pointercancel', stopStick);

  canvas.addEventListener('pointerdown', e => { document.activeElement?.blur(); drag = { id: e.pointerId, x: e.clientX }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    yaw -= (e.clientX - drag.x) * .006;
    drag.x = e.clientX;
  });
  canvas.addEventListener('pointerup', () => drag = null);
  canvas.addEventListener('pointercancel', () => drag = null);

  const key = (...c) => c.some(k => keys.has(k)) ? 1 : 0;
  return {
    get yaw() { return yaw; },
    move() {
      const x = joy.x + key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft');
      const y = joy.y + key('KeyS', 'ArrowDown') - key('KeyW', 'ArrowUp');
      const len = Math.max(1, Math.hypot(x, y));
      return { x: x / len, y: y / len };
    }
  };
}
