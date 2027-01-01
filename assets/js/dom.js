export const byId = (id) => document.getElementById(id);
export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

export function revealPage() {
  document.querySelector("main").removeAttribute("aria-busy");
}
