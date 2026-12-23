const $ = (id) => document.getElementById(id);
const VIEWS = {
  All: [82, 120, 880, 790],
  A:   [345, 565, 360, 323],
  Mid: [360, 335, 360, 323],
  B:   [90, 180, 360, 323],
};
const AREA_SPOTS = { A: [557, 780], Mid: [590, 470], B: [236, 290] };
const map = $("map"), player = $("player"), video = $("video");
let area = "All", current = null, view = VIEWS.All, frame;

const shown = () => SMOKES.filter((s) => area === "All" || s.area === area);

function zoomTo(target) {
  cancelAnimationFrame(frame);
  const start = view, t0 = performance.now();
  const ms = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 220;
  const step = (now) => {
    const t = ms ? Math.min(1, Math.max(0, (now - t0) / ms)) : 1;
    const e = 1 - (1 - t) ** 4;
    view = start.map((v, i) => v + (target[i] - v) * e);
    map.setAttribute("viewBox", view.join(" "));
    if (t < 1) frame = requestAnimationFrame(step);
  };
  step(t0);
}

function mark(x, y, label, cls, r, textY, action) {
  const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
  g.setAttribute("class", `mark ${cls}`);
  g.setAttribute("role", "button");
  g.setAttribute("tabindex", "0");
  g.setAttribute("aria-label", label);
  g.setAttribute("transform", `translate(${x} ${y})`);
  g.innerHTML = `<circle class="hit" r="${Math.max(r, 27)}"/><circle class="puff" r="${r}"/><text y="${textY}"></text>`;
  g.querySelector("text").textContent = label;
  g.onclick = action;
  g.onkeydown = (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); action(); }
  };
  $("marks").append(g);
}

function render() {
  $("marks").replaceChildren();
  map.classList.toggle("zoomed", area !== "All");
  if (area === "All") {
    for (const [name, [x, y]] of Object.entries(AREA_SPOTS)) mark(x, y, name, "area", 58, 12, () => pick(name));
  } else {
    for (const s of shown().filter((s, i, all) => all.findIndex((o) => o.name === s.name) === i)) mark(s.x, s.y, s.name, "smoke", 15, s.labelBelow ? 38 : -24, () => open(s));
  }
  $("areas").replaceChildren(...Object.keys(VIEWS).map((name) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.setAttribute("aria-pressed", name === area);
    b.onclick = () => pick(name);
    return b;
  }));
  $("list").replaceChildren(...shown().map((s) => {
    const li = document.createElement("li"), b = document.createElement("button"), from = document.createElement("small");
    b.innerHTML = '<svg viewBox="0 0 18 20" aria-hidden="true"><path d="M2 1 17 10 2 19Z"/></svg>';
    from.textContent = `from ${s.from}`;
    b.append(s.name, from);
    b.onclick = () => open(s);
    li.append(b);
    return li;
  }));
}

function pick(name) { area = name; render(); zoomTo(VIEWS[name]); $("areas").querySelector("[aria-pressed=true]").focus({ preventScroll: true }); }

// --- YouTube clips: play one section of a video on repeat with the official player ---
let yt = null, ytReady = null, ytTimer;

function loadYouTube() {
  return ytReady ||= new Promise((resolve, reject) => {
    window.onYouTubeIframeAPIReady = resolve;
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => { ytReady = null; s.remove(); reject(); };
    document.head.append(s);
  });
}

// Each clip gets a slot with its own player. Slots marked preload are kept, so they start at once.
const kept = new Map();

function dropSlot(slot) {
  clearInterval(slot.hold);
  slot.player.destroy();
  slot.box.remove();
  kept.delete(slot.id);
}

function stopYouTube() {
  clearInterval(ytTimer);
  const slot = yt;
  yt = null;
  $("credit").hidden = true;
  if (!slot) return;
  if (!slot.keep) return dropSlot(slot);
  slot.box.className = "idle";
  if (slot.ready) slot.player.pauseVideo();
}

function getSlot(s) {
  if (kept.has(s.youtube)) return kept.get(s.youtube);
  const slot = { id: s.youtube, keep: s.preload, ready: false, box: document.createElement("div") };
  const target = document.createElement("div");
  slot.box.append(target);
  slot.box.className = "idle";
  $("yt").append(slot.box);
  if (slot.keep) kept.set(slot.id, slot);
  slot.player = new YT.Player(target, {
    width: "100%", height: "100%", videoId: s.youtube,
    playerVars: { autoplay: 1, controls: 0, mute: 1, playsinline: 1, rel: 0, start: Math.floor(s.steps?.stand[0] || 0) },
    events: {
      onReady: () => {
        slot.ready = true;
        slot.player.mute();
        if (yt === slot) startSlot(slot);
      },
      onStateChange: (e) => {
        if (yt !== slot) {
          // Loading in the background: YouTube starts blurry, so let it play until it turns sharp, then hold it.
          if (e.data === YT.PlayerState.PLAYING) holdWhenSharp(slot);
          return;
        }
        if (e.data === YT.PlayerState.ENDED) playPart();
        if (e.data === YT.PlayerState.PLAYING) {
          $("status").textContent = "";
          $("pause").textContent = "Pause";
          slot.player.unloadModule?.("captions"); // captions cover the spot you need to see
        }
        if (e.data === YT.PlayerState.PAUSED) $("pause").textContent = "Play";
      },
      onError: () => {
        if (yt !== slot) return dropSlot(slot);
        clearInterval(ytTimer);
        slot.box.className = "idle";
        slot.keep = false; // try again from scratch next time
        $("status").textContent = "This video can't play here. Use the YouTube link below.";
        controls(false);
      },
    },
  });
  return slot;
}

function holdWhenSharp(slot) {
  clearInterval(slot.hold);
  const since = Date.now();
  slot.hold = setInterval(() => {
    const sharp = /^hd/.test(slot.player.getPlaybackQuality?.()) || Date.now() - since > 12000;
    if (yt !== slot && !sharp) return;
    clearInterval(slot.hold);
    if (yt !== slot) slot.player.pauseVideo();
  }, 200);
}

function startSlot(slot) {
  let jumped = 0;
  controls(true);
  playPart();
  clearInterval(ytTimer);
  ytTimer = setInterval(() => {
    const [start, end] = part(), now = slot.player.getCurrentTime();
    // YouTube sometimes drops the first jump and plays from 0, so check for being too early as well.
    const early = now < start - 0.5 && slot.player.getPlayerState() === YT.PlayerState.PLAYING;
    if ((early || (end && now >= end)) && Date.now() - jumped > 700) {
      jumped = Date.now();
      slot.player.seekTo(start, true);
    }
  }, 100);
}

async function playYouTube(s) {
  $("credit").href = `https://www.youtube.com/watch?v=${s.youtube}`;
  $("credit").hidden = false;
  try { await loadYouTube(); } catch {
    if (current === s) $("status").textContent = "Couldn't reach YouTube. Check your connection and open this smoke again.";
    return;
  }
  if (current !== s || yt) return;
  yt = getSlot(s);
  yt.box.className = "";
  if (yt.ready) startSlot(yt);
}

// --- Steps: stand, aim, throw, lands. Each one loops its own part of the clip ---
const STEPS = { stand: "Stand", aim: "Aim", throw: "Throw", land: "Lands", video: "Video" };
let step = "stand", slow = false;

// How far each step is zoomed in, around the crosshair. 1 just fills the frame.
// Vertical videos are already close up, so they need less.
const ZOOM = {
  wide: { stand: 1, aim: 1.6, throw: 1.25, land: 1, video: 1 },
  tall: { stand: 1, aim: 1.25, throw: 1, land: 1, video: 1 },
};

const part = () => current.steps?.[step] || [0, current.end];
const fullSpeed = () => step === "land" || step === "video";
// Stand and aim run at quarter speed so they look like a still picture. A real pause would put
// YouTube's play button on the crosshair. Short throws run that slowly too, so the icon
// YouTube shows on every repeat has time to fade.
const speed = () => {
  if (fullSpeed()) return slow ? 0.5 : 1;
  const [start, end] = part();
  return step !== "throw" || end - start < 3.5 ? 0.25 : 0.5;
};

function playPart() {
  if (current.youtube) {
    if (!yt?.ready) return;
    yt.player.setPlaybackRate(speed());
    yt.player.seekTo(part()[0], true);
    yt.player.playVideo();
  } else {
    video.defaultPlaybackRate = video.playbackRate = speed();
    video.currentTime = part()[0];
    video.play().catch(() => {});
  }
}

function choice(label, on, action) {
  const b = document.createElement("button");
  b.textContent = label;
  b.setAttribute("aria-pressed", on);
  b.onclick = action;
  return b;
}

function renderSteps() {
  $("yt").style.setProperty("--zoom", ZOOM[current.wide ? "wide" : "tall"][step]);
  $("yt").style.setProperty("--shape", current.wide ? 16 / 9 : 9 / 16);
  const s = current, others = SMOKES.filter((o) => o.area === s.area && o.name === s.name);
  $("froms").hidden = others.length < 2;
  $("froms").replaceChildren(...others.map((o) => choice(`From ${o.from}`, o === s, () => {
    if (o === current) return;
    history.replaceState(null, "", `#${o.id}`);
    sync();
  })));
  $("clip-from").hidden = others.length > 1;
  $("steps").hidden = $("how").hidden = !s.steps;
  if (!s.steps) return;
  $("steps").replaceChildren(...Object.entries(STEPS).map(([id, label]) => choice(label, id === step, () => {
    step = id;
    renderSteps();
    controls(!$("pause").disabled);
    $("steps").querySelector("[aria-pressed=true]").focus({ preventScroll: true });
    playPart();
  })));
  const { x, y, r } = s.stand;
  $("spot").toggleAttribute("hidden", step !== "stand" && step !== "land");
  $("spot").setAttribute("viewBox", step === "stand" ? `${x - 80} ${y - 80} 160 160` : (() => {
    const size = Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) + 110;
    return `${(x + s.x - size) / 2} ${(y + s.y - size) / 2} ${size} ${size}`;
  })());
  $("spot-ring").setAttribute("transform", `translate(${x} ${y})`);
  $("spot-ring").setAttribute("r", r);
  $("spot-land").setAttribute("transform", `translate(${s.x} ${s.y})`);
  for (const [k, v] of Object.entries({ x1: x, y1: y, x2: s.x, y2: s.y })) $("spot-line").setAttribute(k, v);
  $("keys").hidden = step !== "throw";
  $("key-jump").hidden = !s.jump;
  $("tell").textContent = {
    throw: s.jump ? "Hold left click. Press Space, and let go of the click right as you jump." : "Stand still. Hold left click, then let go.",
    land: `Smoke covers ${s.name}.`,
    video: "The whole clip, start to finish.",
  }[step] || s.steps[step][2];
  $("note").textContent = step === "throw" ? s.note || "" : "";
}

// The open clip lives in the URL, so the phone's back button closes it.
function open(s) { location.hash = s.id; }
function close() { history.replaceState(null, "", location.pathname); sync(); }

function sync() {
  current = SMOKES.find((s) => s.id === location.hash.slice(1)) || null;
  stopYouTube();
  if (!current) {
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (player.open) player.close();
    return;
  }
  $("clip-name").textContent = current.name;
  $("clip-from").textContent = `from ${current.from}`;
  $("status").textContent = "Loading clip…";
  step = current.steps ? "stand" : "video";
  renderSteps();
  controls(false);
  if (!player.open) player.showModal();
  video.hidden = Boolean(current.youtube);
  if (current.youtube) {
    video.removeAttribute("src");
    video.load();
    playYouTube(current);
    return;
  }
  video.src = `clips/${current.id}.mp4`;
  playPart();
}

function controls(on) { $("pause").disabled = !on; $("slow").disabled = !on || !fullSpeed(); }
function setSlow(on) {
  slow = on;
  if (yt?.ready) yt.player.setPlaybackRate(speed());
  video.defaultPlaybackRate = video.playbackRate = speed();
  $("slow").setAttribute("aria-pressed", on);
}
const toggle = () => {
  if (yt) return yt.player.getPlayerState() === YT.PlayerState.PLAYING ? yt.player.pauseVideo() : yt.player.playVideo();
  if (video.readyState) video.paused ? video.play() : video.pause();
};

video.onloadeddata = () => { $("status").textContent = ""; controls(true); };
video.onerror = () => {
  if (current) $("status").textContent = `No clip yet. Save one as clips/${current.id}.mp4 and open this smoke again.`;
};
video.onplay = () => ($("pause").textContent = "Pause");
video.onpause = () => ($("pause").textContent = "Play");
video.ontimeupdate = () => {
  if (!current || current.youtube) return;
  const [start, end] = part();
  if (end && video.currentTime >= end) video.currentTime = start;
};
video.onclick = $("pause").onclick = toggle;
$("slow").onclick = () => setSlow(!slow);
$("next").onclick = () => {
  const group = area === "All" ? SMOKES : SMOKES.filter((s) => s.area === current.area);
  history.replaceState(null, "", `#${group[(group.indexOf(current) + 1) % group.length].id}`);
  sync();
};
$("close").onclick = close;
player.oncancel = (e) => { e.preventDefault(); close(); };
addEventListener("hashchange", sync);

render();
sync();
loadYouTube().then(() => SMOKES.filter((s) => s.preload).forEach(getSlot)).catch(() => {});
