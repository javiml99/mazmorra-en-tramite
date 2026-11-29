"use strict";

const PlatformCourse = (() => {
  const dimensions = { width: 720, height: 380, playerWidth: 26, playerHeight: 34, lives: 3 };
  const span = 454;
  const patterns = [
    { name: "Andamios con ruedas", layout: [[140, 272, 100, "slide"], [254, 206, 104], [356, 252, 88, "crumble"]], seals: [1], press: 2, tier: 0 },
    { name: "Ascensor de expedientes", layout: [[140, 294, 96, "lift"], [251, 229, 92], [355, 172, 92, "lift"]], seals: [1], press: 2, tier: 0 },
    { name: "El balcón de la ventanilla", layout: [[140, 270, 96], [252, 203, 102, "slide"], [366, 257, 96]], seals: [2], press: 1, tier: 0 },
    { name: "Puente de recibos", layout: [[141, 284, 105, "crumble"], [253, 254, 95], [355, 232, 93, "slide"]], seals: [1], press: 2, tier: 0 },
    { name: "Estante por duplicado", layout: [[143, 260, 99, "lift"], [241, 198, 116], [257, 285, 100], [366, 242, 92, "slide"]], seals: [2], press: 3, tier: 1 },
    { name: "Patio de la prensa", layout: [[140, 258, 99], [245, 258, 101, "crumble"], [345, 199, 95], [362, 290, 92]], seals: [2], press: 1, tier: 1 },
    { name: "Entreplanta sin barandilla", layout: [[139, 271, 101, "slide"], [244, 225, 87], [290, 166, 88, "lift"], [369, 243, 84]], seals: [1, 3], press: 2, tier: 2 },
    { name: "El doble anexo", layout: [[140, 275, 97, "crumble"], [237, 206, 106], [251, 300, 101], [363, 252, 90, "lift"]], seals: [1, 2], press: 3, tier: 2 },
  ];

  function makeLevel(positions, symbols, exit, accent) {
    const ledges = positions.map(([x, y, width]) => ({ x, y, width, drop: y < 325 }));
    return { ledges, runes: symbols.map(ledge => ({ ledge })), exit, accent, width: dimensions.width, presses: [] };
  }

  function variant(tier, depth, rng, accent, usedCourses) {
    const ledges = [{ x: 16, y: 331, width: 125, drop: false }];
    const runes = [];
    const presses = [];
    const featured = patterns.filter(pattern => pattern.tier === tier && !usedCourses.has(pattern.name));
    const finale = featured[Math.floor(rng() * featured.length)];
    usedCourses.add(finale.name);
    const available = patterns.filter(pattern => pattern.tier <= tier && pattern !== finale);
    const segments = tier + 2;
    for (let segment = 0; segment < segments; segment++) {
      const pattern = segment === segments - 1 ? finale : available.splice(Math.floor(rng() * available.length), 1)[0];
      const offset = segment * span;
      const first = ledges.length;
      for (const [x, y, width, feature] of pattern.layout) {
        const ledge = { x: x + offset, y, width: width - Math.round(depth * 12), drop: true, feature };
        if (feature === "slide" || feature === "lift") {
          ledge.amplitude = feature === "slide" ? 17 + 19 * depth : Math.min(24 + 12 * depth, 322 - y);
          ledge.period = 3.6 - 1.15 * depth;
          ledge.phase = rng();
        }
        if (feature === "crumble") ledge.dwell = 0.83 - 0.36 * depth;
        ledges.push(ledge);
      }
      for (const seal of pattern.seals) runes.push({ ledge: first + seal });
      if (tier > 0) {
        const ledge = ledges[first + pattern.press];
        presses.push({
          x: ledge.x + ledge.width / 2 - 13, y: ledge.y - 66, width: 26, height: 67,
          period: 3.05 - 0.35 * depth, warning: 0.53, active: 0.53 + 0.23 * depth, phase: rng(),
        });
      }
      ledges.push({ x: offset + span + 16, y: 331, width: 125, drop: false });
    }
    return {
      name: finale.name, ledges, runes, presses, accent,
      exit: ledges.length - 1, width: span * segments + 155,
    };
  }

  function cycle(time, period, phase) {
    return (time + phase * period) % period;
  }

  function ledgeAt(level, index, time) {
    const ledge = level.ledges[index];
    if (!ledge.period) return ledge;
    const offset = Math.sin(cycle(time, ledge.period, ledge.phase) / ledge.period * Math.PI * 2) * ledge.amplitude;
    return { ...ledge, x: ledge.x + (ledge.feature === "slide" ? offset : 0), y: ledge.y + (ledge.feature === "lift" ? offset : 0) };
  }

  function pressStatus(press, time) {
    const phase = cycle(time, press.period, press.phase);
    return phase < press.warning ? "warning" : phase < press.warning + press.active ? "active" : "idle";
  }

  function ledgeStatus(player, index, time = player.elapsed) {
    const fallsAt = player.crumble[index];
    if (fallsAt === undefined || time >= fallsAt + 1.65) return "solid";
    return time < fallsAt ? "warning" : "gone";
  }

  function position(level, checkpoint = 0) {
    const ledge = ledgeAt(level, checkpoint, 0);
    return {
      x: ledge.x + (checkpoint === 0 ? 19 : (ledge.width - dimensions.playerWidth) / 2),
      y: ledge.y - dimensions.playerHeight, velocity: 0, ground: checkpoint,
      elapsed: 0, crumble: {}, coyote: 0, jumpBuffer: 0, ignored: -1,
    };
  }

  function landing(level, player, previousTime, currentFeet, nextFeet, standing) {
    // Compare against both positions so a descending lift remains a solid landing surface.
    let best = -1;
    let top = Infinity;
    for (let index = 0; index < level.ledges.length; index++) {
      if (index === player.ignored || ledgeStatus(player, index) === "gone") continue;
      const ledge = ledgeAt(level, index, player.elapsed);
      const previousY = index === standing ? ledge.y : ledgeAt(level, index, previousTime).y;
      if (currentFeet > previousY + 0.01 || nextFeet < ledge.y || ledge.y >= top) continue;
      if (player.x + dimensions.playerWidth <= ledge.x + 3 || player.x >= ledge.x + ledge.width - 3) continue;
      best = index;
      top = ledge.y;
    }
    return { best, top };
  }

  function step(level, player, input, seconds, collected) {
    const { height, playerWidth, playerHeight } = dimensions;
    const delta = Math.min(seconds, 1 / 60);
    const previousTime = player.elapsed;
    player.elapsed += delta;
    player.jumpBuffer = input.jump ? 0.115 : Math.max(0, player.jumpBuffer - delta);
    player.coyote = Math.max(0, player.coyote - delta);

    let standing = player.ground;
    if (standing >= 0 && ledgeStatus(player, standing) !== "gone") {
      const before = ledgeAt(level, standing, previousTime);
      const now = ledgeAt(level, standing, player.elapsed);
      player.x += now.x - before.x;
      player.y += now.y - before.y;
      player.coyote = 0.088;
      if (input.down && now.drop) {
        player.ignored = standing;
        player.y += 2;
        player.coyote = 0;
        player.jumpBuffer = 0;
        standing = -1;
      }
    } else standing = -1;

    if (player.jumpBuffer && player.coyote) {
      player.velocity = -457;
      player.coyote = 0;
      player.jumpBuffer = 0;
      standing = -1;
    }
    const direction = Number(Boolean(input.right)) - Number(Boolean(input.left));
    player.x = Math.min((level.width ?? dimensions.width) - playerWidth, Math.max(0, player.x + direction * 218 * delta));
    const feet = player.y + playerHeight;
    if (player.ignored >= 0 && feet > ledgeAt(level, player.ignored, player.elapsed).y + 12) player.ignored = -1;
    player.velocity += 970 * delta;
    const nextFeet = feet + player.velocity * delta;
    const floor = player.velocity >= 0 ? landing(level, player, previousTime, feet, nextFeet, standing) : { best: -1 };
    player.ground = floor.best;
    player.y = (floor.best >= 0 ? floor.top : nextFeet) - playerHeight;
    if (floor.best >= 0) {
      player.velocity = 0;
      const ledge = level.ledges[floor.best];
      if (ledge.feature === "crumble" && ledgeStatus(player, floor.best) === "solid") {
        player.crumble[floor.best] = player.elapsed + ledge.dwell;
      }
    }
    if (player.y > height + 12) return { type: "fall" };
    if (level.presses.some(press => pressStatus(press, player.elapsed) === "active"
      && player.x < press.x + press.width && player.x + playerWidth > press.x
      && player.y < press.y + press.height && player.y + playerHeight > press.y)) {
      return { type: "fall", cause: "press" };
    }

    const middle = player.x + playerWidth / 2;
    const rune = level.runes.findIndex((symbol, index) => {
      if (collected.includes(index)) return false;
      const ledge = ledgeAt(level, symbol.ledge, player.elapsed);
      return Math.abs(ledge.x + ledge.width / 2 - middle) < playerWidth / 2 + 11
        && Math.abs(ledge.y - 22 - player.y - playerHeight / 2) < playerHeight / 2 + 9;
    });
    if (rune >= 0) return { type: "rune", rune };
    const exit = level.ledges[level.exit];
    if (floor.best === level.exit && collected.length === level.runes.length && Math.abs(exit.x + exit.width / 2 - middle) < 28) {
      return { type: "goal" };
    }
    return null;
  }

  return { dimensions, makeLevel, variant, position, step, ledgeAt, ledgeStatus, pressStatus };
})();

if (typeof module === "object") module.exports = PlatformCourse;
