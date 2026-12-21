// Canvas and WebGL don't inherit CSS paint. Only resolve colors on theme changes.
export function observeTheme(notify) {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "class", "style"],
  });
  const system = matchMedia("(prefers-color-scheme: light)");
  system.addEventListener("change", notify);
  return () => {
    observer.disconnect();
    system.removeEventListener("change", notify);
  };
}

export function readColors(element, names) {
  const style = getComputedStyle(element);
  return names.map((name) => style.getPropertyValue("--iter-" + name).trim());
}
