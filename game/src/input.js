// Gobble Heist: Hearth & Harvest — Keyboard & Pointer Input Manager (1280x720 HUD Mapping)
export function createInputManager(canvas) {
  const down = new Set();
  const pressed = new Set();
  let buttons = [];
  let hoveredId = null;
  let pendingClick = null;
  let pointerX = -1;
  let pointerY = -1;

  function poll() {
    const left = down.has('KeyA') || down.has('ArrowLeft');
    const right = down.has('KeyD') || down.has('ArrowRight');
    const forward = down.has('KeyW') || down.has('ArrowUp');
    const back = down.has('KeyS') || down.has('ArrowDown');

    const snapshot = {
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      forward,
      back,
      crouch: back,
      sprint: forward,
      jumpHeld: down.has('Space'),
      jumpPressed: wasPressed('Space'),
      dashPressed: wasPressed('ShiftLeft') || wasPressed('ShiftRight'),
      decoyPressed: wasPressed('KeyE'),
      gobblePressed: wasPressed('KeyF'),
      choice1Pressed: wasPressed('Digit1') || wasPressed('Numpad1'),
      choice2Pressed: wasPressed('Digit2') || wasPressed('Numpad2'),
      pausePressed: wasPressed('KeyP') || wasPressed('Escape'),
      confirmPressed: wasPressed('Enter') || wasPressed('KeyR'),
      restartPressed: wasPressed('KeyR'),
      mutePressed: wasPressed('KeyM'),
      hoveredButtonId: hoveredId,
      clickedButtonId: consumeClick(),
      pointer: { x: pointerX, y: pointerY },
    };
    pressed.clear();
    return snapshot;
  }

  function setButtons(nextButtons) {
    buttons = Array.isArray(nextButtons) ? nextButtons : [];
    hoveredId = pointerX >= 0 ? findButtonAt(pointerX, pointerY) : null;
  }

  function getHoveredButtonId() {
    return hoveredId;
  }

  function consumeClick() {
    const id = pendingClick;
    pendingClick = null;
    return id;
  }

  function isKeyDown(code) {
    return down.has(code);
  }

  function wasPressed(code) {
    return pressed.has(code);
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
  }
  if (canvas && canvas.addEventListener) {
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
  }

  function mapCoords(e) {
    if (!canvas) return { x: -1, y: -1 };
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return { x: -1, y: -1 };
    return {
      x: ((e.clientX - r.left) / r.width) * 1280,
      y: ((e.clientY - r.top) / r.height) * 720,
    };
  }

  function findButtonAt(x, y) {
    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (!b || b.disabled) continue;
      const bx = b.x ?? b.rect?.x ?? 0;
      const by = b.y ?? b.rect?.y ?? 0;
      const bw = b.w ?? b.rect?.w ?? 0;
      const bh = b.h ?? b.rect?.h ?? 0;
      if (x >= bx && x <= bx + bw && y >= by && y <= by + bh) return b.id;
    }
    return null;
  }

  function onKeyDown(e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (!down.has(e.code)) pressed.add(e.code);
    down.add(e.code);
  }

  function onKeyUp(e) {
    down.delete(e.code);
  }

  function onBlur() {
    down.clear();
    pressed.clear();
    hoveredId = null;
  }

  function onPointerMove(e) {
    const pt = mapCoords(e);
    pointerX = pt.x;
    pointerY = pt.y;
    hoveredId = findButtonAt(pointerX, pointerY);
    if (canvas) canvas.style.cursor = hoveredId ? 'pointer' : 'default';
  }

  function onPointerDown(e) {
    const pt = mapCoords(e);
    pointerX = pt.x;
    pointerY = pt.y;
    hoveredId = findButtonAt(pointerX, pointerY);
    if (hoveredId) pendingClick = hoveredId;
  }

  return { poll, setButtons, getHoveredButtonId, consumeClick, isKeyDown };
}
