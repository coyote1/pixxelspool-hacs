/*
 * The PixxelSpool card for Home Assistant dashboards: printers, AMS, the storage as a shelf of colors, what to buy.
 * It comes with the integration (frontend.py adds it to the dashboards) and finds its entities itself.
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
};
const tagOf = (kind) => (kind ? `pixxelspool-${kind}-card` : CARD);

const TEXT = {
  en: { shop: "Shopping", printers: "Printers & AMS", nothing: "Nothing to buy.", shelf: "Shelf", shelves: "All, to switch between", hint_title: "Leave it empty for the usual name",
    d_all: "Everything on one card: printers, AMS, storage and shopping", d_printer: "What is printing, when it is ready and the colors in the AMS", d_storage: "Your shelf as colors: tap one to see what is left", d_shopping: "Colors to buy and colors on the way",
    spools: ["{0} spool", "{0} spools"], free: "{0} free", slot: "Slot {0}", empty: "Empty", progress: "Progress", ready: "Ready at", left: "{0} left", layer: "Layer {0}/{1}",
    idle: "Ready", prepare: "Preparing", running: "Printing", pause: "Paused", finish: "Finished", failed: "Failed", slicing: "Slicing", offline: "Off", unknown: "Unknown",
    storage: "Storage", in_ams: "in the AMS", no_slot: "Without a slot", buy: "To buy", way: "On the way", colors: ["{0} color", "{0} colors"], open: "Show in PixxelSpool", close: "Close",
    no_spools: "No spools in storage yet.", missing: "No PixxelSpool found. Set up the PixxelSpool integration first.", gone: "PixxelSpool can't be reached right now.",
    untagged: "Spool not assigned", refill: "Refill", tomorrow: "tomorrow", now: "printing",
    title: "Title", only: "Printer", all: "All printers", show_printer: "Show the print status", show_ams: "Show the AMS", show_storage: "Show the storage", show_shopping: "Show what to buy",
    style: "Look", pixxelspool: "PixxelSpool", theme: "Home Assistant theme" },
  de: { shop: "Einkauf", printers: "Drucker & AMS", nothing: "Nichts nachzukaufen.", shelf: "Regal", shelves: "Alle, zum Umschalten", hint_title: "Leer lassen für den üblichen Namen",
    d_all: "Alles auf einer Karte: Drucker, AMS, Lager und Einkauf", d_printer: "Was gerade druckt, wann es fertig ist und die Farben im AMS", d_storage: "Dein Regal als Farben: antippen zeigt, wie viel noch da ist", d_shopping: "Farben zum Nachkaufen und was unterwegs ist",
    spools: ["{0} Rolle", "{0} Rollen"], free: "{0} frei", slot: "Platz {0}", empty: "Leer", progress: "Fortschritt", ready: "Fertig", left: "noch {0}", layer: "Schicht {0}/{1}",
    idle: "Bereit", prepare: "Bereitet vor", running: "Druckt", pause: "Pausiert", finish: "Fertig", failed: "Fehlgeschlagen", slicing: "Slicet", offline: "Aus", unknown: "Unbekannt",
    storage: "Lager", in_ams: "im AMS", no_slot: "Ohne Platz", buy: "Nachkaufen", way: "Unterwegs", colors: ["{0} Farbe", "{0} Farben"], open: "In PixxelSpool zeigen", close: "Schließen",
    no_spools: "Noch keine Rollen im Lager.", missing: "PixxelSpool nicht gefunden. Richte zuerst die PixxelSpool-Integration ein.", gone: "PixxelSpool ist gerade nicht erreichbar.",
    untagged: "Rolle nicht zugeordnet", refill: "Refill", tomorrow: "morgen", now: "druckt",
    title: "Titel", only: "Drucker", all: "Alle Drucker", show_printer: "Druckstatus zeigen", show_ams: "AMS zeigen", show_storage: "Lager zeigen", show_shopping: "Einkauf zeigen",
    style: "Aussehen", pixxelspool: "PixxelSpool", theme: "Home-Assistant-Theme" },
  es: { shop: "Compras", printers: "Impresoras y AMS", nothing: "No hay nada que comprar.", shelf: "Estante", shelves: "Todos, para cambiar", hint_title: "Déjalo vacío para el nombre habitual",
    d_all: "Todo en una tarjeta: impresoras, AMS, almacén y compras", d_printer: "Qué se imprime, cuándo termina y los colores del AMS", d_storage: "Tu estante en colores: toca uno para ver cuánto queda", d_shopping: "Colores por comprar y los que están en camino",
    spools: ["{0} bobina", "{0} bobinas"], free: "{0} libres", slot: "Lugar {0}", empty: "Vacío", progress: "Progreso", ready: "Termina", left: "quedan {0}", layer: "Capa {0}/{1}",
    idle: "Lista", prepare: "Preparando", running: "Imprimiendo", pause: "En pausa", finish: "Terminada", failed: "Fallida", slicing: "Laminando", offline: "Apagada", unknown: "Desconocido",
    storage: "Almacén", in_ams: "en el AMS", no_slot: "Sin lugar", buy: "Por comprar", way: "En camino", colors: ["{0} color", "{0} colores"], open: "Ver en PixxelSpool", close: "Cerrar",
    no_spools: "Aún no hay bobinas en el almacén.", missing: "No se encuentra PixxelSpool. Configura primero la integración PixxelSpool.", gone: "Ahora no se puede acceder a PixxelSpool.",
    untagged: "Bobina sin asignar", refill: "Recarga", tomorrow: "mañana", now: "imprime",
    title: "Título", only: "Impresora", all: "Todas las impresoras", show_printer: "Mostrar el estado", show_ams: "Mostrar el AMS", show_storage: "Mostrar el almacén", show_shopping: "Mostrar las compras",
    style: "Aspecto", pixxelspool: "PixxelSpool", theme: "Tema de Home Assistant" },
  fr: { shop: "Achats", printers: "Imprimantes et AMS", nothing: "Rien à racheter.", shelf: "Étagère", shelves: "Toutes, pour basculer", hint_title: "Laisse vide pour le nom habituel",
    d_all: "Tout sur une carte : imprimantes, AMS, stock et achats", d_printer: "Ce qui s'imprime, l'heure de fin et les couleurs de l'AMS", d_storage: "Ton étagère en couleurs : touche-en une pour voir ce qu'il reste", d_shopping: "Les couleurs à racheter et celles en route",
    spools: ["{0} bobine", "{0} bobines"], free: "{0} libres", slot: "Place {0}", empty: "Vide", progress: "Progression", ready: "Fin", left: "encore {0}", layer: "Couche {0}/{1}",
    idle: "Prête", prepare: "Préparation", running: "Imprime", pause: "En pause", finish: "Terminée", failed: "Échouée", slicing: "Découpe", offline: "Éteinte", unknown: "Inconnu",
    storage: "Stock", in_ams: "dans l'AMS", no_slot: "Sans place", buy: "À racheter", way: "En route", colors: ["{0} couleur", "{0} couleurs"], open: "Voir dans PixxelSpool", close: "Fermer",
    no_spools: "Pas encore de bobines en stock.", missing: "PixxelSpool introuvable. Configure d'abord l'intégration PixxelSpool.", gone: "PixxelSpool n'est pas joignable pour le moment.",
    untagged: "Bobine non attribuée", refill: "Recharge", tomorrow: "demain", now: "imprime",
    title: "Titre", only: "Imprimante", all: "Toutes les imprimantes", show_printer: "Afficher l'état", show_ams: "Afficher l'AMS", show_storage: "Afficher le stock", show_shopping: "Afficher les achats",
    style: "Apparence", pixxelspool: "PixxelSpool", theme: "Thème de Home Assistant" },
  nl: { shop: "Inkoop", printers: "Printers & AMS", nothing: "Niets bij te kopen.", shelf: "Rek", shelves: "Alle, om te wisselen", hint_title: "Leeg laten voor de gewone naam",
    d_all: "Alles op één kaart: printers, AMS, opslag en inkoop", d_printer: "Wat er print, wanneer het klaar is en de kleuren in de AMS", d_storage: "Je rek in kleuren: tik er een aan om te zien wat er over is", d_shopping: "Kleuren om bij te kopen en wat er onderweg is",
    spools: ["{0} spoel", "{0} spoelen"], free: "{0} vrij", slot: "Plek {0}", empty: "Leeg", progress: "Voortgang", ready: "Klaar", left: "nog {0}", layer: "Laag {0}/{1}",
    idle: "Gereed", prepare: "Bereidt voor", running: "Print", pause: "Gepauzeerd", finish: "Klaar", failed: "Mislukt", slicing: "Slicet", offline: "Uit", unknown: "Onbekend",
    storage: "Opslag", in_ams: "in de AMS", no_slot: "Zonder plek", buy: "Bij te kopen", way: "Onderweg", colors: ["{0} kleur", "{0} kleuren"], open: "Tonen in PixxelSpool", close: "Sluiten",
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
const kg = (h, g) => (g == null ? "" : g < 1000 ? `${Math.round(g)} g` : `${(g / 1000).toLocaleString(h?.locale?.language || "en", { maximumFractionDigits: 2 })} kg`);

const SVG = {
  printer: '<rect x="3.5" y="3" width="17" height="18" rx="2.5"/><rect x="6.5" y="6" width="11" height="10" rx="1"/><path d="M10.5 6v2.2l1.5 1.3 1.5-1.3V6"/><path d="M8.5 14h7"/><path d="M7.5 18.5h3"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  truck: '<path d="M2.5 6.5h11v10h-11zM13.5 10h4l3.5 3.5v3h-7.5z"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
};
const icon = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${SVG[k]}</svg>`;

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
    if (!["state", "progress", "remaining", "ams_slot", "external_spool"].includes(e.translation_key) || !e.device_id) continue;
    const d = h.devices?.[e.device_id], p = printers.get(e.device_id) || { id: e.device_id, name: d?.name_by_user || d?.name || "", units: new Map() };
    printers.set(e.device_id, p);
    if (e.translation_key === "ams_slot" || e.translation_key === "external_spool") {
      const s = st(e), ams = e.translation_key === "ams_slot";
      // "AMS 1 · Slot 2" from the sensor; a slot that is not available has only its id, maybe with _2 at the end
      const m = ams && (/^AMS (\S+) · Slot (\d+)$/.exec(s.attributes.slot || "") || /_ams_([^_]+)_slot_(\d+)(?:_\d+)?$/.exec(e.entity_id)), unit = m ? `AMS ${m[1].toUpperCase()}` : "";
      const name = m ? null : s.attributes.friendly_name;
      if (!p.units.has(unit)) p.units.set(unit, []);
      p.units.get(unit).push({ id: e.entity_id, n: m ? Number(m[2]) : p.units.get(unit).length + 1, name, s });
    } else p[e.translation_key] = st(e);
  }
  const same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  const list = [...printers.values()].filter((p) => !c.printer || [].concat(c.printer).some((x) => same(x, p.name) || x === p.id)).sort((a, b) => BUSY.has(b.state?.state) - BUSY.has(a.state?.state) || a.name.localeCompare(b.name, undefined, { numeric: true }));      // the one printing first
  for (const p of list) {
    p.units = [...p.units.entries()].sort((a, b) => (a[0] === "") - (b[0] === "") || a[0].localeCompare(b[0], undefined, { numeric: true }))
      .map(([name, slots]) => ({ name, slots: slots.sort((a, b) => a.n - b.n) }));
  }
  const anyDev = Object.values(h.devices || {}).find((d) => ours.some((e) => e.device_id === d.id) && /^https?:/.test(d.configuration_url || ""));
  return { any: ours.length > 0, printers: list, names: [...printers.values()].map((p) => p.name), storage: hub("storage"), spools: hub("spools"), free: hub("free_slots"), shopping: hub("shopping"), url: anyDev?.configuration_url || "" };
}

const CSS = `
:host { display: block; --accent: #1f6feb; --good: #1a7f37; --warn: #b26b00; --bad: #c62828; --ink: #1d1d1b; --quiet: #6b6a65; --bg: #f6f5f2; --line: rgba(0,0,0,.09);
  --fill: rgba(255,255,255,.66); --edge: rgba(255,255,255,.85); --track: rgba(0,0,0,.06); --knob: #fff; --shade: rgba(40,30,20,.07); --w1: rgba(255,95,126,.17); --w2: rgba(31,111,235,.13); --w3: rgba(255,196,80,.12); }
:host([data-dark]) { --accent: #4c8dff; --good: #3fb950; --warn: #e3a32b; --bad: #ff6b6b; --ink: #ecebe7; --quiet: #a3a29c; --bg: #1b1b19; --line: rgba(255,255,255,.1);
  --fill: rgba(255,255,255,.055); --edge: rgba(255,255,255,.08); --track: rgba(255,255,255,.09); --knob: #5b5a54; --shade: rgba(0,0,0,.25); --w1: rgba(255,95,126,.13); --w2: rgba(76,141,255,.13); --w3: rgba(255,196,80,.05); }
:host([data-style=theme]) { --accent: var(--primary-color); --good: var(--success-color, #1a7f37); --warn: var(--warning-color, #b26b00); --bad: var(--error-color, #c62828); --ink: var(--primary-text-color); --quiet: var(--secondary-text-color);
  --line: var(--divider-color, rgba(127,127,127,.25)); --fill: color-mix(in srgb, var(--primary-text-color) 5%, transparent); --edge: transparent; --track: color-mix(in srgb, var(--primary-text-color) 9%, transparent);
  --knob: var(--ha-card-background, var(--card-background-color, #fff)); --shade: transparent; }
* { box-sizing: border-box; }
ha-card { display: block; overflow: hidden; container-type: inline-size; color: var(--ink); -webkit-user-select: none; user-select: none; }
:host(:not([data-style=theme])) ha-card { border-radius: 24px; border: 1px solid var(--line); font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  background: radial-gradient(120% 70% at 0 0, var(--w1), transparent 62%), radial-gradient(110% 70% at 100% 100%, var(--w2), transparent 62%), radial-gradient(80% 60% at 100% 0, var(--w3), transparent 60%), var(--bg); }
.in { padding: 14px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; font-size: 14px; line-height: 1.35; }
button, a { font: inherit; color: inherit; -webkit-tap-highlight-color: transparent; }
button { appearance: none; border: 0; background: none; padding: 0; margin: 0; cursor: pointer; text-align: left; }
:is(button, a):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.ic { width: 20px; height: 20px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.q { color: var(--quiet); }
.head { display: flex; align-items: center; gap: 9px; padding: 0 2px; min-height: 30px; }
.brand { display: flex; align-items: center; gap: 9px; text-decoration: none; min-width: 0; border-radius: 10px; }
.brand img { width: 28px; height: 28px; border-radius: 8px; flex: none; }
.brand b { font-size: 17px; letter-spacing: -.01em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 5px 0; }
.xx { font-weight: 800; }
.xx i { font-style: normal; display: inline-block; background: linear-gradient(135deg, #ff5c7a, #d81b78) no-repeat 0 0 / 200% 100%; -webkit-background-clip: text; background-clip: text; color: transparent; transition: transform .28s cubic-bezier(.3,1.6,.5,1); }
.xx i + i { background-position: 100% 0; transition-delay: .09s; }
.head .sum { margin-left: auto; font-size: 13px; white-space: nowrap; color: var(--quiet); font-variant-numeric: tabular-nums; }
.box { background: var(--fill); border: 1px solid var(--edge); border-radius: 18px; padding: 12px; box-shadow: 0 6px 20px var(--shade); }
.prow { display: flex; align-items: center; gap: 10px; min-width: 0; }
.prow .ic { width: 24px; height: 24px; color: var(--quiet); }
.prow .n { min-width: 0; flex: 1; } .prow b { display: block; font-size: 15px; line-height: 1.25; }
.job { display: block; font-size: 12.5px; color: var(--quiet); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.state { flex: none; align-self: flex-start; font-size: 13px; font-weight: 600; color: var(--quiet); }
.state.go { color: var(--good); } .state.warn { color: var(--warn); } .state.bad { color: var(--bad); }
.tiles2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
.dt { background: var(--track); border-radius: 13px; padding: 8px 11px 9px; min-width: 0; }
.dt span { display: block; font-size: 12px; color: var(--quiet); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .dt b { font-size: 20px; line-height: 1.25; font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
.pb { height: 4px; border-radius: 2px; background: var(--track); overflow: hidden; margin-top: 5px; } .pb i { display: block; height: 100%; border-radius: 2px; background: var(--accent); transition: width .6s; }
.unit { margin-top: 11px; } .unit:first-child { margin-top: 0; }
.lab { font-size: 12px; font-weight: 600; color: var(--quiet); margin: 0 2px 6px; display: flex; justify-content: space-between; gap: 8px; }
.slots { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 7px; }
.slot { position: relative; display: flex; flex-direction: column; min-width: 0; height: 88px; padding: 7px 8px 8px; border-radius: 13px; overflow: hidden; box-shadow: inset 0 0 0 1px var(--line), inset 0 1px 0 rgba(255,255,255,.22); transition: transform .2s cubic-bezier(.3,1.4,.5,1); }
.slot > * { position: relative; } .slot .k { font-size: 11px; opacity: .72; } .slot .pc { position: absolute; right: 8px; top: 7px; font-size: 11px; font-weight: 600; font-variant-numeric: tabular-nums; }
.slot .m { margin-top: auto; font-size: 11px; opacity: .8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.slot .c { font-size: 12.5px; font-weight: 600; line-height: 1.18; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; hyphens: auto; overflow-wrap: break-word; hyphenate-limit-chars: 9 4 4; -webkit-hyphenate-limit-before: 4; -webkit-hyphenate-limit-after: 4; }
.lv { height: 3px; border-radius: 2px; margin-top: 5px; flex: none; background: color-mix(in srgb, currentColor 22%, transparent); } .lv i { display: block; height: 100%; min-width: 3px; border-radius: 2px; background: currentColor; }
.slot.none { box-shadow: none; border: 1.5px dashed var(--line); color: var(--quiet); }
.many .c, .many .m, .many .k, .many .pc { text-shadow: 0 0 4px var(--sh); }
.slot.on { box-shadow: 0 0 0 2px var(--card-ring, var(--bg)), 0 0 0 4px var(--accent); }
.slot.on .k::before { content: ""; display: inline-block; width: 6px; height: 6px; margin-right: 4px; border-radius: 50%; background: currentColor; vertical-align: 1px; animation: pulse 1.8s ease-in-out infinite; }
@keyframes pulse { 50% { opacity: .25; } }
.seg { position: relative; display: flex; gap: 2px; padding: 3px; border-radius: 99px; background: var(--track); overflow-x: auto; scrollbar-width: none; margin-bottom: 10px; } .seg::-webkit-scrollbar { display: none; }
.seg button { flex: 1 0 auto; padding: 5px 12px; border-radius: 99px; font-size: 13px; color: var(--quiet); white-space: nowrap; text-align: center; }
.seg button span { margin-left: 4px; opacity: .7; font-variant-numeric: tabular-nums; }
.seg button.on { background: var(--knob); color: var(--ink); font-weight: 600; box-shadow: 0 2px 8px rgba(0,0,0,.13); }
.shelf { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 4px; max-width: calc(var(--n) * 62px); margin: 0 auto; }
.sp { position: relative; aspect-ratio: 1; min-width: 0; border-radius: 22%; overflow: hidden; box-shadow: inset 0 0 0 1px var(--line), inset 0 1px 0 rgba(255,255,255,.25); transition: transform .22s cubic-bezier(.3,1.5,.5,1), opacity .2s; }
.sp.free { box-shadow: none; border: 1px dashed color-mix(in srgb, var(--quiet) 38%, transparent); }
.sp.rf::before { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(135deg, rgba(255,255,255,.2) 0 2px, transparent 2px 7px); }
.sp.rf.lt::before { background: repeating-linear-gradient(135deg, rgba(0,0,0,.11) 0 2px, transparent 2px 7px); }
.sp .lv { position: absolute; left: 14%; right: 14%; bottom: 9%; margin: 0; } .sp .no { display: none; }
.sp .x { position: absolute; right: 8%; top: 4%; font-size: 9px; font-weight: 700; }
.shelf.pick .sp:not(.sel) { opacity: .38; } .sp.sel { transform: scale(1.14); z-index: 1; box-shadow: 0 0 0 2px var(--accent), 0 6px 16px rgba(0,0,0,.28); overflow: visible; }
@media (hover: hover) { .slot:not(.none):hover { transform: translateY(-2px); } .sp:not(.free, .sel):hover { transform: scale(1.08); z-index: 1; } .brand:hover .xx i { transform: translateY(-4px); } }
@container (min-width: 600px) { .sp .no { display: block; position: absolute; left: 10%; top: 8%; font-size: 10px; font-weight: 600; letter-spacing: -.02em; } .slot { height: 96px; } .duo { grid-template-columns: 1fr 1fr; } }
.seg.more { -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 36px), transparent); mask-image: linear-gradient(to right, #000 calc(100% - 36px), transparent); }
@container (max-width: 470px) { .shop .ic { display: none; } }
@container (max-width: 400px) { .slot { padding-left: 8px; padding-right: 8px; } .slot .c { font-size: 11.5px; letter-spacing: -.01em; } }
@container (max-width: 360px) { .in { padding: 10px; } .fr { display: none; } .box { padding: 10px; } .slots { gap: 5px; } .slot { padding: 6px 5px 7px; } .slot .pc { right: 5px; font-size: 10px; } .slot:has(.pc) .k { visibility: hidden; } .slot .c { font-size: 10.5px; } .slot .m { font-size: 10px; } .shelf { gap: 3px; } .dots i:nth-child(n+4) { display: none; } }
.det { display: flex; gap: 11px; align-items: center; margin-top: 10px; padding: 10px 11px; border-radius: 14px; background: var(--track); }
.det .sw { width: 38px; height: 38px; border-radius: 50%; flex: none; box-shadow: inset 0 0 0 1px var(--line); }
.det .t { flex: 1; min-width: 0; } .det b { display: block; line-height: 1.25; } .det .q { display: block; font-size: 12.5px; }
.det a { display: inline-block; margin-top: 3px; font-size: 13px; color: var(--accent); text-decoration: none; font-weight: 500; }
.det .cl { width: 30px; height: 30px; display: grid; place-items: center; border-radius: 50%; color: var(--quiet); flex: none; align-self: flex-start; } .det .cl .ic { width: 15px; height: 15px; stroke-width: 2; }
.low { color: var(--warn); font-weight: 600; }
.duo { display: grid; grid-template-columns: repeat(var(--d, 2), minmax(0, 1fr)); gap: 10px; }
.shop { display: flex; gap: 10px; align-items: center; min-width: 0; width: 100%; } .shop .ic { color: var(--accent); } .shop b, .shop .q { display: block; white-space: nowrap; } .shop .q { font-size: 12.5px; }
.dots { display: flex; margin-left: auto; padding-left: 7px; flex: none; } .dots i { width: 18px; height: 18px; border-radius: 50%; margin-left: -7px; box-shadow: 0 0 0 1.5px var(--bg), inset 0 0 0 1px var(--line); }
:host([data-style=theme]) .dots i { box-shadow: inset 0 0 0 1px var(--line); }
.box.act { box-shadow: 0 0 0 2px var(--accent); }
.names { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 190px), 1fr)); gap: 6px 12px; }
.names li { display: flex; gap: 8px; align-items: center; min-width: 0; } .names i { width: 18px; height: 18px; border-radius: 50%; flex: none; box-shadow: inset 0 0 0 1px var(--line); } .names span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .names .q { margin-left: auto; flex: none; }
.msg { color: var(--quiet); padding: 4px 2px; }
.fresh { animation: up .26s cubic-bezier(.2,.9,.3,1); } @keyframes up { from { opacity: 0; transform: translateY(6px); } }
@media (prefers-reduced-motion: reduce) { *, *::before { animation: none !important; transition: none !important; } }
`;

class PixxelSpoolCard extends HTMLElement {
  static kind = "";
  static getConfigElement() { const e = document.createElement(`${CARD}-editor`); e.kind = this.kind; return e; }
  static getStubConfig() { return {}; }

  setConfig(config) {
    this._c = { style: "pixxelspool", ...(config || {}) };
    this._sig = null;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" }).innerHTML = `<style>${CSS}</style><ha-card><div class="in"></div></ha-card>`;
      this.shadowRoot.addEventListener("click", (e) => this._click(e));
    }
    if (this._h) this._update();
  }

  set hass(h) { this._h = h; if (this._c) this._update(); }
  connectedCallback() { this._tick = setInterval(() => { if (this._busy) { this._sig = null; this._update(); } }, 30000); }      // "Ready at" moves on
  disconnectedCallback() { clearInterval(this._tick); }
  getCardSize() { return 3 + (this._shows("storage") ? 6 : 0) + (this._shows("ams") ? 3 : 0); }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }
  get _kind() { return KINDS[this.constructor.kind]; }
  _shows(part) { return this._kind.parts.includes(part) && this._c?.[`show_${part}`] !== false; }

  _update() {
    const d = this._d = collect(this._h, this._c), dark = !!this._h.themes?.darkMode;
    this.toggleAttribute("data-dark", dark); this.dataset.style = this._c.style === "theme" ? "theme" : "pixxelspool";
    // Home Assistant gives a new object for every state that changed: only what this card shows makes it draw again
    const seen = [d.storage, d.spools, d.free, d.shopping, ...d.printers.flatMap((p) => [p.state, p.progress, p.remaining, ...p.units.flatMap((u) => u.slots.map((s) => s.s))])];
    const sig = lang(this._h) + d.printers.length + d.url;
    if (this._sig === sig && this._seen?.length === seen.length && seen.every((x, i) => x === this._seen[i])) return;
    this._sig = sig; this._seen = seen; this._draw();
  }

  _draw(fresh) {
    const h = this._h, d = this._d, t = (...a) => tx(h, ...a), root = this.shadowRoot.querySelector(".in"), foc = this.shadowRoot.activeElement?.dataset?.k, left = root.querySelector(".seg")?.scrollLeft;
    this._fresh = fresh; this._busy = d.printers.some((p) => BUSY.has(p.state?.state));
    const st = (x) => (x && !NONE.has(x.state) ? x.state : null), n = st(d.spools), free = st(d.free);
    const title = this._c.title ? esc(this._c.title) : this._kind.name ? esc(t(this._kind.name)) : `Pi<span class="xx"><i>x</i><i>x</i></span>elSpool`, tag = d.url ? "a" : "span";
    const parts = [`<div class="head"><${tag} class="brand" ${d.url ? `href="${esc(d.url)}" target="_blank" rel="noopener"` : ""}><img src="${esc(LOGO)}" alt=""><b${this._kind.name || this._c.title ? "" : ' translate="no"'}>${title}</b></${tag}>${
      n != null && this._shows("storage") ? `<span class="sum">${esc(t("spools", n))}${free != null ? `<span class="fr"> · ${esc(t("free", free))}</span>` : ""}</span>` : ""}</div>`];
    if (!d.any) parts.push(`<div class="box msg">${esc(t("missing"))}</div>`);
    else if (d.spools?.state === "unavailable") parts.push(`<div class="box msg">${esc(t("gone"))}</div>`);
    else {
      if (this._shows("printer") || this._shows("ams")) for (const p of d.printers) parts.push(this._printer(p, t));
      if (this._shows("storage")) parts.push(this._storage(t));
      if (this._shows("shopping")) parts.push(this._shopping(t));
    }
    root.innerHTML = parts.join("");
    const seg = root.querySelector(".seg");
    if (seg) { const more = () => seg.classList.toggle("more", seg.scrollLeft < seg.scrollWidth - seg.clientWidth - 2); seg.scrollLeft = left || 0; more(); requestAnimationFrame(more); seg.onscroll = more; }
    if (foc) root.querySelector(`[data-k="${CSS_ESC(foc)}"]`)?.focus({ preventScroll: true });
    this._fresh = null;
  }

  _printer(p, t) {
    const s = p.state?.state || "unknown", a = p.state?.attributes || {}, off = s === "offline" || s === "unavailable", busy = BUSY.has(s), showP = this._shows("printer"), showA = this._shows("ams") && !off;
    const units = showA ? p.units.filter((u) => u.slots.some((x) => x.s.state !== "unavailable")) : [];
    if (!showP && !units.length) return "";
    let h = "";
    if (showP || this._d.printers.length > 1) {
      const pct = num(p.progress?.state), min = num(p.remaining?.state), cls = s === "running" || s === "finish" ? "go" : s === "pause" ? "warn" : s === "failed" ? "bad" : "";
      h += `<div class="prow">${icon("printer")}<span class="n"><b>${esc(p.name)}</b>${busy && a.job && showP ? `<span class="job" title="${esc(a.job)}">${esc(String(a.job).replace(/\.gcode\.3mf$|\.3mf$/i, ""))}</span>` : ""}</span><span class="state ${cls}">${esc(t(off ? "offline" : s))}</span></div>`;
      if (showP && busy) h += `<div class="tiles2"><div class="dt"><span>${esc(t("progress"))}${a.layers ? " · " + esc(t("layer", Math.round(a.layer || 0), Math.round(a.layers))) : ""}</span><b>${pct != null ? Math.round(pct) + " %" : "–"}</b><div class="pb"><i style="width:${Math.max(0, Math.min(100, pct || 0))}%"></i></div></div>
        <div class="dt"><span>${esc(t("ready"))}</span><b>${min ? esc(this._clock(min, t)) : "–"}</b><span>${min ? esc(t("left", min < 60 ? `${Math.round(min)} min` : `${Math.floor(min / 60)} h ${Math.round(min % 60)} min`)) : "&nbsp;"}</span></div></div>`;
    }
    for (const u of units) {
      h += `<div class="unit">${u.name ? `<div class="lab">${esc(u.name)}</div>` : `<div class="lab">${esc(u.slots[0].name || "")}</div>`}<div class="slots" style="--n:${Math.max(u.slots.length, 1)}">${u.slots.map((x) => this._slot(x, t, busy)).join("")}</div></div>`;
      const sel = u.slots.find((x) => this._sel === "s:" + x.id && !NONE.has(x.s.state));
      if (sel) h += this._detail({ ...sel.s.attributes, name: sel.s.attributes.spool_id ? sel.s.state : "", id: sel.s.attributes.spool_id }, t);
    }
    return `<div class="box">${h}</div>`;
  }

  _clock(min, t) {
    const d = new Date(Date.now() + min * 60000), now = new Date(), days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
    const l = this._h.locale?.language || "en", f = this._h.locale?.time_format, time = d.toLocaleTimeString(l, { hour: "2-digit", minute: "2-digit", ...(f === "12" ? { hour12: true } : f === "24" ? { hour12: false } : {}) });
    return days === 0 ? time : days === 1 ? `${t("tomorrow")} ${time}` : `${d.toLocaleDateString(l, { weekday: "short" })} ${time}`;
  }

  _slot(x, t, busy) {
    const a = x.s.attributes, on = busy && a.active, k = "s:" + x.id;
    if (NONE.has(x.s.state)) return `<div class="slot none"><span class="k">${x.n}</span><span class="m">${esc(t("empty"))}</span></div>`;
    const p = paint(a), pct = num(a.remaining_pct), line = a.line || a.material || "", name = a.color_name || (a.spool_id ? x.s.state : "");
    return `<button type="button" class="slot${on ? " on" : ""}${p.many ? " many" : ""}" data-k="${esc(k)}" style="${style(a)};--sh:${p.fg === "#fff" ? "rgba(0,0,0,.7)" : "rgba(255,255,255,.7)"}" aria-label="${esc([t("slot", x.n), line, name, on ? t("now") : ""].filter(Boolean).join(", "))}">
      <span class="k">${x.n}</span>${pct != null ? `<span class="pc">${Math.round(pct)} %</span>` : ""}<span class="m">${esc(line)}</span>${name ? `<span class="c" lang="${lang(this._h)}">${esc(name)}</span>` : ""}${pct != null ? `<span class="lv"><i style="width:${Math.min(100, pct)}%"></i></span>` : ""}</button>`;
  }

  _storage(t) {
    const s = this._d.storage, all = s?.attributes?.spools;
    if (!Array.isArray(all)) return "";
    if (!all.length) return `<div class="box msg">${esc(t("no_spools"))}</div>`;
    const by = new Map(); for (const x of all) if (x.storage_slot) (by.get(x.storage_slot) || by.set(x.storage_slot, []).get(x.storage_slot)).push(x);
    const given = Array.isArray(s.attributes.shelves) ? s.attributes.shelves : [], tabs = [];
    for (const c of given) {
      const ids = c.rows.flat(), here = ids.flatMap((i) => by.get(i) || []);
      ids.forEach((i) => by.delete(i));
      if (here.length || !c.reserve) tabs.push({ name: c.name, n: here.length, rows: c.reserve ? null : c.rows, here });
    }
    const rest = all.filter((x) => !x.storage_slot || by.has(x.storage_slot));       // no slot (or no shelves given): by storage name
    for (const name of new Set(rest.map((x) => x.cabinet || t("no_slot")))) { const here = rest.filter((x) => (x.cabinet || t("no_slot")) === name); tabs.push({ name, n: here.length, rows: null, here }); }
    const one = this._c.shelf && tabs.filter((x) => x.name === this._c.shelf); if (one?.length) tabs.splice(0, tabs.length, ...one);
    const at = Math.min(this._tab || 0, tabs.length - 1), tab = tabs[at]; if (!tab) return "";
    const where = new Map(); for (const x of tab.here) if (x.storage_slot) (where.get(x.storage_slot) || where.set(x.storage_slot, []).get(x.storage_slot)).push(x);
    const cols = tab.rows ? Math.max(...tab.rows.map((r) => r.length)) : Math.max(8, Math.min(12, tab.here.length));
    const cells = tab.rows ? tab.rows.map((r) => r.map((id) => { const xs = where.get(id); return xs ? this._spool(xs[0], t, xs.length) : `<span class="sp free" title="${esc(id)}"></span>`; }).join("") + "<span></span>".repeat(cols - r.length)).join("")
      : tab.here.map((x) => this._spool(x, t)).join("");
    const sel = tab.here.find((x) => this._sel === "r:" + x.spool_id);
    return `<div class="box">${tabs.length > 1 ? `<div class="seg" role="tablist">${tabs.map((x, i) => `<button type="button" role="tab" data-k="t:${i}" aria-selected="${i === at}" class="${i === at ? "on" : ""}">${esc(x.name)}<span>${x.n}</span></button>`).join("")}</div>`
      : `<div class="lab"><span>${esc(tab.name || t("storage"))}</span><span>${esc(t("spools", tab.n))}</span></div>`}
      <div class="shelf${sel ? " pick" : ""}${this._fresh === "tab" ? " fresh" : ""}" style="--n:${cols}">${cells}</div>${sel ? this._detail({ ...sel, id: sel.spool_id }, t) : ""}</div>`;
  }

  _spool(x, t, many = 1) {
    const p = paint(x), pct = num(x.remaining_pct), k = "r:" + x.spool_id, tip = [x.name, x.storage_slot, pct != null ? `${Math.round(pct)} %` : "", x.location === "ams" ? t("in_ams") : ""].filter(Boolean).join(" · ");
    return `<button type="button" class="sp${x.refill ? " rf" : ""}${p.fg === "#111" ? " lt" : ""}${this._sel === k ? " sel" : ""}" data-k="${esc(k)}" style="${style(x)}" title="${esc(tip)}" aria-label="${esc(tip)}">${
      x.bambu_no ? `<span class="no">${esc(x.bambu_no)}</span>` : ""}${many > 1 ? `<span class="x">${many}</span>` : ""}${pct != null && pct < 100 ? `<span class="lv"><i style="width:${pct}%"></i></span>` : ""}</button>`;
  }

  _detail(x, t) {
    const pct = num(x.remaining_pct), g = num(x.remaining_g), url = x.id && this._d.url ? this._d.url.replace(/[#?].*$/, "").replace(/\/?$/, "/") + "#spool=" + encodeURIComponent(x.id) : "";
    const what = x.name || [x.line || x.material, x.color_name].filter(Boolean).join(" "), amount = [pct != null ? `${Math.round(pct)} %` : "", kg(this._h, g)].filter(Boolean).join(" · ");
    const bits = [amount ? `<span class="${pct != null && pct <= LOW ? "low" : ""}">${esc(t("left", amount))}</span>` : x.id ? "" : esc(t("untagged")),
      ...[x.storage_slot, x.bambu_no, x.refill ? t("refill") : "", x.location === "ams" ? t("in_ams") : ""].filter(Boolean).map(esc)].filter(Boolean).join("&nbsp;· ");
    return `<div class="det${this._fresh === "sel" ? " fresh" : ""}"><span class="sw" style="background:${paint(x).bg}"></span><span class="t"><b>${esc(what)}</b><span class="q">${bits}</span>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(t("open"))}</a>` : ""}</span>
      <button type="button" class="cl" data-k="x" aria-label="${esc(t("close"))}">${icon("x")}</button></div>`;
  }

  _shopping(t) {
    const all = this._d.shopping?.attributes?.colors; if (!Array.isArray(all) || !all.length) return this._kind.name ? `<div class="box msg">${esc(t("nothing"))}</div>` : "";
    // a color can be there for two reasons (below the minimum and noted): once; what is ordered needs no buying
    const way = all.filter((x) => x.why === "ordered"), had = new Set(way.map((x) => x.name)), buy = all.filter((x) => x.why !== "ordered" && !had.has(x.name) && had.add(x.name));
    const qty = way.reduce((a, x) => a + (x.qty || 1), 0), sets = [["buy", "list", buy, t("colors", buy.length)], ["way", "truck", way, t("spools", qty)]].filter((x) => x[2].length);
    const btn = ([k, ic, xs, sub]) => `<button type="button" class="box shop${this._open === k ? " act" : ""}" data-k="o:${k}" aria-expanded="${this._open === k}">${icon(ic)}<span><b>${esc(t(k))}</b><span class="q">${esc(sub)}</span></span><span class="dots">${xs.slice(0, 4).map((x) => `<i style="background:${paint(x).bg}"></i>`).join("")}</span></button>`;
    const open = sets.find((x) => x[0] === this._open);
    return `<div class="duo" style="--d:${sets.length}">${sets.map(btn).join("")}</div>${open ? `<div class="box${this._fresh === "open" ? " fresh" : ""}"><ul class="names">${open[2].map((x) => `<li><i style="background:${paint(x).bg}"></i><span>${esc(x.name)}</span>${(x.qty || 1) > 1 ? `<span class="q">${x.qty}×</span>` : ""}</li>`).join("")}</ul></div>` : ""}`;
  }

  _click(e) {
    const k = e.target.closest?.("[data-k]")?.dataset.k;
    if (!k) { if (this._sel && !e.target.closest?.(".det, a")) { this._sel = null; this._draw(); } return; }      // a tap beside it closes the spool
    if (k === "x") { this._sel = null; return this._draw(); }
    if (k[0] === "t") { this._tab = Number(k.slice(2)); this._sel = null; this._draw("tab"); return this.shadowRoot.querySelector(".seg .on")?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); }
    if (k[0] === "o") { this._open = this._open === k.slice(2) ? null : k.slice(2); return this._draw("open"); }
    this._sel = this._sel === k ? null : k; this._draw("sel");
  }
}
const CSS_ESC = (s) => (window.CSS?.escape ? CSS.escape(s) : s.replace(/["\\]/g, "\\$&"));

/** The visual editor: Home Assistant's own form. */
class PixxelSpoolCardEditor extends HTMLElement {
  setConfig(c) { this._c = c || {}; this._draw(); }
  set hass(h) { this._h = h; this._draw(); }

  _draw() {
    if (!this._h || !this._c) return;
    const t = (k) => tx(this._h, k), d = collect(this._h, {}), names = d.names, parts = KINDS[this.kind || ""].parts,
      shelves = parts.includes("storage") ? (d.storage?.attributes?.shelves || []).map((x) => x.name).filter(Boolean) : [], opt = (v, l) => ({ value: v, label: l });
    if (!this._f) {
      this._f = document.createElement("ha-form");
      this._f.computeLabel = (s) => tx(this._h, s.name === "printer" ? "only" : s.name);
      this._f.computeHelper = (s) => (s.name === "title" ? tx(this._h, "hint_title") : undefined);
      this._f.addEventListener("value-changed", (ev) => {
        const keep = Object.entries(ev.detail.value).filter(([k, v]) => v !== "" && v != null && !(k.startsWith("show_") && v === true) && !(k === "style" && v === "pixxelspool"));      // only what differs goes into the YAML
        this._c = Object.fromEntries(keep);
        this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: this._c }, bubbles: true, composed: true }));
      });
      this.append(this._f);
    }
    this._f.hass = this._h;
    const sig = lang(this._h) + names.join("|") + shelves.join("|");
    if (this._sig !== sig) {
      this._sig = sig;
      this._f.schema = [{ name: "title", selector: { text: {} } },
        ...(names.length > 1 && parts.includes("printer") ? [{ name: "printer", selector: { select: { mode: "dropdown", options: [opt("", t("all")), ...names.map((x) => opt(x, x))] } } }] : []),
        ...(shelves.length > 1 ? [{ name: "shelf", selector: { select: { mode: "dropdown", options: [opt("", t("shelves")), ...shelves.map((x) => opt(x, x))] } } }] : []),
        ...(parts.length < 2 ? [] : [{ type: "grid", name: "", schema: parts.map((p) => ({ name: `show_${p}`, selector: { boolean: {} } })) }]),
        { name: "style", selector: { select: { mode: "dropdown", options: [opt("pixxelspool", t("pixxelspool")), opt("theme", t("theme"))] } } }];
    }
    this._f.data = { style: "pixxelspool", printer: "", shelf: "", ...Object.fromEntries(parts.map((p) => [`show_${p}`, true])), ...this._c };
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
