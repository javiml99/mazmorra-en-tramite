"use strict";

const SurvivalView = (() => {
  const { field, species } = Survival;
  const keys = {
    w: "up", arrowup: "up", a: "left", arrowleft: "left",
    s: "down", arrowdown: "down", d: "right", arrowright: "right",
  };
  let sprites;

  function ring(context, x, y, radius, color, width = 2) {
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.strokeStyle = color;
    context.lineWidth = width;
    context.stroke();
  }

  function token(context, sprite, x, y, radius, fill) {
    context.beginPath();
    context.ellipse(x, y + radius * 0.63, radius * 0.91, radius * 0.35, 0, 0, Math.PI * 2);
    context.fillStyle = "#1a211fc2";
    context.fill();
    const size = radius * 2.7;
    if (sprite.complete && sprite.naturalWidth) {
      context.drawImage(sprite, x - size / 2, y - size * 0.64, size, size);
    } else {
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fillStyle = fill;
      context.fill();
    }
  }

  function draw(context, state) {
    const { player } = state;
    const { width, height, radius } = field;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#172a2480";
    context.fillRect(0, 0, width, height);
    context.fillStyle = "#836c46bd";
    context.fillRect(5, 5, width - 10, height - 10);
    context.strokeStyle = "#f9dda87a";
    context.lineWidth = 4;
    context.strokeRect(6, 6, width - 12, height - 12);
    context.strokeStyle = "#f1ce9d2c";
    context.lineWidth = 1;
    for (let x = 32; x < width; x += 32) {
      context.beginPath();
      context.moveTo(x, 8);
      context.lineTo(x, height - 8);
      context.stroke();
    }
    for (let y = 32; y < height; y += 32) {
      context.beginPath();
      context.moveTo(8, y);
      context.lineTo(width - 8, y);
      context.stroke();
    }

    for (const spill of state.spills ?? []) {
      const active = state.elapsed >= spill.activeAt;
      context.beginPath();
      context.arc(spill.x, spill.y, spill.radius, 0, Math.PI * 2);
      context.fillStyle = active ? "#552338cb" : "#e4a04a3d";
      context.fill();
      context.setLineDash(active ? [] : [5, 5]);
      context.strokeStyle = active ? "#f2a37d" : "#ffe09a";
      context.lineWidth = 3;
      context.stroke();
      context.setLineDash([]);
    }

    if (state.hit && state.hit.until > state.elapsed) {
      const { x, y } = state.hit;
      context.beginPath();
      context.moveTo(player.x, player.y);
      context.lineTo(x, y);
      context.strokeStyle = "#fbeca2aa";
      context.lineWidth = 2;
      context.stroke();
      ring(context, x, y, 18, "#ffdf87", 3);
    }
    for (const enemy of state.enemies) {
      const creature = species[enemy.type];
      token(context, sprites[creature.art], enemy.x, enemy.y, creature.radius, creature.color);
    }
    ring(context, player.x, player.y, radius + 3, state.immuneUntil > state.elapsed ? "#ffbd80" : "#fff0b9", 2.5);
    token(context, sprites[0], player.x, player.y, radius + 2, "#70d8b3");
  }

  function mount(root, state, tick) {
    sprites ??= Array.from({ length: 4 }, (_, index) => {
      const sprite = new Image();
      sprite.src = `aventura/arte/arena-${index}.webp`;
      return sprite;
    });
    return GameControls.mount(root, field, keys, tick, context => draw(context, state));
  }

  return { mount };
})();
