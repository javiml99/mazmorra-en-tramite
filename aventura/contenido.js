"use strict";

const MunicipalContent = (() => {
  const heroes = {
    barbarian: {
      art: 0, icon: "✹", title: { mujer: "Demoledora", hombre: "Demoledor" }, role: "Fuerza bruta",
      flavor: "Su licencia permite retirar tabiques. La de ponerlos sigue en trámite desde el derribo del despacho correspondiente.",
      hp: 105, power: 16, armor: 2,
      skill: { name: "Derribo autorizado", text: "Casi duplica el daño e ignora la guardia rival.", multiplier: 1.9, pierce: true },
    },
    paladin: {
      art: 1, icon: "✧", title: { mujer: "Inspectora", hombre: "Inspector" }, role: "Resistencia",
      flavor: "Su armadura cumple treinta y siete ordenanzas. La mayoría se aprobaron después de que se la pusiera.",
      hp: 100, power: 12, armor: 4,
      skill: { name: "Inspección en firme", text: "Golpea, recupera hasta 14 de vida y reduce a la mitad la respuesta rival.", multiplier: 1.2, heal: 14, protection: 0.5 },
    },
    rogue: {
      art: 2, icon: "†", title: { mujer: "Cerrajera", hombre: "Cerrajero" }, role: "Esquiva",
      flavor: "Cobra por abrir puertas. Conservar la cerradura se factura aparte.",
      hp: 82, power: 17, armor: 1,
      skill: { name: "Llave maestra", text: "Golpea con fuerza y esquiva todo el daño directo de este turno.", multiplier: 1.45, protection: 0 },
    },
    witch: {
      art: 3, icon: "☾", title: { mujer: "Tasadora", hombre: "Tasador" }, role: "Magia fiscal",
      flavor: "Declara ingresos en especie. Las especies más pequeñas caben en un sobre.",
      hp: 86, power: 15, armor: 2,
      skill: { name: "Recargo compuesto", text: "Golpea y aplica un recargo de 5 de daño durante 3 turnos, incluido este.", multiplier: 1.1, burn: 3 },
    },
    alchemist: {
      art: 4, icon: "♢", title: { mujer: "Boticaria", hombre: "Boticario" }, role: "Remedios",
      flavor: "Prueba los remedios en sí. Hasta ahora ha conseguido seguir siendo la misma persona la mayor parte del tiempo.",
      hp: 92, power: 14, armor: 3,
      skill: { name: "Remedio de urgencia", text: "Golpea, recupera hasta 8 de vida y elimina Herida y Marca.", multiplier: 1.25, heal: 8, cleanse: true },
    },
    bard: {
      art: 5, icon: "♪", title: { mujer: "Pregonera", hombre: "Pregonero" }, role: "Control",
      flavor: "Tiene un contrato para anunciar la hora. Quien quiere silencio debe presentar una solicitud por escrito.",
      hp: 90, power: 14, armor: 2,
      skill: { name: "Turno preferente", text: "Golpea y corta movimientos interrumpibles. Si el rival responde, hace la mitad de daño.", multiplier: 1.35, interrupt: true, protection: 0.5 },
    },
  };

  const sexes = { mujer: "Mujer", hombre: "Hombre" };

  const moves = {
    slash: { name: "Objeción", power: 1 },
    counter: { name: "Guardia con derecho a réplica", power: 0.85, block: 9 },
    lunge: { name: "Embestida de última hora", power: 1.85, interruptible: true },
    chain: { name: "Tirón del cordón", power: 1.25, wound: true, interruptible: true },
    cover: { name: "Ventanilla cerrada", block: 15 },
    double: { name: "Golpe por duplicado", power: 0.75, hits: 2 },
    elixir: { name: "Pausa para el té", heal: 0.18, interruptible: true },
    sweep: { name: "Barrido de expedientes", power: 1.55 },
    veil: { name: "Sello de inadmisión", power: 0.65, mark: true, interruptible: true },
    siphon: { name: "Cobro retroactivo", power: 1.25, drain: 0.75, interruptible: true },
    mirror: { name: "Apantallamiento", block: 12, power: 0.6 },
    song: { name: "Permiso retribuido", heal: 0.2, interruptible: true },
    frenzy: { name: "Prisa por cierre", power: 0.95, hits: 2 },
    thorns: { name: "Corte de papel", power: 1, wound: true },
    thornBurst: { name: "Alud de anexos", power: 1.6, wound: true, interruptible: true },
    royal: { name: "Orden de desalojo", power: 1.7, mark: true },
  };

  // The columns of each row in the bestiary atlas match the region's encounters.
  const enemies = {
    duelist: { art: 0, name: "Ujier del Cordón", flavor: "Le pidieron que vigilara la cola. Ella entendió que debía entrenarla.", hp: 51, power: 11, pattern: ["slash", "counter", "lunge"] },
    keeper: { art: 1, name: "Portero de Tres Turnos", flavor: "Lleva todas las llaves. La de su casa es la que abre la puerta más misteriosa.", hp: 58, power: 12, pattern: ["lunge", "slash", "chain", "cover"] },
    salamander: { art: 2, name: "Salamandra de Actas", flavor: "La contrataron para destruir duplicados. La mesa de originales llevaba la etiqueta torcida.", hp: 54, power: 10, pattern: ["double", "elixir", "sweep"] },
    ember: { art: 3, name: "Jefa de Ventanilla", flavor: "Su sello tiene dos caras. Ambas dicen que falta un papel.", hp: 108, power: 14, pattern: ["chain", "counter", "sweep"], enraged: ["lunge", "frenzy", "elixir"], phase: "Horario de cierre" },
    shade: { art: 4, name: "Perito de lo Imposible", flavor: "Informa sobre humedades, grietas y la permeabilidad de sus propias paredes.", hp: 67, power: 14, pattern: ["veil", "slash", "mirror", "lunge"] },
    moth: { art: 5, name: "Polilla Certificada", flavor: "Tiene permiso para comerse los impresos siempre que deje el resguardo.", hp: 65, power: 13, pattern: ["siphon", "double", "song", "slash"] },
    aerialist: { art: 6, name: "Recadero Urgentísimo", flavor: "Clasifica los encargos en urgentes y los que ya debería haber entregado.", hp: 70, power: 14, pattern: ["double", "mirror", "frenzy"] },
    maestro: { art: 7, name: "Directora de Incidencias", flavor: "Creó una comisión para estudiar la lentitud de las comisiones. Sigue reuniéndose los jueves.", hp: 131, power: 16, pattern: ["veil", "frenzy", "song"], enraged: ["siphon", "mirror", "sweep", "frenzy"], phase: "Reunión extraordinaria" },
    knight: { art: 8, name: "Bedel de Latón", flavor: "Le dieron cuerda para custodiar el archivo. Desde entonces pide vacaciones en intervalos de quince minutos.", hp: 81, power: 17, pattern: ["cover", "sweep", "counter", "lunge"] },
    oracle: { art: 9, name: "Oráculo del Anexo B", flavor: "Vio hace quince años que hoy le faltaría un anexo. Solicitó una copia. Está a punto de llegar.", hp: 77, power: 16, pattern: ["mirror", "veil", "royal", "song"] },
    thorn: { art: 10, name: "Seto Administrativo", flavor: "El jardinero pidió permiso para podarlo. El seto ha aprendido a recurrir la solicitud.", hp: 86, power: 16, pattern: ["thorns", "thornBurst", "double", "counter"] },
    queen: { art: 11, name: "Archivera Mayor", flavor: "Firmará tu permiso en cuanto acredites que el cuervo que te envió tiene competencia para enviar gente.", hp: 157, power: 19, pattern: ["royal", "siphon", "mirror", "sweep"], enraged: ["thornBurst", "frenzy", "royal", "siphon"], phase: "Última instancia" },
  };

  const events = {
    bath: { art: 0, name: "La fuente de los escribientes", flavor: "Alguien conectó la fuente al suministro de tinta. Ahorra paseos y tiñe las manos por igual." },
    forge: { art: 1, name: "El taller de troqueles", flavor: "Fabrican sellos al otro lado del foso. El puente figura como entregado en tres copias." },
    vintage: { art: 2, name: "El almacén de los tónicos", flavor: "Cada botella tiene una ficha. La ficha de la botella sin ficha está al fondo, bajo llave." },
    masked: { art: 4, name: "Los palcos de reclamaciones", flavor: "Los balcones se construyeron para oír mejor al público. El público aprendió a apuntar." },
    mirrors: { art: 5, name: "La sección de objetos perdidos", flavor: "Se perdió una escalera. Por razones de inventario, la guardaron en el estante más alto." },
    incense: { art: 6, name: "El cuarto de fumigación", flavor: "Los escarabajos aprendieron a estampar su propia autorización de entrada." },
    rose: { art: 8, name: "El vivero de expedientes", flavor: "Plantaron ejemplares por triplicado. Ahora el jardín exige que lo poden por triplicado." },
    oath: { art: 9, name: "La mesa de juramentos", flavor: "Promesas a la izquierda, amenazas a la derecha. El cuervo se queda con las migas." },
    jewels: { art: 10, name: "El archivo desmadrado", flavor: "El papel reciclado ha aprendido a volver. A la dirección le preocupa que pida antigüedad." },
  };

  const items = [
    { name: "Abrecartas de urgencia", flavor: "También abre sobres ordinarios en caso de emergencia.", reward: { power: 2 } },
    { name: "Guantes de tramitación", flavor: "Se venden por pares. La garantía cubre una mano elegida al azar.", reward: { power: 3 } },
    { name: "Regla de medir agravios", flavor: "Le faltan dos centímetros por motivos reglamentarios.", reward: { power: 2, exploit: 2 } },
    { name: "Tapa de archivador", flavor: "Soporta golpes y la mayoría de auditorías.", reward: { armor: 2 } },
    { name: "Delantal homologado", flavor: "Dispone de bolsillos para los decretos que lo homologan.", reward: { armor: 1, maxHp: 7 } },
    { name: "Antifaz de anonimato", flavor: "El nombre del propietario figura bordado por dentro.", reward: { armor: 1, opener: 1 } },
    { name: "Lacre con pulso", flavor: "Queda bien con cartas de amor o certificados de buena salud.", reward: { maxHp: 13 } },
    { name: "Cinturón de herramientas", flavor: "Las herramientas se solicitan por separado.", reward: { maxHp: 10, mending: 2 } },
    { name: "Certificado de resistencia", flavor: "Recomendable llevarlo puesto cuando quieren comprobarlo.", reward: { maxHp: 16 } },
    { name: "Sello de daños previos", flavor: "Se aplica en la parte que ya estaba rota.", reward: { exploit: 4 } },
    { name: "Jarabe reforzante", flavor: "Una gota basta. La segunda debe declararse como comida.", reward: { potency: 8 } },
    { name: "Campana de mostrador", flavor: "Convoca atención o a quien estaba intentando evitarla.", reward: { opener: 1 } },
    { name: "Pluma de méritos", flavor: "Sirve para apuntarse los propios.", reward: { mending: 4 } },
    { name: "Tintero de urgencia", flavor: "Le quitaron el tapón para agilizar los trámites.", reward: { exploit: 3, mending: 2 } },
    { name: "Sales de oler plazos", flavor: "Reviven hasta a quien acaba de leer el calendario.", reward: { potency: 5, maxHp: 5 } },
    { name: "Dos dosis por duplicado", flavor: "La segunda copia también se bebe.", reward: { tonics: 2 } },
    { name: "Frasco de guardia", flavor: "Resérvese para después de levantar acta.", reward: { tonics: 1, heal: 13 } },
    { name: "Infusión de emergencia", flavor: "Alivia la urgencia y sabe a recordatorio.", reward: { heal: 30 } },
  ];

  const restOptions = [
    { name: "Tomar la pausa reglamentaria", reward: { heal: 40 } },
    { name: "Rellenar los frascos", reward: { tonics: 2 } },
  ];

  const regions = [
    { name: "Ventanillas de Acceso", enemies: ["duelist", "keeper", "salamander"], events: ["bath", "forge", "vintage"], boss: "ember",
      rest: { art: 3, name: "La sala del personal", flavor: "Hay té y una silla. A juzgar por la cola, la silla es el artículo más valioso del edificio.", options: restOptions } },
    { name: "Oficina de Reclamaciones", enemies: ["shade", "moth", "aerialist"], events: ["masked", "mirrors", "incense"], boss: "maestro",
      rest: { art: 7, name: "La cantina de incidencias", flavor: "El caldo del día está pendiente de clasificación. A efectos prácticos, se puede beber.", options: restOptions } },
    { name: "Archivo de Firmas", enemies: ["knight", "oracle", "thorn"], events: ["rose", "oath", "jewels"], boss: "queen",
      rest: { art: 11, name: "La última pausa", flavor: "Una tetera tibia espera ante el despacho. Tiene cita a las cinco y llegó a tiempo.", options: restOptions } },
  ];

  return { heroes, sexes, enemies, moves, events, items, regions };
})();

if (typeof module === "object") module.exports = MunicipalContent;
