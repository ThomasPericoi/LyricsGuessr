(() => {
  /*____________________________________ THEME PREFERENCE ____________________________________*/

  const key = "lyricsguessr:theme";
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  const savedTheme = (value) => value === "dark" || value === "light" ? value : null;
  const oppositeTheme = (theme) => theme === "dark" ? "light" : "dark";
  let preference = null;
  let button;

  function applyTheme() {
    const theme = preference ?? (system.matches ? "dark" : "light");
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content =
      theme === "dark" ? "#201c17" : "#f7f3eb";
    if (button) {
      const next = oppositeTheme(theme);
      const label = `Switch to ${next} mode`;
      button.querySelector("use").setAttribute("href", `assets/medias/icons.svg#${next}`);
      button.setAttribute("aria-label", label);
      button.title = label;
    }
  }

  try {
    preference = savedTheme(localStorage.getItem(key));
  } catch {
    // Theme controls still work for the current page with storage disabled.
  }
  applyTheme();
  system.addEventListener("change", applyTheme);
  window.addEventListener("storage", (event) => {
    if (event.key === key || event.key === null) {
      preference = savedTheme(event.newValue);
      applyTheme();
    }
  });

  document.addEventListener("DOMContentLoaded", () => {
    button = document.getElementById("theme-toggle");
    applyTheme();
    button.hidden = false;
    button.addEventListener("click", () => {
      preference = oppositeTheme(document.documentElement.dataset.theme);
      try {
        localStorage.setItem(key, preference);
      } catch {
        // Keep the new setting in memory for the current page.
      }
      applyTheme();
    });
  });
})();
