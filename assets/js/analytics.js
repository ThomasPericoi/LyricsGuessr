/*____________________________________ ANALYTICS ____________________________________*/

export function track(mode, action) {
  try {
    globalThis.goatcounter?.count?.({
      path: `${mode}-${action}`,
      title: `${mode.charAt(0).toUpperCase() + mode.slice(1)} · ${action.replaceAll("-", " ")}`,
      event: true,
    });
  } catch {
    // Analytics must never interrupt a game.
  }
}
