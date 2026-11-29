"use strict";

const { heroes, sexes, enemies, moves, events, items, regions } = MunicipalContent;
const { limits } = Dungeon;
const { gradeWord, wordAttempts } = MunicipalPuzzles;
const { dimensions: platform } = PlatformCourse;
const app = document.querySelector("#app");
const announcement = document.querySelector("#announcement");
const dateDisplay = document.querySelector("#daily-date");
const modes = {
  daily: { label: "Diaria", path: "#expedicion", storage: "mazmorra-en-tramite.diario.v1", description: "La misma ruta para todos hoy." },
  random: { label: "Aleatoria", path: "#aleatoria", storage: "mazmorra-en-tramite.aleatoria.v1", description: "Una ruta nueva en cada expedición." },
};
const previousStorageKey = "spicy-dungeon.diario.v1";
const dateLong = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const dateShort = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });
const today = () => new Date().toISOString().slice(0, 10);
const dateAtNoon = date => new Date(`${date}T12:00:00Z`);
const formatDate = date => dateLong.format(dateAtNoon(date));
const outcomeLabels = { won: "Victoria", lost: "Derrota", left: "Retirada", expired: "Caducada" };
const roomLabels = { fight: "Combate", boss: "Jefe", event: "Suceso", rest: "Descanso" };

let day = today();
let mode = "daily";
let rooms = Dungeon.map(day);
let routeKey = `${day}//${Dungeon.routeVersion}`;
const emptyBook = () => ({ version: 1, run: null, history: [] });
const books = { daily: emptyBook(), random: emptyBook() };
const snapshots = {};
let storageWarning = "";
let draft = { heroId: "barbarian", sex: "mujer", name: "" };
let practiceAction = "";
let stopRealtime;

function validIdentity(record) {
  return record && Object.hasOwn(heroes, record.heroId) && Object.hasOwn(sexes, record.sex)
    && typeof record.name === "string" && typeof record.day === "string" && Number.isFinite(+dateAtNoon(record.day));
}

function readBook(which = mode) {
  try {
    const current = localStorage.getItem(modes[which].storage);
    const raw = current ?? (which === "daily" ? localStorage.getItem(previousStorageKey) : null);
    if (snapshots[which] === raw) return false;
    const data = raw && JSON.parse(raw);
    if (data?.version === 1 && Array.isArray(data.history)) {
      const candidate = data.run;
      const validSeed = which === "random" ? /^[a-f0-9]{16}$/.test(candidate?.seed ?? "") : candidate?.seed == null;
      const run = validSeed && validIdentity(candidate) && Number.isInteger(candidate.room) && rooms[candidate.room] ? candidate : null;
      const history = data.history.filter(record => validIdentity(record) && Object.hasOwn(outcomeLabels, record.outcome));
      books[which] = { version: 1, run, history };
    } else if (!raw) {
      books[which] = emptyBook();
    }
    snapshots[which] = raw;
    if (!current && data?.version === 1) saveBook(which);
    return true;
  } catch {
    storageWarning = "El guardado local no está disponible en este navegador.";
    return false;
  }
}

function saveBook(which = mode) {
  try {
    const raw = JSON.stringify(books[which]);
    localStorage.setItem(modes[which].storage, raw);
    snapshots[which] = raw;
  } catch {
    storageWarning = "El navegador no ha podido guardar. Mantén esta pestaña abierta para conservar la expedición.";
  }
}

function finish(state, outcome, which = mode) {
  state.phase = outcome;
  const { day, heroId, sex, name, room, kills, damage } = state;
  books[which].history.unshift({ day, heroId, sex, name, room: room + 1, kills, damage, outcome, finishedAt: Date.now() });
}

function refreshDay() {
  const newDay = today();
  if (newDay !== day) readBook("daily");
  const daily = books.daily;
  if (newDay === day && (!daily.run || daily.run.day === day)) return false;
  if (daily.run && daily.run.day !== newDay) {
    if (!Dungeon.endPhases.includes(daily.run.phase)) finish(daily.run, "expired", "daily");
    daily.run = null;
    saveBook("daily");
  }
  day = newDay;
  dateDisplay.dateTime = day;
  dateDisplay.textContent = dateShort.format(dateAtNoon(day));
  return true;
}

function syncRoute(run) {
  const started = run?.day ?? day;
  const seed = run?.seed ?? null;
  const version = run ? run.rules ?? 1 : Dungeon.routeVersion;
  const key = `${started}/${seed ?? ""}/${version}`;
  if (key === routeKey) return;
  rooms = Dungeon.map(started, seed, version);
  routeKey = key;
}

function escapeHtml(value) {
  const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value).replace(/[&<>"']/g, character => entities[character]);
}

function icon(mark) {
  return `<span class="icon" aria-hidden="true">${mark}</span>`;
}

function art(file, lazy = false) {
  return `<img class="art" src="aventura/arte/${file}.webp" alt="" ${lazy ? 'loading="lazy"' : ""} decoding="async">`;
}

function heroArt(heroId, sex, lazy) {
  return art(`${sex}-${heroes[heroId].art}`, lazy);
}

function lifeBar(hp, max, type = "", label = "Vida") {
  return `<div class="life ${type}">
    <span>${label}</span><b>${hp} <span>/ ${max}</span></b>
    <progress aria-label="${label}" max="${max}" value="${hp}"></progress>
  </div>`;
}

function focusPips(focus) {
  return `<span class="pips" role="img" aria-label="${focus} de ${limits.focus} puntos de concentración">
    ${Array.from({ length: limits.focus }, (_, index) => `<i ${index < focus ? 'class="filled"' : ""}></i>`).join("")}
  </span>`;
}

function stats(state, className = "") {
  return `<dl class="stats ${className}">
    <div><dt>${icon("♥")} Vida</dt><dd>${state.maxHp ?? state.hp}</dd></div>
    <div><dt>${icon("†")} Ataque</dt><dd>${state.power}</dd></div>
    <div><dt>${icon("◇")} Armadura</dt><dd>${state.armor}</dd></div>
  </dl>`;
}

function modePicker() {
  return `<nav class="shell expedition-modes" aria-label="Modo de expedición">
    ${Object.entries(modes).map(([key, option]) => {
      const run = books[key].run;
      return `<a href="${option.path}" ${key === mode ? 'aria-current="page"' : ""}>
        <span><strong>${option.label}</strong>${run && !Dungeon.endPhases.includes(run.phase) ? "<small>En curso</small>" : ""}</span>
        <span class="mode-description">${option.description}</span>
      </a>`;
    }).join("")}
  </nav>`;
}

function lobby() {
  const { heroId, sex, name } = draft;
  const hero = heroes[heroId];
  return `<section class="cover" aria-labelledby="cover-title">
    <div class="shell cover-inner">
      <p class="eyebrow">${icon("✦")} Expedición ${modes[mode].label.toLowerCase()}</p>
      <h1 id="cover-title" tabindex="-1">Mazmorra <em>en trámite</em></h1>
      <p class="cover-lead">Te falta una firma. Recorre la mazmorra municipal antes de que alguien pida otra copia.</p>
      <div class="cover-actions">
        <button class="button primary" type="button" data-scroll="personaje">Crear personaje</button>
        <a class="button secondary" href="#como-jugar">Cómo jugar</a>
      </div>
      <ul class="cover-facts" aria-label="La expedición">
        <li>${icon("◇")} ${regions.length} departamentos</li>
        <li>${icon("✧")} ${rooms.length} salas</li>
        <li>${icon("♜")} ${regions.length} jefes</li>
      </ul>
    </div>
  </section>
  <section class="shell creation" aria-labelledby="personaje">
    <div class="section-heading">
      <h2 id="personaje" tabindex="-1">Crea tu personaje</h2>
      <p>Elige una clase, un sexo y el nombre con el que pasarás a las crónicas.</p>
    </div>
    <div class="creator">
      <figure class="creator-portrait">
        ${heroArt(heroId, sex)}
        <button class="button secondary portrait-expand" type="button" data-portrait>Ampliar retrato</button>
        <figcaption>
          <p class="eyebrow">${hero.role}</p>
          <strong>${hero.title[sex]}</strong>
          <p>${hero.flavor}</p>
        </figcaption>
      </figure>
      <form class="character-form" id="character-form">
        <fieldset>
          <legend>Clase</legend>
          <div class="class-grid">${Object.entries(heroes).map(([id, option]) => `
            <label class="class-option">
              <input type="radio" name="hero" value="${id}" ${heroId === id ? "checked" : ""}>
              <span class="class-card">${icon(option.icon)}<span><b>${option.title[sex]}</b><small>${option.role}</small></span></span>
            </label>`).join("")}
          </div>
        </fieldset>
        <fieldset>
          <legend>Sexo</legend>
          <div class="sex-grid">${Object.entries(sexes).map(([id, label]) => `
            <label class="sex-option"><input type="radio" name="sex" value="${id}" ${id === sex ? "checked" : ""}>
              <span>${label}</span>
            </label>`).join("")}</div>
        </fieldset>
        <section class="skill-preview" aria-label="Técnica de clase">
          ${icon("✦")}<div><strong>${hero.skill.name}</strong><p>${hero.skill.text}</p></div>
        </section>
        ${stats(hero)}
        <div class="name-field">
          <label for="character-name">Nombre del personaje</label>
          <input id="character-name" name="name" type="text" maxlength="${limits.name}" value="${escapeHtml(name)}" placeholder="P. ej., Felisa" required autocomplete="off">
        </div>
        <button class="button primary start-button" type="submit">Comenzar expedición</button>
      </form>
    </div>
    <dialog class="portrait-dialog" aria-label="Retrato de ${hero.title[sex]}">
      ${heroArt(heroId, sex, true)}
      <form method="dialog"><button class="button secondary" type="submit">Cerrar</button></form>
    </dialog>
  </section>`;
}

function roomHeading(state) {
  const room = rooms[state.room];
  const type = { loot: "Botín", puzzle: "Reto", "puzzle-result": "Resultado del reto" }[state.phase] ?? roomLabels[room.type];
  const markers = { fight: "†", event: "✧", rest: "☾", boss: "♜" };
  return `<header class="room-heading">
    <div>
      <p class="eyebrow">Departamento ${room.region + 1} de ${regions.length} · ${type}</p>
      <h1 tabindex="-1">${regions[room.region].name}</h1>
    </div>
    <div class="route" aria-label="Sala ${state.room + 1} de ${rooms.length}">
      <p>Sala <b>${state.room + 1}</b> / ${rooms.length}</p>
      <div class="route-track" aria-hidden="true">${regions.map((_, index) => `
        <span class="route-region">${rooms.map((step, roomIndex) => step.region === index ? `
          <i class="${roomIndex === state.room ? "current" : roomIndex < state.room ? "passed" : ""}">${markers[step.type]}</i>` : "").join("")}
        </span>`).join("")}</div>
    </div>
  </header>`;
}

function actionButton(action, label, text, options = {}) {
  const { mark, highlighted, disabled, trailing } = options;
  return `<button class="action ${highlighted ? "highlighted" : ""}" type="button" data-action="${action}" ${disabled ? "disabled" : ""}>
    ${mark ? icon(mark) : ""}<span class="action-copy"><strong>${label}</strong><small>${text}</small></span>
    ${trailing ? `<span class="action-trailing">${trailing}</span>` : ""}
  </button>`;
}

function intentDetails(move, damage, maxHp) {
  return [
    damage ? `${damage} de daño${move.hits > 1 ? ` en ${move.hits} golpes` : ""}` : "",
    move.block ? `Bloquea ${move.block} de daño` : "",
    move.heal ? `Recupera hasta ${Math.round(maxHp * move.heal)} de vida` : "",
    move.drain ? "Roba vida al impactar" : "",
    move.mark ? "Aplica Marca" : "",
    move.wound ? "Provoca Herida" : "",
  ].filter(Boolean).join(" · ");
}

function intentCard(move, damage, maxHp) {
  return `<div class="intent ${move.interruptible ? "interruptible" : ""}">
    <span class="eyebrow">Próximo movimiento</span>
    <strong>${move.name}</strong>
    <p>${intentDetails(move, damage, maxHp)}</p>
    ${move.interruptible ? `<span class="intent-tag">${icon("✧")} Interrumpible</span>` : ""}
  </div>`;
}

function duel(state, room) {
  const hero = heroes[state.heroId];
  const enemy = enemies[room.id];
  const combat = state.combat;
  const move = Dungeon.intent(state, room);
  const damage = Dungeon.incoming(state, room, move);
  return `<div class="battle-layout">
    <section class="fighters" aria-label="Combatientes">
      <figure class="fighter player">
        ${heroArt(state.heroId, state.sex)}
        <figcaption>
          <p class="eyebrow">${hero.title[state.sex]}</p>
          <h2>${escapeHtml(state.name)}</h2>
          ${lifeBar(state.hp, state.maxHp)}
          <div class="focus-line"><span>Concentración</span>${focusPips(combat.focus)}</div>
          ${(combat.wound || combat.mark) ? `<div class="condition-list">${combat.wound ? `<span>Herida · ${combat.wound} ${combat.wound === 1 ? "turno" : "turnos"}</span>` : ""}${combat.mark ? "<span>Marca</span>" : ""}</div>` : ""}
        </figcaption>
      </figure>
      <figure class="fighter opponent">
        ${art(`enemigo-${enemy.art}`)}
        <figcaption>
          <p class="eyebrow">${combat.enraged ? enemy.phase : room.type === "boss" ? "Jefatura" : "Rival"}</p>
          <h2>${enemy.name}</h2>
          ${lifeBar(combat.hp, combat.maxHp, "rival")}
          ${(combat.exposed || combat.burn) ? `<div class="condition-list">${combat.exposed ? "<span>Expuesto</span>" : ""}${combat.burn ? `<span>Recargo · ${combat.burn} ${combat.burn === 1 ? "turno" : "turnos"}</span>` : ""}</div>` : ""}
        </figcaption>
      </figure>
    </section>
    <aside class="combat-panel" aria-label="Acciones de combate">
      ${intentCard(move, damage, combat.maxHp)}
      <div class="combat-actions">
        ${actionButton("attack", "Atacar", "+1 concentración", { mark: "†" })}
        ${actionButton("guard", "Cubrirse", "Reduce el daño recibido · +2 concentración", { mark: "◇" })}
        ${actionButton("break", "Quebrar", move.interruptible ? "Cancela el movimiento anunciado" : "Medio ataque · ignora la guardia rival", { mark: "✧", highlighted: move.interruptible, disabled: !combat.focus, trailing: "1 ♦" })}
        ${actionButton("skill", hero.skill.name, hero.skill.text, { mark: hero.icon, disabled: combat.focus < limits.focus, trailing: `${limits.focus} ♦` })}
        ${actionButton("tonic", "Beber tónico", `Hasta ${limits.tonic + state.potency} de vida · ${state.tonics} en reserva`, { mark: "♢", disabled: !state.tonics || state.hp === state.maxHp })}
      </div>
    </aside>
  </div>`;
}

const effectLabels = {
  hp: "de vida", heal: "de vida", maxHp: "de vida máxima y actual", power: "de ataque", armor: "de armadura",
  opener: "de concentración al empezar combates", potency: "de curación por tónico",
  mending: "de vida al ganar combates", exploit: "de daño al golpear a un rival expuesto",
};

function effectText(effect, amount, cost = false) {
  const value = `${cost ? "−" : "+"}${amount}`;
  return effect === "tonics" ? `${value} ${amount === 1 ? "tónico" : "tónicos"}` : `${value} ${effectLabels[effect]}`;
}

function rewardText(values, isCost = false) {
  return Object.entries(values).map(([effect, amount]) => effectText(effect, amount, isCost)).join(" · ");
}

function trialType(challenge) {
  return { word: "Palabras", platform: "Plataformas", survival: "Supervivencia" }[challenge.kind];
}

function trialStakes(challenge) {
  return `<dl class="trial-stakes">
    <div><dt>Al superar el reto</dt><dd>${rewardText(challenge.reward)}</dd></div>
    <div><dt>Al fallarlo</dt><dd>${effectText("hp", challenge.penalty, true)}</dd></div>
  </dl>`;
}

function trialOffer(state, challenge) {
  const tier = ["Inicial", "Intermedia", "Avanzada"][challenge.tier];
  const details = challenge.kind === "word" ? `${challenge.words[0][0].length} letras · ${challenge.attempts ?? wordAttempts} intentos`
    : challenge.kind === "platform" ? `${challenge.level.runes.length} sellos · ${platform.lives} intentos`
      : `${Survival.field.seconds} segundos · ${Survival.health(challenge.arena)} de resistencia`;
  return `<section class="trial-offer">
    <p class="eyebrow">${trialType(challenge)}${tier ? ` · Dificultad ${tier.toLowerCase()}` : ""}</p>
    <h3>${challenge.name}</h3>
    <p class="trial-details">${details}</p>
    ${trialStakes(challenge)}
    ${state.hp <= challenge.penalty ? '<p class="trial-danger">Si fallas, se acaba la expedición.</p>' : ""}
    <button class="button primary" type="button" data-action="begin-puzzle">Jugar el reto</button>
  </section>`;
}

function scene(state, room) {
  const loot = state.phase === "loot";
  const enemy = enemies[room.id];
  const info = loot ? { name: "Elige tu botín", flavor: "El efecto de la pieza que elijas se aplica al recogerla." }
    : state.phase === "rest" ? regions[room.region].rest : events[room.id];
  const challenge = state.phase === "loot" ? null : Dungeon.trial(room);
  return `<div class="scene-layout">
    <figure class="room-art ${loot ? "loot-art" : ""}">
      ${art(loot ? `enemigo-${enemy.art}` : `sala-${info.art}`)}
      ${loot ? `<figcaption><p class="eyebrow">Rival vencido</p><strong>${enemy.name}</strong></figcaption>` : ""}
    </figure>
    <section class="scene-panel">
      <h2>${info.name}</h2>
      <p>${info.flavor}</p>
      <div class="scene-resources">
        ${lifeBar(state.hp, state.maxHp)}
        <span>${icon("♢")} ${state.tonics} ${state.tonics === 1 ? "tónico" : "tónicos"}</span>
      </div>
      ${challenge ? trialOffer(state, challenge) : ""}
      <div class="scene-options">${Dungeon.choices(state, room).map((choice, index) => {
        const allowed = Dungeon.affordable(state, choice);
        return `<button class="choice" type="button" data-action="choice" data-choice="${index}" ${allowed ? "" : "disabled"}>
          ${loot ? `<span class="relic-art">${art(`reliquia-${choice.id}`)}</span>` : icon("✧")}
          <span class="choice-copy"><strong>${challenge && state.phase === "event" ? "Pasar y cobrar" : choice.name}</strong>
            ${choice.flavor ? `<small>${choice.flavor}</small>` : ""}
            <span class="reward">${rewardText(choice.reward)}</span>
            ${choice.cost ? `<span class="cost">Coste ${rewardText(choice.cost, true)}${allowed ? "" : " · Insuficiente"}</span>` : ""}
          </span>
        </button>`;
      }).join("")}</div>
    </section>
  </div>`;
}

const wordStatus = { exact: "En su sitio", present: "En otro sitio", absent: "No aparece" };

function wordGrid(guesses, word, attempts) {
  return `<div class="word-grid" role="group" aria-label="Tablero de palabras" style="--letters: ${word.length}">
    ${Array.from({ length: attempts }, (_, index) => {
      const guess = guesses[index];
      const ratings = guess ? gradeWord(guess, word) : [];
      return `<div class="word-row" ${guess ? `aria-label="Intento ${index + 1}"` : 'aria-hidden="true"'}>
        ${Array.from({ length: word.length }, (_, column) => {
          const letter = guess?.[column];
          const rating = ratings[column];
          const content = letter ? `<span aria-hidden="true">${letter}</span><span class="visually-hidden">${letter} · ${wordStatus[rating]}</span>` : "";
          return `<span class="word-cell ${rating ?? ""}" ${rating ? `title="${wordStatus[rating]}"` : ""}>${content}</span>`;
        }).join("")}
      </div>`;
    }).join("")}
  </div>`;
}

function trialSidebar(state, challenge, room) {
  const scene = room.type === "rest" ? regions[room.region].rest : events[room.id];
  return `<aside class="trial-context panel">
    <div class="trial-art">${art(`sala-${scene.art}`)}</div>
    <div class="trial-context-body">
      <h3>Lo que está en juego</h3>
      ${trialStakes(challenge)}
      ${lifeBar(state.hp, state.maxHp)}
      <button class="button secondary forfeit-button" type="button" data-action="forfeit-puzzle">Rendirse y perder ${challenge.penalty} de vida</button>
    </div>
  </aside>`;
}

function wordPuzzle(state, challenge) {
  const { guesses, word } = state.puzzle;
  const [answer, clue] = challenge.words[word];
  const attempts = challenge.attempts ?? wordAttempts;
  return `<section class="word-panel panel">
    <div class="puzzle-intro">
      <p class="eyebrow">${trialType(challenge)}</p>
      <h2>${challenge.name}</h2>
      <p>${challenge.flavor} Tienes ${attempts} intentos para acertar una palabra de ${answer.length} letras.</p>
    </div>
    <p class="word-clue"><strong>Pista</strong> ${clue}</p>
    <div class="word-layout">
      ${wordGrid(guesses, answer, attempts)}
      <div class="word-meta">
        <ul class="word-legend">${Object.entries(wordStatus).map(([kind, label]) => `<li><i class="${kind}" aria-hidden="true"></i>${label}</li>`).join("")}</ul>
        <span class="puzzle-counter">${guesses.length} / ${attempts} intentos</span>
      </div>
    </div>
    <form id="word-form" class="word-form">
      <label for="word-input">Tu palabra</label>
      <div><input id="word-input" name="guess" type="text" autocomplete="off" spellcheck="false" autocapitalize="characters" maxlength="${answer.length}" required>
        <button class="button primary" type="submit">Probar palabra</button></div>
    </form>
  </section>`;
}

function platformPuzzle(state, challenge, room) {
  const keys = [["left", "A", "Izquierda"], ["right", "D", "Derecha"], ["jump", "W", "Saltar"], ["down", "S", "Descender"]];
  return `<section class="platform-panel panel">
    <div class="puzzle-intro">
      <p class="eyebrow">${trialType(challenge)}</p>
      <h2>${challenge.name}</h2>
      <p>${challenge.flavor}</p>
    </div>
    <div class="platform-hud">
      <span class="puzzle-counter">${icon("✧")} <b data-runes>${state.puzzle.runes.length} / ${challenge.level.runes.length}</b> sellos</span>
      <span class="puzzle-counter">${icon("♥")} <b data-lives>${state.puzzle.lives} / ${platform.lives}</b> intentos</span>
    </div>
    <div class="platform-stage game-stage" tabindex="0" aria-label="Tablero de plataformas" aria-describedby="platform-instructions">
      <div class="platform-backdrop">${art(`sala-${events[room.id].art}`)}</div>
      <canvas width="${platform.width}" height="${platform.height}" aria-hidden="true"></canvas>
    </div>
    <p id="platform-instructions" class="platform-instructions">Muévete con <kbd>A</kbd> y <kbd>D</kbd>, salta con <kbd>W</kbd> o espacio y baja por las cornisas con <kbd>S</kbd>.${challenge.level.ledges.some(ledge => ledge.feature === "crumble") ? " Las cornisas agrietadas ceden al pisarlas." : ""}${challenge.level.presses.length ? " Las prensas avisan en ámbar antes de bajar." : ""}</p>
    <div class="platform-controls" role="group" aria-label="Controles táctiles">
      ${keys.map(([action, key, label]) => `<button class="button secondary" type="button" data-game-control="${action}"><kbd>${key}</kbd> ${label}</button>`).join("")}
    </div>
  </section>`;
}

function survivalPuzzle(state, challenge, room) {
  const { width, height, seconds } = Survival.field;
  const health = Survival.health(challenge.arena);
  const { elapsed, hp } = state.puzzle.arena;
  const scene = room.type === "rest" ? regions[room.region].rest : events[room.id];
  const keys = [["left", "A", "Izquierda"], ["up", "W", "Subir"], ["down", "S", "Bajar"], ["right", "D", "Derecha"]];
  return `<section class="arena-panel panel" ${elapsed ? "data-started" : ""}>
    <div class="puzzle-intro">
      <p class="eyebrow">Supervivencia · ${seconds} segundos</p>
      <h2>${challenge.name}</h2>
      <p>${challenge.flavor}</p>
    </div>
    <div class="arena-hud">
      <div><span>Tiempo restante</span> <b data-arena-time>${Math.ceil(seconds - elapsed)} s</b>
        <progress aria-label="Tiempo transcurrido" max="${seconds}" value="${Math.floor(elapsed)}"></progress>
      </div>
      <span class="puzzle-counter">${icon("♥")} <b data-arena-hp>${hp} / ${health}</b> de resistencia</span>
    </div>
    <div class="arena-stage game-stage" tabindex="0" aria-label="Arena de supervivencia" aria-describedby="arena-instructions">
      <div class="platform-backdrop">${art(`sala-${scene.art}`)}</div>
      <canvas width="${width}" height="${height}" aria-hidden="true"></canvas>
      <p class="arena-standby">Muévete para empezar</p>
      <p class="arena-paused">Pulsa la arena para continuar</p>
    </div>
    <p id="arena-instructions" class="platform-instructions">Muévete con <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> o las flechas. El sello ataca automáticamente y se recarga más deprisa en movimiento.${challenge.arena?.spill ? " Sal de los círculos antes de que se derrame la tinta." : ""}</p>
    <div class="platform-controls" role="group" aria-label="Controles táctiles">
      ${keys.map(([action, key, label]) => `<button class="button secondary" type="button" data-game-control="${action}"><kbd>${key}</kbd> ${label}</button>`).join("")}
    </div>
  </section>`;
}

function puzzle(state, room) {
  const challenge = Dungeon.trial(room);
  if (state.phase === "puzzle-result") {
    const scene = room.type === "rest" ? regions[room.region].rest : events[room.id];
    return `<div class="scene-layout">
      <figure class="room-art">${art(`sala-${scene.art}`)}</figure>
      <section class="scene-panel trial-result ${state.puzzle.won ? "success" : "failure"}">
        <p class="eyebrow">${challenge.name}</p>
        <h2>${state.puzzle.won ? "Recompensa concedida" : "Reto fallido"}</h2>
        <p>${state.log.map(escapeHtml).join(" ")}</p>
        <strong>${state.puzzle.won ? rewardText(challenge.reward) : effectText("hp", challenge.penalty, true)}</strong>
        ${lifeBar(state.hp, state.maxHp)}
        <button class="button primary" type="button" data-action="continue-puzzle">Continuar expedición</button>
      </section>
    </div>`;
  }
  const games = { word: wordPuzzle, platform: platformPuzzle, survival: survivalPuzzle };
  return `<div class="puzzle-layout">${games[challenge.kind](state, challenge, room)}
    ${trialSidebar(state, challenge, room)}
  </div>`;
}

function equipment(state, opened) {
  return `<details class="equipment panel" ${opened ? "open" : ""}>
    <summary>Equipo y mejoras</summary>
    ${stats(state)}
    ${state.bag.length ? `<ul class="inventory">${state.bag.map(id => `<li>
      <span class="relic-art">${art(`reliquia-${id}`, true)}</span>
      <span><strong>${items[id].name}</strong><small>${rewardText(items[id].reward)}</small></span>
    </li>`).join("")}</ul>` : '<p class="muted">Aún no llevas reliquias.</p>'}
    <details class="retreat"><summary>Abandonar expedición</summary>
      <p>Tu intento se guardará en Crónicas como retirada.</p>
      <button class="button secondary" type="button" data-action="leave">Confirmar retirada</button>
    </details>
  </details>`;
}

function result(state) {
  const titles = { won: "Permiso concedido", lost: "Expediente archivado", left: "Retirada registrada" };
  return `<section class="shell page result-page">
    <figure class="result-art">${heroArt(state.heroId, state.sex)}</figure>
    <div class="result-copy">
      <p class="eyebrow">${outcomeLabels[state.phase]}</p>
      <h1 tabindex="-1">${titles[state.phase]}</h1>
      <p>${escapeHtml(state.name)} · ${heroes[state.heroId].title[state.sex]} · ${modes[mode].label} · ${formatDate(state.day)}</p>
      ${state.phase === "lost" && state.puzzle ? `<p>${state.log.map(escapeHtml).join(" ")}</p>` : ""}
      <dl class="result-metrics">
        <div><dt>Sala alcanzada</dt><dd>${state.room + 1} / ${rooms.length}</dd></div>
        <div><dt>Rivales vencidos</dt><dd>${state.kills}</dd></div>
        <div><dt>Daño infligido</dt><dd>${state.damage}</dd></div>
      </dl>
      <div class="cover-actions"><button class="button primary" type="button" data-action="retry">Nueva expedición</button>
        <a class="button secondary" href="#cronicas">Ver crónicas</a></div>
    </div>
  </section>`;
}

function game(state, equipmentOpen) {
  if (Dungeon.endPhases.includes(state.phase)) return result(state);
  const room = rooms[state.room];
  return `<div class="shell page expedition">
    ${roomHeading(state)}
    ${Dungeon.combatPhases.includes(state.phase) ? duel(state, room)
      : state.phase === "puzzle" || state.phase === "puzzle-result" ? puzzle(state, room) : scene(state, room)}
    <div class="battle-footer">
      <section class="turn-log panel" aria-label="Registro de la sala">
        <h2>${state.log.length ? "Último movimiento" : "Registro de la sala"}</h2>
        <p>${state.log.length ? state.log.map(escapeHtml).join(" ") : "Aún no has actuado en esta sala."}</p>
      </section>
      ${equipment(state, equipmentOpen)}
    </div>
  </div>`;
}

function bestiary() {
  return `<div class="shell page">
    <header class="page-heading"><h1 tabindex="-1">Bestiario</h1><p>Conoce los patrones de ataque del personal y de las plagas que figuran en nómina.</p></header>
    ${regions.map(region => `<section class="bestiary-region">
      <h2>${region.name}</h2>
      <div class="bestiary-grid">${[...region.enemies, region.boss].map(id => {
        const enemy = enemies[id];
        return `<article class="bestiary-card panel ${enemy.enraged ? "boss-card" : ""}">
          <div class="bestiary-art">${art(`enemigo-${enemy.art}`, true)}${enemy.enraged ? '<span class="art-badge">Jefe</span>' : ""}</div>
          <div class="bestiary-copy"><h3>${enemy.name}</h3><p>${enemy.flavor}</p>
            <details><summary>Patrón de ataque</summary>
              <ol>${enemy.pattern.map(move => `<li>${moves[move].name}${moves[move].interruptible ? " · Interrumpible" : ""}</li>`).join("")}</ol>
              ${enemy.enraged ? `<p>Al 50 % entra en <b>${enemy.phase}</b>.</p><ol>${enemy.enraged.map(move => `<li>${moves[move].name}${moves[move].interruptible ? " · Interrumpible" : ""}</li>`).join("")}</ol>` : ""}
            </details>
          </div>
        </article>`;
      }).join("")}</div>
    </section>`).join("")}
  </div>`;
}

function history() {
  const entries = Object.entries(books).flatMap(([key, book]) => book.history.map(record => ({ ...record, mode: key })));
  entries.sort((a, b) => (b.finishedAt ?? Date.parse(b.day)) - (a.finishedAt ?? Date.parse(a.day)));
  return `<div class="shell page history-page">
    <header class="page-heading"><h1 tabindex="-1">Crónicas</h1><p>Las expediciones terminadas en este navegador.</p></header>
    ${entries.length ? `<ol class="history-list">${entries.map(record => `<li class="history-row panel">
      <div class="history-portrait">${heroArt(record.heroId, record.sex, true)}</div>
      <div class="history-name"><h2>${escapeHtml(record.name)}</h2><p>${heroes[record.heroId].title[record.sex]} · ${sexes[record.sex]} · ${modes[record.mode].label}</p></div>
      <div class="history-progress"><span>Sala ${record.room} / ${rooms.length}</span><span>${record.kills} ${record.kills === 1 ? "rival vencido" : "rivales vencidos"}</span></div>
      <div class="history-outcome"><strong class="${record.outcome}">${outcomeLabels[record.outcome]}</strong><time datetime="${record.day}">${formatDate(record.day)}</time></div>
    </li>`).join("")}</ol>` : `<section class="empty panel">${icon("✧")}<h2>La primera página está en blanco</h2>
      <p>Cuando termine tu primera expedición, aquí verás su resultado y el nombre de tu personaje.</p>
      <a class="button secondary" href="${modes[mode].path}">Ir a la expedición</a>
    </section>`}
  </div>`;
}

function practiceResult() {
  const { state } = Dungeon.practice(practiceAction);
  return `<div class="practice-values">${lifeBar(state.hp, state.maxHp, "", "Tu vida")}
    ${lifeBar(state.combat.hp, state.combat.maxHp, "rival", "Vida del rival")}
    <div class="focus-line"><span>Concentración</span>${focusPips(state.combat.focus)}</div>
  </div><p class="practice-log">${state.log.length ? state.log.join(" ") : "Prueba una acción para ver qué sucede en este turno."}</p>`;
}

function guide() {
  const { state, move, damage } = Dungeon.practice();
  return `<div class="shell page guide-page">
    <header class="page-heading"><h1 tabindex="-1">Cómo jugar</h1><p>Lee el próximo movimiento, responde y usa tu técnica cuando tengas tres puntos de concentración.</p></header>
    <section class="guide-practice panel" aria-labelledby="practice-heading">
      <div class="practice-intro"><div class="practice-art">${art(`enemigo-${enemies.keeper.art}`)}</div>
        <div><h2 id="practice-heading">Prueba un turno</h2><p>El portero se prepara para embestir. Prueba las tres respuestas con la misma situación.</p></div>
      </div>
      <div class="practice-body">
        ${intentCard(move, damage, state.combat.maxHp)}
        <div class="practice-controls" aria-label="Acciones de práctica">
          <button class="button secondary" type="button" data-practice="attack" aria-pressed="${practiceAction === "attack"}">Atacar</button>
          <button class="button secondary" type="button" data-practice="guard" aria-pressed="${practiceAction === "guard"}">Cubrirse</button>
          <button class="button secondary" type="button" data-practice="break" aria-pressed="${practiceAction === "break"}">Quebrar</button>
        </div>
        <div id="practice-result" class="practice-result">${practiceResult()}</div>
      </div>
    </section>

    <section class="guide-section"><h2>Tus acciones</h2>
      <dl class="guide-actions panel">
        <div><dt>${icon("†")} Atacar</dt><dd>Inflige tu daño base y gana <b>1 punto</b> de concentración.</dd></div>
        <div><dt>${icon("◇")} Cubrirse</dt><dd>Reduce el daño directo en torno a un 70 % y gana <b>2 puntos</b>.</dd></div>
        <div><dt>${icon("✧")} Quebrar</dt><dd>Cuesta <b>1 punto</b>. Inflige medio ataque, ignora la guardia y cancela los movimientos interrumpibles. Al cancelar, dejas al rival expuesto.</dd></div>
        <div><dt>${icon("✦")} Técnica</dt><dd>Cuesta <b>${limits.focus} puntos</b>. Cada clase tiene una técnica propia. Empiezas los combates con un punto, ampliable con reliquias.</dd></div>
        <div><dt>${icon("♢")} Beber tónico</dt><dd>Consume un turno y un frasco. Recupera hasta <b>${limits.tonic} de vida</b>, ampliable con reliquias.</dd></div>
      </dl>
    </section>

    <section class="guide-section"><h2>Estadísticas y estados</h2>
      <div class="guide-stats">
        <article class="panel"><h3>${icon("♥")} Vida</h3><p>Cuánto puedes resistir. La expedición acaba si llega a cero.</p>${lifeBar(72, 105)}</article>
        <article class="panel"><h3>${icon("†")} Ataque</h3><p>Daño base de tu golpe normal. La guardia rival lo reduce.</p><b class="example-value">16</b></article>
        <article class="panel"><h3>${icon("◇")} Armadura</h3><p>Resta esta cantidad a cada golpe directo que recibes, hasta un mínimo de uno antes de cubrirte.</p><b class="example-value">2</b></article>
      </div>
      <details class="guide-conditions panel"><summary>Qué significa cada estado</summary>
        <dl>
          <div><dt>Expuesto</dt><dd>El rival recibe un 50 % más de daño en tu próximo golpe.</dd></div>
          <div><dt>Marca</dt><dd>El siguiente golpe directo que recibes inflige un 50 % más de daño.</dd></div>
          <div><dt>Herida</dt><dd>Pierdes ${limits.wound} de vida al final de cada uno de tus próximos dos turnos.</dd></div>
          <div><dt>Recargo</dt><dd>La tasación inflige ${limits.burn} de daño durante tres turnos antes de que responda el rival.</dd></div>
        </dl>
      </details>
    </section>

    <section class="guide-section"><h2>La expedición</h2>
      <div class="guide-route panel">
        <div><h3>Combates y botín</h3><p>Cada victoria recupera hasta ${limits.recovery} de vida de base y te deja elegir botín. Los jefes cambian de patrón al perder la mitad de su vida.</p></div>
        <div><h3>Sucesos y descanso</h3><p>Elige un beneficio al entrar en un suceso. Antes de cada jefe puedes descansar o reponer tónicos.</p></div>
        <div><h3>Diaria o aleatoria</h3><p>La diaria comparte la misma ruta de ${rooms.length} salas hasta las 00:00 UTC. La aleatoria genera una ruta cada vez que empiezas. Puedes guardar una partida de cada modo en este navegador.</p></div>
      </div>
    </section>
    <section class="guide-section"><h2>Retos opcionales</h2>
      <div class="guide-route guide-retos panel">
        <div><h3>Tú eliges el riesgo</h3><p>Los retos se complican y el coste de fallar sube al acercarte al final. Antes de aceptar verás la recompensa y la vida que arriesgas. Puedes pasar y cobrar la mejora segura.</p></div>
        <div><h3>Palabras</h3><p>Usa la pista y las marcas de cada letra. En los primeros despachos buscas palabras de cinco letras. En el Archivo pueden ser de siete y tienes menos intentos.</p></div>
        <div><h3>Plataformas</h3><p>Recoge los sellos para abrir la reja. Usa <kbd>A</kbd> y <kbd>D</kbd> para moverte, <kbd>W</kbd> para saltar y <kbd>S</kbd> para bajar. Fíjate en los raíles, las grietas y los avisos de las prensas.</p></div>
        <div><h3>Supervivencia</h3><p>Aguanta ${Survival.field.seconds} segundos con WASD, flechas o los botones táctiles. El sello ataca solo. Más adelante las oleadas llegan antes y hay que esquivar los derrames de tinta.</p></div>
      </div>
    </section>
    <a class="button primary" href="${modes[mode].path}">Ir a la expedición</a>
  </div>`;
}

function pageName() {
  return ["#como-jugar", "#bestiario", "#cronicas"].includes(location.hash) ? location.hash : modes[mode].path;
}

function render() {
  if (location.hash === modes.random.path) mode = "random";
  else if (!location.hash || location.hash === modes.daily.path) mode = "daily";
  refreshDay();
  stopRealtime?.();
  stopRealtime = undefined;
  const { run } = books[mode];
  syncRoute(run);
  const page = pageName();
  const equipmentOpen = app.querySelector(".equipment")?.open;
  dateDisplay.dateTime = day;
  dateDisplay.textContent = dateShort.format(dateAtNoon(day));
  document.querySelectorAll("[data-expedition-link]").forEach(link => { link.href = modes[mode].path; });
  document.querySelectorAll(".topbar nav a").forEach(link => {
    if (link.hash === page) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  const pages = { "#como-jugar": guide, "#bestiario": bestiary, "#cronicas": history };
  app.innerHTML = (storageWarning ? `<p class="shell save-warning" role="status">${storageWarning}</p>` : "")
    + (pages[page]?.() ?? (modePicker() + (run ? game(run, equipmentOpen) : lobby())));
  const realtimePanel = app.querySelector(".platform-panel, .arena-panel");
  if (realtimePanel) mountRealtime(realtimePanel, run);
}

function focusHeading() {
  window.scrollTo(0, 0);
  const target = app.querySelector(".game-stage") ?? app.querySelector("h1");
  target?.focus({ preventScroll: true });
}

function changedBeforeAction() {
  const foundSave = readBook();
  const foundNewDay = refreshDay();
  if (!foundSave && !(foundNewDay && (mode === "daily" || pageName() === "#cronicas"))) return false;
  render();
  return true;
}

function commitAction(state) {
  if (Dungeon.endPhases.includes(state.phase)) finish(state, state.phase);
  announcement.textContent = state.log.join(" ");
  saveBook();
}

function mountRealtime(panel, state) {
  const challenge = Dungeon.trial(rooms[state.room]);
  const platformTrial = challenge.kind === "platform";
  const health = platformTrial ? null : Survival.health(challenge.arena);

  function updated(change) {
    if (!change || changedBeforeAction()) return null;
    if (change === "progress") saveBook();
    else commitAction(state);
    if (state.phase !== "puzzle") {
      render();
      focusHeading();
      return change;
    }
    if (platformTrial) {
      panel.querySelector("[data-lives]").textContent = `${state.puzzle.lives} / ${platform.lives}`;
      panel.querySelector("[data-runes]").textContent = `${state.puzzle.runes.length} / ${challenge.level.runes.length}`;
    } else {
      const { elapsed, hp } = state.puzzle.arena;
      const { seconds } = Survival.field;
      panel.toggleAttribute("data-started", elapsed > 0);
      panel.querySelector("[data-arena-time]").textContent = `${Math.ceil(seconds - elapsed)} s`;
      panel.querySelector("[data-arena-hp]").textContent = `${hp} / ${health}`;
      panel.querySelector(".arena-hud progress").value = Math.floor(elapsed);
    }
    if (change !== "progress") app.querySelector(".turn-log p").textContent = state.log.join(" ");
    return change;
  }

  stopRealtime = platformTrial
    ? PlatformView.mount(panel, challenge.level, state.puzzle, (player, input, seconds) => updated(Dungeon.stepPuzzle(state, player, input, seconds, rooms)))
    : SurvivalView.mount(panel, state.puzzle.arena, (input, seconds) => updated(Dungeon.stepSurvival(state, input, seconds, rooms)));
}

app.addEventListener("input", event => {
  if (event.target.id === "character-name") draft.name = event.target.value;
  if (["character-name", "word-input"].includes(event.target.id)) event.target.setCustomValidity("");
});

app.addEventListener("change", event => {
  const { name, value } = event.target;
  if (name === "hero") draft.heroId = value;
  else if (name === "sex") draft.sex = value;
  else return;
  render();
  app.querySelector(`input[name="${name}"]:checked`)?.focus({ preventScroll: true });
});

app.addEventListener("submit", event => {
  const book = books[mode];
  if (event.target.id === "word-form") {
    event.preventDefault();
    if (changedBeforeAction() || !book.run) return;
    const field = event.target.elements.namedItem("guess");
    const accepted = Dungeon.submitWord(book.run, field.value, rooms);
    if (accepted !== "accepted") {
      field.setCustomValidity(accepted === "repeat" ? "Ya probaste esa palabra." : `Escribe ${field.maxLength} letras.`);
      field.reportValidity();
      return;
    }
    commitAction(book.run);
    render();
    if (book.run.phase === "puzzle") app.querySelector("#word-input")?.focus({ preventScroll: true });
    else focusHeading();
    return;
  }
  if (event.target.id !== "character-form") return;
  event.preventDefault();
  if (changedBeforeAction() || book.run) return;
  const nameField = event.target.elements.namedItem("name");
  const seed = mode === "random" ? Array.from(crypto.getRandomValues(new Uint32Array(2)), part => part.toString(16).padStart(8, "0")).join("") : null;
  const state = Dungeon.start(day, draft.heroId, draft.sex, nameField.value, seed ? undefined : rooms, seed);
  if (!state) {
    nameField.setCustomValidity("Escribe un nombre para tu personaje.");
    nameField.reportValidity();
    return;
  }
  book.run = state;
  saveBook();
  render();
  focusHeading();
});

app.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.scroll) {
    const target = document.getElementById(button.dataset.scroll);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    return;
  }
  if (button.hasAttribute("data-portrait")) {
    app.querySelector(".portrait-dialog").showModal();
    return;
  }
  if (button.dataset.practice) {
    practiceAction = button.dataset.practice;
    app.querySelectorAll("[data-practice]").forEach(control => control.setAttribute("aria-pressed", String(control === button)));
    app.querySelector("#practice-result").innerHTML = practiceResult();
    announcement.textContent = app.querySelector(".practice-log").textContent;
    return;
  }
  const { action, choice } = button.dataset;
  const book = books[mode];
  if (!action || changedBeforeAction() || !book.run) return;
  const state = book.run;
  const oldPhase = state.phase;
  const oldRoom = state.room;

  if (action === "retry" && Dungeon.endPhases.includes(state.phase)) {
    draft = { heroId: state.heroId, sex: state.sex, name: state.name };
    book.run = null;
    saveBook();
  } else if (action === "leave" && !Dungeon.endPhases.includes(state.phase)) {
    finish(state, "left");
    saveBook();
  } else {
    const commands = {
      choice: () => Dungeon.choose(state, Number(choice), rooms),
      "begin-puzzle": () => Dungeon.beginPuzzle(state, rooms),
      "forfeit-puzzle": () => Dungeon.forfeitPuzzle(state, rooms),
      "continue-puzzle": () => Dungeon.continuePuzzle(state, rooms),
    };
    const changed = commands[action]?.() ?? Dungeon.act(state, action, rooms);
    if (!changed) return;
    commitAction(state);
  }
  render();
  if (!book.run || state.phase !== oldPhase || state.room !== oldRoom) {
    focusHeading();
  } else {
    const next = app.querySelector(`[data-action="${action}"]:enabled`) ?? app.querySelector('[data-action="attack"]');
    next?.focus({ preventScroll: true });
  }
});

window.addEventListener("hashchange", () => { render(); focusHeading(); });
window.addEventListener("storage", event => {
  const changed = Object.keys(modes).filter(key => (event.key === modes[key].storage || event.key === null) && readBook(key));
  if (changed.includes(mode) || (changed.length && pageName() === "#cronicas")) render();
  else if (changed.length) {
    const picker = app.querySelector(".expedition-modes");
    if (picker) picker.outerHTML = modePicker();
  }
});
window.addEventListener("focus", changedBeforeAction);
setInterval(() => { if (refreshDay() && (mode === "daily" || pageName() === "#cronicas")) render(); }, 15000);
readBook("daily");
readBook("random");
render();
