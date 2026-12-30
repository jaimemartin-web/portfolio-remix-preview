const cabinet = document.querySelector(".cabinet");
const chamber = cabinet.querySelector(".chamber");
const wire = cabinet.querySelector(".wire");
const jaw = cabinet.querySelector(".jaw.left");
const prizes = [...cabinet.querySelectorAll(".prize")];
const controls = cabinet.querySelector(".control-deck");
const moveButtons = [...controls.querySelectorAll("[data-axis]")];
const readout = cabinet.querySelector(".readout strong");
const hint = cabinet.querySelector("#aim-instructions");
const status = cabinet.querySelector("#machine-status");
const fullscreen = cabinet.querySelector(".fullscreen");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const touch = matchMedia("(pointer: coarse)");
const room = { left: .08, right: .92, back: .42, front: .88 };
let position = { x: .50, y: .50 };
let target = null;
let cycle;
let pointer = null;
let frame = 0;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function renderAim(announce = false) {
  const bounds = chamber.getBoundingClientRect();
  const x = bounds.left + bounds.width * position.x;
  const y = bounds.top + bounds.height * position.y;
  const previous = target;
  target = prizes.find(prize => {
    const card = prize.getBoundingClientRect();
    return x >= card.left - 4 && x <= card.right + 4 && y >= card.top - 5 && y <= card.bottom + 5;
  }) ?? null;

  cabinet.style.setProperty("--claw-x", position.x * 100 + "%");
  cabinet.style.setProperty("--aim-y", position.y * 100 + "%");
  cabinet.style.setProperty("--gantry-y", 12 + (position.y - room.back) * 15 + "%");
  cabinet.toggleAttribute("data-target", Boolean(target));
  prizes.forEach(prize => prize.toggleAttribute("data-selected", prize === target));
  readout.textContent = target?.dataset.title ?? "Find a cartridge";
  if (announce && previous !== target) {
    status.textContent = target ? "Aiming at " + target.dataset.title : "No cartridge in reach";
  }
}

function setAim(x, y, announce = false) {
  if (cycle) return;
  position = { x: clamp(x, room.left, room.right), y: clamp(y, room.back, room.front) };
  renderAim(announce);
}

function aimAt(prize) {
  const card = prize.getBoundingClientRect();
  const bounds = chamber.getBoundingClientRect();
  setAim((card.left + card.width / 2 - bounds.left) / bounds.width,
    (card.top + card.height / 2 - bounds.top) / bounds.height, true);
}

function aimPointer(event) {
  if (cycle) return;
  const bounds = chamber.getBoundingClientRect();
  setAim((event.clientX - bounds.left) / bounds.width, (event.clientY - bounds.top) / bounds.height);
}

function move(axis, step) {
  if (axis === "x") setAim(position.x + step * .04, position.y, true);
  else setAim(position.x, position.y + step * .045, true);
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

async function grab() {
  if (cycle) return;
  const prize = target;
  if (motion.matches && prize) {
    location.assign(prize.href);
    return;
  }

  if (!motion.matches) {
    const token = Symbol();
    cycle = token;
    controls.querySelectorAll("button").forEach(button => { button.disabled = true; });
    const baseLength = wire.offsetHeight;
    if (!(await wait(150, token))) return;
    const bounds = chamber.getBoundingClientRect();
    const grip = prize
      ? prize.getBoundingClientRect().top + prize.offsetHeight * .20
      : bounds.top + bounds.height * position.y;
    const drop = Math.max(8, grip - jaw.getBoundingClientRect().bottom);
    cabinet.dataset.phase = "lower";
    cabinet.style.setProperty("--wire-length", baseLength + drop + "px");
    readout.textContent = prize ? "Grabbing " + prize.dataset.title : "Claw descending";

    if (!(await wait(350, token))) return;
    cabinet.dataset.phase = "closed";

    if (!(await wait(175, token))) return;
    cabinet.dataset.phase = "lift";
    cabinet.style.setProperty("--wire-length", Math.max(16, baseLength - 24) + "px");
    if (prize) {
      prize.setAttribute("data-lifted", "");
      prize.style.setProperty("--lift", -drop - 24 + "px");
    }
    if (!(await wait(470, token))) return;
  }

  if (prize) {
    prize.querySelector("img").style.viewTransitionName = "captured-project";
    location.assign(prize.href);
    return;
  }
  reset();
  readout.textContent = "Missed! Try again";
  status.textContent = "The claw came back empty. Move over a cartridge and grab again.";
}

chamber.addEventListener("pointermove", event => {
  if (event.pointerType !== "mouse" && pointer !== event.pointerId) return;
  if (frame) cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    frame = 0;
    aimPointer(event);
  });
});
chamber.addEventListener("pointerdown", event => {
  if (event.button !== 0 || !event.isPrimary || cycle) return;
  aimPointer(event);
  chamber.focus({preventScroll:true});
  if (event.pointerType !== "mouse") {
    pointer = event.pointerId;
    chamber.setPointerCapture(pointer);
  }
});
for (const end of ["pointerup", "pointercancel", "lostpointercapture"]) {
  chamber.addEventListener(end, event => {
    if (event.pointerId === pointer) pointer = null;
  });
}

prizes.forEach(prize => {
  prize.addEventListener("focus", () => {
    if (prize.matches(":focus-visible")) aimAt(prize);
  });
  prize.addEventListener("click", event => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (event.detail === 0) {
      aimAt(prize);
      grab();
    }
  });
});

chamber.addEventListener("click", event => {
  if (event.detail === 0 || event.pointerType !== "mouse" || event.button
      || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || cycle) return;
  aimPointer(event);
  grab();
});
moveButtons.forEach(button => {
  button.addEventListener("click", () => move(button.dataset.axis, Number(button.dataset.step)));
});
controls.querySelector(".grab").addEventListener("click", grab);

const keys = { ArrowLeft:["x", -1], ArrowRight:["x", 1], ArrowUp:["y", -1], ArrowDown:["y", 1] };
cabinet.addEventListener("keydown", event => {
  if (event.target.closest(".topbar")) return;
  const direction = keys[event.key];
  if (direction) {
    event.preventDefault();
    move(...direction);
  }
  if ((event.code === "Space" || event.key === "Enter") && event.target === chamber) {
    event.preventDefault();
    if (!event.repeat) grab();
  }
});
document.addEventListener("keydown", event => {
  if (event.target === document.body && cabinet.getBoundingClientRect().top >= -2) {
    const direction = keys[event.key];
    if (direction || event.code === "Space") {
      event.preventDefault();
      if (direction) move(...direction);
      else if (!event.repeat) grab();
      return;
    }
  }
  if (event.key !== "Escape" || !cycle) return;
  reset();
  renderAim();
  status.textContent = "Grab cancelled";
  chamber.focus({preventScroll:true});
});

function setHint() {
  hint.textContent = touch.matches ? "Drag to aim, then tap Grab" : "Move to aim · Click or press Space to grab";
}
touch.addEventListener("change", setHint);
setHint();

function refresh() {
  if (cycle) reset();
  renderAim();
}
window.addEventListener("resize", refresh);
window.addEventListener("pageshow", () => {
  reset();
  const remembered = new URL(location.href).searchParams.get("aim") || location.hash.slice(1);
  const prize = prizes.find(entry => entry.id === remembered);
  if (prize) {
    aimAt(prize);
    if (location.hash === "#" + prize.id) cabinet.scrollIntoView({behavior:"instant"});
  } else renderAim();
});

if (document.fullscreenEnabled) {
  fullscreen.hidden = false;
  fullscreen.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      status.textContent = "Fullscreen is unavailable in this browser.";
    }
  });
  document.addEventListener("fullscreenchange", () => {
    const label = document.fullscreenElement ? "Exit fullscreen" : "Enter fullscreen";
    fullscreen.setAttribute("aria-label", label);
    fullscreen.title = label;
  });
}

controls.hidden = false;
cabinet.setAttribute("data-ready", "");
chamber.tabIndex = 0;
chamber.setAttribute("role", "group");
chamber.setAttribute("aria-label", "Claw aiming area");
renderAim();

for (const pageEvent of ["pageswap", "pagereveal"]) {
  window.addEventListener(pageEvent, event => {
    event.viewTransition?.ready.catch(() => {});
  });
}
