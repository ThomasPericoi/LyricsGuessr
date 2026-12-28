import { byId, reducedMotion } from "../dom.js";

export function createRecord() {
  const vinyl = byId("vinyl");
  const toggleVinyl = byId("toggle-vinyl");
  let spin;
  function updateRecord() {
    spin?.cancel();
    const playing = document.body.dataset.gameState === "won" && !reducedMotion.matches;
    toggleVinyl.hidden = !playing;
    if (playing) {
      spin = vinyl.animate({ transform: ["rotate(0turn)", "rotate(1turn)"] },
        { duration: 3600, iterations: Infinity });
      toggleVinyl.setAttribute("aria-label", "Pause record");
    }
  }
  reducedMotion.addEventListener("change", updateRecord);
  toggleVinyl.onclick = () => {
    const paused = spin.playState === "paused";
    if (paused) spin.play();
    else spin.pause();
    toggleVinyl.setAttribute("aria-label", paused ? "Pause record" : "Play record");
  };

  return function renderRecord(hit) {
    updateRecord();
    if (hit && !reducedMotion.matches) {
      spin = vinyl.animate({ transform: ["rotate(0turn)", "rotate(0.5turn)"] },
        { duration: 650, easing: "cubic-bezier(.2,.65,.3,1)" });
    }
  };
}
