/* =========================================================
   Nha Trang — GSAP + ScrollTrigger + SplitText + Lenis
   ========================================================= */
(function () {
  const T = window.__t || ((s) => s);   // js/i18n.js: Vietnamese / English
  const loader = document.querySelector(".loader");

  // Fallback: if the CDN scripts failed, just show the page.
  if (!window.gsap || !window.ScrollTrigger) {
    loader && loader.remove();
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  const hasSplit = !!window.SplitText;
  if (hasSplit) gsap.registerPlugin(SplitText);

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  /* ---------- Smooth scroll (Lenis) ---------- */
  let lenis = null;
  if (window.Lenis && !reduceMotion) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* ---------- 3D explore mode (js/bg3d.js): pause page scrolling while it is open ---------- */
  window.addEventListener("explore:open", () => { if (lenis) lenis.stop(); });
  window.addEventListener("explore:close", () => {
    if (lenis) { lenis.start(); lenis.scrollTo(window.scrollY, { immediate: true }); }
    ScrollTrigger.update();
  });

  /* ---------- Nav: anchors, mobile menu, solid state ---------- */
  const nav = document.querySelector(".nav");
  const toggle = document.querySelector(".nav-toggle");
  toggle.addEventListener("click", () => {
    nav.classList.toggle("menu-open");
    if (lenis) nav.classList.contains("menu-open") ? lenis.stop() : lenis.start();
  });

  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const target = document.querySelector(a.getAttribute("href"));
      if (!target) return;
      e.preventDefault();
      nav.classList.remove("menu-open");
      if (lenis) { lenis.start(); lenis.scrollTo(target, { duration: 1.6 }); }
      else target.scrollIntoView({ behavior: "smooth" });
    });
  });

  ScrollTrigger.create({
    trigger: ".hero",
    start: "bottom top+=80",
    onEnter: () => nav.classList.add("is-solid"),
    onLeaveBack: () => nav.classList.remove("is-solid"),
  });

  /* ---------- Scroll progress bar ---------- */
  gsap.to(".progress", {
    scaleX: 1,
    ease: "none",
    scrollTrigger: { start: 0, end: "max", scrub: 0.3 },
  });

  /* ---------- Hero video: hide if the file is missing ---------- */
  const heroVideoWrap = document.querySelector(".hero-video");
  const heroVideo = heroVideoWrap && heroVideoWrap.querySelector("video");
  if (heroVideo) {
    const markMissing = () => heroVideoWrap.classList.add("is-missing");
    heroVideo.addEventListener("error", markMissing);
    if (heroVideo.error) markMissing();
    if (reduceMotion) heroVideo.pause();
  }

  /* ---------- Preloader: dawn over Nha Trang Bay + hero intro ----------
     The sun rises with the real loading progress of the 3D background
     (js/bg3d.js reports it through window.__bg3dProgress). */
  // Coming back from the VI / EN switch (js/i18n.js): skip the intro and return to the same spot.
  let langReturn = null;
  try { langReturn = sessionStorage.getItem("nt-lang-switch"); sessionStorage.removeItem("nt-lang-switch"); } catch (e) { /* storage blocked */ }
  if (langReturn !== null) {
    loader.remove();
    gsap.set(".loader-title span", { clearProps: "all" });
    const y = +langReturn || 0;
    const go = () => { ScrollTrigger.refresh(); lenis ? lenis.scrollTo(y, { immediate: true }) : window.scrollTo(0, y); };
    document.readyState === "complete" ? requestAnimationFrame(go) : window.addEventListener("load", () => requestAnimationFrame(go), { once: true });
  } else {
  document.body.classList.add("is-loading");
  // Bring the SVG dawn back if the 3D loader never starts (Three.js CDN slow or blocked, no WebGL).
  const useSvgLoader = () => loader.classList.remove("use-3d");
  if (reduceMotion) useSvgLoader();
  setTimeout(() => { if (!window.__loader3d || window.__loader3d === "failed") useSvgLoader(); }, 3500);
  const countEl = loader.querySelector(".loader-count");
  const stepEl = loader.querySelector(".loader-step");
  const scene = loader.querySelector(".loader-scene");
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag, attrs) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };

  const starsG = scene.querySelector(".ld-stars");
  for (let i = 0; i < 80; i++) {
    const c = svgEl("circle", { cx: Math.random() * 1600, cy: Math.random() * 440, r: (0.4 + Math.random() * 1.4).toFixed(2) });
    c.style.animationDelay = -Math.random() * 2.4 + "s";
    starsG.appendChild(c);
  }
  const wavesG = scene.querySelector(".ld-waves");
  [[628, 6, 160, 1.4, 0.35, 8], [670, 9, 220, 1.8, 0.28, 11], [735, 13, 300, 2.2, 0.2, 15], [820, 18, 380, 2.8, 0.14, 20]].forEach(([y, amp, wl, sw, op, dur]) => {
    let d = `M${-wl} ${y}`;
    for (let x = -wl; x < 1600 + wl; x += wl) d += ` q${wl / 4} ${-amp} ${wl / 2} 0 t${wl / 2} 0`;
    const p = svgEl("path", { d });
    p.style.strokeWidth = sw; p.style.opacity = op; p.style.animationDuration = dur + "s";
    p.style.setProperty("--wl", `${-wl}px`);
    wavesG.appendChild(p);
  });
  const glintG = scene.querySelector(".ld-glint");   // broken sun path on the water
  for (let i = 0; i < 26; i++) {
    const y = 606 + Math.pow(i / 25, 1.6) * 280, w = 30 + (y - 600) * 0.55 * (0.4 + Math.random() * 0.8);
    const e = svgEl("rect", { x: 880 - w / 2 + (Math.random() - 0.5) * (y - 600) * 0.3, y, width: w, height: 1.5 + (y - 600) / 60, rx: 2, fill: "#ffd9a0" });
    e.style.animation = `ld-twinkle ${1 + Math.random() * 1.5}s ease-in-out ${-Math.random() * 2}s infinite alternate`;
    glintG.appendChild(e);
  }
  const seaWarm = scene.querySelector(".ld-seawarm");
  const sunG = scene.querySelector(".ld-sun"), dawn = scene.querySelector(".ld-dawn"), glint = scene.querySelector(".ld-glint");
  const horizon = scene.querySelector(".ld-horizon"), birds = scene.querySelector(".ld-birds"), boat = scene.querySelector(".ld-boat");
  const STEPS = [[0.12, "Waiting for sunrise…"], [0.42, "Shaping the coastline"], [0.5, "Paving Trần Phú"], [0.58, "Building the city"],
    [0.68, "Raising Po Nagar & Long Sơn"], [0.8, "Planting the forests"], [0.97, "Launching the boats"], [1.01, "Good morning, Nha Trang"]];
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function paint(p, time) {
    window.__loaderShown = p; // js/loader3d.js follows the same sunrise
    loader.style.setProperty("--p", p.toFixed(4)); // tower progress line
    sunG.setAttribute("transform", `translate(0 ${90 - 245 * p})`);
    dawn.setAttribute("opacity", Math.pow(p, 0.8).toFixed(3));
    starsG.setAttribute("opacity", Math.max(0, 1 - p * 1.25).toFixed(3));
    glint.setAttribute("opacity", (sm(0.15, 1, p) * 0.9).toFixed(3));
    seaWarm.setAttribute("opacity", sm(0.2, 1, p).toFixed(3));
    horizon.setAttribute("x2", (1600 * p).toFixed(1));
    birds.setAttribute("opacity", sm(0.45, 0.85, p).toFixed(3));
    birds.setAttribute("transform", `translate(${((time - t0) * 0.03) % 1400 - 200} ${-40 * p})`);
    boat.setAttribute("transform", `translate(${520 + Math.sin(time / 2600) * 40} 668)`);
    countEl.textContent = Math.round(p * 100);
    stepEl.textContent = T(STEPS.find(([t]) => p < t)[1]);
  }

  let titleChars = document.querySelectorAll(".hero-title");
  const intro = gsap.timeline({ paused: true });

  function buildIntro() {
    if (hasSplit) {
      const split = SplitText.create(".hero-title", { type: "chars", charsClass: "char" });
      titleChars = split.chars;
    }
    intro
      .fromTo(".loader-title span", { yPercent: 105, y: 0, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.9, ease: "power4.out", stagger: 0.05 })
      .to(".loader-tag", { opacity: 0.9, duration: 0.8 }, "-=0.5")
      .fromTo(".loader-orn", { opacity: 0, scaleX: 0.4 }, { opacity: 0.9, scaleX: 1, duration: 0.9, ease: "power3.out", stagger: 0.12 }, "<")
      .to(".loader-progress", { opacity: 0, y: 20, duration: 0.5 }, "<")
      .to(".loader-ui", { scale: 1.04, duration: 0.9, ease: "sine.inOut" }, "<");
    if (window.__loader3d === "ready" && loader.classList.contains("use-3d")) {
      // 3D loader: the camera swoops over the sea (js/loader3d.js), then the loader dissolves into the page
      intro
        .add(() => window.dispatchEvent(new Event("loader:leave")), "+=0.1")
        .to(".loader-ui, .loader-progress, .loader-corners", { opacity: 0, y: -20, duration: 0.6, ease: "power2.in" }, "<+0.3")
        .to(loader, { opacity: 0, scale: 1.06, duration: 1.1, ease: "power2.inOut" }, "<+0.7")
        .set(".loader-edge", { display: "none" }, 0);
    } else {
      intro.to(loader, { yPercent: -100, y: -130, duration: 1.2, ease: "power4.inOut" }, "+=0.15");
    }
    intro
      .from(".hero-video", { opacity: 0, scale: 1.08, duration: 1.8, ease: "power3.out" }, "-=0.6")
      .from(titleChars, {
        yPercent: 120, rotate: 12, opacity: 0, duration: 1.1, ease: "back.out(1.6)", stagger: 0.06,
      }, "-=1.0")
      .from([".hero-kicker", ".hero-sub", ".hero-content .btn", ".scroll-hint"], {
        y: 30, opacity: 0, duration: 0.8, stagger: 0.12, ease: "power2.out",
      }, "-=0.6")
      .add(() => {
        document.body.classList.remove("is-loading");
        loader.remove();
      });
    if (reduceMotion) intro.timeScale(3);
  }

  const t0 = performance.now();
  const MIN_MS = reduceMotion ? 300 : 2400, MAX_WAIT = 12000;
  let shown = 0, fontsReady = false, finished = false;
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => (fontsReady = true));
  function loaderTick() {
    if (finished) return;
    const now = performance.now(), elapsed = now - t0;
    const real = elapsed > MAX_WAIT ? 1 : window.__bg3dProgress ?? 0;     // bg3d reports 1 even if WebGL is missing
    let goal = Math.min(real, elapsed / MIN_MS);                           // never rush the sunrise
    // Give the 3D island (js/loader3d.js) a few seconds to appear before the loader leaves.
    if (window.__loader3d === "loading" && elapsed < 7000) goal = Math.min(goal, 0.92);
    shown += (goal - shown) * 0.1;
    if (goal - shown < 0.003) shown = goal;
    paint(shown, now);
    if (shown >= 1 && fontsReady) {
      finished = true;
      gsap.ticker.remove(loaderTick);
      buildIntro();
      intro.play();
    }
  }
  paint(0, t0);
  gsap.ticker.add(loaderTick);
  } // end of preloader

  /* ---------- Hero parallax ---------- */
  const heroST = { trigger: ".hero", start: "top top", end: "bottom top", scrub: true };
  gsap.to(".hero-video", { opacity: 0, ease: "none", scrollTrigger: heroST }); // reveal the 3D world
  gsap.to(".hero-shade", { opacity: 0, ease: "none", scrollTrigger: heroST });
  gsap.to(".hero-content", { yPercent: -40, opacity: 0, ease: "none", scrollTrigger: heroST });

  /* ---------- Headings: masked line reveal ---------- */
  document.querySelectorAll(".split-heading").forEach((h) => {
    let targets = h;
    if (hasSplit) {
      const split = SplitText.create(h, { type: "lines", mask: "lines", linesClass: "line" });
      targets = split.lines;
    }
    gsap.from(targets, {
      yPercent: 110, opacity: hasSplit ? 1 : 0, duration: 1, ease: "power4.out", stagger: 0.1,
      scrollTrigger: { trigger: h, start: "top 85%" },
    });
  });

  /* ---------- Generic reveal ---------- */
  gsap.utils.toArray("[data-reveal]").forEach((el) => {
    gsap.from(el, {
      y: 50, opacity: 0, duration: 1, ease: "power3.out",
      scrollTrigger: { trigger: el, start: "top 88%" },
    });
  });

  /* ---------- Text that lights up word by word as you scroll ---------- */
  gsap.utils.toArray(".about-text p, .interlude-text").forEach((p) => {
    let words = [];
    if (hasSplit) words = SplitText.create(p, { type: "words", wordsClass: "word" }).words;
    if (!words.length || reduceMotion) return;
    const dim = p.classList.contains("interlude-text") ? 0.22 : 0.16;
    gsap.fromTo(words, { opacity: dim }, {
      opacity: 1, ease: "none", stagger: 0.1,
      scrollTrigger: { trigger: p, start: "top 82%", end: "bottom 48%", scrub: 0.6 },
    });
  });

  /* ---------- Counters ---------- */
  document.querySelectorAll("[data-count]").forEach((el) => {
    const end = +el.dataset.count;
    const obj = { v: 0 };
    gsap.to(obj, {
      v: end, duration: 2, ease: "power2.out",
      scrollTrigger: { trigger: el, start: "top 90%" },
      onUpdate: () => (el.textContent = Math.round(obj.v).toLocaleString(window.__lang === "vi" ? "vi" : "en")),
    });
  });
  gsap.from(".stat", {
    y: 40, opacity: 0, stagger: 0.12, duration: 0.9, ease: "power3.out",
    scrollTrigger: { trigger: ".stats", start: "top 85%" },
  });

  /* ---------- Timeline ---------- */
  gsap.to(".timeline-progress", {
    scaleY: 1, ease: "none",
    scrollTrigger: { trigger: ".timeline", start: "top 60%", end: "bottom 60%", scrub: true },
  });
  document.querySelectorAll(".t-item").forEach((item, i) => {
    ScrollTrigger.create({
      trigger: item, start: "top 62%",
      onEnter: () => item.classList.add("is-active"),
      onLeaveBack: () => item.classList.remove("is-active"),
    });
    gsap.from(item, {
      x: (i % 2 === 0 ? 60 : -60), duration: 1, ease: "power3.out",
      scrollTrigger: { trigger: item, start: "top 85%" },
    });
  });

  /* ---------- Places: pinned horizontal scroll ---------- */
  const mm = gsap.matchMedia();
  mm.add("(min-width: 900px)", () => {
    const track = document.querySelector(".places-track");
    const places = document.querySelector(".places");
    const dist = () => track.scrollWidth - places.clientWidth;
    const tween = gsap.to(track, {
      x: () => -dist(),
      ease: "none",
      scrollTrigger: {
        trigger: ".places",
        start: "top top",
        end: () => "+=" + dist(),
        pin: true,
        scrub: 1,
        invalidateOnRefresh: true,
      },
    });
    gsap.utils.toArray(".place").forEach((card) => {
      const img = card.querySelector("img");
      if (img) {
        gsap.fromTo(img, { xPercent: -8 }, {
          xPercent: 8, ease: "none",
          scrollTrigger: { trigger: card, containerAnimation: tween, start: "left right", end: "right left", scrub: true },
        });
      }
      gsap.from(card.querySelector(".place-body"), {
        y: 40, opacity: 0, duration: 0.8, ease: "power2.out",
        scrollTrigger: { trigger: card, containerAnimation: tween, start: "left 85%" },
      });
    });
  });

  /* ---------- Cuisine: stacking cards ---------- */
  const dishes = gsap.utils.toArray(".dish");
  dishes.forEach((card, i) => {
    const next = dishes[i + 1];
    if (!next) return;
    // Explicit start value: tweening from "none" made GSAP start at brightness(0) (cards went black).
    gsap.fromTo(card, { scale: 1, filter: "brightness(1)" }, {
      scale: 0.92, filter: "brightness(0.88)", ease: "none",
      scrollTrigger: { trigger: next, start: "top bottom", end: "top 20%", scrub: true },
    });
  });

  /* ---------- Image parallax: About + Cuisine ---------- */
  if (!reduceMotion) {
    // The image is scaled up so it can drift inside its frame without showing edges.
    const drift = (img, trigger, amount) => {
      gsap.set(img, { scale: 1.2 });
      gsap.fromTo(img, { yPercent: -amount }, {
        yPercent: amount, ease: "none",
        scrollTrigger: { trigger, start: "top bottom", end: "bottom top", scrub: true },
      });
    };
    const aboutImg = document.querySelector(".about-media > img");
    if (aboutImg) drift(aboutImg, ".about-media", 8);

    gsap.utils.toArray(".dish").forEach((card) => {
      const media = card.querySelector(".dish-media");
      const img = media && media.querySelector("img");
      if (!img) return;
      drift(img, card, 7);
      // Reveal: the photo opens from left to right as the card arrives.
      gsap.fromTo(media,
        { clipPath: "inset(0% 100% 0% 0% round 18px)" },
        { clipPath: "inset(0% 0% 0% 0% round 18px)", duration: 1.3, ease: "power4.inOut",
          scrollTrigger: { trigger: card, start: "top 75%" } });
    });
  }

  /* ---------- Image hover zoom (colour + light sweep are in CSS) ---------- */
  if (finePointer && !reduceMotion) {
    [[".about-media", ".about-media"], [".place", ".place-media"], [".dish", ".dish-media"], [".g-item", ".g-item"]]
      .forEach(([hoverSel, frameSel]) => {
        document.querySelectorAll(hoverSel).forEach((box) => {
          const frame = box.matches(frameSel) ? box : box.querySelector(frameSel);
          const img = frame && frame.querySelector(":scope > img");
          if (!img) return;
          let base = null; // the scale the image has without hover (parallax / reveal may set it)
          box.addEventListener("mouseenter", () => {
            // Gallery images settle at 1 after their reveal; read the others once.
            if (base === null) base = hoverSel === ".g-item" ? 1 : gsap.getProperty(img, "scale");
            gsap.to(img, { scale: base * 1.08, duration: 0.9, ease: "power3.out", overwrite: "auto" });
          });
          box.addEventListener("mouseleave", () => {
            if (base !== null) gsap.to(img, { scale: base, duration: 0.9, ease: "power3.out", overwrite: "auto" });
          });
        });
      });
  }

  /* ---------- Gallery: clip-path reveal ---------- */
  gsap.set(".g-item", { clipPath: "inset(100% 0% 0% 0%)" });
  ScrollTrigger.batch(".g-item", {
    start: "top 88%",
    once: true,
    onEnter: (batch) => {
      gsap.fromTo(batch,
        { clipPath: "inset(100% 0% 0% 0%)" },
        { clipPath: "inset(0% 0% 0% 0%)", duration: 1.2, ease: "power4.out", stagger: 0.12 });
      batch.forEach((el) => {
        const img = el.querySelector("img");
        if (img) gsap.fromTo(img, { scale: 1.35 }, { scale: 1, duration: 1.6, ease: "power3.out" });
      });
    },
  });

  /* ---------- Poster: 3D tilt ---------- */
  const poster = document.querySelector(".poster-frame");
  if (poster && finePointer) {
    const rx = gsap.quickTo(poster, "rotationX", { duration: 0.6, ease: "power3" });
    const ry = gsap.quickTo(poster, "rotationY", { duration: 0.6, ease: "power3" });
    poster.addEventListener("mousemove", (e) => {
      const r = poster.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      ry((px - 0.5) * 20);
      rx((0.5 - py) * 20);
      poster.style.setProperty("--mx", px * 100 + "%");
      poster.style.setProperty("--my", py * 100 + "%");
    });
    poster.addEventListener("mouseleave", () => { rx(0); ry(0); });
  }
  gsap.from(".poster-frame", {
    y: 100, rotation: -6, opacity: 0, duration: 1.3, ease: "power3.out",
    scrollTrigger: { trigger: ".poster", start: "top 70%" },
  });

  /* ---------- Lightbox: click a photo to view it full screen ---------- */
  // Each group is one section; prev / next only move inside that group.
  const lb = document.querySelector(".lightbox");
  if (lb) {
    const lbImg = lb.querySelector(".lb-img");
    const lbTitle = lb.querySelector(".lb-title");
    const lbCount = lb.querySelector(".lb-count");
    const lbPrev = lb.querySelector(".lb-prev");
    const lbNext = lb.querySelector(".lb-next");
    const lbClose = lb.querySelector(".lb-close");
    const groups = [
      [".about-media", (f) => f.querySelector("img").alt],
      [".place-media", (f) => f.closest(".place").querySelector("h3").textContent],
      [".dish-media", (f) => f.closest(".dish").querySelector("h3").textContent],
      [".g-item", (f) => f.querySelector("figcaption").textContent],
      [".poster-frame", (f) => f.querySelector("img").alt],
    ].map(([sel, caption]) =>
      Array.from(document.querySelectorAll(sel))
        .filter((f) => f.querySelector("img"))
        .map((f) => ({ frame: f, caption: caption(f) })));

    let list = [], index = 0, lastFocus = null, isOpen = false;

    const fill = () => {
      const item = list[index];
      const img = item.frame.querySelector("img");
      lbImg.src = img.currentSrc || img.src;
      lbImg.alt = img.alt;
      lbTitle.textContent = item.caption;
      lbCount.textContent = list.length > 1 ? `${index + 1} / ${list.length}` : "";
    };

    const open = (group, i) => {
      list = group; index = i; isOpen = true;
      lastFocus = document.activeElement;
      lb.classList.toggle("is-single", list.length < 2);
      fill();
      lb.hidden = false;
      document.documentElement.classList.add("lb-open");
      if (lenis) lenis.stop();
      gsap.fromTo(lb, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power2.out" });
      gsap.fromTo(".lb-figure", { scale: 0.86, y: 30, opacity: 0 },
        { scale: 1, y: 0, opacity: 1, duration: 0.6, ease: "power3.out" });
      lbClose.focus({ preventScroll: true });
    };

    const close = () => {
      if (!isOpen) return;
      isOpen = false;
      gsap.to(".lb-figure", { scale: 0.92, opacity: 0, duration: 0.3, ease: "power2.in" });
      gsap.to(lb, {
        opacity: 0, duration: 0.35, delay: 0.05, ease: "power2.in",
        onComplete: () => {
          lb.hidden = true;
          document.documentElement.classList.remove("lb-open");
          if (lenis) lenis.start();
          if (lastFocus) lastFocus.focus({ preventScroll: true });
        },
      });
    };

    const go = (dir) => {
      if (!isOpen || list.length < 2) return;
      const fig = lb.querySelector(".lb-figure");
      gsap.killTweensOf(fig);
      gsap.to(fig, {
        x: -60 * dir, opacity: 0, duration: 0.22, ease: "power2.in",
        onComplete: () => {
          index = (index + dir + list.length) % list.length;
          fill();
          gsap.fromTo(fig, { x: 60 * dir, opacity: 0, scale: 1, y: 0 },
            { x: 0, opacity: 1, duration: 0.45, ease: "power3.out" });
        },
      });
    };

    groups.forEach((group) => group.forEach((item, i) => {
      const f = item.frame;
      f.classList.add("lb-zoomable");
      f.setAttribute("tabindex", "0");
      f.setAttribute("role", "button");
      f.setAttribute("aria-label", T("View larger: ") + item.caption);
      f.addEventListener("click", () => open(group, i));
      f.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(group, i); }
      });
    }));

    lbPrev.addEventListener("click", () => go(-1));
    lbNext.addEventListener("click", () => go(1));
    lbClose.addEventListener("click", close);
    // Click on the dark backdrop (not on the photo or buttons) closes.
    lb.addEventListener("click", (e) => {
      if (e.target === lb || e.target.classList.contains("lb-figure")) close();
    });
    document.addEventListener("keydown", (e) => {
      if (!isOpen) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "Tab") {
        // keep focus inside the viewer
        const btns = [lbClose, lbPrev, lbNext].filter((b) => b.offsetParent !== null);
        const at = btns.indexOf(document.activeElement);
        e.preventDefault();
        btns[(at + (e.shiftKey ? -1 : 1) + btns.length) % btns.length].focus();
      }
    });
    // Swipe on touch screens
    let sx = 0, sy = 0;
    lb.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    lb.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
      else if (dy > 90 && Math.abs(dy) > Math.abs(dx)) close();
    });
  }

  /* ---------- Presentation: HTML slide deck ---------- */
  const deck = document.querySelector(".deck");
  if (deck) {
    const slides = gsap.utils.toArray(".slide", deck);
    const bar = deck.querySelector(".deck-progress span");
    const count = deck.querySelector(".deck-count");
    const prevBtn = deck.querySelector(".deck-prev");
    const nextBtn = deck.querySelector(".deck-next");
    const fsBtn = deck.querySelector(".deck-fs");
    const fsText = deck.querySelector(".deck-fs-text");
    let cur = 0;

    const animIn = (slide) => {
      gsap.fromTo(slide.querySelectorAll(".s-anim"), { y: 24, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.7, ease: "power3.out", stagger: 0.07, delay: 0.2, overwrite: true });
      const bg = slide.querySelector(".s-bg");
      if (bg) gsap.fromTo(bg, { scale: 1.12 }, { scale: 1, duration: 2.6, ease: "power2.out", overwrite: true });
    };

    const update = () => {
      count.textContent = `${cur + 1} / ${slides.length}`;
      gsap.to(bar, { scaleX: (cur + 1) / slides.length, duration: 0.6, ease: "power3.out" });
      prevBtn.disabled = cur === 0;
      nextBtn.disabled = cur === slides.length - 1;
      slides.forEach((s, i) => {
        s.classList.toggle("is-active", i === cur);
        s.setAttribute("aria-hidden", i === cur ? "false" : "true");
      });
    };

    const show = (n) => {
      if (n < 0 || n >= slides.length || n === cur) return;
      const dir = n > cur ? 1 : -1;
      const from = slides[cur], to = slides[n];
      cur = n;
      slides.forEach((s) => { if (s !== from && s !== to) { gsap.killTweensOf(s); gsap.set(s, { autoAlpha: 0, xPercent: 0 }); } });
      gsap.killTweensOf([from, to]);
      gsap.to(from, { autoAlpha: 0, xPercent: -5 * dir, duration: 0.4, ease: "power2.in" });
      gsap.fromTo(to, { autoAlpha: 0, xPercent: 5 * dir },
        { autoAlpha: 1, xPercent: 0, duration: 0.6, delay: 0.2, ease: "power3.out" });
      animIn(to);
      update();
    };

    gsap.set(slides, { autoAlpha: 0 });
    gsap.set(slides[0], { autoAlpha: 1 });
    gsap.set(bar, { scaleX: 0, transformOrigin: "left center" });
    gsap.set(slides[0].querySelectorAll(".s-anim"), { autoAlpha: 0 });
    update();
    ScrollTrigger.create({ trigger: deck, start: "top 70%", once: true, onEnter: () => animIn(slides[0]) });

    prevBtn.addEventListener("click", () => show(cur - 1));
    nextBtn.addEventListener("click", () => show(cur + 1));

    // Full screen: the real Fullscreen API, or a fixed overlay where it is missing (iPhone).
    const isFs = () => document.fullscreenElement === deck || document.webkitFullscreenElement === deck
      || deck.classList.contains("is-fs");
    const syncFs = () => {
      const on = isFs();
      fsText.textContent = T(on ? "Exit" : "Full screen");
      fsBtn.setAttribute("aria-label", T(on ? "Exit full screen" : "Full screen"));
      if (lenis) on ? lenis.stop() : lenis.start();
      if (on) deck.focus({ preventScroll: true });
    };
    const setFake = (on) => {
      if (on) gsap.set(deck, { clearProps: "transform" });
      deck.classList.toggle("is-fs", on);
      document.documentElement.classList.toggle("lb-open", on);
      syncFs();
    };
    fsBtn.addEventListener("click", () => {
      if (document.fullscreenElement === deck) document.exitFullscreen();
      else if (document.webkitFullscreenElement === deck) document.webkitExitFullscreen();
      else if (deck.classList.contains("is-fs")) setFake(false);
      else if (deck.requestFullscreen) deck.requestFullscreen().catch(() => setFake(true));
      else if (deck.webkitRequestFullscreen) deck.webkitRequestFullscreen();
      else setFake(true);
    });
    document.addEventListener("fullscreenchange", syncFs);
    document.addEventListener("webkitfullscreenchange", syncFs);

    // Keys work while the deck has focus (click it or Tab to it) and in full screen.
    document.addEventListener("keydown", (e) => {
      if (!isFs() && !deck.contains(document.activeElement)) return;
      const k = e.key;
      if (k === "ArrowRight" || k === "PageDown" || (k === " " && e.target === deck)) { e.preventDefault(); show(cur + 1); }
      else if (k === "ArrowLeft" || k === "PageUp") { e.preventDefault(); show(cur - 1); }
      else if (k === "Home") { e.preventDefault(); show(0); }
      else if (k === "End") { e.preventDefault(); show(slides.length - 1); }
      else if (k === "Escape" && deck.classList.contains("is-fs")) setFake(false);
    });

    // Swipe
    const stage = deck.querySelector(".deck-stage");
    let tx = 0, ty = 0;
    stage.addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
    stage.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - tx;
      const dy = e.changedTouches[0].clientY - ty;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) show(dx < 0 ? cur + 1 : cur - 1);
    });
  }

  /* ---------- Magnetic buttons ---------- */
  if (finePointer) {
    document.querySelectorAll("[data-magnetic]").forEach((btn) => {
      const mx = gsap.quickTo(btn, "x", { duration: 0.5, ease: "elastic.out(1, 0.4)" });
      const my = gsap.quickTo(btn, "y", { duration: 0.5, ease: "elastic.out(1, 0.4)" });
      btn.addEventListener("mousemove", (e) => {
        const r = btn.getBoundingClientRect();
        mx((e.clientX - r.left - r.width / 2) * 0.35);
        my((e.clientY - r.top - r.height / 2) * 0.35);
      });
      btn.addEventListener("mouseleave", () => { mx(0); my(0); });
    });
  }

  /* ---------- Active nav link (created last so pin spacing is known) ---------- */
  document.querySelectorAll(".nav-links a").forEach((link) => {
    const section = document.querySelector(link.getAttribute("href"));
    if (!section) return;
    ScrollTrigger.create({
      trigger: section,
      start: "top center",
      end: "bottom center",
      onToggle: (self) => link.classList.toggle("is-active", self.isActive),
    });
  });

  /* ---------- Refresh after images load ---------- */
  window.addEventListener("load", () => ScrollTrigger.refresh());
})();
