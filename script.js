(() => {
  const cfg = window.INVITE_CONFIG || {};
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Torn paper edges (seeded so they look the same every visit) ---------- */
  function seeded(seed) {
    return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  }
  function tornPath(w, h, base, amp, seed, minStep = 6, maxStep = 24) {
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
    const base = edge ? h * 0.45 : h * 0.5;
    const amp = edge ? h * 0.32 : h * 0.34;
    svg.querySelector("path").setAttribute("d", tornPath(w, h, base, amp, (seed += 37), edge ? 4 : 6, edge ? 14 : 26));
  });
  // footer torn top as a CSS mask
  const maskSvg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1200 60' preserveAspectRatio='none'><path d='${tornPath(1200, 60, 28, 18, 999)}'/></svg>`;
  document.documentElement.style.setProperty("--torn-mask", `url("data:image/svg+xml,${encodeURIComponent(maskSvg)}")`);

  /* ---------- Falling glitter stars ---------- */
  const drift = document.getElementById("drift");
  if (drift && !reduceMotion) {
    const colors = ["#ffffff", "#e7f3fe", "#addaf7", "#84bdee", "#dfe7f0"];
    const count = window.innerWidth < 600 ? 12 : 22;
    for (let i = 0; i < count; i++) {
      const s = document.createElement("i");
      s.style.left = Math.random() * 100 + "vw";
      s.style.setProperty("--s", 6 + Math.random() * 12 + "px");
      s.style.setProperty("--c", colors[i % colors.length]);
      s.style.setProperty("--t", 14 + Math.random() * 16 + "s");
      s.style.setProperty("--d", -Math.random() * 30 + "s");
      s.style.setProperty("--x", (Math.random() - 0.5) * 200 + "px");
      drift.appendChild(s);
    }
  }

  /* ---------- Scroll reveal ---------- */
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }),
    { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
  );
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  /* ---------- Gentle parallax on the hero cutouts ---------- */
  if (!reduceMotion && window.matchMedia("(pointer: fine)").matches) {
    const layers = [
      [document.querySelector(".disco--tr"), 14],
      [document.querySelector(".disco--bl"), -10],
      [document.querySelector(".cap"), 18],
      [document.querySelector(".year"), -12],
    ].filter(([el]) => el);
    let raf;
    window.addEventListener("pointermove", (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
        layers.forEach(([el, k]) => (el.style.translate = `${(x * k).toFixed(1)}px ${(y * k).toFixed(1)}px`));
      });
    });
  }

  /* ---------- Date, countdown & calendar ---------- */
  if (cfg.EVENT_DATE) {
    const start = new Date(`${cfg.EVENT_DATE}T${cfg.START_TIME || "15:30"}:00+03:00`);
    const end = new Date(`${cfg.EVENT_DATE}T${cfg.END_TIME || "20:30"}:00+03:00`);
    if (!isNaN(start)) {
      const nice = start.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Nairobi" });
      const short = start.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Africa/Nairobi" });
      document.getElementById("factDate").textContent = short;
      document.getElementById("cardDate").textContent = nice;

      const fmt = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
      const cal = document.getElementById("calLink");
      cal.href = "https://calendar.google.com/calendar/render?action=TEMPLATE" +
        "&text=" + encodeURIComponent("Laura Moraa's Graduation Celebration") +
        "&dates=" + fmt(start) + "/" + fmt(end) +
        "&details=" + encodeURIComponent("Celebrating Laura Moraa — Bachelor of Laws (LLB) Honours") +
        "&location=" + encodeURIComponent("Golden Tulip Westlands, Nairobi");
      cal.target = "_blank"; cal.rel = "noopener"; cal.hidden = false;

      const cd = document.getElementById("countdown");
      const units = { d: cd.querySelector('[data-u="d"]'), h: cd.querySelector('[data-u="h"]'), m: cd.querySelector('[data-u="m"]'), s: cd.querySelector('[data-u="s"]') };
      const tick = () => {
        const diff = start - Date.now();
        if (diff <= 0) { cd.hidden = true; return; }
        cd.hidden = false;
        const pad = (n) => String(n).padStart(2, "0");
        units.d.textContent = pad(Math.floor(diff / 864e5));
        units.h.textContent = pad(Math.floor((diff / 36e5) % 24));
        units.m.textContent = pad(Math.floor((diff / 6e4) % 60));
        units.s.textContent = pad(Math.floor((diff / 1e3) % 60));
      };
      tick(); setInterval(tick, 1000);
    }
  }

  /* ---------- RSVP form ---------- */
  const form = document.getElementById("rsvpForm");
  const btn = document.getElementById("submitBtn");
  const status = document.getElementById("formStatus");
  const thanks = document.getElementById("thanks");
  const guestRow = document.getElementById("guestRow");
  const guests = document.getElementById("guests");
  const nameInput = document.getElementById("name");

  document.querySelectorAll(".stepper button").forEach((b) =>
    b.addEventListener("click", () => {
      const v = Math.min(6, Math.max(1, (parseInt(guests.value, 10) || 1) + Number(b.dataset.step)));
      guests.value = v;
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
    const nameField = nameInput.closest(".field");
    if (nameInput.value.trim().length < 2) { nameField.classList.add("is-invalid"); ok = false; }
    const att = form.querySelector('input[name="attending"]:checked');
    if (!att) { form.querySelector("fieldset.field").classList.add("is-invalid"); ok = false; }
    if (!ok) form.querySelector(".is-invalid input")?.focus();
    return ok;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    status.textContent = ""; status.classList.remove("is-error");
    if (!validate()) return;
    if (form.website.value) return; // bot

    const attending = form.attending.value;
    const data = new URLSearchParams({
      name: nameInput.value.trim(),
      attending,
      guests: attending === "Yes" ? String(Math.min(6, Math.max(1, parseInt(guests.value, 10) || 1))) : "0",
      phone: form.phone.value.trim(),
      message: form.message.value.trim(),
      userAgent: navigator.userAgent.slice(0, 120),
    });

    if (!cfg.SCRIPT_URL || cfg.SCRIPT_URL.startsWith("PASTE_")) {
      status.textContent = "RSVPs aren't connected yet — please check back shortly.";
      status.classList.add("is-error");
      return;
    }

    btn.classList.add("is-loading");
    btn.querySelector(".btn__label").textContent = "Sending…";
    try {
      // Apps Script web apps don't return CORS headers on POST redirects,
      // so we send as a "no-cors" simple request. If it doesn't throw, it arrived.
      await fetch(cfg.SCRIPT_URL, { method: "POST", mode: "no-cors", body: data });
      showThanks(data.get("name"), attending);
    } catch (err) {
      status.textContent = "Hmm, that didn't go through. Please check your connection and try again.";
      status.classList.add("is-error");
    } finally {
      btn.classList.remove("is-loading");
      btn.querySelector(".btn__label").textContent = "Send my RSVP";
    }
  });

  function showThanks(name, attending) {
    const first = name.split(/\s+/)[0];
    document.getElementById("thanksTitle").textContent = attending === "Yes" ? `See you there, ${first}!` : `Thank you, ${first}`;
    document.getElementById("thanksText").textContent = attending === "Yes"
      ? "Your RSVP is in. Laura can't wait to celebrate with you at Golden Tulip Westlands."
      : "We'll miss you! Thank you for letting us know — your kind wishes will be passed on to Laura.";
    form.hidden = true;
    thanks.hidden = false;
    thanks.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    if (attending === "Yes") starBurst();
  }

  document.getElementById("again").addEventListener("click", () => {
    form.reset(); guestRow.classList.remove("is-hidden");
    thanks.hidden = true; form.hidden = false; nameInput.focus();
  });

  function starBurst() {
    if (reduceMotion) return;
    const burst = document.getElementById("burst");
    const rect = thanks.getBoundingClientRect();
    const cx = rect.left + rect.width / 2, cy = rect.top + 60;
    const colors = ["#5d9ddf", "#84bdee", "#addaf7", "#ffffff", "#c8d3df", "#4479bd"];
    for (let i = 0; i < 46; i++) {
      const s = document.createElement("i");
      const a = Math.random() * Math.PI * 2, dist = 120 + Math.random() * 260;
      s.style.setProperty("--sx", cx + "px");
      s.style.setProperty("--sy", cy + "px");
      s.style.setProperty("--dx", Math.cos(a) * dist + "px");
      s.style.setProperty("--dy", Math.sin(a) * dist + 80 + "px");
      s.style.setProperty("--s", 8 + Math.random() * 14 + "px");
      s.style.setProperty("--c", colors[i % colors.length]);
      s.style.setProperty("--rot", (Math.random() - 0.5) * 720 + "deg");
      s.style.animationDelay = Math.random() * 0.15 + "s";
      burst.appendChild(s);
    }
    setTimeout(() => (burst.innerHTML = ""), 1800);
  }
})();
