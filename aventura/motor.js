"use strict";

const Dungeon = ((content, puzzles, survival, courses) => {
  const { heroes, sexes, enemies, moves, events, items, regions } = content;
  const limits = { focus: 3, tonic: 35, recovery: 6, wound: 4, burn: 5, name: 24 };
  const combatPhases = ["fight", "boss"];
  const endPhases = ["won", "lost", "left", "expired"];
  const routeVersion = 2;

  // Daily routes share a UTC date. Random routes keep their own seed for the whole run.
  function random(seed) {
    let state = 2166136261;
    for (const character of seed) state = Math.imul(state ^ character.charCodeAt(0), 16777619);
    return () => {
      state = (state + 0x6D2B79F5) | 0;
      let next = Math.imul(state ^ state >>> 15, 1 | state);
      next ^= next + Math.imul(next ^ next >>> 7, 61 | next);
      return ((next ^ next >>> 14) >>> 0) / 4294967296;
    };
  }

  function shuffle(values, rng) {
    const shuffled = values.slice();
    for (let index = shuffled.length - 1; index > 0; index--) {
      const other = Math.floor(rng() * (index + 1));
      [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
    }
    return shuffled;
  }

  function map(day, seed = null, version = routeVersion) {
    const routeSeed = seed ? `aleatoria/${seed}` : `SD1/${day}`;
    const rng = random(routeSeed);
    const itemIds = items.map((_, index) => index);
    const rooms = regions.flatMap((region, index) => {
      const encounters = { fight: shuffle(region.enemies, rng), event: shuffle(region.events, rng), boss: [region.boss] };
      const middle = shuffle(["fight", "event", "fight", "event"], rng);
      return ["fight", ...middle, "rest", "boss"].map(type => ({
        type,
        region: index,
        id: encounters[type]?.pop(),
        loot: combatPhases.includes(type) ? shuffle(itemIds, rng) : [],
      }));
    });
    if (version === 1) {
      if (!rooms.some(room => trial(room)?.kind === "survival")) rooms.findLast(room => room.type === "rest").sideTrial = "jewels";
      return rooms;
    }
    const formats = shuffle(["word", "word", "platform", "platform", "survival", "survival"], random(`${routeSeed}/retos`));
    const usedWords = new Set();
    const usedArenas = new Set();
    const usedCourses = new Set();
    let rank = 0;
    rooms.forEach((room, index) => {
      if (room.type !== "event") return;
      const depth = index / (rooms.length - 1);
      const rng = random(`${routeSeed}/${index}/${room.id}`);
      room.challenge = puzzles.variant(puzzles.trials[room.id], formats.pop(), { tier: room.region, depth, rank, rng, usedWords, usedCourses });
      if (room.challenge.kind === "survival") {
        Object.assign(room.challenge, survival.variant(room.region, depth, rng, usedArenas));
      }
      rank++;
    });
    return rooms;
  }

  function enter(state, room) {
    state.phase = room.type;
    state.puzzle = null;
    if (!combatPhases.includes(room.type)) {
      state.combat = null;
      return;
    }
    const { hp } = enemies[room.id];
    state.combat = {
      hp, maxHp: hp, focus: Math.min(limits.focus, 1 + state.opener), turn: 0,
      enraged: false, exposed: false, mark: false, wound: 0, burn: 0,
    };
  }

  function start(day, heroId, sex, name, rooms, seed = null) {
    const hero = heroes[heroId];
    const cleanName = name.trim().slice(0, limits.name);
    rooms ??= map(day, seed);
    if (!Object.hasOwn(heroes, heroId) || !Object.hasOwn(sexes, sex) || !cleanName || !rooms.length) return null;
    const state = {
      day, seed, rules: routeVersion, heroId, sex, name: cleanName, room: 0, hp: hero.hp, maxHp: hero.hp,
      power: hero.power, armor: hero.armor, tonics: 2, opener: 0, potency: 0, exploit: 0, mending: 0,
      kills: 0, damage: 0, bag: [], log: [],
    };
    enter(state, rooms[0]);
    return state;
  }

  function intent(state, room) {
    const enemy = enemies[room.id];
    const { turn, enraged } = state.combat;
    const pattern = enraged ? enemy.enraged : enemy.pattern;
    return moves[pattern[turn % pattern.length]];
  }

  function incoming(state, room, move, protection = 1) {
    if (!move.power || !protection) return 0;
    const intensity = state.combat.enraged ? 1.15 : 1;
    const hit = Math.max(1, Math.round(enemies[room.id].power * intensity * move.power) - state.armor);
    const reduced = Math.ceil(hit * protection);
    const first = state.combat.mark ? Math.ceil(reduced * 1.5) : reduced;
    return first + reduced * ((move.hits ?? 1) - 1);
  }

  function heal(state, amount) {
    const restored = Math.min(amount, state.maxHp - state.hp);
    state.hp += restored;
    return restored;
  }

  function damageEnemy(state, amount) {
    const dealt = Math.min(state.combat.hp, amount);
    state.combat.hp -= dealt;
    state.damage += dealt;
    return dealt;
  }

  function act(state, action, rooms) {
    if (!combatPhases.includes(state.phase)) return false;
    const room = rooms[state.room];
    const combat = state.combat;
    const skill = action === "skill" ? heroes[state.heroId].skill : null;
    const guard = action === "guard";
    const breaking = action === "break";
    const tonic = action === "tonic";
    const focusCost = skill ? limits.focus : breaking ? 1 : 0;
    if (!["attack", "guard", "break", "skill", "tonic"].includes(action) || combat.focus < focusCost) return false;
    if (tonic && (!state.tonics || state.hp === state.maxHp)) return false;

    const move = intent(state, room);
    const enemy = enemies[room.id];
    const notes = [];
    const interrupted = move.interruptible && (breaking || skill?.interrupt);
    const protection = guard ? 0.3 : skill?.protection ?? 1;
    combat.focus -= focusCost;

    if (guard) {
      combat.focus = Math.min(limits.focus, combat.focus + 2);
      notes.push("Te cubres.");
    } else if (tonic) {
      state.tonics--;
      notes.push(`El tónico recupera ${heal(state, limits.tonic + state.potency)} de vida.`);
    } else {
      const multiplier = breaking ? 0.5 : skill?.multiplier ?? 1;
      const opening = combat.exposed ? Math.round(state.power * multiplier * 1.5) + state.exploit : Math.round(state.power * multiplier);
      const block = breaking || skill?.pierce ? 0 : move.block ?? 0;
      const dealt = damageEnemy(state, Math.max(1, opening - block));
      notes.push(`${skill?.name ?? (breaking ? "Quiebre" : "Ataque")} · ${dealt} de daño${combat.exposed ? " al rival expuesto" : ""}.`);
      combat.exposed = false;
      if (action === "attack") combat.focus = Math.min(limits.focus, combat.focus + 1);
      if (skill?.heal) {
        const restored = heal(state, skill.heal);
        if (restored) notes.push(`Recuperas ${restored} de vida.`);
      }
      if (skill?.cleanse && (combat.mark || combat.wound)) {
        combat.mark = false;
        combat.wound = 0;
        notes.push("Te liberas de Herida y Marca.");
      }
      if (skill?.burn) combat.burn = skill.burn;
    }

    if (combat.hp && combat.burn) {
      combat.burn--;
      notes.push(`El recargo inflige ${damageEnemy(state, limits.burn)} de daño.`);
    }

    if (combat.hp === 0) {
      state.kills++;
      state.phase = state.room === rooms.length - 1 ? "won" : "loot";
      const restored = heal(state, limits.recovery + state.mending);
      notes.push(restored ? `Victoria. Recuperas ${restored} de vida.` : "Victoria.");
      state.log = notes;
      return true;
    }

    const oldWound = combat.wound;
    if (oldWound) combat.wound--;
    if (interrupted) {
      combat.exposed = true;
      notes.push(`Interrumpes «${move.name}». El rival queda expuesto.`);
    } else {
      const damage = Math.min(state.hp, incoming(state, room, move, protection));
      state.hp -= damage;
      if (damage) {
        notes.push(`${move.name} · Recibes ${damage} de daño.`);
        combat.mark = Boolean(move.mark);
        if (move.mark) notes.push("Te deja una Marca.");
        if (move.wound) notes.push("Te provoca una Herida.");
      } else if (move.power) {
        notes.push(`Esquivas ${move.name}.`);
      }
      const recovery = Math.round(combat.maxHp * (move.heal ?? 0)) + Math.ceil(damage * (move.drain ?? 0));
      const restored = Math.min(combat.maxHp - combat.hp, recovery);
      if (restored) {
        combat.hp += restored;
        notes.push(`${enemy.name} recupera ${restored} de vida.`);
      }
      if (damage && move.wound) combat.wound = 2;
    }
    if (oldWound && state.hp) {
      const damage = Math.min(state.hp, limits.wound);
      state.hp -= damage;
      notes.push(`La herida inflige ${damage} de daño.`);
    }

    combat.turn++;
    if (state.hp === 0) state.phase = "lost";
    else if (enemy.enraged && !combat.enraged && combat.hp <= combat.maxHp / 2) {
      combat.enraged = true;
      combat.turn = 0;
      notes.push(`${enemy.name} entra en «${enemy.phase}».`);
    }
    state.log = notes;
    return true;
  }

  function relic(item) {
    return Object.keys(item.reward).some(effect => !["heal", "tonics"].includes(effect));
  }

  function trial(room) {
    return room.challenge ?? puzzles.trials[room.type === "event" ? room.id : room.sideTrial];
  }

  function choices(state, room) {
    if (state.phase === "event") {
      const challenge = trial(room);
      return challenge ? [{ name: "Recompensa segura", reward: challenge.safe }] : events[room.id].options;
    }
    if (state.phase === "rest") return regions[room.region].rest.options;
    if (state.phase !== "loot") return [];

    const categories = new Set();
    return room.loot.flatMap(id => {
      const item = items[id];
      const [category] = Object.keys(item.reward);
      if (state.bag.includes(id) || categories.has(category) || categories.size === 3) return [];
      categories.add(category);
      return [{ ...item, id }];
    });
  }

  function affordable(state, choice) {
    return state.hp > (choice.cost?.hp ?? 0) && state.tonics >= (choice.cost?.tonics ?? 0);
  }

  function applyReward(state, reward) {
    for (const [effect, amount] of Object.entries(reward)) {
      if (effect === "heal") heal(state, amount);
      else {
        state[effect] += amount;
        if (effect === "maxHp") state.hp += amount;
      }
    }
  }

  function advance(state, rooms) {
    state.room++;
    enter(state, rooms[state.room]);
  }

  function choose(state, index, rooms) {
    const room = rooms[state.room];
    const choice = choices(state, room)[index];
    if (!choice || !affordable(state, choice)) return false;
    state.hp -= choice.cost?.hp ?? 0;
    state.tonics -= choice.cost?.tonics ?? 0;
    applyReward(state, choice.reward);
    if (state.phase === "loot" && relic(choice)) state.bag.push(choice.id);
    advance(state, rooms);
    state.log = [`Elegiste «${choice.name}».`];
    return true;
  }

  function beginPuzzle(state, rooms) {
    if (state.phase !== "event" && state.phase !== "rest") return false;
    const room = rooms[state.room];
    const challenge = trial(room);
    if (!challenge) return false;
    state.phase = "puzzle";
    if (challenge.kind === "word") {
      state.puzzle = { kind: "word", word: Math.floor(random(`${state.seed ?? state.day}/${room.id}/palabra`)() * challenge.words.length), guesses: [] };
    } else if (challenge.kind === "platform") {
      state.puzzle = { kind: "platform", lives: courses.dimensions.lives, runes: [], checkpoint: 0 };
    } else {
      state.puzzle = { kind: "survival", arena: survival.start(challenge.arena) };
    }
    state.log = [`Aceptaste «${challenge.name}».`];
    return true;
  }

  function resolvePuzzle(state, won, rooms) {
    if (state.phase !== "puzzle") return false;
    const challenge = trial(rooms[state.room]);
    const progress = state.puzzle;
    progress.won = won;
    if (won) {
      applyReward(state, challenge.reward);
      state.log = [`Superaste «${challenge.name}» y cobraste la recompensa.`];
    } else {
      const lost = Math.min(state.hp, challenge.penalty);
      state.hp -= lost;
      state.log = [`Fallaste «${challenge.name}» y perdiste ${lost} de vida.`];
    }
    if (progress.kind === "word") state.log.push(`La palabra era «${challenge.words[progress.word][0]}».`);
    if (won && progress.kind === "survival") {
      state.log.push(`Aguantaste ${survival.field.seconds} segundos y retiraste del servicio a ${progress.arena.cleared} bichos.`);
    } else if (progress.kind === "survival") {
      state.log.push(`Llegaste a ${Math.floor(progress.arena.elapsed)} de ${survival.field.seconds} segundos.`);
    }
    state.phase = state.hp === 0 ? "lost" : "puzzle-result";
    return true;
  }

  function submitWord(state, value, rooms) {
    if (state.phase !== "puzzle" || state.puzzle.kind !== "word") return null;
    const guess = puzzles.normalizeWord(value);
    const progress = state.puzzle;
    const challenge = trial(rooms[state.room]);
    const word = challenge.words[progress.word][0];
    if (guess.length !== word.length || !/^[A-ZÑ]+$/.test(guess)) return "invalid";
    if (progress.guesses.includes(guess)) return "repeat";
    progress.guesses.push(guess);
    if (guess === word || progress.guesses.length === (challenge.attempts ?? puzzles.wordAttempts)) resolvePuzzle(state, guess === word, rooms);
    else state.log = [`Probaste «${guess}».`];
    return "accepted";
  }

  function stepPuzzle(state, player, input, seconds, rooms) {
    if (state.phase !== "puzzle" || state.puzzle.kind !== "platform") return null;
    const challenge = trial(rooms[state.room]);
    const progress = state.puzzle;
    const event = courses.step(challenge.level, player, input, seconds, progress.runes);
    if (!event) return null;
    if (event.type === "rune") {
      progress.runes.push(event.rune);
      progress.checkpoint = challenge.level.runes[event.rune].ledge;
      state.log = [`Recogiste el sello ${progress.runes.length} de ${challenge.level.runes.length}.`];
    } else if (event.type === "fall") {
      progress.lives--;
      if (progress.lives === 0) resolvePuzzle(state, false, rooms);
      else {
        Object.assign(player, courses.position(challenge.level, progress.checkpoint));
        const remaining = progress.lives === 1 ? "Te queda un intento." : `Te quedan ${progress.lives} intentos.`;
        state.log = [`${event.cause === "press" ? "Te alcanzó la prensa." : "Caíste."} ${remaining}`];
      }
    } else if (event.type === "goal") resolvePuzzle(state, true, rooms);
    return event.type;
  }

  function continuePuzzle(state, rooms) {
    if (state.phase !== "puzzle-result") return false;
    advance(state, rooms);
    return true;
  }

  function stepSurvival(state, input, seconds, rooms) {
    if (state.phase !== "puzzle" || state.puzzle.kind !== "survival") return null;
    const arena = state.puzzle.arena;
    const elapsed = arena.elapsed;
    const hp = arena.hp;
    const settings = trial(rooms[state.room]).arena;
    const outcome = survival.step(arena, settings, input, seconds);
    if (outcome) {
      resolvePuzzle(state, outcome === "won", rooms);
      return outcome;
    }
    if (arena.hp !== hp) {
      state.log = [`Recibes un impacto. Resistencia ${arena.hp} de ${survival.health(settings)}.`];
      return "hit";
    }
    if (!elapsed && arena.elapsed) {
      state.log = ["Empezó el turno de desalojo."];
      return "start";
    }
    return Math.floor(arena.elapsed) !== Math.floor(elapsed) ? "progress" : null;
  }

  function practice(action) {
    const rooms = [{ type: "fight", id: "keeper", region: 0, loot: [] }];
    const state = start("práctica", "barbarian", "mujer", "Vesper", rooms);
    const move = intent(state, rooms[0]);
    const damage = incoming(state, rooms[0], move);
    if (action) act(state, action, rooms);
    return { state, move, damage };
  }

  return {
    limits, combatPhases, endPhases, routeVersion, map, start, intent, incoming, act, choices, affordable, choose, practice, trial,
    beginPuzzle, submitWord, stepPuzzle, stepSurvival, forfeitPuzzle: (state, rooms) => resolvePuzzle(state, false, rooms), continuePuzzle,
  };
})(
  typeof module === "object" ? require("./contenido.js") : MunicipalContent,
  typeof module === "object" ? require("./puzles.js") : MunicipalPuzzles,
  typeof module === "object" ? require("./supervivencia.js") : Survival,
  typeof module === "object" ? require("./recorridos.js") : PlatformCourse,
);

if (typeof module === "object") module.exports = Dungeon;
