const envelope = document.querySelector(".envelope-stage");
const opening = document.querySelector(".opening");
const hero = document.querySelector(".hero");
const flap = envelope.querySelector(".envelope-flap");
const invitationBody = document.querySelector(".invitation-body");
const page = document.documentElement;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
// La experiencia animada es la presentación principal de esta invitación.
// La vista alternativa conserva la preferencia de movimiento del dispositivo.
const motionPreview = new URLSearchParams(location.search).get("vista") !== "sin-animacion";
page.classList.toggle("motion-preview", motionPreview);
let materialsReady;
const music = document.querySelector('#wedding-music');
const musicToggle = document.querySelector('.music-toggle');
const musicLabel = musicToggle.querySelector('.music-label');
let musicSuppressed = false;
let openingStarted = false;
let openingTimer;
let pageActive = true;

function updateMusicControl() {
  const playing = !music.paused;
  musicToggle.setAttribute('aria-pressed', String(playing));
  musicToggle.setAttribute('aria-label', playing ? 'Silenciar música' : 'Activar música');
  musicToggle.title = playing ? 'Silenciar música' : 'Activar música';
  musicLabel.textContent = playing ? 'Silenciar' : 'Activar música';
  musicToggle.classList.toggle('is-playing', playing);
}

async function startMusic() {
  if (musicSuppressed || document.hidden || !pageActive) return;
  try { await music.play(); } catch { /* El navegador puede requerir una interacción. */ }
  if (document.hidden || !pageActive) music.pause();
  updateMusicControl();
}

music.addEventListener('play', () => {
  if (document.hidden || !pageActive) music.pause();
  updateMusicControl();
});
music.addEventListener('pause', updateMusicControl);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) music.pause();
  else if (pageActive && (openingStarted || envelope.hidden)) startMusic();
});
window.addEventListener('pagehide', () => { pageActive = false; music.pause(); });
window.addEventListener('pageshow', () => {
  pageActive = true;
  if (!document.hidden && (openingStarted || envelope.hidden)) startMusic();
});
document.querySelectorAll('[data-map]').forEach(link => link.addEventListener('click', () => music.pause()));
musicToggle.addEventListener('click', () => {
  if (!music.paused) {
    musicSuppressed = true;
    music.pause();
  } else {
    musicSuppressed = false;
    startMusic();
  }
});

// Si el navegador bloqueó la reproducción automática, el primer toque la habilita.
function retryMusicOnInteraction(event) {
  if (event.target.closest('.music-toggle') || musicSuppressed || !music.paused) return;
  if (openingStarted || envelope.hidden) startMusic();
}
document.addEventListener('pointerdown', retryMusicOnInteraction);
document.addEventListener('keydown', retryMusicOnInteraction);

function waitForAnimations(target, options) {
  return Promise.allSettled(target.getAnimations(options).map(animation => animation.finished));
}

async function openInvitation() {
  startMusic();
  if (openingStarted) return;
  openingStarted = true;
  window.clearTimeout(openingTimer);
  if (!reducedMotion.matches || motionPreview) {
    envelope.classList.add("is-tracing");
    await waitForAnimations(flap, { subtree: true });
    const materials = await materialsReady;
    envelope.classList.add("is-unsealing");
    if (materials) {
      opening.classList.add("paper-lifting");
      await materials.liftPaper();
    } else {
      await waitForAnimations(flap);
    }
    opening.classList.add("entering-scene");
    await waitForAnimations(opening, { subtree: true });
  }

  envelope.hidden = true;
  musicToggle.hidden = false;
  opening.classList.add("curtains-opening");
  const materials = await materialsReady;
  if (materials) await materials.openCurtains();
  else await waitForAnimations(hero, { subtree: true });
  opening.classList.add("names-revealing");
  await waitForAnimations(hero, { subtree: true });
  opening.classList.add("scene-settled");
  hero.inert = false;
  invitationBody.inert = false;
  page.classList.remove("opening-locked");
}

if (!location.hash || location.hash === "#inicio") {
  opening.classList.add("enhanced");
  opening.classList.toggle("motion-preview", motionPreview);
  page.classList.add("opening-locked");
  envelope.hidden = false;
  hero.inert = true;
  invitationBody.inert = true;
  if (!reducedMotion.matches || motionPreview) {
    materialsReady = weddingMaterialMotion.prepare(opening).catch(() => null);
  }
  envelope.querySelector('.open-envelope').addEventListener('click', openInvitation);
  openingTimer = window.setTimeout(openInvitation, 4000);
} else {
  musicToggle.hidden = false;
  startMusic();
}

const dateLabel = document.querySelector(".date-arch time");
const countdown = document.querySelector("#countdown");
const countdownMessage = document.querySelector("#countdown-message");
const countdownTarget = Date.parse(dateLabel.dateTime + "T00:00:00-05:00");

function refreshCountdown() {
  const remaining = countdownTarget - Date.now();
  if (remaining <= 0) {
    countdown.hidden = true;
    countdownMessage.hidden = remaining >= 86_400_000;
    countdownMessage.textContent = "¡Hoy es el gran día!";
    return;
  }
  const seconds = Math.floor(remaining / 1000);
  const values = {
    days: Math.floor(seconds / 86400),
    hours: Math.floor(seconds / 3600) % 24,
    minutes: Math.floor(seconds / 60) % 60,
    seconds: seconds % 60,
  };
  for (const [unit, value] of Object.entries(values)) {
    const number = countdown.querySelector(`[data-unit="${unit}"]`);
    const next = String(value).padStart(2, "0");
    if (number.textContent !== next) {
      const wasVisible = !countdown.hidden;
      number.textContent = next;
      if (wasVisible && (!reducedMotion.matches || motionPreview)) {
        number.animate([
          { opacity: .45, transform: "translateY(.2rem)" },
          { opacity: 1, transform: "translateY(0)" },
        ], { duration: 380, easing: "ease-out" });
      }
    }
  }
  countdown.hidden = false;
}

refreshCountdown();
window.setInterval(refreshCountdown, 1000);
window.addEventListener("focus", refreshCountdown);

for (const card of document.querySelectorAll("[data-event]")) {
  const { lugar, direccion, hora, mapa } = detallesBoda[card.dataset.event];
  const details = [lugar, direccion, hora].filter(Boolean);
  if (details.length) card.querySelector("[data-venue]").textContent = details.join(" · ");
  if (mapa) {
    const mapLink = card.querySelector("[data-map]");
    mapLink.href = mapa;
    mapLink.hidden = false;
  }
}

if (detallesBoda.tonosVestuario) {
  document.querySelector("#attire-colors").textContent = detallesBoda.tonosVestuario;
}

if ("IntersectionObserver" in window && (!reducedMotion.matches || motionPreview)) {
  const observer = new IntersectionObserver((entries) => {
    const arriving = entries.filter(entry => entry.isIntersecting)
      .sort((first, second) => first.boundingClientRect.top - second.boundingClientRect.top);
    arriving.forEach((entry, index) => {
      entry.target.style.setProperty("--reveal-delay", `${Math.min(index * 90, 360)}ms`);
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.08 });

  document.querySelectorAll(".reveal, .story-reveal, .rsvp-unfold").forEach((element) => observer.observe(element));
  document.documentElement.classList.add("observe-reveals");
}
