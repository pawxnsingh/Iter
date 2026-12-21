// Pointer entry includes the first tap on touchscreens. Let an in-flight cut
// finish even if the pointer leaves or focus moves to another link.
export function playLogoCut({ currentTarget: link, type }) {
  if (type === "focus" && !link.matches(":focus-visible")) return;
  const mark = link.querySelector(".iter-lockup, .iter-mark");
  if (!mark || mark.hasAttribute("data-iter-cut")) return;
  const view = mark.ownerDocument.defaultView;
  if (view.matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)").matches) return;

  function finish(event) {
    if (event.pseudoElement !== "::after") return;
    mark.removeEventListener("animationend", finish);
    mark.removeEventListener("animationcancel", finish);
    mark.removeAttribute("data-iter-cut");
  }

  mark.addEventListener("animationend", finish);
  mark.addEventListener("animationcancel", finish);
  mark.setAttribute("data-iter-cut", "once");
}
