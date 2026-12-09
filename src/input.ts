import type { GameInput } from './game/simulation';
import { joystickDeadZone, smoothJoystickAngle } from './ui/joystick.ts';

export function createInput(canvas: HTMLCanvasElement, aimAt: (x: number, y: number) => { x: number; z: number } | null) {
  const stick = document.querySelector<HTMLDivElement>('#joystick')!;
  const knob = document.querySelector<HTMLDivElement>('#joystick-knob')!;
  const thrustButton = document.querySelector<HTMLButtonElement>('#thrust')!;
  let aimX = 0, aimZ = 1, space = false, thrustPointer: number | null = null, stickPointer: number | null = null;
  let releaseId = 0;
  let stickTarget: number | null = null;
  const abort = new AbortController(), options = { signal: abort.signal };
  const setAim = (x: number, z: number) => {
    const length = Math.hypot(x, z); if (length < 0.2 || !Number.isFinite(length)) return;
    aimX = x / length; aimZ = z / length;
  };
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const aim = aimAt(e.clientX, e.clientY); if (aim) { stickTarget = null; setAim(aim.x, aim.z); } } }, options);
  window.addEventListener('keydown', e => {
    if (e.code === 'Space') {
      if (document.querySelector<HTMLDialogElement>('#shop-dialog')?.open) return;
      e.preventDefault(); if (!e.repeat) space = true;
    }
  }, options);
  window.addEventListener('keyup', e => {
    if (e.code === 'Space') {
      if (document.querySelector<HTMLDialogElement>('#shop-dialog')?.open) { space = false; return; }
      const wasHeld = space || thrustPointer !== null;
      space = false;
      if (wasHeld && thrustPointer === null) releaseId++;
      e.preventDefault();
    }
  }, options);
  thrustButton.addEventListener('pointerdown', e => {
    if (thrustPointer !== null) return;
    e.preventDefault(); thrustPointer = e.pointerId; thrustButton.setPointerCapture(e.pointerId); thrustButton.classList.add('held');
  }, options);
  const releaseThrust = (e: PointerEvent) => {
    if (thrustPointer === e.pointerId) {
      thrustPointer = null;
      if (!space) releaseId++;
      thrustButton.classList.remove('held');
    }
  };
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) thrustButton.addEventListener(name, releaseThrust, options);
  const moveStick = (e: PointerEvent) => {
    if (stickPointer !== e.pointerId) return;
    const rect = stick.getBoundingClientRect(); let x = e.clientX - rect.left - rect.width / 2, y = e.clientY - rect.top - rect.height / 2;
    const length = Math.hypot(x, y), maximum = rect.width * 0.3;
    if (length > maximum) { x *= maximum / length; y *= maximum / length; }
    knob.style.transform = `translate(${x}px, ${y}px)`;
    // The camera is fixed behind the raft; screen up means world +Z.
    stickTarget = length > joystickDeadZone(rect.width) ? Math.atan2(x, -y) : null;
  };
  stick.addEventListener('pointerdown', e => {
    if (stickPointer !== null) return;
    e.preventDefault(); stickPointer = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e);
  }, options);
  stick.addEventListener('pointermove', moveStick, options);
  const releaseStick = (e: PointerEvent) => { if (stickPointer === e.pointerId) { stickPointer = null; stickTarget = null; knob.style.transform = ''; } };
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) stick.addEventListener(name, releaseStick, options);
  const clear = (resetAim = false) => {
    if (space || thrustPointer !== null) releaseId++;
    space = false; thrustPointer = null; stickPointer = null; stickTarget = null;
    thrustButton.classList.remove('held'); knob.style.transform = '';
    if (resetAim) { aimX = 0; aimZ = 1; }
  };
  canvas.addEventListener('contextmenu', e => e.preventDefault(), options);
  return { read(dt = 1 / 60): GameInput {
    if (stickTarget !== null) {
      const angle = smoothJoystickAngle(Math.atan2(aimX, aimZ), stickTarget, dt);
      aimX = Math.sin(angle); aimZ = Math.cos(angle);
    }
    return { aimX, aimZ, thrust: space || thrustPointer !== null, releaseId };
  }, clear,
    dispose() { abort.abort(); clear(); } };
}
