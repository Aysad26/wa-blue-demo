const facts = document.querySelector("[data-home-marquee]");

if (facts && typeof Element.prototype.animate === "function") {
  const viewport = facts.querySelector(".marquee_viewport");
  const strip = facts.querySelector(".marquee_strip");
  const cycle = strip.querySelector("[data-marquee-cycle]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const small = matchMedia("(max-width: 768px)");

  let animation;
  let distance = 0;
  let duration = 0;
  let pendingLayout = 0;
  let visible = !("IntersectionObserver" in window);
  let hovering = false;
  let tapped = false;
  let focused = false;

  function updatePlayback() {
    if (!animation) return;
    if (tapped || focused || hovering || !visible || document.hidden) {
      if (animation.playState !== "paused") animation.pause();
    } else if (animation.playState !== "running") {
      animation.play();
    }
  }

  function layout() {
    pendingLayout = 0;
    if (reduced.matches) {
      animation?.cancel();
      animation = undefined;
      while (strip.lastElementChild !== cycle) strip.lastElementChild.remove();
      facts.classList.remove("is-enhanced");
      viewport.tabIndex = 0;
      return;
    }

    facts.classList.add("is-enhanced");
    const width = cycle.getBoundingClientRect().width;
    if (!width || !viewport.clientWidth) return;
    const repeats = Math.ceil(viewport.clientWidth / width) + 1;
    while (strip.childElementCount > repeats) strip.lastElementChild.remove();
    while (strip.childElementCount < repeats) {
      const copy = cycle.cloneNode(true);
      copy.removeAttribute("data-marquee-cycle");
      copy.setAttribute("aria-hidden", "true");
      strip.append(copy);
    }

    const nextDuration = width / (small.matches ? 31 : 44) * 1000;
    if (animation && distance === width && duration === nextDuration) return;
    const phase = animation ? (Number(animation.currentTime) % duration) / duration : 0;
    animation?.cancel();
    distance = width;
    duration = nextDuration;
    animation = strip.animate(
      [{ transform: "translate3d(0, 0, 0)" }, { transform: `translate3d(${-distance}px, 0, 0)` }],
      { duration, iterations: Infinity, easing: "linear" }
    );
    animation.pause();
    animation.currentTime = phase * duration;
    updatePlayback();
  }

  function scheduleLayout() {
    if (!pendingLayout) pendingLayout = requestAnimationFrame(layout);
  }

  viewport.addEventListener("pointerup", (event) => {
    if (event.pointerType !== "touch" || reduced.matches) return;
    tapped = !tapped;
    updatePlayback();
  });
  viewport.addEventListener("focusin", () => {
    focused = viewport.matches(":focus-visible");
    updatePlayback();
  });
  viewport.addEventListener("focusout", () => {
    focused = false;
    updatePlayback();
  });
  viewport.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    hovering = true;
    updatePlayback();
  });
  viewport.addEventListener("pointerleave", () => {
    hovering = false;
    updatePlayback();
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.1;
      updatePlayback();
    }, { threshold: 0.1 }).observe(viewport);
  }
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(scheduleLayout);
    observer.observe(viewport);
    observer.observe(cycle);
  } else {
    window.addEventListener("resize", scheduleLayout);
  }
  document.addEventListener("visibilitychange", updatePlayback);
  document.fonts?.ready.then(scheduleLayout);
  reduced.addEventListener("change", scheduleLayout);
  small.addEventListener("change", scheduleLayout);
  scheduleLayout();
}
