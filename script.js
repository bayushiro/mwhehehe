(() => {
  "use strict";

  // DOM Elements
  const pageLanding = document.getElementById("page-landing");
  const pageQuestion = document.getElementById("page-question");
  const pageHappy = document.getElementById("page-happy");

  const btnStart = document.getElementById("btn-start");
  const btnYes = document.getElementById("btn-yes");
  const btnNo = document.getElementById("btn-no");

  const questionCard = document.getElementById("question-card");
  const questionMedia = document.querySelector(".question-media");
  const questionTitle = document.getElementById("question-title");
  const choiceRow = document.getElementById("choice-row");

  const yippieAudio = document.getElementById("yippie-audio");
  const yippieCat = document.getElementById("yippie-cat");
  const floatingDecor = document.getElementById("floating-decor");
  const confettiCanvas = document.getElementById("confetti-canvas");
  const heartsBurst = document.getElementById("hearts-burst");

  // Constants
  const PAGE_TRANSITION_MS = 560;
  const DECOR_SYMBOLS = ["✿", "❀"];
  const DECOR_COLORS = ["#ff8fb3", "#ffb3c9", "#f7a8c4", "#f7c27d", "#ff9db8"];
  const CONFETTI_COLORS = [
    "#ff7aa8",
    "#ffb3c9",
    "#ffd166",
    "#ff9c8a",
    "#a0e4ff",
    "#d8b4fe",
    "#fff0f5",
  ];
  const BURST_GLYPHS = ["❤️", "💖", "💗", "♡", "✿"];
  const BURST_COLORS = ["#ff5d8f", "#ff85a9", "#f472b6", "#fb7185"];

  // State
  let isTransitioning = false;
  let noEscaped = false;
  let lastEscapeTime = 0;
  let confettiAnimId = null;
  let confettiParticles = [];

  /* =========================================================
     1. AMBIENT FLOATING DECORATIONS
     ========================================================= */
  function initFloatingDecor(count = 20) {
    for (let i = 0; i < count; i += 1) {
      const el = document.createElement("span");
      el.className = "decor-item";
      el.textContent = DECOR_SYMBOLS[i % DECOR_SYMBOLS.length];

      const size = 13 + Math.random() * 14;
      const duration = 11 + Math.random() * 10;
      const delay = -Math.random() * duration;
      const driftX = (Math.random() - 0.5) * 70;
      const spin = (Math.random() - 0.5) * 60;
      const opacity = 0.28 + Math.random() * 0.35;

      el.style.left = `${(Math.random() * 96).toFixed(2)}%`;
      el.style.fontSize = `${size.toFixed(1)}px`;
      el.style.color = DECOR_COLORS[i % DECOR_COLORS.length];
      el.style.animationDuration = `${duration.toFixed(2)}s`;
      el.style.animationDelay = `${delay.toFixed(2)}s`;
      el.style.setProperty("--drift-x", `${driftX.toFixed(1)}px`);
      el.style.setProperty("--spin", `${spin.toFixed(1)}deg`);
      el.style.setProperty("--decor-opacity", opacity.toFixed(2));

      floatingDecor.appendChild(el);
    }
  }

  /* =========================================================
     2. SMOOTH PAGE TRANSITIONS
     ========================================================= */
  function transitionToPage(fromPage, toPage, onEnter) {
    if (isTransitioning || fromPage === toPage) return;
    isTransitioning = true;

    fromPage.classList.add("page-leaving");
    fromPage.classList.remove("page-active");
    fromPage.setAttribute("aria-hidden", "true");

    toPage.classList.add("page-active");
    toPage.setAttribute("aria-hidden", "false");

    if (typeof onEnter === "function") {
      onEnter();
    }

    window.setTimeout(() => {
      fromPage.classList.remove("page-leaving");
      isTransitioning = false;
    }, PAGE_TRANSITION_MS);
  }

  /* =========================================================
     3. SOUND EFFECT (PLAYS AFTER USER INTERACTION)
     ========================================================= */
  function playYippieFallbackTone() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const notes = [659.25, 880, 1046.5, 1318.5];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.08;

        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, start);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.12, start + 0.14);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.27);
      });
    } catch (_) {
      // Ignore Web Audio errors on restricted devices
    }
  }

  function playYippieSound() {
    if (!yippieAudio) {
      playYippieFallbackTone();
      return;
    }

    yippieAudio.muted = false;
    yippieAudio.volume = 0.85;
    yippieAudio.currentTime = 0;

    const playPromise = yippieAudio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(playYippieFallbackTone);
    }
  }

  /* =========================================================
     4. PLAYFUL RUNAWAY "ENGGAK" BUTTON
     ========================================================= */
  function rectWithPadding(rect, pad) {
    return {
      left: rect.left - pad,
      top: rect.top - pad,
      right: rect.right + pad,
      bottom: rect.bottom + pad,
    };
  }

  function rectsOverlap(a, b) {
    return !(
      a.right <= b.left ||
      a.left >= b.right ||
      a.bottom <= b.top ||
      a.top >= b.bottom
    );
  }

  /** Detach "Enggak" into #page-question while keeping "Masihhhhh" anchored. */
  function ensureButtonDetached() {
    if (noEscaped) return;

    const btnRect = btnNo.getBoundingClientRect();
    const stageRect = pageQuestion.getBoundingClientRect();

    const placeholder = document.createElement("span");
    placeholder.className = "btn-no-placeholder";
    placeholder.style.width = `${btnRect.width}px`;
    placeholder.style.height = `${btnRect.height}px`;
    placeholder.setAttribute("aria-hidden", "true");
    choiceRow.replaceChild(placeholder, btnNo);

    pageQuestion.appendChild(btnNo);
    btnNo.style.left = `${btnRect.left - stageRect.left}px`;
    btnNo.style.top = `${btnRect.top - stageRect.top}px`;

    // Flush initial coordinates before enabling smooth CSS transitions
    void btnNo.offsetWidth;
    btnNo.classList.add("is-escaped");
    noEscaped = true;
  }

  function getProtectedRects(includeWholeCard = false) {
    const obstacles = [];
    if (includeWholeCard && questionCard) {
      obstacles.push(rectWithPadding(questionCard.getBoundingClientRect(), 12));
      return obstacles;
    }

    if (btnYes) obstacles.push(rectWithPadding(btnYes.getBoundingClientRect(), 26));
    if (questionMedia) obstacles.push(rectWithPadding(questionMedia.getBoundingClientRect(), 12));
    if (questionTitle) obstacles.push(rectWithPadding(questionTitle.getBoundingClientRect(), 16));
    return obstacles;
  }

  function pickSafePosition(pointerX, pointerY) {
    const stageRect = pageQuestion.getBoundingClientRect();
    const btnRect = btnNo.getBoundingClientRect();
    const btnW = btnRect.width;
    const btnH = btnRect.height;

    const isNarrow = window.innerWidth <= 480;
    const edgePadX = isNarrow ? 16 : 24;
    const edgePadY = isNarrow ? 22 : 26;
    const minX = edgePadX;
    const maxX = Math.max(minX, stageRect.width - btnW - edgePadX);
    const minY = edgePadY;
    const maxY = Math.max(minY, stageRect.height - btnH - edgePadY);

    const curX = btnRect.left - stageRect.left;
    const curY = btnRect.top - stageRect.top;
    const minJump = isNarrow ? 75 : 115;
    const hasPointer = typeof pointerX === "number" && typeof pointerY === "number";

    const isSafeWith = (obstacles) => (candX, candY) => {
      const vpRect = {
        left: stageRect.left + candX,
        top: stageRect.top + candY,
        right: stageRect.left + candX + btnW,
        bottom: stageRect.top + candY + btnH,
      };
      return !obstacles.some((obs) => rectsOverlap(vpRect, obs));
    };

    const scoreCandidate = (candX, candY) => {
      const jumpDist = Math.hypot(candX - curX, candY - curY);
      const pointerDist = hasPointer
        ? Math.hypot(stageRect.left + candX + btnW / 2 - pointerX, stageRect.top + candY + btnH / 2 - pointerY)
        : 200;
      return jumpDist + pointerDist * 1.3;
    };

    // Prefer keeping "Enggak" outside the card; fall back to element-level checks on compact viewports.
    for (const obstacles of [getProtectedRects(true), getProtectedRects(false)]) {
      const isSafe = isSafeWith(obstacles);
      const candidates = [];

      for (let i = 0; i < 70; i += 1) {
        const candX = minX + Math.random() * (maxX - minX);
        const candY = minY + Math.random() * (maxY - minY);
        const jumpDist = Math.hypot(candX - curX, candY - curY);

        if (jumpDist < minJump || !isSafe(candX, candY)) continue;
        if (
          hasPointer &&
          Math.hypot(stageRect.left + candX + btnW / 2 - pointerX, stageRect.top + candY + btnH / 2 - pointerY) < 85
        ) {
          continue;
        }
        candidates.push({ x: candX, y: candY });
      }

      if (candidates.length > 0) {
        return candidates[Math.floor(Math.random() * candidates.length)];
      }
    }

    // Deterministic grid fallback for very small screens
    const isSafeFallback = isSafeWith(getProtectedRects(false));
    let best = { x: minX, y: minY, score: -Infinity };
    const cols = 7;
    const rows = 9;

    for (let r = 0; r <= rows; r += 1) {
      for (let c = 0; c <= cols; c += 1) {
        const candX = minX + ((maxX - minX) * c) / cols;
        const candY = minY + ((maxY - minY) * r) / rows;
        if (!isSafeFallback(candX, candY)) continue;

        const score = scoreCandidate(candX, candY);
        if (score > best.score) {
          best = { x: candX, y: candY, score };
        }
      }
    }

    return { x: best.x, y: best.y };
  }

  function escapeNoButton(pointerX, pointerY, force = false) {
    if (!pageQuestion.classList.contains("page-active")) return;

    const now = performance.now();
    // Deduplicate pointerdown + touchstart + mouseenter on the same tap
    const minCooldown = force ? 75 : 130;
    if (now - lastEscapeTime < minCooldown) return;
    lastEscapeTime = now;

    ensureButtonDetached();

    const pos = pickSafePosition(pointerX, pointerY);
    const tilt = (Math.random() - 0.5) * 10;
    btnNo.style.left = `${pos.x.toFixed(1)}px`;
    btnNo.style.top = `${pos.y.toFixed(1)}px`;
    btnNo.style.transform = `rotate(${tilt.toFixed(1)}deg)`;
  }

  /* =========================================================
     5. CONFETTI & SCATTERING HEARTS (PAGE 3)
     ========================================================= */
  function resizeConfettiCanvas() {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
  }

  function renderConfetti() {
    const ctx = confettiCanvas.getContext("2d");
    const w = confettiCanvas.width;
    const h = confettiCanvas.height;

    ctx.clearRect(0, 0, w, h);
    confettiParticles = confettiParticles.filter((p) => p.alpha > 0.02 && p.y < h + 40);

    for (const p of confettiParticles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.24;
      p.vx *= 0.99;
      p.rotation += p.vRot;
      if (p.y > h * 0.72) {
        p.alpha -= 0.022;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;

      if (p.shape === "rect") {
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (confettiParticles.length > 0) {
      confettiAnimId = window.requestAnimationFrame(renderConfetti);
    } else {
      ctx.clearRect(0, 0, w, h);
      confettiAnimId = null;
    }
  }

  function launchConfetti(count = 120) {
    const w = confettiCanvas.width;
    const h = confettiCanvas.height;

    for (let i = 0; i < count; i += 1) {
      const fromLeft = i % 2 === 0;
      const originX = fromLeft ? w * (0.12 + Math.random() * 0.28) : w * (0.6 + Math.random() * 0.28);
      const originY = h * (0.35 + Math.random() * 0.25);

      confettiParticles.push({
        x: originX,
        y: originY,
        vx: (Math.random() - 0.5) * 11 + (fromLeft ? 2.5 : -2.5),
        vy: -6 - Math.random() * 9,
        size: 6 + Math.random() * 6,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.22,
        shape: Math.random() > 0.35 ? "rect" : "circle",
        alpha: 1,
      });
    }

    if (!confettiAnimId) {
      renderConfetti();
    }
  }

  function spawnHeartBurst(count = 22) {
    for (let i = 0; i < count; i += 1) {
      const heart = document.createElement("span");
      heart.className = "burst-heart";
      heart.textContent = BURST_GLYPHS[i % BURST_GLYPHS.length];

      const dur = 1.8 + Math.random() * 1.4;
      heart.style.left = `${(15 + Math.random() * 70).toFixed(1)}%`;
      heart.style.top = `${(35 + Math.random() * 35).toFixed(1)}%`;
      heart.style.setProperty("--tx", `${((Math.random() - 0.5) * 260).toFixed(0)}px`);
      heart.style.setProperty("--ty", `${(-110 - Math.random() * 220).toFixed(0)}px`);
      heart.style.setProperty("--rot", `${((Math.random() - 0.5) * 70).toFixed(0)}deg`);
      heart.style.setProperty("--size", `${(16 + Math.random() * 16).toFixed(0)}px`);
      heart.style.setProperty("--dur", `${dur.toFixed(2)}s`);
      heart.style.setProperty("--color", BURST_COLORS[i % BURST_COLORS.length]);

      heartsBurst.appendChild(heart);
      window.setTimeout(() => heart.remove(), dur * 1000 + 100);
    }
  }

  /* =========================================================
     6. EVENT LISTENERS & INIT
     ========================================================= */
  btnStart.addEventListener("click", () => {
    transitionToPage(pageLanding, pageQuestion);
  });

  btnYes.addEventListener("click", () => {
    if (!pageQuestion.classList.contains("page-active")) return;

    playYippieSound();
    transitionToPage(pageQuestion, pageHappy, () => {
      launchConfetti(140);
      spawnHeartBurst(26);
    });
  });

  if (yippieCat) {
    yippieCat.addEventListener("click", () => {
      if (!pageHappy.classList.contains("page-active")) return;
      playYippieSound();
      launchConfetti(65);
      spawnHeartBurst(14);
    });
  }

  // Runaway triggers (mouse proximity, hover, touch, focus, click)
  pageQuestion.addEventListener("mousemove", (e) => {
    if (!pageQuestion.classList.contains("page-active")) return;
    const rect = btnNo.getBoundingClientRect();
    const proximity = 58;
    const isNear =
      e.clientX >= rect.left - proximity &&
      e.clientX <= rect.right + proximity &&
      e.clientY >= rect.top - proximity &&
      e.clientY <= rect.bottom + proximity;

    if (isNear) {
      escapeNoButton(e.clientX, e.clientY);
    }
  });

  btnNo.addEventListener("mouseenter", (e) => {
    escapeNoButton(e.clientX, e.clientY, true);
  });

  btnNo.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    escapeNoButton(e.clientX, e.clientY, true);
  });

  btnNo.addEventListener(
    "touchstart",
    (e) => {
      e.preventDefault();
      const touch = e.touches && e.touches[0];
      escapeNoButton(touch ? touch.clientX : undefined, touch ? touch.clientY : undefined, true);
    },
    { passive: false }
  );

  btnNo.addEventListener("focus", () => {
    btnNo.blur();
    escapeNoButton(undefined, undefined, true);
  });

  btnNo.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    escapeNoButton(e.clientX, e.clientY, true);
  });

  window.addEventListener("resize", () => {
    resizeConfettiCanvas();
    if (noEscaped && pageQuestion.classList.contains("page-active")) {
      const pos = pickSafePosition();
      btnNo.style.left = `${pos.x.toFixed(1)}px`;
      btnNo.style.top = `${pos.y.toFixed(1)}px`;
    }
  });

  initFloatingDecor();
  resizeConfettiCanvas();
})();
