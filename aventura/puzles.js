"use strict";

const MunicipalPuzzles = (courses => {
  const wordAttempts = 6;
  const { makeLevel } = courses;

  const trials = {
    bath: {
      kind: "word", name: "La contraseña con goteras", flavor: "El escribiente dejó una pista antes de que la humedad se llevara el resto de la contraseña.",
      reward: { maxHp: 10, mending: 2 }, penalty: 9, safe: { maxHp: 3 },
      words: [
        ["VAPOR", "Sube del agua caliente. El tesorero se niega a pagarle el ascenso."],
        ["BRUMA", "Niebla ligera, apta para perder de vista a un supervisor."],
        ["AROMA", "El olor que delata qué se ha derramado, incluso bajo tres capas de tinta."],
        ["ROSAS", "Las flores con espinas que obstruyen el sumidero de la fuente."],
      ],
    },
    forge: {
      kind: "platform", name: "El puente provisional", flavor: "Cruza por las cornisas y recupera los dos sellos mientras llega el puente definitivo.",
      reward: { power: 4, armor: 1 }, penalty: 13, safe: { power: 1 },
      level: makeLevel([[16, 334, 124], [167, 276, 114], [302, 210, 111], [449, 151, 122], [576, 334, 128]], [1, 3], 4, "#efb56d"),
    },
    vintage: {
      kind: "word", name: "Inventario bebible", flavor: "El encargado guardó el lote bueno bajo contraseña. Dejó una pista en el libro de existencias.",
      reward: { tonics: 2, potency: 6 }, penalty: 10, safe: { potency: 2 },
      words: [
        ["TINTO", "Vino rojo. El encargado lo distingue de la tinta con una cucharilla."],
        ["COPAS", "Recipientes con pie que, tras un brindis, regresan vacíos al inventario."],
        ["LICOR", "Bebida destilada que la cantina registra como disolvente de preocupaciones."],
        ["MOSTO", "Zumo de uva antes de fermentar, cuando todavía llega puntual."],
      ],
    },
    masked: {
      kind: "platform", name: "Reclamación en la entreplanta", flavor: "Un sello ha acabado debajo de la pasarela. Desciende por la cornisa para recogerlo antes de subir al palco.",
      reward: { opener: 1, exploit: 5 }, penalty: 16, safe: { exploit: 1 },
      level: makeLevel([[16, 333, 136], [173, 274, 115], [292, 212, 135], [304, 300, 105], [450, 153, 119], [574, 247, 126]], [3, 4], 5, "#c5c5a2"),
    },
    mirrors: {
      kind: "platform", name: "Estantes sin escalera", flavor: "Recoge los dos sellos saltando de estante en estante. Los paraguas prestados siguen estando en paradero desconocido.",
      reward: { armor: 3, maxHp: 10 }, penalty: 16, safe: { maxHp: 4 },
      level: makeLevel([[14, 333, 121], [159, 251, 96], [254, 172, 105], [374, 234, 90], [488, 154, 106], [600, 248, 109]], [2, 4], 5, "#b6d2b1"),
    },
    incense: {
      kind: "survival", name: "Veinte segundos de fumigación",
      flavor: "La brigada aún está firmando la orden. Aguanta mientras los escarabajos le van echando tinta al asunto.",
      reward: { armor: 2, mending: 3 }, penalty: 17, safe: { armor: 1 }, arena: "fumigation",
    },
    rose: {
      kind: "platform", name: "Poda por triplicado", flavor: "Hay un sello bajo el puente del vivero. Reúne los tres y podrás presentar la poda por triplicado.",
      reward: { power: 5, mending: 3 }, penalty: 21, safe: { power: 1 },
      level: makeLevel([[16, 332, 113], [146, 253, 85], [249, 184, 92], [354, 264, 100], [366, 127, 101], [493, 192, 94], [610, 260, 96]], [2, 3, 5], 6, "#b8db88"),
    },
    oath: {
      kind: "word", name: "La cláusula perdida", flavor: "El cuervo se comió una palabra del juramento. Por suerte, se comió la misma en las tres copias.",
      reward: { maxHp: 18, tonics: 2 }, penalty: 19, safe: { maxHp: 4 },
      words: [
        ["PACTO", "Acuerdo entre dos partes y, por lo general, sus respectivos cuervos."],
        ["HONOR", "La guardia prefiere perder el escudo porque esto no tiene repuesto en almacén."],
        ["SELLO", "Impronta sobre cera que convierte un trozo de papel en trabajo para otra persona."],
        ["FIRMA", "La versión de tu nombre que hace que una promesa tenga consecuencias."],
        ["LLAVE", "Objeto de metal que abre cerraduras y pierde el encargado de cerrarlas."],
      ],
    },
    jewels: {
      kind: "survival", name: "Motín en el archivo",
      flavor: "Los dragones de papel han convocado una asamblea. Tienes veinte segundos hasta que el bedel cierre el armario.",
      reward: { power: 4, tonics: 2 }, penalty: 21, safe: { maxHp: 4 }, arena: "archive",
    },
  };

  const wordsByLength = {
    5: [
      ["ACTAS", "Las redacta quien apunta lo acordado en una reunión."],
      ["TASAS", "Cobros que se pagan al solicitar ciertos servicios públicos."],
      ["FIRMA", "Tu nombre, trazado al pie del documento para darle validez."],
      ["SELLO", "Impronta que deja un timbre sobre el papel o la cera."],
      ["FOLIO", "Una hoja de papel, sobre todo si está numerada."],
      ["CIFRA", "Signo que representa un número."],
      ["FECHA", "Día, mes y año que se anotan al presentar un impreso."],
      ["TINTA", "Líquido de la pluma y del sello."],
      ["PLUMA", "Instrumento de escritura que antes perteneció a un ave."],
      ["SOBRE", "Envoltura de papel donde viaja una carta."],
      ["TURNO", "Te toca cuando el ujier llama a tu número."],
      ["PAPEL", "Materia que escasea cuanto más se habla de reducir trámites."],
      ["SILLA", "El tesoro del que llega primero a la sala de espera."],
      ["CAJAS", "Contenedores con tapa donde duermen los expedientes."],
      ["TIZAS", "Barritas con las que el pregonero escribe en la pizarra."],
    ],
    6: [
      ["OFICIO", "Comunicado formal que envía una autoridad a otra."],
      ["LLAVES", "Cuelgan en la garita y abren distintas cerraduras."],
      ["GRAPAS", "Pequeñas piezas de metal que juntan varias hojas."],
      ["AVISOS", "Anuncios breves que se pegan en el tablón."],
      ["COPIAS", "Salieron del mismo molde que el original."],
      ["PLAZOS", "Se cumplen antes de que venza el tiempo concedido."],
      ["RECIBO", "Papel que demuestra que un pago ya se efectuó."],
      ["ESTADO", "Situación en que figura un expediente al consultarlo."],
      ["CUERDA", "Cordón grueso que el ujier usa para ordenar la cola."],
      ["CIERRE", "Momento en que la ventanilla baja la persiana."],
      ["RUEDAS", "Piezas redondas que permiten mover el andamio."],
      ["ANEXOS", "Documentos que se añaden al impreso principal."],
      ["CORREO", "Servicio por el que viajan los oficios entre departamentos."],
      ["PINCEL", "El rótulo de la puerta se pintó con este utensilio."],
      ["CAJERO", "Empleado que cobra las tasas y da el cambio."],
    ],
    7: [
      ["ARCHIVO", "Los expedientes descansan allí con la esperanza de que nadie pida el original."],
      ["IMPRESO", "Tiene casillas suficientes para casi cualquier respuesta."],
      ["TIMBRES", "Marcas oficiales que pueden convertir una hoja en un documento válido."],
      ["ESCRIBA", "Profesional que copia actas y acusa a la pluma de sus faltas de ortografía."],
      ["ACUERDO", "Lo firman dos partes cuando por fin dan por terminada la negociación."],
      ["BOLETIN", "Publicación que anuncia novedades y decisiones de un organismo."],
      ["OFICINA", "Lugar donde trabaja quien te manda a la ventanilla de al lado."],
      ["RESUMEN", "Versión abreviada de un informe, a menudo más larga que la reunión que lo produjo."],
      ["ALCALDE", "Persona que preside el ayuntamiento en este municipio."],
      ["CODIGOS", "Conjuntos de signos que permiten leer mensajes o clasificar fichas."],
      ["ENTREGA", "Acción de poner un expediente en manos del siguiente funcionario."],
      ["TINTERO", "Recipiente que alimenta a la pluma hasta que alguien lo vuelca."],
      ["FICHERO", "Mueble donde las fichas se guardan por orden alfabético."],
      ["GARITAS", "Casetas pequeñas desde las que los porteros vigilan la entrada."],
      ["PERITOS", "Especialistas que emiten informes sobre lo que conocen a fondo."],
    ],
  };

  function variant(base, kind, { tier, depth, rank, rng, usedWords, usedCourses }) {
    const challenge = { reward: base.reward, safe: base.safe, kind, tier, depth, penalty: 6 + Math.round(depth * 20) };
    if (kind === "platform") {
      const level = courses.variant(tier, depth, rng, ["#efb56d", "#b6d2b1", "#c6d989"][tier], usedCourses);
      return { ...challenge, name: level.name, level, flavor: "Reúne los sellos del expediente y cruza la reja. Cada sello recogido guarda un punto de control." };
    }
    if (kind !== "word") return challenge;
    const letters = tier + 5;
    const available = wordsByLength[letters].filter(([word]) => !usedWords.has(word));
    const answer = available[Math.floor(rng() * available.length)];
    usedWords.add(answer[0]);
    const titles = ["Palabra con acuse", "Clave de ventanilla", "El impreso cifrado", "La contraseña del ujier"];
    return {
      ...challenge, name: titles[Math.floor(rng() * titles.length)], words: [answer],
      attempts: 7 - Math.ceil(rank / 2),
      flavor: "Falta una palabra en el formulario. Usa la pista del margen para completarlo.",
    };
  }

  function normalizeWord(value) {
    return value.trim().toUpperCase().normalize("NFD").replace(/([AEIOU])\p{M}+/gu, "$1").normalize("NFC");
  }

  function gradeWord(guess, word) {
    const result = Array(word.length).fill("absent");
    const letters = new Map();
    for (let index = 0; index < result.length; index++) {
      const letter = word[index];
      if (letter === guess[index]) result[index] = "exact";
      else letters.set(letter, (letters.get(letter) ?? 0) + 1);
    }
    for (let index = 0; index < result.length; index++) {
      const letter = guess[index];
      if (result[index] === "exact" || !letters.get(letter)) continue;
      letters.set(letter, letters.get(letter) - 1);
      result[index] = "present";
    }
    return result;
  }

  return { trials, variant, wordAttempts, normalizeWord, gradeWord };
})(typeof module === "object" ? require("./recorridos.js") : PlatformCourse);

if (typeof module === "object") module.exports = MunicipalPuzzles;
