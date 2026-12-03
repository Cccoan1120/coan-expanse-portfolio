const toggle = document.getElementById("island-tools-toggle");
const tools = document.getElementById("island-tools");
const actions = tools.querySelector(".action-picker");
const actionToggle = actions.querySelector("summary");

function collapse(returnFocus = false) {
  if (toggle.getAttribute("aria-expanded") !== "true") return;
  actions.open = false;
  toggle.setAttribute("aria-expanded", "false");
  if (returnFocus && toggle.getClientRects().length) toggle.focus();
}

toggle.addEventListener("click", () => {
  const expanded = toggle.getAttribute("aria-expanded") === "true";
  if (expanded) actions.open = false;
  toggle.setAttribute("aria-expanded", String(!expanded));
});

document.addEventListener("pointerdown", (event) => {
  if (!actions.contains(event.target)) actions.open = false;
  if (!toggle.contains(event.target) && !tools.contains(event.target)) collapse();
});
document.addEventListener("focusin", (event) => {
  if (!actions.contains(event.target)) actions.open = false;
  if (event.target !== toggle && !tools.contains(event.target)) collapse();
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (actions.open) {
    event.preventDefault();
    event.stopPropagation();
    actions.open = false;
    actionToggle.focus();
  } else if (toggle.getAttribute("aria-expanded") === "true") {
    event.preventDefault();
    event.stopPropagation();
    collapse(true);
  }
});
tools.addEventListener("click", (event) => {
  if (actions.contains(event.target) && event.target.closest("button")) {
    actions.open = false;
    actionToggle.focus();
  }
  if (event.target.closest("button")) collapse(tools.contains(document.activeElement));
});
