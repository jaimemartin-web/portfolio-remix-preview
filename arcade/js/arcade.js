const cabinet = document.querySelector(".cabinet");
const jaw = cabinet.querySelector(".jaw.left");
const wire = cabinet.querySelector(".wire");
const prizes = [...cabinet.querySelectorAll(".prize")];
const indexLinks = [...document.querySelectorAll(".project-index a")];
const readout = cabinet.querySelector(".readout strong");
const controls = cabinet.querySelector(".control-deck");
const status = cabinet.querySelector("#machine-status");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let selected = 0;
let cycle;

function aim(index, announce = false) {
  if (cycle) return;
  selected = (index + prizes.length) % prizes.length;
  const prize = prizes[selected];
  const x = getComputedStyle(prize).getPropertyValue("--x");
  cabinet.style.setProperty("--claw-x", x);
  readout.textContent = prize.dataset.title;
  prizes.forEach((entry, position) => entry.toggleAttribute("data-selected", position === selected));
  indexLinks.forEach((link, position) => {
    if (position === selected) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
  if (announce) status.textContent = "Aiming at " + prize.dataset.title;
}

function reset() {
  cycle = undefined;
  delete cabinet.dataset.phase;
  cabinet.style.removeProperty("--wire-length");
  prizes.forEach(prize => {
    prize.removeAttribute("data-lifted");
    prize.style.removeProperty("--lift");
    prize.querySelector("img").style.removeProperty("view-transition-name");
  });
  controls.querySelectorAll("button").forEach(button => { button.disabled = false; });
  status.textContent = "";
}

function wait(milliseconds, token) {
  return new Promise(resolve => setTimeout(() => resolve(cycle === token), milliseconds));
}

async function grab(index) {
  if (cycle) return;
  aim(index);
  const prize = prizes[selected];
  if (motion.matches) {
    location.assign(prize.href);
    return;
  }

  const baseLength = wire.offsetHeight;
  const token = Symbol();
  cycle = token;
  controls.querySelectorAll("button").forEach(button => { button.disabled = true; });
  status.textContent = "Picking up " + prize.dataset.title;

  if (!(await wait(270, token))) return;
  const tips = jaw.getBoundingClientRect().bottom;
  const grip = prize.getBoundingClientRect().top + prize.offsetHeight * 0.20;
  const drop = Math.max(0, grip - tips);
  cabinet.dataset.phase = "lower";
  cabinet.style.setProperty("--wire-length", baseLength + drop + "px");

  if (!(await wait(350, token))) return;
  cabinet.dataset.phase = "closed";

  if (!(await wait(185, token))) return;
  cabinet.dataset.phase = "lift";
  prize.setAttribute("data-lifted", "");
  prize.style.setProperty("--lift", -drop - 24 + "px");
  cabinet.style.setProperty("--wire-length", Math.max(16, baseLength - 24) + "px");

  if (!(await wait(480, token))) return;
  prize.querySelector("img").style.viewTransitionName = "captured-project";
  location.assign(prize.href);
}

prizes.forEach((prize, index) => {
  prize.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse") aim(index);
  });
  prize.addEventListener("focus", () => aim(index));
});

[...prizes, ...indexLinks].forEach((link, index) => {
  link.addEventListener("click", event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    grab(index % prizes.length);
  });
});

cabinet.querySelector(".previous").addEventListener("click", () => aim(selected - 1, true));
cabinet.querySelector(".next").addEventListener("click", () => aim(selected + 1, true));
cabinet.querySelector(".grab").addEventListener("click", () => grab(selected));
cabinet.addEventListener("keydown", event => {
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    aim(selected + (event.key === "ArrowLeft" ? -1 : 1), true);
  }
  if (event.key === "Escape" && cycle) {
    reset();
    status.textContent = "Pick cancelled";
    prizes[selected].focus({ preventScroll: true });
  }
});
window.addEventListener("pageshow", () => {
  reset();
  const fromHash = prizes.findIndex(prize => "#" + prize.id === location.hash);
  aim(fromHash < 0 ? selected : fromHash);
});

controls.hidden = false;
aim(0);

for (const pageEvent of ["pageswap", "pagereveal"]) {
  window.addEventListener(pageEvent, event => {
    event.viewTransition?.ready.catch(() => {});
  });
}
