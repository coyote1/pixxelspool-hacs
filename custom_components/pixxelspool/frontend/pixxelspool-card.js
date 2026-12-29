/*
 * The PixxelSpool card for Home Assistant dashboards: printers, AMS, the storage as a shelf of colors, what to buy.
 * It comes with the integration (card.py adds it to the dashboards) and finds its entities itself.
 * Idea and first version: mohoel. AGPL-3.0, like PixxelSpool.
 */
const CARD = "pixxelspool-card";
const LOGO = new URL("logo.svg", import.meta.url).href;
const NONE = new Set(["", "unknown", "unavailable", "none", "empty"]);      // "empty": an AMS slot without a spool
const BUSY = new Set(["prepare", "running", "pause", "slicing"]);
const LOW = 15;      // %: from here on a spool counts as nearly empty
const PARTS = ["printer", "ams", "storage", "shopping"];
// the cards in Home Assistant's list: all in one, or one part each. name and text are keys of TEXT
const KINDS = {
  "": { parts: PARTS, name: null, text: "d_all" },
  printer: { parts: ["printer", "ams"], name: "printers", text: "d_printer" },
  storage: { parts: ["storage"], name: "storage", text: "d_storage" },
  shopping: { parts: ["shopping"], name: "shop", text: "d_shopping" },
  mini: { parts: ["mini"], name: "mini", text: "d_mini" },
  next: { parts: ["next"], name: "next", text: "d_next" },
  find: { parts: ["find"], name: "find", text: "d_find" },
  list: { parts: ["list"], name: "list", text: "d_list" },
  low: { parts: ["low"], name: "lows", text: "d_low" },
  usage: { parts: ["usage"], name: "usage", text: "d_usage" },
};
const SORTS = ["brand", "material", "color", "number"];      // how the filament list can be sorted
const LOOKS = ["pixxelspool", "bubble", "theme"];
const PER_PRINTER = ["printer", "mini", "next"];      // parts that show printers
const tagOf = (kind) => (kind ? `pixxelspool-${kind}-card` : CARD);

const TEXT = {
  en: { list: "Filaments", d_list: "Every filament you have as a list, by brand, material, color or number", sort: "Sorted by", s_brand: "Brand", s_material: "Material", s_color: "Color", s_number: "Number",
    no_text: "Bambu Lab has no description for this code. Check the printer or the wiki.", short: "Not enough filament", short_of: "Not enough filament: {0}", drying: "Drying, {0} left", humid: "{0} % humidity, good up to {1} %",
    camera: "Camera", show_camera: "Always show the camera", no_cam: "No picture from the camera.", mini: "Mini", d_mini: "One line per printer: progress, time and the colors in the AMS", next: "Next print", d_next: "What comes next in the print queue, and the button to start it", find: "Find a spool", d_find: "Type or tap a color and its slot lights up on the shelf", lows: "Nearly empty", d_low: "The spools that run out soon, with what is left", usage: "Usage", d_usage: "Filament, cost and electricity of the last 7 days",
    bubble: "Bubble style", show_title: "Show the title", below: "Nearly empty from", until: "until {0}", plate: "Plate {0}", start: "Plate is empty, start", sure: "Really start?", sending: "Starting …", after: "Then: {0}", more: "{0} more", queue_none: "Nothing in the print queue", timed: "Starts by itself: {0}", when_done: "Its turn when the print is finished", when_done_at: "Its turn when the print is finished: {0}", held: "Assign the colors in PixxelSpool", in_app: "Open PixxelSpool", need_adv: "Needs “Advanced control” in PixxelSpool (Options).",
    search: "Color, number or material", hits: ["{0} match", "{0} matches"], no_hits: "Nothing found.", none_low: "All good, nothing is running low.", today: "Today", filament: "Filament", cost: "Cost", power: "Electricity", prints: ["{0} print", "{0} prints"], week: "7 days: {0}", no_days: "The last 7 days need PixxelSpool 1.4.0-beta.1 or newer.",
    h_white: "White", h_gray: "Gray", h_black: "Black", h_brown: "Brown beige", h_red: "Red", h_orange: "Orange", h_yellow: "Yellow gold", h_green: "Green", h_cyan: "Turquoise cyan", h_blue: "Blue", h_purple: "Purple violet", h_pink: "Pink magenta",
    shop: "Shopping", printers: "Printers & AMS", nothing: "Nothing to buy.", shelf: "Shelf", shelves: "All, to switch between", hint_title: "Leave it empty for the usual name",
    d_all: "Everything on one card: printers, AMS, storage and shopping", d_printer: "What is printing, when it is ready and the colors in the AMS", d_storage: "Your shelf as colors: tap one to see what is left", d_shopping: "Colors to buy and colors on the way",
    spools: ["{0} spool", "{0} spools"], free: "{0} free", slot: "Slot {0}", empty: "Empty", progress: "Progress", ready: "Ready at", left: "{0} left", layer: "Layer {0}/{1}",
    idle: "Ready", prepare: "Preparing", running: "Printing", pause: "Paused", finish: "Finished", failed: "Failed", slicing: "Slicing", offline: "Off", unknown: "Unknown",
    storage: "Storage", in_ams: "in the AMS", no_slot: "Without a slot", buy: "To buy", way: "On the way", colors: ["{0} color", "{0} colors"], open: "Show in PixxelSpool", close: "Close",
    e_need: "Needs “{0}” in PixxelSpool 1.4.0-beta.1 or newer (Options › Devices and connections › Home Assistant › In Home Assistant › Entities).", e_off: "Switched off in PixxelSpool: “{0}” (Options › Devices and connections › Home Assistant › In Home Assistant › Entities).",
    e_storage: "Spools in storage (list)", e_shopping: "To buy", e_used: "Filament today", no_printer: "No printer found.", no_such: "Printer “{0}” not found.", occupied: "Occupied",
    no_spools: "No spools in storage yet.", missing: "No PixxelSpool found. Set up the PixxelSpool integration first.", gone: "PixxelSpool can't be reached right now.",
    untagged: "Spool not assigned", refill: "Refill", tomorrow: "tomorrow", now: "printing",
    title: "Title", only: "Printer", all: "All printers", show_printer: "Show the print status", show_ams: "Show the AMS", show_storage: "Show the storage", show_shopping: "Show what to buy",
    style: "Look", pixxelspool: "PixxelSpool", theme: "Home Assistant theme" },
  de: { list: "Filamente", d_list: "Alle Filamente als Liste, nach Hersteller, Material, Farbe oder Nummer", sort: "Sortiert nach", s_brand: "Hersteller", s_material: "Material", s_color: "Farbe", s_number: "Nummer",
    no_text: "Bambu Lab hat zu diesem Code keine Beschreibung. Schau am Drucker oder im Wiki nach.", short: "Filament reicht nicht", short_of: "Filament reicht nicht: {0}", drying: "Trocknet, noch {0}", humid: "{0} % Feuchte, gut bis {1} %",
    camera: "Kamera", show_camera: "Kamera immer zeigen", no_cam: "Kein Bild von der Kamera.", mini: "Mini", d_mini: "Eine Zeile je Drucker: Fortschritt, Uhrzeit und die Farben im AMS", next: "Nächster Druck", d_next: "Was in der Warteschlange als Nächstes dran ist, mit Knopf zum Starten", find: "Rolle finden", d_find: "Farbe eintippen oder antippen, und das Fach leuchtet im Regal auf", lows: "Fast leer", d_low: "Die Rollen, die bald ausgehen, mit Restgewicht", usage: "Verbrauch", d_usage: "Filament, Kosten und Strom der letzten 7 Tage",
    bubble: "Bubble-Stil", show_title: "Titel zeigen", below: "Fast leer ab", until: "bis {0}", plate: "Platte {0}", start: "Platte ist leer, starten", sure: "Wirklich starten?", sending: "Wird gestartet …", after: "Danach: {0}", more: "{0} weitere", queue_none: "Nichts in der Warteschlange", timed: "Startet von selbst: {0}", when_done: "Dran, wenn der Druck fertig ist", when_done_at: "Dran, wenn der Druck fertig ist: {0}", held: "Farben in PixxelSpool zuordnen", in_app: "PixxelSpool öffnen", need_adv: "Dafür muss in PixxelSpool „Erweiterte Steuerung“ an sein (Optionen).",
    search: "Farbe, Nummer oder Material", hits: ["{0} Treffer", "{0} Treffer"], no_hits: "Nichts gefunden.", none_low: "Alles im grünen Bereich.", today: "Heute", filament: "Filament", cost: "Kosten", power: "Strom", prints: ["{0} Druck", "{0} Drucke"], week: "7 Tage: {0}", no_days: "Die letzten 7 Tage gibt es ab PixxelSpool 1.4.0-beta.1.",
    h_white: "Weiß", h_gray: "Grau", h_black: "Schwarz", h_brown: "Braun Beige", h_red: "Rot", h_orange: "Orange", h_yellow: "Gelb Gold", h_green: "Grün", h_cyan: "Türkis Cyan", h_blue: "Blau", h_purple: "Lila Violett", h_pink: "Rosa Pink Magenta",
    shop: "Einkauf", printers: "Drucker & AMS", nothing: "Nichts nachzukaufen.", shelf: "Regal", shelves: "Alle, zum Umschalten", hint_title: "Leer lassen für den üblichen Namen",
    d_all: "Alles auf einer Karte: Drucker, AMS, Lager und Einkauf", d_printer: "Was gerade druckt, wann es fertig ist und die Farben im AMS", d_storage: "Dein Regal als Farben: antippen zeigt, wie viel noch da ist", d_shopping: "Farben zum Nachkaufen und was unterwegs ist",
    spools: ["{0} Rolle", "{0} Rollen"], free: "{0} frei", slot: "Platz {0}", empty: "Leer", progress: "Fortschritt", ready: "Fertig", left: "noch {0}", layer: "Schicht {0}/{1}",
    idle: "Bereit", prepare: "Bereitet vor", running: "Druckt", pause: "Pausiert", finish: "Fertig", failed: "Fehlgeschlagen", slicing: "Slicet", offline: "Aus", unknown: "Unbekannt",
    storage: "Lager", in_ams: "im AMS", no_slot: "Ohne Platz", buy: "Nachkaufen", way: "Unterwegs", colors: ["{0} Farbe", "{0} Farben"], open: "In PixxelSpool zeigen", close: "Schließen",
    e_need: "Dafür muss in PixxelSpool (ab 1.4.0-beta.1) „{0}“ an sein (Optionen › Geräte und Verbindungen › Home Assistant › In Home Assistant › Entitäten).", e_off: "„{0}“ ist in PixxelSpool ausgeschaltet (Optionen › Geräte und Verbindungen › Home Assistant › In Home Assistant › Entitäten).",
    e_storage: "Rollen im Lager (Liste)", e_shopping: "Nachkaufen", e_used: "Filament heute", no_printer: "Kein Drucker gefunden.", no_such: "Drucker „{0}“ nicht gefunden.", occupied: "Belegt",
    no_spools: "Noch keine Rollen im Lager.", missing: "PixxelSpool nicht gefunden. Richte zuerst die PixxelSpool-Integration ein.", gone: "PixxelSpool ist gerade nicht erreichbar.",
    untagged: "Rolle nicht zugeordnet", refill: "Refill", tomorrow: "morgen", now: "druckt",
    title: "Titel", only: "Drucker", all: "Alle Drucker", show_printer: "Druckstatus zeigen", show_ams: "AMS zeigen", show_storage: "Lager zeigen", show_shopping: "Einkauf zeigen",
    style: "Aussehen", pixxelspool: "PixxelSpool", theme: "Home-Assistant-Theme" },
  es: { list: "Filamentos", d_list: "Todos tus filamentos en una lista, por marca, material, color o número", sort: "Ordenado por", s_brand: "Marca", s_material: "Material", s_color: "Color", s_number: "Número",
    no_text: "Bambu Lab no tiene descripción para este código. Revisa la impresora o la wiki.", short: "No hay suficiente filamento", short_of: "No hay suficiente filamento: {0}", drying: "Secando, quedan {0}", humid: "{0} % de humedad, bien hasta {1} %",
    camera: "Cámara", show_camera: "Mostrar siempre la cámara", no_cam: "No llega imagen de la cámara.", mini: "Mini", d_mini: "Una línea por impresora: progreso, hora y los colores del AMS", next: "Siguiente impresión", d_next: "Lo siguiente en la cola de impresión, con el botón para iniciarlo", find: "Buscar una bobina", d_find: "Escribe o toca un color y su hueco se ilumina en el estante", lows: "Casi vacías", d_low: "Las bobinas que se acaban pronto, con lo que queda", usage: "Consumo", d_usage: "Filamento, coste y electricidad de los últimos 7 días",
    bubble: "Estilo Bubble", show_title: "Mostrar el título", below: "Casi vacía desde", until: "hasta {0}", plate: "Placa {0}", start: "Placa vacía, iniciar", sure: "¿Iniciar de verdad?", sending: "Iniciando …", after: "Después: {0}", more: "{0} más", queue_none: "Nada en la cola de impresión", timed: "Empieza solo: {0}", when_done: "Le toca cuando termine la impresión", when_done_at: "Le toca cuando termine la impresión: {0}", held: "Asigna los colores en PixxelSpool", in_app: "Abrir PixxelSpool", need_adv: "Necesita el «Control avanzado» en PixxelSpool (Opciones).",
    search: "Color, número o material", hits: ["{0} resultado", "{0} resultados"], no_hits: "Nada encontrado.", none_low: "Todo bien, no se acaba ninguna.", today: "Hoy", filament: "Filamento", cost: "Coste", power: "Energía", prints: ["{0} impresión", "{0} impresiones"], week: "7 días: {0}", no_days: "Los últimos 7 días necesitan PixxelSpool 1.4.0-beta.1 o posterior.",
    h_white: "Blanco", h_gray: "Gris", h_black: "Negro", h_brown: "Marrón Beige", h_red: "Rojo", h_orange: "Naranja", h_yellow: "Amarillo Dorado", h_green: "Verde", h_cyan: "Turquesa Cian", h_blue: "Azul", h_purple: "Morado Violeta", h_pink: "Rosa Magenta",
    shop: "Compras", printers: "Impresoras y AMS", nothing: "No hay nada que comprar.", shelf: "Estante", shelves: "Todos, para cambiar", hint_title: "Déjalo vacío para el nombre habitual",
    d_all: "Todo en una tarjeta: impresoras, AMS, almacén y compras", d_printer: "Qué se imprime, cuándo termina y los colores del AMS", d_storage: "Tu estante en colores: toca uno para ver cuánto queda", d_shopping: "Colores por comprar y los que están en camino",
    spools: ["{0} bobina", "{0} bobinas"], free: "{0} libres", slot: "Hueco {0}", empty: "Vacío", progress: "Progreso", ready: "Termina", left: "quedan {0}", layer: "Capa {0}/{1}",
    idle: "Lista", prepare: "Preparando", running: "Imprimiendo", pause: "En pausa", finish: "Terminada", failed: "Fallida", slicing: "Laminando", offline: "Apagada", unknown: "Desconocido",
    storage: "Almacén", in_ams: "en el AMS", no_slot: "Sin hueco", buy: "Por comprar", way: "En camino", colors: ["{0} color", "{0} colores"], open: "Ver en PixxelSpool", close: "Cerrar",
    e_need: "Necesita «{0}» en PixxelSpool 1.4.0-beta.1 o posterior (Opciones › Dispositivos y conexiones › Home Assistant › En Home Assistant › Entidades).", e_off: "«{0}» está desactivado en PixxelSpool (Opciones › Dispositivos y conexiones › Home Assistant › En Home Assistant › Entidades).",
    e_storage: "Bobinas en el almacén (lista)", e_shopping: "Por comprar", e_used: "Filamento hoy", no_printer: "No se encontró ninguna impresora.", no_such: "No se encontró la impresora «{0}».", occupied: "Ocupado",
    no_spools: "Aún no hay bobinas en el almacén.", missing: "No se encuentra PixxelSpool. Configura primero la integración PixxelSpool.", gone: "Ahora no se puede acceder a PixxelSpool.",
    untagged: "Bobina sin asignar", refill: "Recarga", tomorrow: "mañana", now: "imprime",
    title: "Título", only: "Impresora", all: "Todas las impresoras", show_printer: "Mostrar el estado", show_ams: "Mostrar el AMS", show_storage: "Mostrar el almacén", show_shopping: "Mostrar las compras",
    style: "Aspecto", pixxelspool: "PixxelSpool", theme: "Tema de Home Assistant" },
  fr: { list: "Filaments", d_list: "Tous tes filaments en liste, par marque, matière, couleur ou numéro", sort: "Trié par", s_brand: "Marque", s_material: "Matière", s_color: "Couleur", s_number: "Numéro",
    no_text: "Bambu Lab n’a pas de description pour ce code. Vérifie l’imprimante ou le wiki.", short: "Pas assez de filament", short_of: "Pas assez de filament : {0}", drying: "Séchage, encore {0}", humid: "{0} % d’humidité, bien jusqu’à {1} %",
    camera: "Caméra", show_camera: "Toujours afficher la caméra", no_cam: "Pas d’image de la caméra.", mini: "Mini", d_mini: "Une ligne par imprimante : progression, heure et couleurs de l’AMS", next: "Impression suivante", d_next: "La suite de la file d’impression, avec le bouton pour la lancer", find: "Trouver une bobine", d_find: "Tape ou touche une couleur : son emplacement s’allume sur l’étagère", lows: "Presque vides", d_low: "Les bobines bientôt finies, avec ce qu’il reste", usage: "Consommation", d_usage: "Filament, coût et électricité des 7 derniers jours",
    bubble: "Style Bubble", show_title: "Afficher le titre", below: "Presque vide dès", until: "jusqu’à {0}", plate: "Plateau {0}", start: "Plateau vide, lancer", sure: "Vraiment lancer ?", sending: "Lancement …", after: "Ensuite : {0}", more: "{0} de plus", queue_none: "Rien dans la file d’impression", timed: "Démarre tout seul : {0}", when_done: "À son tour quand l’impression est finie", when_done_at: "À son tour quand l’impression est finie : {0}", held: "Attribue les couleurs dans PixxelSpool", in_app: "Ouvrir PixxelSpool", need_adv: "Nécessite le « Contrôle avancé » dans PixxelSpool (Options).",
    search: "Couleur, numéro ou matière", hits: ["{0} résultat", "{0} résultats"], no_hits: "Rien trouvé.", none_low: "Tout va bien, rien ne manque.", today: "Aujourd’hui", filament: "Filament", cost: "Coût", power: "Courant", prints: ["{0} impression", "{0} impressions"], week: "7 jours : {0}", no_days: "Les 7 derniers jours nécessitent PixxelSpool 1.4.0-beta.1 ou plus récent.",
    h_white: "Blanc", h_gray: "Gris", h_black: "Noir", h_brown: "Marron Beige", h_red: "Rouge", h_orange: "Orange", h_yellow: "Jaune Or", h_green: "Vert", h_cyan: "Turquoise Cyan", h_blue: "Bleu", h_purple: "Violet", h_pink: "Rose Magenta",
    shop: "Achats", printers: "Imprimantes et AMS", nothing: "Rien à racheter.", shelf: "Étagère", shelves: "Toutes, pour basculer", hint_title: "Laisse vide pour le nom habituel",
    d_all: "Tout sur une carte : imprimantes, AMS, stock et achats", d_printer: "Ce qui s’imprime, l’heure de fin et les couleurs de l’AMS", d_storage: "Ton étagère en couleurs : touche-en une pour voir ce qu’il reste", d_shopping: "Les couleurs à racheter et celles en route",
    spools: ["{0} bobine", "{0} bobines"], free: "{0} libres", slot: "Emplacement {0}", empty: "Vide", progress: "Progression", ready: "Fin", left: "encore {0}", layer: "Couche {0}/{1}",
    idle: "Prête", prepare: "Préparation", running: "Imprime", pause: "En pause", finish: "Terminée", failed: "Échouée", slicing: "Découpe", offline: "Éteinte", unknown: "Inconnu",
    storage: "Stock", in_ams: "dans l’AMS", no_slot: "Sans emplacement", buy: "À racheter", way: "En route", colors: ["{0} couleur", "{0} couleurs"], open: "Voir dans PixxelSpool", close: "Fermer",
    e_need: "Nécessite « {0} » dans PixxelSpool 1.4.0-beta.1 ou plus récent (Options › Appareils et connexions › Home Assistant › Dans Home Assistant › Entités).", e_off: "« {0} » est désactivé dans PixxelSpool (Options › Appareils et connexions › Home Assistant › Dans Home Assistant › Entités).",
    e_storage: "Bobines en stock (liste)", e_shopping: "À racheter", e_used: "Filament aujourd’hui", no_printer: "Aucune imprimante trouvée.", no_such: "Imprimante « {0} » introuvable.", occupied: "Occupé",
    no_spools: "Pas encore de bobines en stock.", missing: "PixxelSpool introuvable. Configure d’abord l’intégration PixxelSpool.", gone: "PixxelSpool n’est pas joignable pour le moment.",
    untagged: "Bobine non attribuée", refill: "Recharge", tomorrow: "demain", now: "imprime",
    title: "Titre", only: "Imprimante", all: "Toutes les imprimantes", show_printer: "Afficher l’état", show_ams: "Afficher l’AMS", show_storage: "Afficher le stock", show_shopping: "Afficher les achats",
    style: "Apparence", pixxelspool: "PixxelSpool", theme: "Thème de Home Assistant" },
  nl: { list: "Filamenten", d_list: "Al je filamenten als lijst, op merk, materiaal, kleur of nummer", sort: "Gesorteerd op", s_brand: "Merk", s_material: "Materiaal", s_color: "Kleur", s_number: "Nummer",
    no_text: "Bambu Lab heeft geen beschrijving voor deze code. Kijk op de printer of in de wiki.", short: "Niet genoeg filament", short_of: "Niet genoeg filament: {0}", drying: "Droogt, nog {0}", humid: "{0} % vochtigheid, goed tot {1} %",
    camera: "Camera", show_camera: "Camera altijd tonen", no_cam: "Geen beeld van de camera.", mini: "Mini", d_mini: "Eén regel per printer: voortgang, tijd en de kleuren in de AMS", next: "Volgende print", d_next: "Wat er als volgende in de wachtrij staat, met de knop om te starten", find: "Spoel vinden", d_find: "Typ of tik op een kleur en de plek licht op in het rek", lows: "Bijna leeg", d_low: "De spoelen die bijna op zijn, met wat er over is", usage: "Verbruik", d_usage: "Filament, kosten en stroom van de laatste 7 dagen",
    bubble: "Bubble-stijl", show_title: "Titel tonen", below: "Bijna leeg vanaf", until: "tot {0}", plate: "Plaat {0}", start: "Plaat is leeg, starten", sure: "Echt starten?", sending: "Wordt gestart …", after: "Daarna: {0}", more: "nog {0}", queue_none: "Niets in de wachtrij", timed: "Start vanzelf: {0}", when_done: "Aan de beurt als de print klaar is", when_done_at: "Aan de beurt als de print klaar is: {0}", held: "Wijs de kleuren toe in PixxelSpool", in_app: "PixxelSpool openen", need_adv: "Hiervoor moet in PixxelSpool ‘Geavanceerde bediening’ aanstaan (Opties).",
    search: "Kleur, nummer of materiaal", hits: ["{0} resultaat", "{0} resultaten"], no_hits: "Niets gevonden.", none_low: "Alles in orde, er raakt niets op.", today: "Vandaag", filament: "Filament", cost: "Kosten", power: "Stroom", prints: ["{0} print", "{0} prints"], week: "7 dagen: {0}", no_days: "De laatste 7 dagen vereisen PixxelSpool 1.4.0-beta.1 of nieuwer.",
    h_white: "Wit", h_gray: "Grijs", h_black: "Zwart", h_brown: "Bruin Beige", h_red: "Rood", h_orange: "Oranje", h_yellow: "Geel Goud", h_green: "Groen", h_cyan: "Turquoise Cyaan", h_blue: "Blauw", h_purple: "Paars Violet", h_pink: "Roze Magenta",
    shop: "Inkoop", printers: "Printers & AMS", nothing: "Niets bij te kopen.", shelf: "Rek", shelves: "Alle, om te wisselen", hint_title: "Leeg laten voor de gewone naam",
    d_all: "Alles op één kaart: printers, AMS, opslag en inkoop", d_printer: "Wat er print, wanneer het klaar is en de kleuren in de AMS", d_storage: "Je rek in kleuren: tik er een aan om te zien wat er over is", d_shopping: "Kleuren om bij te kopen en wat er onderweg is",
    spools: ["{0} spoel", "{0} spoelen"], free: "{0} vrij", slot: "Plek {0}", empty: "Leeg", progress: "Voortgang", ready: "Klaar", left: "nog {0}", layer: "Laag {0}/{1}",
    idle: "Gereed", prepare: "Bereidt voor", running: "Print", pause: "Gepauzeerd", finish: "Klaar", failed: "Mislukt", slicing: "Slicet", offline: "Uit", unknown: "Onbekend",
    storage: "Opslag", in_ams: "in de AMS", no_slot: "Zonder plek", buy: "Bij te kopen", way: "Onderweg", colors: ["{0} kleur", "{0} kleuren"], open: "Tonen in PixxelSpool", close: "Sluiten",
    e_need: "Hiervoor moet in PixxelSpool (vanaf 1.4.0-beta.1) ‘{0}’ aanstaan (Opties › Apparaten en verbindingen › Home Assistant › In Home Assistant › Entiteiten).", e_off: "‘{0}’ staat uit in PixxelSpool (Opties › Apparaten en verbindingen › Home Assistant › In Home Assistant › Entiteiten).",
    e_storage: "Spoelen in de opslag (lijst)", e_shopping: "Bij te kopen", e_used: "Filament vandaag", no_printer: "Geen printer gevonden.", no_such: "Printer ‘{0}’ niet gevonden.", occupied: "Bezet",
    no_spools: "Nog geen spoelen in de opslag.", missing: "PixxelSpool niet gevonden. Stel eerst de PixxelSpool-integratie in.", gone: "PixxelSpool is nu niet bereikbaar.",
    untagged: "Spoel niet toegewezen", refill: "Navulling", tomorrow: "morgen", now: "print",
    title: "Titel", only: "Printer", all: "Alle printers", show_printer: "Printstatus tonen", show_ams: "AMS tonen", show_storage: "Opslag tonen", show_shopping: "Inkoop tonen",
    style: "Uiterlijk", pixxelspool: "PixxelSpool", theme: "Thema van Home Assistant" },
};
const lang = (h) => { const l = String(h?.locale?.language || h?.language || "en").slice(0, 2); return TEXT[l] ? l : "en"; };
const tx = (h, key, ...a) => { let s = TEXT[lang(h)][key] ?? key; if (Array.isArray(s)) s = s[Number(a[0]) === 1 ? 0 : 1]; return s.replace(/\{(\d)\}/g, (_, i) => a[i]); };

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
const num = (v) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const hex = (v) => (/^#[0-9a-f]{6}/i.test(v || "") ? String(v).slice(0, 7) : null);
const colorsOf = (o) => (Array.isArray(o?.colors) ? o.colors.map(hex).filter(Boolean) : []);
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
// the color of a spool as background, and whether black or white text reads on it
function paint(o) {
  const cs = colorsOf(o), one = hex(o?.color) || hex(o?.hex) || "#9a9890", all = cs.length > 1 ? cs : [one];
  const [r, g, b] = [0, 1, 2].map((i) => all.reduce((a, c) => a + rgb(c)[i], 0) / all.length), lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return { bg: cs.length > 1 ? `linear-gradient(135deg,${cs.join(",")})` : one, fg: lum > 150 ? "#111" : "#fff", many: cs.length > 1 };
}
const style = (o) => { const p = paint(o); return `background:${p.bg};color:${p.fg}`; };
const kg = (h, g) => (g == null ? "" : g < 1000 ? `${Math.round(g)}\u00a0g` : `${(g / 1000).toLocaleString(h?.locale?.language || "en", { maximumFractionDigits: 2 })}\u00a0kg`);

// the color groups of "Find a spool"
const HUES = ["white", "gray", "black", "brown", "red", "orange", "yellow", "green", "cyan", "blue", "purple", "pink"];
const DOT = { white: "#ffffff", gray: "#8e9089", black: "#1a1a1a", brown: "#8a5a3c", red: "#d3222a", orange: "#ff7a1a", yellow: "#f6c500", green: "#1f9d3a", cyan: "#12b3b0", blue: "#1f6feb", purple: "#7b4fc9", pink: "#f0479a" };
function hueOf(c) {
  const [r, g, b] = rgb(c).map((v) => v / 255), hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2, d = hi - lo, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  if (l < 0.09 || (l < 0.17 && d < 0.06)) return "black";
  if (l > 0.93 || (l > 0.87 && d < 0.09)) return "white";
  if (d < 0.07) return "gray";
  const h = ((hi === r ? (g - b) / d : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360;
  if (h >= 10 && h < 52 && ((l < 0.42 && h < 45) || (s < 0.58 && l < 0.9))) return "brown";
  if (h < 12 || h >= 345) return l > 0.68 ? "pink" : "red";
  return h < 38 ? "orange" : h < 66 ? "yellow" : h < 160 ? "green" : h < 194 ? "cyan" : h < 250 ? "blue" : h < 292 ? "purple" : "pink";
}
const huesOf = (o) => { const cs = colorsOf(o), one = hex(o?.color); return [...new Set((cs.length ? cs : one ? [one] : []).map(hueOf))]; };
const plain = (v) => String(v ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss");
const fileName = (v) => String(v || "").replace(/\.gcode\.3mf$|\.3mf$/i, "");
const span = (min) => (min < 60 ? `${Math.round(min)}\u00a0min` : `${Math.floor(min / 60)}\u00a0h\u00a0${Math.round(min % 60)}\u00a0min`);
const balls = (cs) => (cs.length ? `<span class="balls">${cs.map((c) => `<i style="background:${c}"></i>`).join("")}</span>` : "");

const SVG = {
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  play: '<path d="M7.5 4.8v14.4L19 12z"/>',
  printer: '<rect x="3.5" y="3" width="17" height="18" rx="2.5"/><rect x="6.5" y="6" width="11" height="10" rx="1"/><path d="M10.5 6v2.2l1.5 1.3 1.5-1.3V6"/><path d="M8.5 14h7"/><path d="M7.5 18.5h3"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  truck: '<path d="M2.5 6.5h11v10h-11zM13.5 10h4l3.5 3.5v3h-7.5z"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  heat: '<path d="M7 20c-2-3 2-5 0-8s2-5 0-8M12 20c-2-3 2-5 0-8s2-5 0-8M17 20c-2-3 2-5 0-8s2-5 0-8"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  alert: '<path d="M10.3 4.3a2 2 0 0 1 3.4 0l7.4 12.7a2 2 0 0 1-1.7 3H4.6a2 2 0 0 1-1.7-3z"/><path d="M12 9.5v4M12 16.6h.01"/>',
  done: '<path d="M6.5 12.6l3.8 3.7 7.3-8"/>',
  bad: '<path d="M12 6v7.6M12 17.9v.01"/>',
  pause: '<path d="M9.2 7.5v9M14.8 7.5v9"/>',
  camera: '<rect x="2.5" y="6.5" width="13" height="11" rx="2.5"/><path d="m15.5 11 6-3.2v8.4l-6-3.2z"/>',
};
const nextOf = (p) => `${p.id} ${p.next_print?.state} ${p.next_print?.attributes?.plate}`;
const icon = (k, cls = "ic") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${SVG[k]}</svg>`;

/** Make what is inside box look like html and touch only what differs: an update then moves nothing that stays the same
 *  (the focus, the picture of the print, a bar that grows, the pulse of the slot in use). */
function morph(box, html) {
  const tpl = document.createElement("template"); tpl.innerHTML = html;
  const id = (n) => `${n.nodeName} ${n.dataset?.k ?? ""} ${n.classList?.[0] ?? ""}`;
  (function same(a, b) {
    const old = [...a.childNodes], now = [...b.childNodes];
    now.forEach((n, i) => {
      const o = old[i];
      if (!o) return a.append(n);
      if (id(o) !== id(n) || n.classList?.contains("fresh")) return o.replaceWith(n);
      if (n.nodeType !== 1) { if (o.data !== n.data) o.data = n.data; return; }
      if (n.classList.contains("cam")) return;      // its picture comes from _cams
      for (const x of [...o.attributes]) if (!n.hasAttribute(x.name)) o.removeAttribute(x.name);
      for (const x of n.attributes) if (o.getAttribute(x.name) !== x.value) o.setAttribute(x.name, x.value);
      same(o, n);
    });
    old.slice(now.length).forEach((o) => o.remove());
  })(box, tpl.content);
}

/** The entities of the integration, by its own keys (hass.entities), so renamed ones are found too. */
function collect(h, c) {
  let ours = Object.values(h.entities || {}).filter((e) => e.platform === "pixxelspool" && h.states[e.entity_id]);
  // set up twice (e.g. the old address is still there): only one of them, the one that answers
  const entry = (e) => { const d = h.devices?.[e.device_id]; return d?.primary_config_entry || d?.config_entries?.[0] || ""; };
  const entries = [...new Set(ours.map(entry))];
  if (entries.length > 1) {
    const live = entries.find((x) => ours.some((e) => entry(e) === x && h.states[e.entity_id].state !== "unavailable")) ?? entries[0];
    ours = ours.filter((e) => entry(e) === live);
  }
  const st = (e) => (e ? h.states[e.entity_id] : null), hub = (key) => st(ours.find((e) => e.translation_key === key));
  const printers = new Map();
  for (const e of ours) {
    if (!["state", "progress", "remaining", "ams_slot", "ams_ht", "external_spool", "next_print", "start_next", "camera", "print_picture", "short"].includes(e.translation_key) || !e.device_id) continue;
    const d = h.devices?.[e.device_id], p = printers.get(e.device_id) || { id: e.device_id, name: d?.name_by_user || d?.name || "", units: new Map() };
    printers.set(e.device_id, p);
    if (["ams_slot", "ams_ht", "external_spool"].includes(e.translation_key)) {
      const s = st(e), ams = e.translation_key === "ams_slot";
      // "AMS 1 · Slot 2" from the sensor; a slot that is not available has only its id, maybe with _2 at the end
      const m = ams && (/^AMS (\S+) · Slot (\d+)$/.exec(s.attributes.slot || "") || /_ams_([^_]+)_slot_(\d+)(?:_\d+)?$/.exec(e.entity_id)), ht = e.translation_key === "ams_ht" && (/^AMS HT (\d+)$/.exec(s.attributes.slot || "") || /_ams_ht_(\d+)(?:_\d+)?$/.exec(e.entity_id));      // a unit with one slot
      const unit = m ? `AMS ${m[1].toUpperCase()}` : ht ? `AMS HT ${ht[1]}` : "";
      const name = m || ht ? null : s.attributes.friendly_name || e.name || "";
      if (!p.units.has(unit)) p.units.set(unit, []);
      p.units.get(unit).push({ id: e.entity_id, n: m ? Number(m[2]) : ht ? 1 : p.units.get(unit).length + 1, name, s });
    } else p[e.translation_key] = st(e);      // also next_print and the button start_next (only with advanced control)
  }
  const same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  const list = [...printers.values()].filter((p) => !c.printer || [].concat(c.printer).some((x) => same(x, p.name) || x === p.id)).sort((a, b) => BUSY.has(b.state?.state) - BUSY.has(a.state?.state) || a.name.localeCompare(b.name, undefined, { numeric: true }));      // the one printing first
  for (const p of list) {
    p.units = [...p.units.entries()].sort((a, b) => (a[0] === "") - (b[0] === "") || a[0].localeCompare(b[0], undefined, { numeric: true }))
      .map(([name, slots]) => ({ name, slots: slots.sort((a, b) => a.n - b.n) }));
  }
  const anyDev = Object.values(h.devices || {}).find((d) => ours.some((e) => e.device_id === d.id) && /^(https?|homeassistant):/.test(d.configuration_url || ""));
  // PixxelSpool as Home Assistant's app: its page here, which also opens away from home. Home Assistant tells only those of it who may open it
  const page = /^homeassistant:\/\/([^/]+)/.exec(anyDev?.configuration_url || "")?.[1], own = page ? hub("spools")?.attributes?.address : anyDev?.configuration_url;
  const url = page && h.panels?.[page] ? "/" + page : /^https?:/.test(own || "") ? own : "";
  return { any: ours.length > 0, printers: list, names: [...printers.values()].map((p) => p.name), storage: hub("storage"), spools: hub("spools"), free: hub("free_slots"), shopping: hub("shopping"), queue: hub("queue"), used: hub("used_today"), cost: hub("cost_today"), url };
}

/** A link to PixxelSpool: a page of Home Assistant opens in its place, another address in a new tab. */
const href = (url) => `href="${esc(url)}"${url.startsWith("/") ? "" : ' target="_blank" rel="noopener"'}`;

const CSS = `
:host { display: block; --accent: #1f6feb; --press: #1f6feb; --good: #187533; --warn: #a86400; --bad: #bd2424; --ink: #1d1d1b; --quiet: #62615c; --bg: #f6f5f2; --line: rgba(0,0,0,.09);
  --fill: rgba(255,255,255,.66); --edge: rgba(255,255,255,.85); --track: rgba(0,0,0,.06); --knob: #fff; --shade: rgba(40,30,20,.07); --w1: rgba(255,95,126,.17); --w2: rgba(31,111,235,.13); --w3: rgba(255,196,80,.12); }
:host([data-dark]) { --accent: #4c8dff; --good: #3fb950; --warn: #e3a32b; --bad: #ff6b6b; --ink: #ecebe7; --quiet: #a9a8a2; --bg: #1b1b19; --line: rgba(255,255,255,.1);
  --fill: rgba(255,255,255,.055); --edge: rgba(255,255,255,.08); --track: rgba(255,255,255,.09); --knob: #5b5a54; --shade: rgba(0,0,0,.25); --w1: rgba(255,95,126,.13); --w2: rgba(76,141,255,.13); --w3: rgba(255,196,80,.05); }
:host([data-style=theme]) { --accent: var(--primary-color); --press: var(--accent); --good: var(--success-color, #1a7f37); --warn: var(--warning-color, #b26b00); --bad: var(--error-color, #c62828); --ink: var(--primary-text-color); --quiet: var(--secondary-text-color);
  --line: var(--divider-color, rgba(127,127,127,.25)); --fill: color-mix(in srgb, var(--primary-text-color) 5%, transparent); --edge: transparent; --track: color-mix(in srgb, var(--primary-text-color) 9%, transparent);
  --knob: var(--ha-card-background, var(--card-background-color, #fff)); --bg: var(--ha-card-background, var(--card-background-color, #fff)); --shade: transparent; }
/* in the style of Bubble Card: own code, it only takes over the colors and corners set for Bubble Card (--bubble-…) */
:host([data-style=bubble]) { --accent: var(--bubble-accent-color, var(--accent-color, var(--primary-color))); --press: var(--accent); --good: var(--success-color, #1a7f37); --warn: var(--warning-color, #b26b00); --bad: var(--error-color, #c62828); --ink: var(--primary-text-color); --quiet: var(--secondary-text-color);
  --line: color-mix(in srgb, var(--primary-text-color) 10%, transparent); --fill: var(--bubble-main-background-color, var(--background-color-2, var(--secondary-background-color))); --edge: transparent; --shade: transparent; --track: color-mix(in srgb, var(--primary-text-color) 8%, transparent);
  --knob: var(--bubble-icon-background-color, var(--card-background-color, #fff)); --bg: var(--fill); --round: var(--bubble-border-radius, 28px); }
* { box-sizing: border-box; }
ha-card { display: block; overflow: hidden; container-type: inline-size; color: var(--ink); -webkit-user-select: none; user-select: none; }
:host(:not([data-style=theme])) ha-card { border-radius: 24px; border: 1px solid var(--line); font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  background: radial-gradient(120% 70% at 0 0, var(--w1), transparent 62%), radial-gradient(110% 70% at 100% 100%, var(--w2), transparent 62%), radial-gradient(80% 60% at 100% 0, var(--w3), transparent 60%), var(--bg); }
:host([data-style=bubble]) ha-card { background: none; border: 0; border-radius: 0; box-shadow: none; -webkit-backdrop-filter: none; backdrop-filter: none; overflow: visible; }
.in { padding: 14px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; font-size: 14px; line-height: 1.35; }
button, a { font: inherit; color: inherit; -webkit-tap-highlight-color: transparent; }
button { appearance: none; border: 0; background: none; padding: 0; margin: 0; cursor: pointer; text-align: left; }
:is(button, a):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; } :is(.pill, .seg button, .hues button):focus-visible { outline-offset: -2px; }      /* inside, where the parent cuts it off */
.ic { width: 20px; height: 20px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.q { color: var(--quiet); }
.head { display: flex; align-items: center; gap: 9px; padding: 0 2px; min-height: 30px; }
.brand { display: flex; align-items: center; gap: 9px; min-height: 40px; margin: -5px 0; text-decoration: none; min-width: 0; border-radius: 10px; }
.brand img { width: 28px; height: 28px; border-radius: 8px; flex: none; }
.brand b { font-size: 17px; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 5px 0; }
.xx { font-weight: 800; }
.xx i { font-style: normal; display: inline-block; background: linear-gradient(135deg, #ff5c7a, #d81b78) no-repeat 0 0 / 200% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; transition: transform .28s cubic-bezier(.3,1.6,.5,1); }
.xx i + i { background-position: 100% 0; transition-delay: .09s; }
.head .sum { margin-left: auto; font-size: 13px; white-space: nowrap; color: var(--quiet); font-variant-numeric: tabular-nums; }
.box { background: var(--fill); border: 1px solid var(--edge); border-radius: 18px; padding: 12px; box-shadow: 0 6px 20px var(--shade); }
.prow { display: flex; align-items: center; gap: 10px; min-width: 0; }
/* the ring of a printer: how far it is; the color says when it needs somebody */
.ring { position: relative; width: 44px; height: 44px; flex: none; display: grid; place-items: center; font-size: 13.5px; font-weight: 650; letter-spacing: -.02em; font-variant-numeric: tabular-nums; --rc: var(--good); }
.ring.warn { --rc: var(--warn); } .ring.bad { --rc: var(--bad); } .ring.off { opacity: .6; } .ring .arc { position: absolute; inset: 0; width: 100%; height: 100%; transform: rotate(-90deg); fill: none; stroke-width: 3.4; stroke-linecap: round; overflow: visible; }
.arc circle { stroke: color-mix(in srgb, var(--ink) 12%, transparent); } .ring.done .arc circle { stroke: color-mix(in srgb, var(--good) 22%, transparent); } .arc .v { stroke: var(--rc) !important; stroke-dasharray: 100 100; transition: stroke-dashoffset 1.1s cubic-bezier(.3,0,.2,1), opacity .4s, stroke .4s; filter: drop-shadow(0 0 3px color-mix(in srgb, var(--rc) 45%, transparent)); }
.ring .ic { width: 21px; height: 21px; color: var(--ink); opacity: .82; } .ring .mk { width: 22px; height: 22px; fill: none; stroke: var(--rc); stroke-width: 2.6; stroke-linecap: round; stroke-linejoin: round; }
.ci { position: relative; } .bd { position: absolute; top: -1px; right: -1px; width: 12px; height: 12px; border-radius: 50%; background: var(--warn); box-shadow: 0 0 0 2px var(--bg); } .bd.bad { background: var(--bad); }
/* what the printer says, as in PixxelSpool */
.note { display: flex; gap: 9px; align-items: flex-start; margin-top: 12px; padding: 9px 12px; border-radius: 15px; font-size: 13px; line-height: 1.35; --mc: var(--quiet); background: color-mix(in srgb, var(--mc) 14%, transparent); } .note + .note { margin-top: 6px; } .note.warn { --mc: var(--warn); } .note.bad { --mc: var(--bad); }
.note .ic { width: 18px; height: 18px; color: var(--mc); stroke-width: 1.9; } .note span { min-width: 0; display: -webkit-box; -webkit-line-clamp: 8; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
.air { display: inline-flex; align-items: center; gap: 3px; margin-left: auto; font-variant-numeric: tabular-nums; white-space: nowrap; } .air .ic { width: 14px; height: 14px; stroke-width: 2; } .air.ok { color: var(--good); } .air.warn { color: var(--warn); } .air.bad { color: var(--bad); }
.dry { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; color: #ff9f0a; white-space: nowrap; } .dry + .air { margin-left: 0; } .dry .ic { width: 15px; height: 15px; stroke-width: 2.2; overflow: visible; } .dry path { animation: heat 1.8s ease-in-out infinite; } @keyframes heat { 50% { opacity: .45; } } :host(:not([data-dark])) .dry { color: #b86a00; }
/* the running print: name, bar, when it ends */
.jb { margin-top: 13px; } .jh { display: flex; align-items: center; gap: 10px; min-width: 0; } .jh .n { flex: 1; min-width: 0; } .jh b { display: block; font-size: 14.5px; font-weight: 600; letter-spacing: -.01em; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .jh .q { display: block; font-size: 12.5px; font-variant-numeric: tabular-nums; }
.ln { height: 7px; border-radius: 4px; margin: 9px 0 7px; background: color-mix(in srgb, var(--ink) 10%, transparent); overflow: hidden; } .jb > .ln:last-child { margin-bottom: 0; } .ln i { display: block; height: 100%; min-width: 7px; border-radius: 4px; background: var(--good); transition: width 1.1s cubic-bezier(.3,0,.2,1); } .ln.warn i { background: var(--warn); }
.en { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 12px; font-size: 13px; color: var(--quiet); font-variant-numeric: tabular-nums; }
.prow .n { min-width: 0; flex: 1; } .prow b { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; font-size: 15px; line-height: 1.25; }
.pic { width: 40px; height: 40px; flex: none; object-fit: contain; border-radius: 11px; background: var(--track); padding: 2px; }
.ci .pic { width: 34px; height: 34px; border-radius: 50%; }
.cbtn { flex: none; display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-width: 40px; height: 40px; margin: -6px 0; border-radius: 20px; background: var(--track); font-size: 13px; font-weight: 600; transition: background .2s, color .2s, transform .2s; }
.cbtn .ic { width: 20px; height: 20px; color: inherit; } .cbtn span { padding-right: 4px; } .cbtn:has(span) { padding: 0 12px; margin: 0; } .cbtn:active { transform: scale(.94); } .cbtn.on { background: var(--press); color: #fff; }
.cl { display: flex; justify-content: flex-end; margin-top: 10px; }
.cam { position: relative; display: block; width: 100%; max-width: 720px; margin: 10px auto 0; aspect-ratio: 16 / 9; border-radius: 14px; overflow: hidden; background: #101011; }
.cam img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.cam::before { content: ""; position: absolute; left: 50%; top: 50%; width: 22px; height: 22px; margin: -11px; border-radius: 50%; border: 2px solid rgba(255,255,255,.2); border-top-color: rgba(255,255,255,.8); animation: spin .9s linear infinite; }
.cam .q { position: absolute; inset: 0; display: none; place-items: center; color: rgba(255,255,255,.7); font-size: 13px; padding: 0 16px; text-align: center; }
.cam.no::before, .cam.no img { display: none; } .cam.no .q { display: grid; } @keyframes spin { to { transform: rotate(1turn); } }
.state { display: block; font-size: 13px; font-weight: 500; color: var(--quiet); }
.state.go { color: var(--good); } .state.warn { color: var(--warn); } .state.bad { color: var(--bad); }
.dt { background: var(--track); border-radius: 13px; padding: 8px 11px 9px; min-width: 0; }
.dt span { display: block; font-size: 12px; color: var(--quiet); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .dt b { font-size: 20px; line-height: 1.25; font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
.units { display: flex; flex-wrap: wrap; gap: 14px 20px; } * + .units { margin-top: 15px; } .unit { flex: 1 1 230px; min-width: 0; } .unit.solo { flex: 1 1 150px; } .unit.solo:has(.dry) { flex-basis: 210px; }
.lab { font-size: 12px; font-weight: 600; color: var(--quiet); margin: 0 2px 6px; display: flex; justify-content: space-between; gap: 8px; max-width: 439px; } .lab > span:first-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
/* the slots: bars in the color of the spool, filled as far as what is left */
.slots { display: flex; gap: 9px; } .slot { flex: 1 1 0; min-width: 0; max-width: 104px; display: flex; flex-direction: column; align-items: center; gap: 7px; border-radius: 17px; transition: transform .25s cubic-bezier(.3,1.5,.5,1); } button.slot:active { transform: scale(.94); }
.bar { position: relative; display: block; width: 100%; height: 88px; } .cv { position: absolute; inset: 0; border-radius: 17px; overflow: hidden; background: color-mix(in srgb, var(--ink) 7%, transparent); }
.cv i { position: absolute; left: 0; right: 0; bottom: 0; transition: height 1s cubic-bezier(.3,0,.2,1); } .cv i.un { background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--ink) 34%, transparent) 0 2px, color-mix(in srgb, var(--ink) 14%, transparent) 2px 4px); }
.cv em { position: absolute; left: 0; right: 0; bottom: 9px; text-align: center; font-style: normal; font-size: 12.5px; font-weight: 650; letter-spacing: -.01em; font-variant-numeric: tabular-nums; } .many em { text-shadow: 0 0 4px var(--sh); }
.cv::after { content: ""; position: absolute; inset: 0; border-radius: 17px; box-shadow: inset 0 0 0 .5px color-mix(in srgb, var(--ink) 24%, transparent), inset 0 1px 0 rgba(255,255,255,.1); }
.slot small { font-size: 12px; line-height: 1.2; max-width: 100%; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; text-align: center; hyphens: auto; overflow-wrap: break-word; letter-spacing: -.01em; color: var(--quiet); hyphenate-limit-chars: 9 4 4; -webkit-hyphenate-limit-before: 4; -webkit-hyphenate-limit-after: 4; } .slot.on small { color: var(--ink); font-weight: 600; }
.slot.on .bar::before { content: ""; position: absolute; inset: -4px; border-radius: 21px; border: 2px solid var(--good); animation: breath 2.6s ease-in-out infinite; } @keyframes breath { 50% { opacity: .35; } } .slot.sel .bar::before { content: ""; position: absolute; inset: -4px; border-radius: 21px; border: 2px solid var(--accent); animation: none; opacity: 1; }
.solo .slot { max-width: none; flex-direction: row; gap: 13px; text-align: left; } .solo .bar { width: 62px; height: 72px; flex: none; } .stx { min-width: 0; } .stx b { display: block; font-size: 15px; font-weight: 650; letter-spacing: -.015em; line-height: 1.25; overflow-wrap: anywhere; } .stx span { display: block; font-size: 13px; color: var(--quiet); margin-top: 1px; }
.lv { height: 3px; border-radius: 2px; margin-top: 5px; flex: none; background: color-mix(in srgb, currentColor 22%, transparent); } .lv i { display: block; height: 100%; min-width: 3px; border-radius: 2px; background: currentColor; }
.seg { position: relative; display: flex; gap: 2px; padding: 0 3px; border-radius: 99px; background: var(--track); overflow-x: auto; scrollbar-width: none; margin-bottom: 10px; } .seg::-webkit-scrollbar { display: none; }
.seg button { position: relative; isolation: isolate; flex: 1 0 auto; height: 40px; padding: 0 12px; border-radius: 99px; font-size: 13px; color: var(--quiet); white-space: nowrap; text-align: center; }
.seg button span { margin-left: 4px; opacity: .7; font-variant-numeric: tabular-nums; }
.seg button.on { color: var(--ink); font-weight: 600; } .seg button.on::before { content: ""; position: absolute; z-index: -1; inset: 3px 0; border-radius: 99px; background: var(--knob); box-shadow: 0 1px 4px rgba(0,0,0,.13); }
.shelf { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 4px; max-width: calc(var(--n) * 62px); margin: 0 auto; }
.sp { position: relative; aspect-ratio: 1; min-width: 0; border-radius: 22%; overflow: hidden; box-shadow: inset 0 0 0 1px var(--line), inset 0 1px 0 rgba(255,255,255,.25); transition: transform .22s cubic-bezier(.3,1.5,.5,1), opacity .2s; }
.sp.ams { box-shadow: inset 0 0 0 2px var(--accent); } .sp.free { box-shadow: none; border: 1px dashed color-mix(in srgb, var(--quiet) 38%, transparent); }
.sp.rf::before { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(135deg, rgba(255,255,255,.2) 0 2px, transparent 2px 7px); }
.sp.rf.lt::before { background: repeating-linear-gradient(135deg, rgba(0,0,0,.11) 0 2px, transparent 2px 7px); }
.sp .lv { position: absolute; left: 14%; right: 14%; bottom: 9%; margin: 0; } .sp .no { display: none; }
.sp .x { position: absolute; right: 8%; top: 4%; font-size: 9px; font-weight: 700; }
.shelf.pick .sp:not(.sel) { opacity: .38; } .sp.sel { transform: scale(1.14); z-index: 1; box-shadow: 0 0 0 2px var(--accent), 0 6px 16px rgba(0,0,0,.28); overflow: visible; }
@media (hover: hover) { button.slot:hover { transform: translateY(-3px); } .sp:not(.free, .sel):hover { transform: scale(1.08); z-index: 1; } .brand:hover .xx i { transform: translateY(-4px); } }
@container (min-width: 600px) { .sp .no { display: block; position: absolute; left: 10%; top: 8%; font-size: 10px; font-weight: 600; letter-spacing: -.02em; } .duo { grid-template-columns: 1fr 1fr; } }
.seg.more { -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 36px), transparent); mask-image: linear-gradient(to right, #000 calc(100% - 36px), transparent); }
@container (max-width: 470px) { .shop .ic { display: none; } }
@container (max-width: 360px) { .in { padding: 10px; } .fr { display: none; } .box { padding: 10px; } .slots { gap: 7px; } .slot small { font-size: 11px; } .cv em { font-size: 11.5px; } .bar { height: 78px; } .shelf { gap: 3px; } .dots i:nth-child(n+4) { display: none; } }
.det { display: flex; gap: 11px; align-items: center; margin-top: 10px; padding: 10px 11px; border-radius: 14px; background: var(--track); }
.det .sw { width: 38px; height: 38px; border-radius: 50%; flex: none; box-shadow: inset 0 0 0 1px var(--line); }
.det .t { flex: 1; min-width: 0; } .det b { display: block; line-height: 1.25; } .det .q { display: block; font-size: 12.5px; }
.det a { position: relative; display: inline-block; margin-top: 3px; font-size: 13px; color: var(--accent); text-decoration: none; font-weight: 500; }
.det a::after { content: ""; position: absolute; inset: -11px -8px; }
.det .cl { width: 40px; height: 40px; margin: -6px -7px 0 0; display: grid; place-items: center; border-radius: 50%; color: var(--quiet); flex: none; align-self: flex-start; } .det .cl .ic { width: 15px; height: 15px; stroke-width: 2; }
.low { color: var(--warn); font-weight: 600; }
.duo { display: grid; grid-template-columns: repeat(var(--d, 2), minmax(0, 1fr)); gap: 10px; }
.shop { display: flex; gap: 10px; align-items: center; min-width: 0; width: 100%; } .shop .ic { color: var(--accent); } .shop b, .shop .q { display: block; white-space: nowrap; } .shop .q { font-size: 12.5px; }
.dots { display: flex; margin-left: auto; padding-left: 7px; flex: none; } .dots i { width: 18px; height: 18px; border-radius: 50%; margin-left: -7px; box-shadow: 0 0 0 1.5px var(--bg), inset 0 0 0 1px var(--line); }
:host([data-style=theme]) .dots i { box-shadow: inset 0 0 0 1px var(--line); }
.box.act { box-shadow: 0 0 0 2px var(--accent); }
.names { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr)); gap: 6px 12px; }
.names li { display: flex; gap: 8px; align-items: center; min-width: 0; } .names i { width: 18px; height: 18px; border-radius: 50%; flex: none; box-shadow: inset 0 0 0 1px var(--line); } .names span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .names .q { margin-left: auto; flex: none; }
.pl { border-radius: 16px; overflow: hidden; background: var(--track); } .pill { position: relative; display: flex; align-items: center; gap: 10px; width: 100%; min-height: 50px; padding: 5px 12px 5px 6px; text-align: left; isolation: isolate; }
.pill .ring { width: 40px; height: 40px; font-size: 12.5px; } .pill .fill { position: absolute; z-index: -1; left: 0; top: 0; bottom: 0; background: color-mix(in srgb, var(--accent) 24%, transparent); transition: width .6s; }
.ci { width: 38px; height: 38px; flex: none; display: grid; place-items: center; border-radius: 50%; background: var(--knob); color: var(--quiet); } .go .ci { color: var(--accent); } .pl.done .ci { color: var(--good); } .pl.bad .ci { color: var(--bad); } .pl:is(.done, .bad) .ci .ic { stroke-width: 2.4; } .pl.warn .fill { background: color-mix(in srgb, var(--warn) 30%, transparent); } .ci .ic { width: 21px; height: 21px; }
.pill .n { flex: 1; min-width: 0; } .pill b, .pill .q { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .pill b { font-size: 14px; line-height: 1.25; } .pill .q { font-size: 12.5px; font-variant-numeric: tabular-nums; }
.pl .more { padding: 4px 12px 12px; } .pl .more .jb { margin-top: 6px; } .pl .more .note:first-child { margin-top: 4px; } .pl .more .note + .jb { margin-top: 12px; } .pl .more .units { margin-top: 13px; }
.balls { display: flex; flex: none; gap: 4px; } .balls i { width: 18px; height: 18px; border-radius: 50%; box-shadow: inset 0 0 0 1px var(--line); }
/* the colors of the slots, a row for each AMS; the one being printed from is long */
.pdots { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; flex: none; } .pdots > span { display: flex; gap: 3px; } .pdots i { width: 8px; height: 8px; border-radius: 4px; background: color-mix(in srgb, var(--ink) 15%, transparent); transition: width .4s cubic-bezier(.3,1.2,.4,1); } .pdots i.c { box-shadow: inset 0 0 0 .5px color-mix(in srgb, var(--ink) 34%, transparent); } .pdots i.now { width: 16px; }
.pdots > span:only-child { gap: 4px; } .pdots > span:only-child i { width: 12px; height: 12px; border-radius: 6px; } .pdots > span:only-child i.now { width: 24px; }
.nx .prow + * { margin-top: 10px; } .nx .up b { font-size: 15.5px; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; } .nx .up { display: flex; align-items: center; gap: 10px; } .nx .up .n { flex: 1; min-width: 0; } .nx .q { font-size: 12.5px; }
.go-btn { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 44px; padding: 8px 14px; margin-top: 10px; border-radius: 14px; font-weight: 600; text-align: center; text-decoration: none; background: var(--press); color: #fff; transition: background .2s, transform .15s; } .go-btn:active { transform: scale(.98); } .go-btn .ic { width: 18px; height: 18px; } .go-btn .ic path { fill: currentColor; }
.go-btn.sure { background: var(--good); } .go-btn.soft { background: var(--track); color: var(--ink); font-weight: 500; } .go-btn:disabled { opacity: .6; cursor: default; }
.nx .up + .wait { margin-top: 5px; text-wrap: balance; } .later { font-size: 12.5px; color: var(--quiet); margin-top: 9px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .err { color: var(--bad); font-size: 13px; margin-top: 8px; }
.sr { display: flex; align-items: center; gap: 8px; padding: 0 12px; border-radius: 99px; background: var(--track); color: var(--quiet); } .sr .ic { width: 18px; height: 18px; } .sr:focus-within { box-shadow: 0 0 0 2px var(--accent); }
.sr input { flex: 1; min-width: 0; height: 42px; border: 0; background: none; outline: none; color: var(--ink); font: inherit; font-size: 16px; -webkit-user-select: text; user-select: text; } .sr input::placeholder { color: var(--quiet); opacity: 1; font-size: 14px; } .sr input::-webkit-search-cancel-button { display: none; }
.sr .cl { width: 40px; height: 40px; margin-right: -12px; display: grid; place-items: center; border-radius: 50%; } .sr .cl .ic { width: 14px; height: 14px; stroke-width: 2.2; } .sr .cl[hidden] { display: none; }
.hues { display: grid; grid-template-columns: repeat(var(--m), minmax(0, 1fr)); margin: 8px 0 -6px; } .hues button { display: grid; place-items: center; height: 40px; border-radius: 12px; }      /* two rows on a phone: large enough for a finger */
.hues i { width: 28px; height: 28px; border-radius: 50%; box-shadow: inset 0 0 0 1px var(--line), inset 0 1px 0 rgba(255,255,255,.3); transition: transform .2s cubic-bezier(.3,1.5,.5,1), opacity .2s; } .hues.has button:not(.on) i { opacity: .35; } .hues button.on i { transform: scale(1.1); box-shadow: 0 0 0 2px var(--accent); }
@container (min-width: 520px) { .hues { grid-template-columns: repeat(var(--n), minmax(0, 1fr)); } }
.fres { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; } .shelf.pick .sp.hit { opacity: 1; box-shadow: 0 0 0 2px var(--accent), 0 0 12px color-mix(in srgb, var(--accent) 60%, transparent); } .shelf.pick.many .sp.hit:not(.sel) { box-shadow: 0 0 0 1.5px var(--accent); }
.rows { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2px; margin: -5px; } .row { display: flex; align-items: center; gap: 10px; width: 100%; min-width: 0; padding: 6px 7px; border-radius: 12px; transition: background .15s; } .row.act { background: var(--track); }
.row .sw { width: 30px; height: 30px; border-radius: 50%; flex: none; box-shadow: inset 0 0 0 1px var(--line); } .row .n { flex: 1; min-width: 0; } .row b, .row .q { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .row b { font-size: 14px; line-height: 1.25; } .row .q { font-size: 12.5px; }
.row .amt { flex: none; text-align: right; font-size: 13.5px; font-weight: 600; font-variant-numeric: tabular-nums; } .row .amt .lv { width: 46px; margin: 4px 0 0 auto; } .row .way { width: 18px; height: 18px; color: var(--accent); } .row + .det { margin: -2px 0 4px; padding: 0 11px 8px 47px; border-radius: 0 0 12px 12px; } .row.act:has(+ .det) { border-radius: 12px 12px 0 0; } .row + .det :is(.sw, b, .cl) { display: none; } .rows + .q { margin-top: 8px; font-size: 12.5px; }
/* the filament list: a row for each filament, below it (after a tap) its spools */
.seg.even button { flex: 1 1 0; padding: 0 4px; } .fl .lab { max-width: none; margin: 14px 2px 7px; } .fl .seg + .lab { margin-top: 4px; } .fl .cnt { flex: none; min-width: 30px; padding: 2px 8px; border-radius: 99px; background: var(--track); text-align: center; font-size: 12.5px; font-weight: 600; color: var(--quiet); font-variant-numeric: tabular-nums; } .fl .row.act .cnt { background: var(--knob); }
.fl .row .amt { min-width: 58px; } .fl .row .amt .q { font-size: 12px; font-weight: 400; } .fl .row .amt .lv { display: flex; gap: 2px; background: none; } .fl .lv > span { flex: 1; border-radius: 2px; background: color-mix(in srgb, currentColor 22%, transparent); }
.singles { background: var(--track); border-radius: 0 0 12px 12px; margin: 0 0 4px; padding: 0 9px 5px 47px; } .row.act:has(+ .singles) { border-radius: 12px 12px 0 0; } .singles > * { display: flex; align-items: center; gap: 10px; min-height: 40px; border-top: 1px solid var(--line); font-size: 13px; text-decoration: none; font-variant-numeric: tabular-nums; } .singles .n { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .singles .ic { width: 15px; height: 15px; color: var(--accent); transform: rotate(-90deg); }
@container (min-width: 760px) { .fl .rows { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 14px; align-items: start; } }
.met { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 8px; } .met .dt { width: 100%; } .met .dt.on { box-shadow: 0 0 0 2px var(--accent); } .met .dt b { display: block; font-size: 18px; white-space: nowrap; }
.bars { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); margin: 14px -3px 0; } .bars button { padding: 0 3px; border-radius: 8px; display: flex; flex-direction: column; align-items: center; gap: 5px; min-width: 0; font-size: 12px; color: var(--quiet); } .bars .bar { display: flex; align-items: flex-end; width: 100%; height: 74px; }
.bars .bar i { display: block; width: 100%; max-width: 34px; margin: 0 auto; min-height: 3px; border-radius: 7px; background: color-mix(in srgb, var(--accent) 34%, transparent); transition: height .4s; } .bars .on .bar i { background: var(--accent); } .bars .on { color: var(--ink); font-weight: 600; }
.sub { margin-top: 10px; font-size: 12.5px; color: var(--quiet); display: flex; justify-content: space-between; gap: 10px; }
@media (hover: hover) { .row:hover { background: var(--track); } .hues button:hover i { transform: scale(1.1); } }
@container (max-width: 400px) { .met .dt { padding-left: 8px; padding-right: 8px; } .met .dt b { font-size: 16px; } }
@container (max-width: 340px) { .shop .dots { display: none; } .dt { padding-left: 8px; padding-right: 8px; } .dt span { font-size: 11px; letter-spacing: -.02em; } .slots { gap: 6px; } .slot small { font-size: 10.5px; letter-spacing: -.03em; } .met { gap: 5px; } .met .dt { padding-left: 6px; padding-right: 6px; } }
@container (max-width: 330px) { .balls i { width: 14px; height: 14px; } .balls { gap: 3px; } .pdots > span:only-child i { width: 10px; height: 10px; } .pdots > span:only-child i.now { width: 18px; } .pill { gap: 8px; padding-right: 9px; } .met .dt b { font-size: 13px; letter-spacing: -.04em; } }
/* the style of Bubble Card: round bars on the dashboard's own background */
:host([data-style=bubble]) .in { padding: 0; gap: 8px; } :host([data-style=bubble]) .box, :host([data-style=bubble]) .box.msg { border: 0; border-radius: var(--round); padding: 14px 16px; box-shadow: var(--bubble-box-shadow, none); } :host([data-style=bubble]) .pl { border-radius: var(--round); background: var(--fill); box-shadow: var(--bubble-box-shadow, none); }
:host([data-style=bubble]) .head { padding: 0 8px; } :host([data-style=bubble]) .head::after { content: ""; order: 1; flex: 1; height: 6px; border-radius: 6px; background: var(--fill); } :host([data-style=bubble]) .head .sum { order: 2; margin-left: 0; } :host([data-style=bubble]) .brand img { border-radius: 50%; }
:host([data-style=bubble]) .sp { border-radius: 50%; } :host([data-style=bubble]) .sp .no { display: none; } :host([data-style=bubble]) .sp .lv { left: 24%; right: 24%; bottom: 15%; } :host([data-style=bubble]) :is(.dt, .det) { border-radius: 20px; } :host([data-style=bubble]) .go-btn { border-radius: 99px; } :host([data-style=bubble]) .shop { min-height: 50px; padding: 6px 14px 6px 6px; } :host([data-style=bubble]) .shop .ic { display: block; box-sizing: content-box; padding: 9px; border-radius: 50%; background: var(--knob); } :host([data-style=bubble]) .bars .bar i { border-radius: 99px; } @container (max-width: 470px) { :host([data-style=bubble]) .dots i:nth-child(n+4) { display: none; } :host([data-style=bubble]) .shop { gap: 8px; padding-right: 12px; } } @container (max-width: 400px) { :host([data-style=bubble]) .shop .ic { display: none; } :host([data-style=bubble]) .shop { padding-left: 16px; } } :host([data-style=bubble]) .row { border-radius: 99px; }
.msg { color: var(--quiet); padding: 4px 2px; } .box.msg { padding: 12px 14px; }
.fresh { animation: up .26s cubic-bezier(.2,.9,.3,1); } @keyframes up { from { opacity: 0; transform: translateY(6px); } }
@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation: none !important; transition: none !important; } }
`;

class PixxelSpoolCard extends HTMLElement {
  static kind = "";
  static getConfigElement() { const e = document.createElement(`${CARD}-editor`); e.kind = this.kind; return e; }
  static getStubConfig() { return {}; }

  setConfig(config) {
    if (config?.sort !== this._c?.sort) this._sort = null;
    this._c = { style: "pixxelspool", ...(config || {}) };
    this._sig = null;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" }).innerHTML = `<style>${CSS}</style><ha-card><div class="in"></div></ha-card>`;
      this.shadowRoot.addEventListener("click", (e) => this._click(e));
      this.shadowRoot.addEventListener("error", (e) => { if (e.target.classList?.contains("pic")) { (this._bad ||= new Set()).add(e.target.getAttribute("src")); this._draw(); } }, true);
      this.shadowRoot.addEventListener("input", (e) => { if (e.target.classList?.contains("fi")) { this._q = e.target.value; this._hue = null; this._sel = null; this._found(); } });
    }
    if (this._h) this._update();
  }

  set hass(h) { this._h = h; if (this._c) this._update(); }
  connectedCallback() { if (this._d) requestAnimationFrame(() => { this._edge(); this._cams(); }); document.addEventListener("visibilitychange", this._eye ||= () => this._cams()); this._tick = setInterval(() => { if (this._busy) { this._sig = null; this._update(); } }, 30000); }      // "Ready at" moves on
  disconnectedCallback() { clearInterval(this._tick); clearTimeout(this._sureT); this._sure = null; document.removeEventListener("visibilitychange", this._eye); this._cams(); }
  getCardSize() { return this.constructor.kind === "mini" ? 1 : 3 + (this._shows("storage") ? 6 : 0) + (this._shows("ams") ? 3 : 0); }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }      // as high as its content
  get _kind() { return KINDS[this.constructor.kind]; }
  _shows(part) { return this._kind.parts.includes(part) && this._c?.[`show_${part}`] !== false; }

  _update() {
    const d = this._d = collect(this._h, this._c), dark = !!this._h.themes?.darkMode;
    this.toggleAttribute("data-dark", dark); this.dataset.style = LOOKS.includes(this._c.style) ? this._c.style : "pixxelspool";
    // Home Assistant gives a new object for every state that changed: only what this card shows makes it draw again
    const seen = [d.storage, d.spools, d.free, d.shopping, d.queue, d.used, d.cost, ...d.printers.flatMap((p) => [p.next_print, p.start_next, p.state, p.progress, p.remaining, p.camera, p.print_picture, p.short, ...p.units.flatMap((u) => u.slots.map((s) => s.s))])];
    const sig = lang(this._h) + d.printers.length + d.url;
    if (this._sig === sig && this._seen?.length === seen.length && seen.every((x, i) => x === this._seen[i])) return;
    this._sig = sig; this._seen = seen; this._draw();
  }

  _draw(fresh) {
    const h = this._h, d = this._d, t = (...a) => tx(h, ...a), root = this.shadowRoot.querySelector(".in"), foc = this.shadowRoot.activeElement?.dataset?.k, left = root.querySelector(".seg")?.scrollLeft;
    this._fresh = fresh; this._busy = d.printers.some((p) => BUSY.has(p.state?.state));
    const st = (x) => (x && !NONE.has(x.state) ? x.state : null), n = st(d.spools), free = st(d.free);
    const title = this._c.title ? esc(this._c.title) : this._kind.name ? esc(t(this._kind.name)) : `Pi<span class="xx"><i>x</i><i>x</i></span>elSpool`, tag = d.url ? "a" : "span";
    const head = this.constructor.kind === "mini" ? this._c.show_title === true || !!this._c.title : this._c.show_title !== false;
    const parts = head ? [`<div class="head"><${tag} class="brand" ${d.url ? href(d.url) : ""}><img src="${esc(LOGO)}" alt=""><b${this._kind.name || this._c.title ? "" : ' translate="no"'}>${title}</b></${tag}>${this._sum(t, n, free)}</div>`] : [];
    if (!d.any) parts.push(`<div class="box msg">${esc(t("missing"))}</div>`);
    else if (d.spools?.state === "unavailable" || (!d.spools && d.printers.length && d.printers.every((p) => p.state?.state === "unavailable"))) parts.push(`<div class="box msg">${esc(t("gone"))}</div>`);
    else {
      const none = PER_PRINTER.some((x) => this._shows(x)) && !d.printers.length && (this._c.printer || this._kind.name) ? (this._c.printer ? t("no_such", [].concat(this._c.printer).join(", ")) : t("no_printer")) : "";
      if (none) parts.push(`<div class="box msg">${esc(none)}</div>`);
      if (this._shows("mini")) for (const p of d.printers) parts.push(this._pill(p, t));
      if (this._shows("printer") || this._shows("ams")) for (const p of d.printers) parts.push(this._printer(p, t));
      if (this._shows("next") && !none) parts.push(this._nexts(t));
      if (this._shows("find")) parts.push(this._find(t));
      if (this._shows("storage")) parts.push(this._storage(t));
      if (this._shows("list")) parts.push(this._list(t));
      if (this._shows("low")) parts.push(this._low(t));
      if (this._shows("shopping")) parts.push(this._shopping(t));
      if (this._shows("usage")) parts.push(this._usage(t));
    }
    // while somebody types, the search field stays as it is: only what it finds is drawn again
    const fi = root.querySelector(".fi");
    if (fi && this.shadowRoot.activeElement === fi && d.any && Array.isArray(d.storage?.attributes?.spools)) { this._fresh = null; return this._found(); }
    morph(root, parts.join(""));
    this._edge(left); this._cams();
    if (foc) root.querySelector(`[data-k="${CSS_ESC(foc)}"]`)?.focus({ preventScroll: true });
    this._fresh = null;
  }

  /** The bar of shelves: where it was scrolled to, and faded out where it goes on. */
  _edge(left = this.shadowRoot.querySelector(".seg")?.scrollLeft) {
    const seg = this.shadowRoot.querySelector(".seg");
    if (seg) { const more = () => seg.classList.toggle("more", seg.scrollLeft < seg.scrollWidth - seg.clientWidth - 2); seg.scrollLeft = left || 0; more(); requestAnimationFrame(more); seg.onscroll = more; }
  }

  /** An entity this card needs is not there: switched off in PixxelSpool, or an older PixxelSpool without it. */
  _needs(t, key) {
    const s = this._d[key]; if (s?.state === "unavailable") return `<div class="box msg">${esc(t("gone"))}</div>`;
    return s || !this._kind.name ? "" : `<div class="box msg">${esc(t(key === "storage" ? "e_need" : "e_off", t("e_" + key)))}</div>`;
  }

  _sum(t, n, free) {
    const x = (this._shows("storage") || this._shows("list")) && n != null ? `${esc(t("spools", n))}${free != null && !this._shows("list") ? `<span class="fr"> · ${esc(t("free", free))}</span>` : ""}`
      : this._shows("low") && this._lows().length ? esc(t("spools", this._lows().length)) : "";
    return x ? `<span class="sum">${x}</span>` : "";
  }

  /** The picture of the print while there is one. */
  _pic(p) {
    const s = p.print_picture, at = s?.attributes.entity_picture, src = at && at + (at.includes("?") ? "&" : "?") + "state=" + encodeURIComponent(s.state);
    return BUSY.has(p.state?.state) && src && s.state !== "unavailable" && !this._bad?.has(src) ? `<img class="pic" src="${esc(src)}" alt="">` : "";
  }

  /** The ring of a printer: how far it is, else its picture. */
  _ring(p, t) {
    const s = p.state?.state, pct = num(p.progress?.state), runs = BUSY.has(s) && pct != null, end = s === "finish" || s === "failed", n = end ? 100 : runs ? Math.max(0, Math.min(99, Math.floor(pct))) : 0;
    const cls = s === "finish" ? " done" : s === "failed" ? " bad" : s === "pause" ? " warn" : !s || s === "offline" || s === "unavailable" ? " off" : "";
    return `<span class="ring${cls}"><svg class="arc" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18"/><circle class="v" cx="20" cy="20" r="18" pathLength="100" style="stroke-dashoffset:${100 - n};opacity:${n ? 1 : 0}"/></svg>${
      s === "finish" ? icon("done", "mk") : s === "failed" ? icon("bad", "mk") : s === "pause" ? icon("pause", "mk") : runs ? `<span class="nr" role="img" aria-label="${n} %">${n}</span>` : icon("printer")}${s === "failed" ? "" : this._badge(p, t)}</span>`;
  }

  /** What the printer says (why it paused), and when the filament does not last. */
  _says(p) { return p.state?.state === "unavailable" || !Array.isArray(p.state?.attributes?.messages) ? [] : p.state.attributes.messages; }
  _level(p) { const ls = this._says(p).map((m) => m.level); return ls.includes("bad") ? "bad" : ls.includes("warn") || p.short?.state === "on" ? "warn" : ""; }
  _badge(p, t) { const l = this._level(p); return l ? `<i class="bd ${l}" role="img" aria-label="${esc(this._says(p).find((m) => m.level === l)?.text || t(p.short?.state === "on" ? "short" : "no_text"))}"></i>` : ""; }
  _notes(p, t) {
    const row = (level, text) => `<div class="note ${esc(level)}">${icon(level === "info" ? "info" : "alert")}<span>${esc(text)}</span></div>`, of = [...new Set((p.short?.attributes?.missing || []).map((x) => x.spool).filter(Boolean))].join(", ");
    return this._says(p).slice(0, 2).map((m) => row(m.level, m.text || t("no_text"))).join("") + (p.short?.state === "on" ? row("warn", of ? t("short_of", of) : t("short")) : "");
  }

  /** Beside the name of an AMS: its humidity, and how long it still dries. */
  _air(p, name, t) {
    const u = (p.state?.attributes?.ams || []).find((x) => x.name === name), hum = num(u?.humidity), max = num(u?.max) ?? 50, dry = num(u?.drying?.min); if (!u) return "";
    return (dry ? `<span class="dry" title="${esc(t("drying", span(dry)))}" role="img" aria-label="${esc(t("drying", span(dry)))}">${icon("heat")}${esc(span(dry))}</span>` : "")
      + (hum != null ? `<span class="air ${hum <= max ? "ok" : hum <= max + 10 ? "warn" : "bad"}" title="${esc(t("humid", hum, max))}" role="img" aria-label="${esc(t("humid", hum, max))}">${icon("drop")}${hum}\u00a0%</span>` : "");
  }

  /** Ring, name and state: the head of a printer on every card. */
  _head(p, t, more = "") {
    const s = p.state?.state || "unknown", cls = s === "running" || s === "finish" ? " go" : s === "pause" ? " warn" : s === "failed" ? " bad" : "";
    return `<div class="prow">${this._ring(p, t)}<span class="n"><b>${esc(p.name)}</b><span class="state${cls}">${esc(t(s === "unavailable" ? "offline" : s))}</span></span>${more}</div>`;
  }

  /** The running print: picture, name, layer, the bar and when it ends (a paused one has no end yet). */
  _job(p, t) {
    const s = p.state?.state, a = p.state?.attributes || {}, pct = num(p.progress?.state), min = num(p.remaining?.state); if (!BUSY.has(s)) return "";
    const pic = this._pic(p), name = fileName(a.job), layer = a.layers ? t("layer", Math.round(a.layer || 0), Math.round(a.layers)) : "";
    const end = min ? [s === "pause" ? "" : `${t("ready")} ${this._clock(min, t)}`, t("left", span(min))].filter(Boolean) : [];
    return `<div class="jb">${pic || name || layer ? `<div class="jh">${pic}<span class="n">${name ? `<b title="${esc(name)}">${esc(name)}</b>` : ""}${layer ? `<span class="q">${esc(layer)}</span>` : ""}</span></div>` : ""}<div class="ln${s === "pause" ? " warn" : ""}"><i style="width:${Math.max(0, Math.min(100, pct || 0))}%"></i></div>${
      end.length ? `<div class="en">${end.map((x) => `<span>${esc(x)}</span>`).join("")}</div>` : ""}</div>`;
  }

  /** The colors in the AMS as dots: a row for each AMS, single slots (AMS HT, external spool) share one. */
  _dots(units, busy) {
    const single = units.filter((u) => u.slots.length < 2).flatMap((u) => u.slots), rows = [...units.filter((u) => u.slots.length > 1).map((u) => u.slots), single].filter((x) => x.length);
    return rows.length ? `<span class="pdots" aria-hidden="true">${rows.map((r) => `<span>${r.map((x) => { const none = NONE.has(x.s.state), a = x.s.attributes; return `<i class="${none ? "" : "c"}${busy && a.active && !none ? " now" : ""}"${none ? "" : ` style="background:${paint(a).bg}"`}></i>`; }).join("")}</span>`).join("")}</span>` : "";
  }

  /** The moving picture of the camera, open by a tap (or always, show_camera). The <img> itself comes in _cams. */
  _camOf(p) { return p.camera && p.camera.state !== "unavailable" ? p.camera.entity_id : null; }
  _camOn(p) { return !!this._camOf(p) && (this._cam?.[p.id] ?? this._c.show_camera === true); }
  _camera(p, t) { return this._camOn(p) ? `<button type="button" class="cam" data-k="v:${esc(this._camOf(p))}" data-cam="${esc(this._camOf(p))}" aria-label="${esc(`${t("camera")}, ${p.name}`)}"><span class="q">${esc(t("no_cam"))}</span></button>` : ""; }
  _camBtn(p, t, text) { return this._camOf(p) ? `<button type="button" class="cbtn${this._camOn(p) ? " on" : ""}" data-k="c:${esc(p.id)}" aria-pressed="${this._camOn(p)}" aria-label="${esc(`${t("camera")}, ${p.name}`)}">${icon("camera")}${text ? `<span>${esc(t("camera"))}</span>` : ""}</button>` : ""; }

  /** One <img> per open camera, kept while the card draws itself again, and let go as soon as nobody can see it. */
  _cams() {
    const all = this._live || (this._live = new Map()), boxes = this.isConnected && !document.hidden ? [...this.shadowRoot.querySelectorAll(".cam")] : [];
    for (const [id, img] of all) if (!boxes.some((b) => b.dataset.cam === id)) { clearTimeout(img._t); img.onerror = null; img.src = "data:,"; img.remove(); all.delete(id); }
    for (const b of boxes) {
      const id = b.dataset.cam; let img = all.get(id);
      if (!img) {
        img = document.createElement("img"); img.alt = ""; all.set(id, img);
        const go = () => { const tok = this._h.states[id]?.attributes.access_token; if (tok) img.src = `/api/camera_proxy_stream/${id}?token=${tok}&t=${Date.now()}`; img._t = setTimeout(late, 15000); };
        const late = () => { if (!img.naturalWidth) img.parentElement?.classList.add("no"); };
        img.onload = () => { const p = img.parentElement; if (p && img.naturalWidth) { p.classList.remove("no"); p.style.aspectRatio = img._r = `${img.naturalWidth} / ${img.naturalHeight}`; } };
        img.onerror = () => { late(); clearTimeout(img._t); img._t = setTimeout(go, 5000); };
        go();
      }
      if (img._r) b.style.aspectRatio = img._r;
      if (img.parentElement !== b) b.append(img);
    }
  }

  /** One line per printer: a tap shows the print and the AMS. Also the printers in the Bubble style, there the line itself fills up. */
  _pill(p, t) {
    const s = p.state?.state || "unknown", off = s === "offline" || s === "unavailable", busy = BUSY.has(s), pct = num(p.progress?.state), min = num(p.remaining?.state), k = "p:" + p.id, bubble = this._c.style === "bubble";
    const ams = this._shows("ams") || this._shows("mini"), units = off || !ams ? [] : p.units.filter((u) => u.slots.some((x) => x.s.state !== "unavailable")), cam = this._camOf(p), can = units.length || busy || cam || this._level(p) || this._says(p).length, open = this._open === k && can, el = can ? "button" : "div";
    const line = [t(off ? "offline" : s), (bubble || s === "pause") && busy && pct != null ? `${Math.round(pct)} %` : "", busy && min && s !== "pause" ? t("until", this._clock(min, t)) : ""].filter(Boolean).join(" · ");
    return `<div class="pl${busy ? " go" : ""}${s === "pause" ? " warn" : s === "failed" ? " bad" : s === "finish" ? " done" : ""}"><${el} class="pill" ${can ? `type="button" data-k="${esc(k)}" aria-expanded="${!!open}"` : ""}>${
      bubble ? `<span class="fill" style="width:${busy ? Math.max(0, Math.min(100, pct || 0)) : 0}%"></span><span class="ci">${this._pic(p) || (s === "finish" ? icon("done") : s === "failed" ? icon("bad") : icon("printer"))}${s === "failed" ? "" : this._badge(p, t)}</span>` : this._ring(p, t)}<span class="n"><b>${esc(p.name)}</b><span class="q">${esc(line)}</span></span>${this._dots(units, busy)}</${el}>${
      open ? `<div class="more${this._fresh === "open" ? " fresh" : ""}">${this._notes(p, t)}${this._job(p, t)}${this._camera(p, t)}${this._units(p, units, t, busy)}${cam ? `<div class="cl">${this._camBtn(p, t, true)}</div>` : ""}</div>` : ""}</div>`;
  }

  /** What comes next on each printer. Starting takes two taps: it really prints. */
  _nexts(t) {
    const d = this._d, link = (text, cls = "soft") => (d.url ? `<a class="go-btn ${cls}" ${href(d.url)}>${esc(text)}</a>` : `<div class="later">${esc(text)}</div>`);
    if (!d.printers.some((p) => p.next_print)) return `<div class="box"><div class="msg">${esc(t("need_adv"))}</div>${link(t("in_app"))}</div>`;
    return d.printers.filter((p) => p.next_print).map((p) => {
      const x = p.next_print, a = x.attributes, s = p.state?.state || "unknown", busy = BUSY.has(s), off = s === "offline" || s === "unavailable", min = num(p.remaining?.state);
      const top = this._head(p, t);
      if (NONE.has(x.state)) return `<div class="box nx">${top}<div class="q">${esc(t("queue_none"))}</div></div>`;
      const said = / · \D*(\d+)$/.exec(x.state)?.[1] === String(a.plate);      // PixxelSpool 1.5 names the plate of a file with several: once is enough
      const facts = [a.plate && !said ? t("plate", a.plate) : "", num(a.grams) ? kg(this._h, num(a.grams)) : "", num(a.minutes) ? span(num(a.minutes)) : ""].filter(Boolean).join(" · "), can = p.start_next && p.start_next.state !== "unavailable";
      const at = a.start_at ? new Date(a.start_at) : null, when = at && this._clock((at - Date.now()) / 60000, t);
      const st = this._start?.id === p.id ? this._start : null, rest = (a.after || []).map(fileName);
      const act = st?.on ? `<button type="button" class="go-btn" disabled>${esc(t("sending"))}</button>` : at ? `<div class="q wait">${esc(t("timed", when))}</div>` : busy ? `<div class="q wait">${esc(min && s !== "pause" ? t("when_done_at", this._clock(min, t)) : t("when_done"))}</div>` : a.held ? link(t("held")) : off ? "" : !can ? link(t("in_app"))
        : this._sure === nextOf(p) ? `<button type="button" class="go-btn sure" data-k="n:${esc(p.id)}">${esc(t("sure"))}</button>` : `<button type="button" class="go-btn" data-k="n:${esc(p.id)}">${icon("play")}${esc(t("start"))}</button>`;
      return `<div class="box nx">${top}<div class="up"><span class="n"><b>${esc(x.state)}</b><span class="q">${esc(facts)}</span></span>${balls((a.colors || []).map(hex).filter(Boolean).slice(0, 6))}</div>${act}${st?.error ? `<div class="err">${esc(st.error)}</div>` : ""}${
        rest.length ? `<div class="later">${esc(t("after", rest.slice(0, 2).join(", ")))}${rest.length > 2 ? ` · ${esc(t("more", rest.length - 2))}` : ""}</div>` : ""}</div>`;
    }).join("");
  }

  async _press(id) {
    const p = this._d.printers.find((x) => x.id === id); if (!p?.start_next || this._start?.on) return;
    const sure = nextOf(p);      // another print has moved up since the first tap: that one is asked for anew
    if (this._sure === sure && Date.now() - this._sureAt < 700) return;      // a double tap or a key held down is one tap
    clearTimeout(this._sureT);
    if (this._sure !== sure) { this._sure = sure; this._sureAt = Date.now(); this._start = null; this._sureT = setTimeout(() => { this._sure = null; this._draw(); }, 5000); return this._draw(); }
    this._sure = null; this._start = { id, on: true }; this._draw();
    let error = ""; try { await this._h.callService("button", "press", { entity_id: p.start_next.entity_id }); } catch (e) { error = e?.message || String(e); }
    this._start = error ? { id, error } : null; this._draw();
  }

  _find(t) {
    if (!Array.isArray(this._d.storage?.attributes?.spools)) return this._needs(t, "storage");
    const there = new Set(this._d.storage.attributes.spools.flatMap(huesOf));
    const dots = HUES.filter((x) => there.has(x));
    return `<div class="box"><label class="sr">${icon("search")}<input class="fi" type="search" data-k="f" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(this._q || "")}" placeholder="${esc(t("search"))}" aria-label="${esc(t("search"))}"><button type="button" class="cl" data-k="fx" aria-label="${esc(t("close"))}"${this._q ? "" : " hidden"}>${icon("x")}</button></label>
      <div class="hues${this._hue ? " has" : ""}" style="--n:${dots.length};--m:${dots.length > 6 ? Math.ceil(dots.length / 2) : dots.length}">${dots.map((x) => `<button type="button" data-k="h:${x}" class="${this._hue === x ? "on" : ""}" aria-pressed="${this._hue === x}" title="${esc(t("h_" + x))}" aria-label="${esc(t("h_" + x))}"><i style="background:${DOT[x]}"></i></button>`).join("")}</div></div><div class="fres">${this._results(t)}</div>`;
  }

  /** Every word must fit: the name, the color group in this language, the material, the brand, the number or the slot. */
  _hits() {
    const all = this._d.storage.attributes.spools, words = plain(this._q).split(/\s+/).filter(Boolean);
    if (!words.length && !this._hue) return null;
    return all.filter((x) => {
      const hs = huesOf(x); if (this._hue && !hs.includes(this._hue)) return false;
      const text = plain([x.name, x.color_name, x.line, x.brand, x.material].join(" ")), starts = plain([x.bambu_no, x.storage_slot, ...hs.map((c) => tx(this._h, "h_" + c))].join(" ")).split(" ");
      return words.every((w) => text.includes(w) || starts.some((y) => y.startsWith(w)));
    });
  }

  _results(t) {
    const hits = this._hits(); if (!hits) return this._storage(t);
    if (!hits.length) return `<div class="box msg">${esc(t("no_hits"))}</div>`;
    return this._storage(t, new Set(hits)) + (this._sel ? "" : `<div class="box"><div class="lab"><span>${esc(t("hits", hits.length))}</span></div>${this._rows(hits, t, 6)}</div>`);
  }

  _found() {
    const root = this.shadowRoot, box = root.querySelector(".fres"); if (!box) return;
    morph(box, this._results((...a) => tx(this._h, ...a))); root.querySelector(".sr .cl").hidden = !this._q;
    root.querySelector(".hues").classList.toggle("has", !!this._hue); for (const b of root.querySelectorAll(".hues button")) { const on = b.dataset.k === "h:" + this._hue; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }
    this._edge(0);
  }

  _rows(list, t, max) {
    const way = new Set((this._d.shopping?.attributes?.colors || []).filter((x) => x.why === "ordered").map((x) => x.name));
    return `<div class="rows">${list.slice(0, max).map((x) => { const pct = num(x.remaining_pct), g = num(x.remaining_g), k = "r:" + x.spool_id, on = this._sel === k;
      return `<button type="button" class="row${on ? " act" : ""}" data-k="${esc(k)}"><span class="sw" style="background:${paint(x).bg}"></span><span class="n"><b>${esc(x.name)}</b><span class="q">${esc([x.location === "ams" ? t("in_ams") : x.storage_slot || x.cabinet || t("no_slot"), x.bambu_no].filter(Boolean).join(" · "))}</span></span>${way.has(x.name) ? `<span title="${esc(t("way"))}">${icon("truck", "ic way")}</span>` : ""}${
        pct != null ? `<span class="amt${pct <= LOW ? " low" : ""}">${esc(g != null ? kg(this._h, g) : `${Math.round(pct)} %`)}<span class="lv" style="display:block"><i style="width:${Math.min(100, pct)}%"></i></span></span>` : ""}</button>${on && this._shows("low") ? this._detail({ ...x, id: x.spool_id }, t) : ""}`; }).join("")}</div>${
      list.length > max ? `<div class="q">${esc(t("more", list.length - max))}</div>` : ""}`;
  }

  _lows() {
    const at = num(this._c.below) ?? LOW;
    return (this._d.storage?.attributes?.spools || []).filter((x) => num(x.remaining_pct) != null && x.remaining_pct <= at).sort((a, b) => (a.remaining_g ?? a.remaining_pct * 10) - (b.remaining_g ?? b.remaining_pct * 10));
  }
  _low(t) { const xs = this._lows(); return this._needs(t, "storage") || `<div class="box${xs.length ? "" : " msg"}">${xs.length ? this._rows(xs, t, 12) : esc(t("none_low"))}</div>`; }

  /** The filament list: the same filament (brand, line, color) is one row, however many spools of it there are.
   *  Sorted by number, each spool has its own row (each). */
  _filaments(each) {
    const by = new Map();
    for (const x of this._d.storage.attributes.spools) {
      if (num(x.remaining_g) === 0 || num(x.remaining_pct) === 0) continue;      // used up
      const key = [x.brand, x.line, x.color_name, x.color, colorsOf(x).join(), each ? x.spool_id : ""].join("|");
      (by.get(key) || by.set(key, { key, x, xs: [] }).get(key)).xs.push(x);
    }
    return [...by.values()].map((f) => {
      const { x, xs } = f, brand = x.brand || "", line = x.line || x.material || "", gs = xs.map((y) => num(y.remaining_g)), c = hex(x.color) || colorsOf(x)[0];
      // "Sunlu PLA Matte" of Sunlu: the brand once
      const kind = brand && plain(line).startsWith(plain(brand) + " ") ? line.slice(brand.length + 1) : line;
      return { ...f, brand, kind, name: x.color_name || x.name || "", material: x.material || "", hue: c ? hueOf(c) : "", light: c ? rgb(c).reduce((a, v) => a + v, 0) : 0, g: gs.every((v) => v == null) ? null : gs.reduce((a, v) => a + (v || 0), 0) };
    });
  }

  get _sortKey() { return `pixxelspool-list|${this._c.title || ""}|${this._c.sort || ""}`; }
  get _by() {
    let kept; try { kept = localStorage.getItem(this._sortKey); } catch (e) { /* not allowed */ }
    return [this._sort, kept, this._c.sort].find((x) => SORTS.includes(x)) || SORTS[0];
  }

  _list(t) {
    const all = this._d.storage?.attributes?.spools; if (!Array.isArray(all)) return this._needs(t, "storage");
    const by = this._by, fs = this._filaments(by === "number"); if (!fs.length) return `<div class="box msg">${esc(t("no_spools"))}</div>`;
    const l = lang(this._h), cmp = (...ks) => (a, b) => ks.reduce((r, k) => r || (typeof a[k] === "number" ? b[k] - a[k] : String(a[k]).localeCompare(String(b[k]), l, { numeric: true, sensitivity: "base" })), 0);
    const hue = (f) => (f.hue ? HUES.indexOf(f.hue) : HUES.length), rest = cmp("light", "brand", "kind", "name");
    fs.sort(by === "number" ? (a, b) => (num(a.x.spool_id) ?? Infinity) - (num(b.x.spool_id) ?? Infinity) || 0 : by === "color" ? (a, b) => hue(a) - hue(b) || rest(a, b) : by === "material" ? cmp("material", "brand", "kind", "name") : cmp("brand", "kind", "name"));
    const groups = new Map(), of = (f) => (by === "color" ? (f.hue ? t("h_" + f.hue) : "") : f[by]) || t("unknown");
    if (by === "number") groups.set("", fs);      // one row after the other, without headings
    else for (const f of fs) (groups.get(of(f)) || groups.set(of(f), []).get(of(f))).push(f);
    return `<div class="box fl"><div class="seg even" role="group" aria-label="${esc(t("sort"))}">${SORTS.map((x) => `<button type="button" data-k="w:${x}" aria-pressed="${x === by}" class="${x === by ? "on" : ""}">${esc(t("s_" + x))}</button>`).join("")}</div>${
      [...groups].map(([name, xs]) => `${name ? `<div class="lab"><span>${esc(name)}</span><span>${esc(t("spools", xs.reduce((a, f) => a + f.xs.length, 0)))}</span></div>` : ""}<div class="rows">${xs.map((f) => this._filament(f, t)).join("")}</div>`).join("")}</div>`;
  }

  _filament(f, t) {
    const { x, xs } = f, by = this._by, nos = xs.map((y) => (y.spool_id != null ? `#${y.spool_id}` : "")).filter(Boolean).join(" "), k = "g:" + f.key, on = this._sel === k, pcts = xs.map((y) => num(y.remaining_pct)), low = pcts.every((v) => v != null && v <= LOW), ams = xs.some((y) => y.location === "ams");
    const amount = (y) => (num(y.remaining_g) != null ? kg(this._h, num(y.remaining_g)) : num(y.remaining_pct) != null ? `${Math.round(y.remaining_pct)} %` : "");
    return `<div><button type="button" class="row${on ? " act" : ""}" data-k="${esc(k)}" aria-expanded="${on}"><span class="sw" style="background:${paint(x).bg}"></span><span class="n"><b>${esc([by === "number" ? nos : "", by === "brand" && f.kind ? "" : f.brand, f.kind].filter(Boolean).join(" · "))}</b><span class="q">${esc([by === "number" ? "" : nos, f.name, x.refill ? t("refill") : "", ams ? "AMS" : ""].filter(Boolean).join(" · "))}</span></span>${
      xs.length > 1 ? `<span class="cnt">${xs.length}×</span>` : ""}<span class="amt${low ? " low" : ""}">${esc(f.g != null ? kg(this._h, f.g) : amount(x))}${pcts.some((v) => v != null) ? `<span class="lv">${pcts.map((v) => `<span><i style="width:${Math.min(100, v || 0)}%"></i></span>`).join("")}</span>` : ""}</span></button>${
      on ? `<div class="singles${this._fresh === "sel" ? " fresh" : ""}">${xs.map((y) => { const url = this._link(y.spool_id), tag = url ? "a" : "div";
        return `<${tag} ${url ? `${href(url)} title="${esc(t("open"))}"` : ""}><span class="n">${esc([y.spool_id != null ? `#${y.spool_id}` : "", y.storage_slot || y.cabinet || t("no_slot"), y.location === "ams" ? "AMS" : "", y.bambu_no].filter(Boolean).join(" · "))}</span><span class="q">${num(y.remaining_pct) != null ? `${Math.round(y.remaining_pct)} %` : ""}</span><b${num(y.remaining_pct) != null && y.remaining_pct <= LOW ? ' class="low"' : ""}>${esc(amount(y))}</b>${url ? icon("down") : ""}</${tag}>`; }).join("")}</div>` : ""}</div>`;
  }

  /** The page of a spool in PixxelSpool. */
  _link(id) { const u = this._d.url; return id && u ? u.replace(/[#?].*$/, "").replace(/\/?$/, u.startsWith("/") ? "" : "/") + "#spool=" + encodeURIComponent(id) : ""; }

  _usage(t) {
    const none = this._needs(t, "used"); if (none) return none;
    const d = this._d, a = d.used?.attributes || {}, l = this._h.locale?.language || "en", cur = a.currency || { EUR: "€", USD: "$", GBP: "£" }[d.cost?.attributes?.unit_of_measurement] || d.cost?.attributes?.unit_of_measurement || "";
    const fix = (v, k) => Number(v).toLocaleString(l, { minimumFractionDigits: k, maximumFractionDigits: k }), money = (v) => (v == null ? "–" : /^[$£]$/.test(cur) ? cur + fix(v, 2) : `${fix(v, 2)} ${cur}`.trim()), power = (v) => (v == null ? "–" : `${fix(v, v < 10 ? 2 : 1)} kWh`);
    const days = Array.isArray(a.days) && a.days.length ? a.days : null, now = { prints: num(a.prints) || 0, grams: num(d.used?.state) || 0, cost: num(d.cost?.state) };
    const at = days ? Math.min(this._day ?? days.length - 1, days.length - 1) : 0, x = days ? days[at] : now, sum = (k) => (days || [now]).reduce((s, y) => s + (num(y[k]) || 0), 0), has = (k) => (days || [now]).some((y) => num(y[k]) != null);
    const when = (y) => new Date(y.day + "T12:00:00"), say = { grams: (v) => kg(this._h, v || 0), cost: money, kwh: power };
    const sets = [["grams", "filament", t("prints", x.prints || 0)], ...(has("cost") ? [["cost", "cost", t("filament")]] : []), ...(has("kwh") ? [["kwh", "power", x.power != null ? money(x.power) : "\u00a0"]] : [])], m = sets.some((y) => y[0] === this._met) ? this._met : "grams", top = Math.max(...(days || []).map((y) => num(y[m]) || 0), 0.0001);
    const title = !days || at === days.length - 1 ? t("today") : when(x).toLocaleDateString(l, { weekday: "long", day: "numeric", month: "long" });
    return `<div class="box"><div class="lab"><span>${esc(title)}</span></div><div class="met" style="--n:${sets.length}">${sets.map(([k, name, sub]) => `<button type="button" class="dt${days && sets.length > 1 && k === m ? " on" : ""}" data-k="m:${k}" aria-pressed="${k === m}"><span>${esc(t(name))}</span><b>${esc(say[k](num(x[k])))}</b><span>${esc(sub)}</span></button>`).join("")}</div>${
      days ? `<div class="bars">${days.map((y, i) => `<button type="button" data-k="d:${i}" class="${i === at ? "on" : ""}" aria-label="${esc(`${when(y).toLocaleDateString(l, { weekday: "long" })}: ${say[m](num(y[m]))}`)}" title="${esc(say[m](num(y[m])))}"><span class="bar"><i style="height:${Math.round((num(y[m]) || 0) / top * 100)}%"></i></span>${esc(when(y).toLocaleDateString(l, { weekday: "short" }).replace(".", ""))}</button>`).join("")}</div>
      <div class="sub"><span>${esc(t("week", say[m](sum(m))))}</span><span>${esc(t("prints", sum("prints")))}</span></div>` : `<div class="sub">${esc(t("no_days"))}</div>`}</div>`;
  }

  _printer(p, t) {
    const s = p.state?.state || "unknown", off = s === "offline" || s === "unavailable", busy = BUSY.has(s), showP = this._shows("printer"), showA = this._shows("ams") && !off;
    const units = showA ? p.units.filter((u) => u.slots.some((x) => x.s.state !== "unavailable")) : [];
    if (!showP && !units.length) return "";
    if (showP && this._c.style === "bubble") return this._pill(p, t);
    const h = showP ? this._head(p, t, this._camBtn(p, t)) + this._notes(p, t) + this._camera(p, t) + this._job(p, t) : this._d.printers.length > 1 ? `<div class="prow"><span class="n"><b>${esc(p.name)}</b></span></div>` : "";
    return `<div class="box">${h}${this._units(p, units, t, busy)}</div>`;
  }

  _units(p, units, t, busy) {
    return units.length ? `<div class="units">${units.map((u) => {
      const solo = u.slots.length === 1, sel = u.slots.find((x) => this._sel === "s:" + x.id && !NONE.has(x.s.state)), a = sel?.s.attributes;
      return `<div class="unit${solo ? " solo" : ""}"><div class="lab"><span>${esc(u.name || u.slots[0].name || "")}</span>${this._air(p, u.name, t)}</div><div class="slots">${u.slots.map((x) => this._slot(x, t, busy, solo)).join("")}</div>${
        sel ? this._detail({ ...a, name: a.spool_id ? sel.s.state : "", id: a.spool_id, at: solo ? "" : t("slot", sel.n) }, t) : ""}</div>`;
    }).join("")}</div>` : "";
  }

  _clock(min, t) {
    const d = new Date(Date.now() + min * 60000), now = new Date(), days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
    const l = this._h.locale?.language || "en", f = this._h.locale?.time_format, time = d.toLocaleTimeString(l, { hour: "2-digit", minute: "2-digit", ...(f === "12" ? { hour12: true } : f === "24" ? { hour12: false } : {}) });
    return days === 0 ? time : days === 1 ? `${t("tomorrow")} ${time}` : `${d.toLocaleDateString(l, { weekday: "short", ...(days > 6 ? { day: "numeric", month: "short" } : {}) })} ${time}`;
  }

  /** A slot: a bar in the color of its spool, filled as far as what is left. */
  _slot(x, t, busy, solo) {
    const a = x.s.attributes, none = NONE.has(x.s.state), there = x.s.state === "occupied", k = "s:" + x.id;
    const text = (name, sub) => (solo ? `<span class="stx"><b>${esc(name)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</span>` : `<small lang="${lang(this._h)}">${esc(name)}</small>`);
    if (none || there) return `<div class="slot none"><span class="bar"><span class="cv">${there ? '<i class="un" style="height:100%"></i>' : ""}</span></span>${text(t(there ? "occupied" : "empty"))}</div>`;
    const p = paint(a), pct = num(a.remaining_pct), fill = Math.max(5, Math.min(100, Math.round(pct ?? 100))), known = p.many || hex(a.color), line = a.line || a.material || "", name = a.color_name || (a.spool_id ? x.s.state : line) || x.s.state, on = busy && a.active;
    return `<button type="button" class="slot${on ? " on" : ""}${this._sel === k ? " sel" : ""}${p.many ? " many" : ""}" data-k="${esc(k)}" style="--sh:${p.fg === "#fff" ? "rgba(0,0,0,.7)" : "rgba(255,255,255,.7)"}" aria-label="${esc([t("slot", x.n), line, name === line ? "" : name, pct != null ? `${Math.round(pct)} %` : "", on ? t("now") : ""].filter(Boolean).join(", "))}"><span class="bar"><span class="cv"><i${known ? "" : ' class="un"'} style="height:${fill}%${known ? `;background:${p.bg}` : ""}"></i>${
      pct != null ? `<em style="${fill > (solo ? 38 : 31) ? `color:${known ? p.fg : "var(--ink)"}` : `bottom:calc(${fill}% + 5px);text-shadow:none`}">${Math.round(pct)} %</em>` : ""}</span></span>${text(name, [name === line ? "" : line, kg(this._h, num(a.remaining_g))].filter(Boolean).join(" · "))}</button>`;
  }

  _storage(t, hits) {
    const s = this._d.storage, all = s?.attributes?.spools;
    if (!Array.isArray(all)) return this._needs(t, "storage");
    if (!all.length) return `<div class="box msg">${esc(t("no_spools"))}</div>`;
    const by = new Map(); for (const x of all) if (x.storage_slot) (by.get(x.storage_slot) || by.set(x.storage_slot, []).get(x.storage_slot)).push(x);
    const given = Array.isArray(s.attributes.shelves) ? s.attributes.shelves : [], tabs = [];
    for (const c of given) {
      const ids = c.rows.flat(), here = ids.flatMap((i) => by.get(i) || []);
      ids.forEach((i) => by.delete(i));
      if (here.length || !c.reserve) tabs.push({ name: c.name, n: here.length, rows: c.reserve ? null : c.rows, here });
    }
    // no slot (or no shelves given): by storage name. A spool in the AMS whose slot was given free is in the AMS, not without a slot
    const ams = t("in_ams"), inAms = ams[0].toUpperCase() + ams.slice(1), of = (x) => x.cabinet || (x.location === "ams" ? inAms : t("no_slot")), rest = all.filter((x) => !x.storage_slot || by.has(x.storage_slot));
    for (const name of new Set(rest.map(of))) { const here = rest.filter((x) => of(x) === name); tabs.push({ name, n: here.length, rows: null, here }); }
    const one = this._c.shelf && tabs.filter((x) => x.name === this._c.shelf); if (one?.length) tabs.splice(0, tabs.length, ...one);
    if (hits) for (const x of tabs) x.n = x.here.filter((y) => hits.has(y)).length;
    let at = Math.min(this._tab || 0, tabs.length - 1); if (hits && !tabs[at]?.n) at = Math.max(0, tabs.findIndex((x) => x.n));      // the shelf where something was found
    const tab = tabs[at]; if (!tab) return "";
    const where = new Map(); for (const x of tab.here) if (x.storage_slot) (where.get(x.storage_slot) || where.set(x.storage_slot, []).get(x.storage_slot)).push(x);
    const cols = tab.rows ? Math.max(...tab.rows.map((r) => r.length)) : Math.max(8, Math.min(12, tab.here.length));
    const cells = tab.rows ? tab.rows.map((r) => r.map((id) => { const xs = where.get(id); return xs ? this._spool(hits ? xs.find((x) => hits.has(x)) || xs[0] : xs[0], t, xs.length, hits) : `<span class="sp free" title="${esc(id)}"></span>`; }).join("") + "<span></span>".repeat(cols - r.length)).join("")
      : tab.here.map((x) => this._spool(x, t, 1, hits)).join("");
    const sel = tab.here.find((x) => this._sel === "r:" + x.spool_id);
    return `<div class="box">${tabs.length > 1 ? `<div class="seg" role="tablist">${tabs.map((x, i) => `<button type="button" role="tab" data-k="t:${i}" aria-selected="${i === at}" class="${i === at ? "on" : ""}">${esc(x.name)}<span>${x.n}</span></button>`).join("")}</div>`
      : `<div class="lab"><span>${esc(tab.name || t("storage"))}</span><span>${esc(t("spools", tab.n))}</span></div>`}
      <div class="shelf${sel || hits ? " pick" : ""}${sel ? " many" : ""}${this._fresh === "tab" ? " fresh" : ""}" style="--n:${cols}">${cells}</div>${sel ? this._detail({ ...sel, id: sel.spool_id }, t) : ""}</div>`;
  }

  _spool(x, t, many = 1, hits) {
    const p = paint(x), pct = num(x.remaining_pct), k = "r:" + x.spool_id, tip = [x.name, x.storage_slot, pct != null ? `${Math.round(pct)} %` : "", x.location === "ams" ? t("in_ams") : ""].filter(Boolean).join(" · ");
    return `<button type="button" class="sp${x.location === "ams" ? " ams" : ""}${x.refill ? " rf" : ""}${p.fg === "#111" ? " lt" : ""}${this._sel === k ? " sel" : ""}${hits?.has(x) && (!this._sel || this._sel === k) ? " hit" : ""}" data-k="${esc(k)}" style="${style(x)}" title="${esc(tip)}" aria-label="${esc(tip)}">${
      x.bambu_no ? `<span class="no">${esc(x.bambu_no)}</span>` : ""}${many > 1 ? `<span class="x">${many}</span>` : ""}${pct != null && pct < 100 ? `<span class="lv"><i style="width:${pct}%"></i></span>` : ""}</button>`;
  }

  _detail(x, t) {
    const pct = num(x.remaining_pct), g = num(x.remaining_g), url = this._link(x.id);
    const what = x.name || [x.line || x.material, x.color_name].filter(Boolean).join(" "), amount = [pct != null ? `${Math.round(pct)} %` : "", kg(this._h, g)].filter(Boolean).join(" · ");
    const bits = [amount ? `<span class="${pct != null && pct <= LOW ? "low" : ""}">${esc(t("left", amount))}</span>` : x.id ? "" : esc(t("untagged")),
      ...[x.at, x.storage_slot, x.bambu_no, x.refill ? t("refill") : "", x.location === "ams" ? t("in_ams") : ""].filter(Boolean).map(esc)].filter(Boolean).join("&nbsp;· ");
    return `<div class="det${this._fresh === "sel" ? " fresh" : ""}"><span class="sw" style="background:${paint(x).bg}"></span><span class="t"><b>${esc(what)}</b><span class="q">${bits}</span>${url ? `<a ${href(url)}>${esc(t("open"))}</a>` : ""}</span>
      <button type="button" class="cl" data-k="x" aria-label="${esc(t("close"))}">${icon("x")}</button></div>`;
  }

  _shopping(t) {
    const all = this._d.shopping?.attributes?.colors; if (!Array.isArray(all) || !all.length) return this._needs(t, "shopping") || (this._kind.name ? `<div class="box msg">${esc(t("nothing"))}</div>` : "");
    // a color can be there for two reasons (below the minimum and noted): once; what is ordered needs no buying
    const way = all.filter((x) => x.why === "ordered"), had = new Set(), buy = all.filter((x) => x.why !== "ordered" && !had.has(x.name) && had.add(x.name));
    const qty = way.reduce((a, x) => a + (x.qty || 1), 0), sets = [["buy", "list", buy, t("colors", buy.length)], ["way", "truck", way, t("spools", qty)]].filter((x) => x[2].length);
    const btn = ([k, ic, xs, sub]) => `<button type="button" class="box shop${this._open === k ? " act" : ""}" data-k="o:${k}" aria-expanded="${this._open === k}">${icon(ic)}<span><b>${esc(t(k))}</b><span class="q">${esc(sub)}</span></span><span class="dots">${xs.slice(0, 4).map((x) => `<i style="background:${paint(x).bg}"></i>`).join("")}</span></button>`;
    const open = sets.find((x) => x[0] === this._open);
    return `<div class="duo" style="--d:${sets.length}">${sets.map(btn).join("")}</div>${open ? `<div class="box${this._fresh === "open" ? " fresh" : ""}"><ul class="names">${open[2].map((x) => `<li><i style="background:${paint(x).bg}"></i><span>${esc(x.name)}</span>${(x.qty || 1) > 1 ? `<span class="q">${x.qty}×</span>` : ""}</li>`).join("")}</ul></div>` : ""}`;
  }

  _click(e) {
    const k = e.target.closest?.("[data-k]")?.dataset.k;
    if (k === "f") return;
    if (!k) { if (this._sel && !e.target.closest?.(".det, .singles, a")) { this._sel = null; this._draw(); } return; }      // a tap beside it closes the spool
    if (k === "fx") { this._q = ""; this._sel = null; const fi = this.shadowRoot.querySelector(".fi"); fi.value = ""; fi.focus(); return this._found(); }
    if (k[0] === "h") { this._hue = this._hue === k.slice(2) ? null : k.slice(2); this._sel = null; return this._found(); }
    if (k[0] === "c") { const p = this._d.printers.find((x) => x.id === k.slice(2)); if (p) this._cam = { ...this._cam, [p.id]: !this._camOn(p) }; return this._draw("cam"); }
    if (k[0] === "v") return this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: k.slice(2) }, bubbles: true, composed: true }));      // large, in Home Assistant's own window
    if (k[0] === "w") { this._sort = k.slice(2); this._sel = null; try { localStorage.setItem(this._sortKey, this._sort); } catch (e) { /* only until the page is closed */ } return this._draw(); }
    if (k[0] === "n") return this._press(k.slice(2));
    if (k[0] === "m") { this._met = k.slice(2); return this._draw(); }
    if (k[0] === "d") { this._day = Number(k.slice(2)); return this._draw(); }
    if (k[0] === "p") { this._open = this._open === k ? null : k; this._sel = null; return this._draw("open"); }
    if (k === "x") { this._sel = null; return this._draw(); }
    if (k[0] === "t") { this._tab = Number(k.slice(2)); this._sel = null; this._draw("tab"); return this.shadowRoot.querySelector(".seg .on")?.scrollIntoView({ block: "nearest", inline: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
    if (k[0] === "o") { this._open = this._open === k.slice(2) ? null : k.slice(2); return this._draw("open"); }
    this._sel = this._sel === k ? null : k; this._draw("sel");
  }
}
const CSS_ESC = (s) => (window.CSS?.escape ? window.CSS.escape(s) : s.replace(/["\\]/g, "\\$&"));

/** The visual editor: Home Assistant's own form. */
class PixxelSpoolCardEditor extends HTMLElement {
  setConfig(c) { this._c = c || {}; this._draw(); }
  set hass(h) { this._h = h; this._draw(); }

  _draw() {
    if (!this._h || !this._c) return;
    const t = (k) => tx(this._h, k), d = collect(this._h, {}), names = d.names, parts = KINDS[this.kind || ""].parts, cams = parts.some((x) => x === "printer" || x === "mini") && (d.printers.some((p) => p.camera) || this._c.show_camera != null),
      shelves = parts.includes("storage") || parts.includes("find") ? (d.storage?.attributes?.shelves || []).map((x) => x.name).filter(Boolean) : [], opt = (v, l) => ({ value: v, label: l });
    if (!this._f) {
      this._f = document.createElement("ha-form");
      this._f.computeLabel = (s) => tx(this._h, s.name === "printer" ? "only" : s.name);      // the rest has its own name
      this._f.computeHelper = (s) => (s.name === "title" ? tx(this._h, "hint_title") : undefined);
      this._f.addEventListener("value-changed", (ev) => {
        const keep = Object.entries(ev.detail.value).filter(([k, v]) => v !== "" && v != null && !(k.startsWith("show_") && v === (k !== "show_camera" && (k !== "show_title" || this.kind !== "mini"))) && !(k === "style" && v === "pixxelspool") && !(k === "below" && v === LOW) && !(k === "sort" && v === SORTS[0]));      // only what differs goes into the YAML
        this._c = Object.fromEntries(keep);
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this._c }, bubbles: true, composed: true }));
      });
      this.append(this._f);
    }
    this._f.hass = this._h;
    const sig = lang(this._h) + names.join("|") + shelves.join("|") + !!this._c.printer + cams;
    if (this._sig !== sig) {
      this._sig = sig;
      this._f.schema = [{ name: "title", selector: { text: {} } },
        ...((names.length > 1 || this._c.printer) && parts.some((x) => PER_PRINTER.includes(x)) ? [{ name: "printer", selector: { select: { mode: "dropdown", options: [opt("", t("all")), ...names.map((x) => opt(x, x))] } } }] : []),
        ...(shelves.length > 1 ? [{ name: "shelf", selector: { select: { mode: "dropdown", options: [opt("", t("shelves")), ...shelves.map((x) => opt(x, x))] } } }] : []),
        ...(parts.includes("low") ? [{ name: "below", selector: { number: { min: 1, max: 50, step: 1, mode: "slider", unit_of_measurement: "%" } } }] : []),
        ...(parts.includes("list") ? [{ name: "sort", selector: { select: { mode: "dropdown", options: SORTS.map((x) => opt(x, t("s_" + x))) } } }] : []),
        { type: "grid", name: "", schema: ["title", ...(parts.length < 2 ? [] : parts), ...(cams ? ["camera"] : [])].map((p) => ({ name: `show_${p}`, selector: { boolean: {} } })) },
        { name: "style", selector: { select: { mode: "dropdown", options: LOOKS.map((x) => opt(x, t(x))) } } }];
    }
    this._f.data = { style: "pixxelspool", printer: "", shelf: "", show_title: this.kind !== "mini", show_camera: false, ...(parts.includes("low") ? { below: LOW } : {}), ...(parts.includes("list") ? { sort: SORTS[0] } : {}), ...Object.fromEntries(parts.map((p) => [`show_${p}`, true])), ...this._c };
  }
}

if (!customElements.get(CARD)) {
  customElements.define(`${CARD}-editor`, PixxelSpoolCardEditor);
  // the list of cards is made before a card knows Home Assistant: its language from where the frontend keeps it
  let l = ""; try { l = JSON.parse(localStorage.getItem("selectedLanguage") || '""'); } catch (e) { /* not set */ }
  const h = { language: l || document.documentElement.lang || navigator.language };
  for (const [kind, k] of Object.entries(KINDS)) {
    customElements.define(tagOf(kind), kind ? class extends PixxelSpoolCard { static kind = kind; } : PixxelSpoolCard);
    (window.customCards = window.customCards || []).push({ type: tagOf(kind), name: k.name ? `PixxelSpool: ${tx(h, k.name)}` : "PixxelSpool", preview: true,
      description: tx(h, k.text), documentationURL: "https://github.com/pixxelhoff/pixxelspool-hacs#dashboard-cards" });
  }
}
