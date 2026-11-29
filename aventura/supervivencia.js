"use strict";

const Survival = (() => {
  const field = { width: 720, height: 415, seconds: 20, health: 5, radius: 13, range: 144 };
  const species = [
    { speed: 58, hp: 1, radius: 12, art: 1, color: "#d95639" },
    { speed: 103, hp: 1, radius: 10, art: 2, color: "#f4c46b" },
    { speed: 44, hp: 2, radius: 18, art: 3, color: "#8ab770" },
  ];
  const profiles = {
    fumigation: { order: [0, 0, 1, 0, 2, 0, 1], offset: 0, interval: 0.89 },
    archive: { order: [1, 0, 1, 2, 0, 0, 2], offset: 2, interval: 0.99 },
    beetles: { name: "Escarabajos en ventanilla", order: [0, 0, 0, 2, 0, 1], direction: 1, spill: "target" },
    wings: { name: "Expedientes con alas", order: [1, 0, 1, 0, 2, 0], direction: -1, spill: "lanes" },
    dust: { name: "Huelga de pelusas", order: [2, 0, 0, 2, 1, 0], direction: 1, spill: "lanes" },
    corners: { name: "Inspección por las esquinas", order: [0, 1, 0, 2, 0, 0], direction: -1, spill: "lanes" },
    returns: { name: "Turno de devoluciones", order: [0, 2, 1, 0, 0, 1], direction: 1, spill: "target" },
    overflow: { name: "Cola para cuatro ventanillas", order: [0, 1, 0, 0, 1, 2], direction: -1, spill: "target" },
  };

  function variant(tier, depth, rng, usedArenas) {
    const available = Object.keys(profiles).filter(key => profiles[key].name && !usedArenas.has(key));
    const key = available[Math.floor(rng() * available.length)];
    usedArenas.add(key);
    const profile = profiles[key];
    return {
      name: profile.name,
      flavor: "Aguanta hasta el cierre. El sello del ayuntamiento se encarga de los bichos que se acerquen demasiado.",
      arena: {
        ...profile, offset: Math.floor(rng() * 4), interval: 1.06 - 0.17 * depth,
        speed: 0.88 + 0.23 * depth, health: 6 - tier, burst: 15.8 - 4.5 * depth,
        spill: tier > 0 ? profile.spill : null, depth,
      },
    };
  }

  function health(arena) {
    return arena?.health ?? field.health;
  }

  function start(arena) {
    return {
      player: { x: field.width / 2, y: field.height / 2 }, elapsed: 0, hp: health(arena),
      enemies: [], spawned: 0, nextSpawn: 0.22, nextShot: 0, immuneUntil: 0, hit: null, cleared: 0,
      spills: [], nextSpill: arena?.spill ? 7.4 - arena.depth * 2.65 : null, spillsIssued: 0,
    };
  }

  function spawn(state, profile, entranceOffset = 0) {
    const ordinal = state.spawned++;
    const type = profile.order[ordinal % profile.order.length];
    const edge = (ordinal * (profile.direction === -1 ? 3 : 1) + profile.offset + entranceOffset) % 4;
    const alignment = 0.12 + 0.76 * ((ordinal * 0.61803399 + profile.offset / 9) % 1);
    const { width, height } = field;
    const entrances = [
      { x: alignment * width, y: 4 },
      { x: width - 4, y: alignment * height },
      { x: alignment * width, y: height - 4 },
      { x: 4, y: alignment * height },
    ];
    const entry = entrances[edge];
    const distance = Math.hypot(entry.x - state.player.x, entry.y - state.player.y);
    const position = distance < 105 ? entrances[(edge + 2) % 4] : entry;
    state.enemies.push({ ...position, type, hp: species[type].hp });
  }

  function updateSpills(state, profile) {
    if (!profile.spill) return;
    if (state.elapsed >= state.nextSpill) {
      const ordinal = state.spillsIssued++;
      const radius = 33 + 18 * profile.depth;
      const x = profile.spill === "target" ? state.player.x : field.width * (ordinal % 2 ? 0.72 : 0.28);
      const y = profile.spill === "target" ? state.player.y : field.height * ([0.28, 0.69, 0.51][ordinal % 3]);
      const activeAt = state.elapsed + 0.95 - profile.depth * 0.12;
      state.spills.push({ x, y, radius, activeAt, expires: activeAt + 1.3 + profile.depth * 0.5 });
      state.nextSpill += 5.85 - profile.depth * 1.6;
    }
    if (state.spills[0]?.expires <= state.elapsed) state.spills.shift();
  }

  function stamp(state, moving) {
    if (state.elapsed < state.nextShot) return;
    let target = null;
    let closest = field.range ** 2;
    for (const enemy of state.enemies) {
      const distance = (enemy.x - state.player.x) ** 2 + (enemy.y - state.player.y) ** 2;
      if (distance <= closest) {
        closest = distance;
        target = enemy;
      }
    }
    if (!target) return;
    state.nextShot = state.elapsed + (moving ? 0.45 : 0.77);
    state.hit = { x: target.x, y: target.y, until: state.elapsed + 0.14 };
    target.hp--;
    if (target.hp === 0) {
      state.enemies.splice(state.enemies.indexOf(target), 1);
      state.cleared++;
    }
  }

  function step(state, arena, input, seconds) {
    if (!state.hp) return "lost";
    if (state.elapsed >= field.seconds) return "won";
    const horizontal = Number(Boolean(input.right)) - Number(Boolean(input.left));
    const vertical = Number(Boolean(input.down)) - Number(Boolean(input.up));
    const length = Math.hypot(horizontal, vertical);
    if (!state.elapsed && !length) return null;
    const duration = Math.min(seconds, 1 / 60, field.seconds - state.elapsed);
    state.elapsed = Math.min(field.seconds, state.elapsed + duration);
    const { x, y } = state.player;
    if (length) {
      const distance = 176 * duration / length;
      state.player.x = Math.min(field.width - field.radius, Math.max(field.radius, state.player.x + horizontal * distance));
      state.player.y = Math.min(field.height - field.radius, Math.max(field.radius, state.player.y + vertical * distance));
    }

    const profile = typeof arena === "string" ? profiles[arena] : arena;
    if (state.elapsed >= state.nextSpawn) {
      spawn(state, profile);
      if (state.elapsed > (profile.burst ?? 13) && state.spawned % 3 === 0) spawn(state, profile, 1);
      state.nextSpawn += Math.max(0.26, profile.interval - state.elapsed * 0.036);
    }
    for (const enemy of state.enemies) {
      const dx = state.player.x - enemy.x;
      const dy = state.player.y - enemy.y;
      const distance = Math.hypot(dx, dy);
      if (distance === 0) continue;
      const progress = Math.min(distance, species[enemy.type].speed * (profile.speed ?? 1) * duration) / distance;
      enemy.x += dx * progress;
      enemy.y += dy * progress;
    }
    stamp(state, state.player.x !== x || state.player.y !== y);
    updateSpills(state, profile);

    const enemyHit = state.enemies.some(enemy =>
      Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y) < species[enemy.type].radius + field.radius);
    const inkHit = state.spills?.some(spill => state.elapsed >= spill.activeAt && state.elapsed < spill.expires
      && Math.hypot(spill.x - state.player.x, spill.y - state.player.y) < spill.radius + field.radius);
    if (state.elapsed >= state.immuneUntil && (enemyHit || inkHit)) {
      state.hp--;
      state.immuneUntil = state.elapsed + 0.85;
      if (!state.hp) return "lost";
    }
    return state.elapsed >= field.seconds ? "won" : null;
  }

  return { field, species, variant, health, start, step };
})();

if (typeof module === "object") module.exports = Survival;
