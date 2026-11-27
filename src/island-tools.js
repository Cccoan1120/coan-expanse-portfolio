const toggle = document.getElementById("island-tools-toggle");
const tools = document.getElementById("island-tools");

function collapse(returnFocus = false) {
  if (toggle.getAttribute("aria-expanded") !== "true") return;
  toggle.setAttribute("aria-expanded", "false");
  if (returnFocus && toggle.getClientRects().length) toggle.focus();
}

toggle.addEventListener("click", () => {
  const expanded = toggle.getAttribute("aria-expanded") === "true";
  toggle.setAttribute("aria-expanded", String(!expanded));
});

document.addEventListener("pointerdown", (event) => {
  if (!toggle.contains(event.target) && !tools.contains(event.target)) collapse();
});
document.addEventListener("focusin", (event) => {
  if (event.target !== toggle && !tools.contains(event.target)) collapse();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
    event.preventDefault();
    event.stopPropagation();
    collapse(true);
  }
});
tools.addEventListener("click", (event) => {
  if (event.target.closest("button")) collapse(tools.contains(document.activeElement));
});
