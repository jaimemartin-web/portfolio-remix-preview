const display = document.querySelector(".record-display");
const stage = document.querySelector(".stage");
const deck = document.querySelector(".deck");
const records = [...document.querySelectorAll(".vinyl")];
const projects = [...document.querySelectorAll(".project")];
const recordLinks = [...document.querySelectorAll(".record-nav a")];
const recordName = document.querySelector(".record-name strong");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const compactLayout = matchMedia("(max-width: 730px)");
const titles = projects.map(project => project.querySelector("h3").textContent);
let activeRecord = -1;
let scheduledFrame = 0;

function renderRecords() {
  scheduledFrame = 0;
  const readingLine = compactLayout.matches
    ? Math.min(window.innerHeight * 0.63, display.offsetHeight + 118)
    : window.innerHeight * 0.46;
  const swapDistance = compactLayout.matches ? 68 : 105;
  let position = 0;

  for (let index = 1; index < projects.length; index++) {
    const distance = readingLine - projects[index].getBoundingClientRect().top;
    position += Math.min(1, Math.max(0, (distance + swapDistance) / (2 * swapDistance)));
  }

  const visibleRecord = Math.round(position);
  if (visibleRecord !== activeRecord) {
    activeRecord = visibleRecord;
    display.dataset.side = projects[activeRecord].dataset.side;
    recordName.textContent = titles[activeRecord];
    recordLinks.forEach((link, index) => {
      if (index === activeRecord) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  }

  records.forEach((record, index) => {
    const offset = index - (reducedMotion.matches ? visibleRecord : position);
    const distance = Math.min(1, Math.abs(offset));
    record.style.setProperty("--record-x", offset * 87 + "%");
    record.style.setProperty("--record-y", -distance * 27 + "%");
    record.style.setProperty("--record-lift", 10 + distance * 58 + "px");
    record.style.setProperty("--record-turn", offset * 48 + "deg");
    record.style.setProperty("--record-opacity", Math.max(0, 1 - distance * 1.2));
  });
}

function queueRecordFrame() {
  if (!scheduledFrame) scheduledFrame = requestAnimationFrame(renderRecords);
}

function resetTilt() {
  stage.style.removeProperty("--pitch");
  stage.style.removeProperty("--roll");
  stage.style.removeProperty("--yaw");
}

stage.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || reducedMotion.matches) return;
  const bounds = stage.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width - 0.5;
  const y = (event.clientY - bounds.top) / bounds.height - 0.5;
  stage.style.setProperty("--pitch", 48 - y * 10 + "deg");
  stage.style.setProperty("--roll", x * 14 + "deg");
  stage.style.setProperty("--yaw", -25 + x * 8 + "deg");
});
stage.addEventListener("pointerleave", resetTilt);
reducedMotion.addEventListener("change", () => {
  resetTilt();
  queueRecordFrame();
});
window.addEventListener("scroll", queueRecordFrame, { passive: true });
window.addEventListener("resize", queueRecordFrame);
window.addEventListener("pageshow", queueRecordFrame);
document.fonts.ready.then(queueRecordFrame);
queueRecordFrame();

const soundbar = document.querySelector(".soundbar");
const clip = document.querySelector("#soundtrack");
const play = document.querySelector(".sound-play");
const playIcon = play.querySelector("use");
const seek = document.querySelector("#seek");
const volume = document.querySelector("#volume");
const elapsed = document.querySelector("#elapsed");
const duration = document.querySelector("#duration");
const audioStatus = document.querySelector("#audio-status");

function timestamp(seconds) {
  const total = Math.floor(seconds);
  return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
}

function syncAudio() {
  const playing = !clip.paused && !clip.ended;
  play.setAttribute("aria-label", playing ? "Pause soundtrack" : "Play soundtrack");
  playIcon.setAttribute("href", playing ? "#pause" : "#play");
  deck.classList.toggle("playing", playing);
  if (!Number.isFinite(clip.duration) || clip.duration <= 0) return;
  duration.textContent = timestamp(clip.duration);
  elapsed.textContent = timestamp(clip.currentTime);
  seek.disabled = false;
  seek.value = clip.currentTime / clip.duration * 100;
  seek.setAttribute("aria-valuetext", timestamp(clip.currentTime) + " of " + timestamp(clip.duration));
}

if (clip.getAttribute("src")) {
  soundbar.hidden = false;
  clip.volume = Number(volume.value);
  for (const event of ["play", "pause", "ended", "timeupdate", "loadedmetadata", "durationchange"]) {
    clip.addEventListener(event, syncAudio);
  }

  play.addEventListener("click", async () => {
    if (!clip.paused) {
      clip.pause();
      return;
    }
    audioStatus.textContent = "";
    try {
      await clip.play();
    } catch (error) {
      if (error.name !== "AbortError") audioStatus.textContent = "The soundtrack could not be played.";
    }
  });

  seek.addEventListener("input", () => {
    clip.currentTime = Number(seek.value) / 100 * clip.duration;
    syncAudio();
  });
  volume.addEventListener("input", () => {
    clip.volume = Number(volume.value);
  });
}
