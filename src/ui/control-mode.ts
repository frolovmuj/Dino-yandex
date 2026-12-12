/** Platform device detection can report desktop on tablets in desktop-site mode. */
export function configureControlMode(deviceType?: string) {
  const coarsePointer = window.matchMedia('(any-pointer: coarse)');
  let touched = false;
  const update = () => {
    const touch = touched || deviceType === 'mobile' || deviceType === 'tablet' ||
      navigator.maxTouchPoints > 0 || coarsePointer.matches;
    document.body.dataset.controls = touch ? 'touch' : 'mouse';
  };
  update();
  coarsePointer.addEventListener('change', update);
  // Recover even when the host browser does not advertise touch capabilities.
  window.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' && !touched) { touched = true; update(); }
  }, { capture: true, passive: true });
}

export function usesTouchControls() {
  return document.body.dataset.controls === 'touch';
}
