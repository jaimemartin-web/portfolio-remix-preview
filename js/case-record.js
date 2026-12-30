const caseMain = document.querySelector(".case-study-page main");
const caseHeader = document.querySelector("#cs-header");
const sections = [...caseMain.querySelectorAll(".cs-hero, .cs-section")];

const player = document.createElement("aside");
player.className = "case-player";
player.setAttribute("aria-label", "Case study playback");
player.innerHTML = `
  <div class="case-mini-deck" aria-hidden="true">
    <span class="case-mini-vinyl"></span><span class="case-needle"></span>
  </div>
  <div class="case-player-state">
    <div class="case-player-caption"><strong class="case-current-track">Intro</strong><span class="case-position" aria-hidden="true">0%</span></div>
    <progress aria-label="Case study reading progress" max="100" value="0"></progress>
  </div>
  <details class="case-chapters">
    <summary>Tracks</summary>
    <nav aria-label="Case study tracks"><ol></ol></nav>
  </details>
`;

const currentTrack = player.querySelector(".case-current-track");
const progress = player.querySelector("progress");
const position = player.querySelector(".case-position");
const chapters = player.querySelector(".case-chapters");
const chapterList = chapters.querySelector("ol");
const tracks = sections.map((section, index) => {
  const name = section.querySelector(".cs-eyebrow")?.textContent.trim() ?? "Intro";
  const item = document.createElement("li");
  const link = document.createElement("a");
  link.href = "#" + section.id;
  link.textContent = String(index + 1).padStart(2, "0") + "  " + name;
  item.append(link);
  chapterList.append(item);
  return { section, name, link };
});

caseMain.after(player);
document.body.classList.add("has-case-player");

chapterList.addEventListener("click", (event) => {
  if (event.target.closest("a")) chapters.open = false;
});
chapters.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && chapters.open) {
    chapters.open = false;
    chapters.querySelector("summary").focus();
  }
});

let queuedFrame = 0;
let activeTrack;
let lastPercent = -1;

function renderPlayback() {
  queuedFrame = 0;
  const readingLine = Math.max(caseHeader.offsetHeight + 20, window.innerHeight * 0.37);
  let visibleTrack = tracks[0];
  for (const track of tracks) {
    if (track.section.getBoundingClientRect().top <= readingLine) visibleTrack = track;
  }

  if (visibleTrack !== activeTrack) {
    activeTrack?.link.removeAttribute("aria-current");
    activeTrack = visibleTrack;
    activeTrack.link.setAttribute("aria-current", "location");
    currentTrack.textContent = activeTrack.name;
  }

  const start = caseMain.getBoundingClientRect().top + window.scrollY;
  const end = tracks.at(-1).section.getBoundingClientRect().bottom + window.scrollY - window.innerHeight * 0.82;
  const played = Math.min(1, Math.max(0, (window.scrollY - start) / Math.max(1, end - start)));
  const percent = Math.floor(played * 100);
  player.style.setProperty("--record-spin", played * 2880 + "deg");
  player.style.setProperty("--needle-angle", -7 + played * 51 + "deg");

  if (percent !== lastPercent) {
    lastPercent = percent;
    progress.value = percent;
    position.textContent = percent + "%";
  }
}

function queuePlayback() {
  if (!queuedFrame) queuedFrame = requestAnimationFrame(renderPlayback);
}

window.addEventListener("scroll", queuePlayback, { passive: true });
window.addEventListener("resize", queuePlayback);
window.addEventListener("pageshow", queuePlayback);
const layoutObserver = new ResizeObserver(queuePlayback);
layoutObserver.observe(caseMain);
queuePlayback();
