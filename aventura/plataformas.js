"use strict";

const PlatformView = (() => {
  const { dimensions: platform, position, ledgeAt, ledgeStatus, pressStatus } = PlatformCourse;
  const keyActions = {
    a: "left", arrowleft: "left", d: "right", arrowright: "right",
    w: "jump", arrowup: "jump", " ": "jump", s: "down", arrowdown: "down",
  };

  function shape(context, points, fill) {
    context.beginPath();
    context.moveTo(...points[0]);
    for (const point of points.slice(1)) context.lineTo(...point);
    context.closePath();
    context.fillStyle = fill;
    context.fill();
  }

  function drawRail(context, ledge) {
    if (!ledge.period) return;
    const { amplitude, width, x, y } = ledge;
    const mid = x + width / 2;
    const slide = ledge.feature === "slide";
    context.beginPath();
    context.moveTo(slide ? mid - amplitude : mid, slide ? y + 6 : y - amplitude + 6);
    context.lineTo(slide ? mid + amplitude : mid, slide ? y + 6 : y + amplitude + 6);
    context.strokeStyle = "#e6e7bba9";
    context.lineWidth = 2;
    context.setLineDash([4, 5]);
    context.stroke();
    context.setLineDash([]);
  }

  function drawLedge(context, ledge, accent, status) {
    const { x, y, width, drop } = ledge;
    const depth = drop ? 13 : 27;
    if (status === "gone") {
      context.strokeStyle = "#e9be866c";
      context.lineWidth = 2;
      context.setLineDash([4, 5]);
      context.strokeRect(x, y, width, depth);
      context.setLineDash([]);
      return;
    }
    shape(context, [[x - 3, y], [x + width + 3, y], [x + width - 5, y + depth], [x + 6, y + depth]], "#293b33");
    context.fillStyle = status === "warning" ? "#f29268"
      : ledge.feature === "crumble" ? "#e9ad6d" : ledge.period ? "#cce8e1" : accent;
    context.fillRect(x, y, width, 3);
    context.fillStyle = "#6a7461";
    context.fillRect(x + 6, y + 6, width - 12, 2);
    if (drop) {
      for (const anchor of [x + 10, x + width - 10]) {
        shape(context, [[anchor - 5, y + 8], [anchor + 5, y + 8], [anchor, y + 18]], accent);
      }
    }
    if (ledge.feature === "crumble") {
      const mid = x + width / 2;
      context.beginPath();
      context.moveTo(mid - 6, y);
      context.lineTo(mid + 2, y + 6);
      context.lineTo(mid - 2, y + 8);
      context.lineTo(mid + 5, y + 13);
      context.strokeStyle = "#f0a16e";
      context.stroke();
    }
  }

  function drawPress(context, press, time) {
    const status = pressStatus(press, time);
    const { x, y, width, height } = press;
    context.fillStyle = "#51473c";
    context.fillRect(x - 5, y - 10, width + 10, 10);
    if (status === "idle") return;
    const danger = status === "active";
    context.fillStyle = danger ? "#a1402fe0" : "#dda75430";
    context.fillRect(x, y, width, height);
    context.strokeStyle = danger ? "#ffae83" : "#f9d68c";
    context.lineWidth = 2;
    context.setLineDash(danger ? [] : [4, 4]);
    context.strokeRect(x, y, width, height);
    context.setLineDash([]);
  }

  function drawGate(context, ledge, opened) {
    const x = ledge.x + ledge.width / 2;
    const y = ledge.y;
    context.fillStyle = opened ? "#4f785a" : "#273c34";
    context.strokeStyle = opened ? "#dcefaa" : "#e7bc7a";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x - 19, y);
    context.lineTo(x - 19, y - 42);
    context.quadraticCurveTo(x - 19, y - 55, x, y - 68);
    context.quadraticCurveTo(x + 19, y - 55, x + 19, y - 42);
    context.lineTo(x + 19, y);
    context.closePath();
    context.fill();
    context.stroke();
    if (!opened) {
      context.fillStyle = "#879483";
      for (const bar of [-9, 0, 9]) context.fillRect(x + bar - 1, y - 48, 2, 48);
      context.fillStyle = "#edb881";
      context.fillRect(x - 5, y - 26, 10, 8);
    }
  }

  function drawPlayer(context, player, left) {
    const center = player.x + platform.playerWidth / 2;
    const feet = player.y + platform.playerHeight;
    const direction = left ? -1 : 1;
    context.save();
    context.translate(center, feet);
    context.scale(direction, 1);
    shape(context, [[-6, -22], [7, -22], [13, -4], [-13, -2]], "#2d483e");
    shape(context, [[-6, -22], [6, -22], [9, -7], [-11, -5]], "#e69854");
    context.fillStyle = "#293a32";
    context.fillRect(-7, -8, 6, 8);
    context.fillRect(4, -8, 6, 8);
    context.fillStyle = "#ffd8b4";
    context.fillRect(-5, -30, 12, 10);
    shape(context, [[-9, -27], [-7, -36], [2, -38], [10, -30], [5, -29], [0, -32], [-4, -24]], "#437267");
    context.fillStyle = "#fff0ca";
    context.fillRect(4, -28, 2, 2);
    context.restore();
  }

  function paint(context, level, player, collected, left) {
    const { width, height } = platform;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#182a246f";
    context.fillRect(0, 0, width, height);
    const mist = context.createLinearGradient(0, height - 65, 0, height);
    mist.addColorStop(0, "#74472a00");
    mist.addColorStop(1, "#9d522ea0");
    context.fillStyle = mist;
    context.fillRect(0, height - 65, width, 65);
    const range = Math.max(0, level.width - width);
    const viewport = Math.min(range, Math.max(0, player.x - width * 0.37));
    context.save();
    context.translate(-viewport, 0);
    const exitOpen = collected.length === level.runes.length;
    drawGate(context, level.ledges[level.exit], exitOpen);
    level.presses.forEach(press => drawPress(context, press, player.elapsed));
    level.ledges.forEach((ledge, index) => {
      if (ledge.x + ledge.width < viewport - 40 || ledge.x > viewport + width + 40) return;
      drawRail(context, ledge);
      drawLedge(context, ledgeAt(level, index, player.elapsed), level.accent, ledgeStatus(player, index));
    });
    level.runes.forEach(({ ledge }, index) => {
      if (collected.includes(index)) return;
      const rest = ledgeAt(level, ledge, player.elapsed);
      const x = rest.x + rest.width / 2;
      const y = rest.y - 22;
      shape(context, [[x, y - 13], [x + 12, y], [x, y + 13], [x - 12, y]], "#784632");
      shape(context, [[x, y - 10], [x + 8, y], [x, y + 8], [x - 8, y]], "#f9ca86");
      shape(context, [[x, y - 9], [x + 8, y], [x - 3, y - 1]], "#fff5c9");
    });
    drawPlayer(context, player, left);
    context.restore();
    if (range) {
      context.fillStyle = "#25372dcb";
      context.fillRect(18, height - 11, width - 36, 4);
      context.fillStyle = "#ffe3ad";
      context.fillRect(18, height - 11, (width - 36) * player.x / (level.width - platform.playerWidth), 4);
    }
  }

  function mount(root, level, progress, tick) {
    const player = position(level, progress.checkpoint);
    let left = false;
    return GameControls.mount(root, platform, keyActions, (input, seconds) => {
      if (input.left !== input.right) left = input.left;
      return tick(player, input, seconds);
    }, context => paint(context, level, player, progress.runes, left));
  }

  return { mount };
})();
