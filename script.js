(() => {
  const cfg = window.INVITE_CONFIG || {};
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (id) => document.getElementById(id);

  /* ---------- Torn paper edges (seeded → identical every visit) ---------- */
  const seeded = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  function tornPath(w, h, base, amp, seed, minStep, maxStep) {
    const r = seeded(seed);
    let x = 0, y = base, d = `M0,${h} L0,${base}`;
    while (x < w) {
      y = Math.max(base - amp, Math.min(base + amp, y + (r() - 0.5) * amp * 1.1));
      x += minStep + r() * (maxStep - minStep);
      d += ` L${Math.min(x, w).toFixed(0)},${y.toFixed(1)}`;
    }
    return d + ` L${w},${h} Z`;
  }
  let seed = 11;
  document.querySelectorAll(".torn").forEach((svg) => {
    const [, , w, h] = svg.getAttribute("viewBox").split(" ").map(Number);
    const edge = svg.classList.contains("torn--edge");
    svg.querySelector("path").setAttribute("d", edge
      ? tornPath(w, h, h * 0.45, h * 0.32, (seed += 37), 4, 14)
      : tornPath(w, h, h * 0.5, h * 0.34, (seed += 37), 6, 26));
  });

  /* ---------- Falling flowers + glitter stars ---------- */
  const drift = $("drift");
  if (drift && !reduceMotion) {
    const small = window.innerWidth < 640;
    const blooms = small ? 9 : 16;
    const sparks = small ? 7 : 12;
    const rand = (a, b) => a + Math.random() * (b - a);
    const place = (el, size, opacity) => {
      el.style.setProperty("--left", rand(-5, 100) + "vw");
      el.style.setProperty("--s", size + "px");
      el.style.setProperty("--t", rand(13, 24) + "s");
      el.style.setProperty("--d", -rand(0, 24) + "s");
      el.style.setProperty("--x", rand(-120, 120) + "px");
      el.style.setProperty("--r", rand(-540, 540) + "deg");
      el.style.setProperty("--o", opacity);
      drift.appendChild(el);
    };
    for (let i = 0; i < blooms; i++) {
      const img = new Image();
      img.src = i % 2 ? "assets/petal-1.webp" : "assets/petal-2.webp";
      img.alt = ""; img.className = "bloom"; img.decoding = "async";
      place(img, rand(small ? 22 : 26, small ? 42 : 58), rand(0.65, 0.95).toFixed(2));
    }
    const colors = ["#ffffff", "#e7f3fe", "#addaf7", "#84bdee", "#dfe7f0"];
    for (let i = 0; i < sparks; i++) {
      const s = document.createElement("i");
      s.className = "spark";
      s.style.setProperty("--c", colors[i % colors.length]);
      place(s, rand(6, 14), 0.85);
    }
  }

  /* ---------- Phones: fit the whole invitation on one screen ---------- */
  const hero = document.querySelector(".hero");
  const card = document.querySelector(".invite");
  const finale = document.querySelector(".finale");
  const phone = window.matchMedia("(max-width: 640px)");
  function fitToScreen() {
    [card, finale].forEach((el) => (el.style.zoom = ""));
    hero.classList.remove("is-tight");
    if (!phone.matches) return;
    const cs = getComputedStyle(hero);
    const avail = hero.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 20; // 20 = torn edges
    const need = () => card.offsetHeight + finale.offsetHeight + parseFloat(getComputedStyle(finale).marginTop);
    let z = avail / need();
    if (z < 0.9) { hero.classList.add("is-tight"); z = avail / need(); }
    z = Math.max(0.6, Math.min(1, z));
    if (z < 1) [card, finale].forEach((el) => (el.style.zoom = z.toFixed(3)));
  }
  requestAnimationFrame(fitToScreen); // after the countdown has been shown
  document.fonts && document.fonts.ready.then(fitToScreen);
  let fitT;
  window.addEventListener("resize", () => { clearTimeout(fitT); fitT = setTimeout(fitToScreen, 120); });

  /* ---------- Entrance reveal ---------- */
  requestAnimationFrame(() => document.querySelectorAll(".reveal").forEach((el) => el.classList.add("is-in")));

  /* ---------- Gentle parallax (desktop) ---------- */
  if (!reduceMotion && window.matchMedia("(pointer: fine)").matches) {
    const layers = [[".cap", 16], [".finale", -10], [".star--a", 22], [".star--b", -18], [".star--c", 14]]
      .map(([sel, k]) => [document.querySelector(sel), k]).filter(([el]) => el);
    let raf;
    window.addEventListener("pointermove", (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
        layers.forEach(([el, k]) => (el.style.translate = `${(x * k).toFixed(1)}px ${(y * k).toFixed(1)}px`));
      });
    });
  }

  /* ---------- Date, countdown, calendar ---------- */
  let start, end;
  if (cfg.EVENT_DATE) {
    start = new Date(`${cfg.EVENT_DATE}T${cfg.START_TIME || "15:30"}:00+03:00`);
    end = new Date(`${cfg.EVENT_DATE}T${cfg.END_TIME || "20:30"}:00+03:00`);
    if (!isNaN(start)) {
      const tz = { timeZone: "Africa/Nairobi" };
      const day = Number(start.toLocaleDateString("en-GB", { day: "numeric", ...tz }));
      const ord = day % 10 === 1 && day !== 11 ? "st" : day % 10 === 2 && day !== 12 ? "nd" : day % 10 === 3 && day !== 13 ? "rd" : "th";
      const wk = start.toLocaleDateString("en-GB", { weekday: "long", ...tz });
      const mo = start.toLocaleDateString("en-GB", { month: "long", ...tz });
      $("factDate").textContent = `${wk}, ${day}${ord} ${mo}`;

      const cd = $("countdown");
      const u = (k) => cd.querySelector(`[data-u="${k}"]`);
      const pad = (n) => String(n).padStart(2, "0");
      const tick = () => {
        const diff = start - Date.now();
        if (diff <= 0) { cd.hidden = true; return false; }
        cd.hidden = false;
        u("d").textContent = pad(Math.floor(diff / 864e5));
        u("h").textContent = pad(Math.floor((diff / 36e5) % 24));
        u("m").textContent = pad(Math.floor((diff / 6e4) % 60));
        u("s").textContent = pad(Math.floor((diff / 1e3) % 60));
        return true;
      };
      if (tick()) setInterval(tick, 1000);

      const fmt = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
      $("calLink").href = "https://calendar.google.com/calendar/render?action=TEMPLATE" +
        "&text=" + encodeURIComponent("Laura Moraa's Graduation Celebration") +
        "&dates=" + fmt(start) + "/" + fmt(end) +
        "&details=" + encodeURIComponent("Celebrating Laura Moraa — Bachelor of Laws (LLB) Honours") +
        "&location=" + encodeURIComponent("Golden Tulip Westlands, Muthithi Road, Nairobi");
    }
  }
  if (!start || isNaN(start)) $("calLink").hidden = true;

  /* ---------- RSVP pop-up ---------- */
  const dialog = $("rsvpDialog");
  const form = $("rsvpForm");
  const nameInput = $("name");
  const guests = $("guests");
  const guestRow = $("guestRow");
  const btn = $("submitBtn");
  const status = $("formStatus");
  const thanks = $("thanks");

  function openRsvp() {
    if (dialog.open) return;
    dialog.classList.remove("is-closing");
    dialog.showModal();
    document.body.classList.add("is-locked");
    if (window.matchMedia("(pointer: fine)").matches) setTimeout(() => nameInput.focus(), 250);
    if (location.hash !== "#rsvp") history.replaceState(null, "", "#rsvp");
  }
  function closeRsvp() {
    if (!dialog.open) return;
    const done = () => {
      dialog.classList.remove("is-closing");
      dialog.close();
      document.body.classList.remove("is-locked");
      history.replaceState(null, "", location.pathname);
    };
    if (reduceMotion) return done();
    dialog.classList.add("is-closing");
    setTimeout(done, 280);
  }

  $("openRsvp").addEventListener("click", openRsvp);
  $("closeRsvp").addEventListener("click", closeRsvp);
  dialog.addEventListener("cancel", (e) => { e.preventDefault(); closeRsvp(); });       // Esc key
  dialog.addEventListener("click", (e) => { if (e.target === dialog) closeRsvp(); });     // tap on backdrop
  if (location.hash === "#rsvp") setTimeout(openRsvp, 900);                               // shareable link

  /* ---------- Form ---------- */
  document.querySelectorAll(".stepper button").forEach((b) =>
    b.addEventListener("click", () => {
      guests.value = Math.min(6, Math.max(1, (parseInt(guests.value, 10) || 1) + Number(b.dataset.step)));
    })
  );
  form.addEventListener("change", (e) => {
    if (e.target.name === "attending") {
      guestRow.classList.toggle("is-hidden", e.target.value === "No");
      e.target.closest(".field").classList.remove("is-invalid");
    }
  });
  nameInput.addEventListener("input", () => nameInput.closest(".field").classList.remove("is-invalid"));

  function validate() {
    let ok = true;
    if (nameInput.value.trim().length < 2) { nameInput.closest(".field").classList.add("is-invalid"); ok = false; }
    if (!form.querySelector('input[name="attending"]:checked')) { form.querySelector("fieldset").classList.add("is-invalid"); ok = false; }
    if (!ok) form.querySelector(".is-invalid input")?.focus();
    return ok;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    status.textContent = ""; status.classList.remove("is-error");
    if (!validate()) return;
    if (form.elements.website.value) return; // bot

    const attending = form.querySelector('input[name="attending"]:checked').value;
    const data = new URLSearchParams({
      name: nameInput.value.trim(),
      attending,
      guests: attending === "Yes" ? String(Math.min(6, Math.max(1, parseInt(guests.value, 10) || 1))) : "0",
      message: form.elements.message.value.trim(),
    });

    if (!cfg.SCRIPT_URL || cfg.SCRIPT_URL.startsWith("PASTE_")) {
      status.textContent = "RSVPs aren't connected yet — please check back shortly.";
      status.classList.add("is-error");
      return;
    }

    btn.classList.add("is-loading");
    btn.querySelector(".btn__label").textContent = "Sending…";
    try {
      // Apps Script web apps redirect without CORS headers, so post as a
      // simple "no-cors" request. If fetch doesn't throw, the row was sent.
      await fetch(cfg.SCRIPT_URL, { method: "POST", mode: "no-cors", body: data });
      showThanks(data.get("name"), attending);
    } catch {
      status.textContent = "Hmm, that didn't go through. Please check your connection and try again.";
      status.classList.add("is-error");
    } finally {
      btn.classList.remove("is-loading");
      btn.querySelector(".btn__label").textContent = "Send my RSVP";
    }
  });

  function showThanks(name, attending) {
    const first = name.split(/\s+/)[0];
    $("thanksTitle").textContent = attending === "Yes" ? `See you there, ${first}!` : `Thank you, ${first}`;
    $("thanksText").textContent = attending === "Yes"
      ? "Your RSVP is in. Laura can't wait to celebrate with you on Friday at Golden Tulip Westlands."
      : "We'll miss you! Thank you for letting us know — your kind wishes will be passed on to Laura.";
    $("calLink").hidden = attending !== "Yes" || !start;
    form.hidden = true;
    thanks.hidden = false;
    dialog.querySelector(".rsvp__body").scrollTop = 0;
    if (attending === "Yes") starBurst();
  }

  $("again").addEventListener("click", () => {
    form.reset(); guestRow.classList.remove("is-hidden");
    thanks.hidden = true; form.hidden = false; nameInput.focus();
  });

  function starBurst() {
    if (reduceMotion) return;
    const burst = $("burst");
    const r = dialog.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + 90;
    const colors = ["#5d9ddf", "#84bdee", "#addaf7", "#ffffff", "#c8d3df", "#2f5aa8"];
    for (let i = 0; i < 46; i++) {
      const s = document.createElement("i");
      const a = Math.random() * Math.PI * 2, dist = 120 + Math.random() * 240;
      s.style.cssText = `--sx:${cx}px;--sy:${cy}px;--dx:${Math.cos(a) * dist}px;--dy:${Math.sin(a) * dist + 80}px;--s:${8 + Math.random() * 14}px;--c:${colors[i % colors.length]};--rot:${(Math.random() - 0.5) * 720}deg;animation-delay:${Math.random() * 0.15}s`;
      burst.appendChild(s);
    }
    setTimeout(() => (burst.innerHTML = ""), 1800);
  }
})();
