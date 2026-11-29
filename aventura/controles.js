"use strict";

const GameControls = (() => {
  function mount(root, dimensions, bindings, advance, paint) {
    const stage = root.querySelector(".game-stage");
    const canvas = stage.querySelector("canvas");
    const context = canvas.getContext("2d");
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(dimensions.width * scale);
    canvas.height = Math.round(dimensions.height * scale);
    context.scale(scale, scale);

    const controller = new AbortController();
    const options = { signal: controller.signal };
    const held = new Map();
    const tapped = new Set();
    let previous;
    let remaining = 0;
    let animation;
    let suspended = false;

    function press(source, action) {
      if (!held.has(source)) tapped.add(action);
      held.set(source, action);
    }

    function releaseAll() {
      held.clear();
      tapped.clear();
    }

    root.addEventListener("keydown", event => {
      const action = bindings[event.key.toLowerCase()];
      if (!action || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === " " && event.target.closest("button")) return;
      event.preventDefault();
      if (!event.repeat) press(event.code, action);
    }, options);
    window.addEventListener("keyup", event => held.delete(event.code), options);
    window.addEventListener("blur", () => {
      suspended = true;
      releaseAll();
    }, options);
    window.addEventListener("focus", () => { suspended = false; }, options);
    root.addEventListener("focusout", event => {
      if (!root.contains(event.relatedTarget)) releaseAll();
    }, options);

    root.addEventListener("pointerdown", event => {
      const button = event.target.closest("[data-game-control]");
      if (!button || event.button !== 0) return;
      event.preventDefault();
      stage.focus({ preventScroll: true });
      button.setPointerCapture(event.pointerId);
      press(`pointer-${event.pointerId}`, button.dataset.gameControl);
    }, options);
    for (const eventType of ["pointerup", "pointercancel", "lostpointercapture"]) {
      root.addEventListener(eventType, event => held.delete(`pointer-${event.pointerId}`), options);
    }

    const step = 1 / 120;
    function frame(time) {
      previous ??= time;
      const paused = suspended || document.hidden || !root.contains(document.activeElement);
      if (root.hasAttribute("data-paused") !== paused) root.toggleAttribute("data-paused", paused);
      remaining = paused ? 0 : remaining + Math.min((time - previous) / 1000, 0.05);
      previous = time;
      while (remaining >= step) {
        const active = new Set([...held.values(), ...tapped]);
        const jump = tapped.has("jump");
        tapped.clear();
        remaining -= step;
        const change = advance({
          left: active.has("left"), right: active.has("right"), up: active.has("up"), down: active.has("down"), jump,
        }, step);
        if (controller.signal.aborted) return;
        if (change === "fall") {
          releaseAll();
          remaining = 0;
        }
      }
      paint(context);
      animation = requestAnimationFrame(frame);
    }
    paint(context);
    animation = requestAnimationFrame(frame);
    return () => {
      controller.abort();
      cancelAnimationFrame(animation);
    };
  }

  return { mount };
})();
