import { byId, reducedMotion } from "../dom.js";

// Degrees per second. An impulse fades back to the platter's cruising speed.
const IDLE = 360 / 30;
const WIN = 33 * 360 / 60;
const DECAY = 0.32;

export function createRecord() {
  const vinyl = byId("vinyl");
  const control = byId("scratch-vinyl");
  let angle = 0;
  let speed = 0;
  let target = 0;
  let frame;
  let lastTime;
  let drag;
  let pulse;
  let firstRender = true;

  function rotate(degrees) {
    angle = (angle + degrees) % 360;
    vinyl.style.transform = `rotate(${angle}deg)`;
  }

  function tick(now) {
    const dt = Math.min(0.05, Math.max(0, now - lastTime) / 1000);
    lastTime = now;
    const decay = speed < 0 ? 0.12 : DECAY;
    const next = target + (speed - target) * Math.exp(-dt / decay);
    rotate(target * dt + (speed - next) * decay);
    speed = next;
    if (!target && Math.abs(speed) < 0.1) {
      speed = 0;
      return;
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    const state = document.body.dataset.gameState;
    const stopped = state === "revealed";
    control.hidden = stopped || reducedMotion.matches;
    target = stopped ? 0 : state === "won" ? WIN : IDLE;
    if (reducedMotion.matches || drag?.active) {
      pulse?.cancel();
      speed = 0;
      return;
    }
    if (!target && !speed) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }

  // Capture can be interrupted before the browser delivers a pointerup.
  function finishScratch(event) {
    if (!drag || (event?.pointerId != null && event.pointerId !== drag.id)) return;
    const { id, time, active } = drag;
    drag = null;
    const interrupted = event?.type !== "pointerup";

    if (control.hasPointerCapture(id)) control.releasePointerCapture(id);
    if (active && (interrupted || event.timeStamp - time > 90)) speed = 0;
    sync();
  }

  control.onpointerup = finishScratch;
  control.onpointercancel = finishScratch;
  control.onlostpointercapture = finishScratch;
  window.addEventListener("blur", finishScratch);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) finishScratch();
  });
  reducedMotion.addEventListener("change", () => {
    if (drag) finishScratch();
    else sync();
  });

  function pointerAngle(event) {
    return Math.atan2(event.clientY - drag.y, event.clientX - drag.x);
  }

  control.onpointerdown = (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    if (drag) {
      if (drag.id !== event.pointerId && control.hasPointerCapture(drag.id)) return;
      finishScratch();
    }
    control.setPointerCapture(event.pointerId);
    const rect = control.getBoundingClientRect();
    drag = {
      id: event.pointerId,
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      startX: event.clientX,
      startY: event.clientY,
      time: event.timeStamp,
    };
    drag.angle = pointerAngle(event);
  };
  control.onpointermove = (event) => {
    if (drag?.id !== event.pointerId) return;
    if (!event.buttons) return finishScratch(event);
    if (!drag.active) {
      if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 4) return;
      drag.active = true;
      sync();
    }
    const current = pointerAngle(event);
    // Take the short arc across the -π / π boundary.
    const delta = ((current - drag.angle) * 180 / Math.PI + 540) % 360 - 180;
    const dt = Math.max(8, event.timeStamp - drag.time);
    speed = Math.max(-900, Math.min(900, delta * 1000 / dt));
    rotate(delta);
    drag.angle = current;
    drag.time = event.timeStamp;
  };

  return function renderRecord({ entry, hintUnlocked }) {
    const state = document.body.dataset.gameState;
    if (state === "playing" && !reducedMotion.matches && !drag?.active) {
      if (firstRender) {
        speed = 540;
      } else if (hintUnlocked) {
        speed = IDLE + 360 / DECAY;
        pulse?.cancel();
        pulse = vinyl.animate([
          { boxShadow: "0 0 0 0 var(--yellow)" },
          { boxShadow: "0 0 0 10px transparent" },
        ], { duration: 540, easing: "ease-out" });
      } else if (entry) {
        speed = entry.hits ? 300 + Math.min(entry.hits, 15) * 40 : -220;
      }
    }
    firstRender = false;
    sync();
  };
}
