/* ====================================================================
   skript.js – Oberfläche für Teilnehmer und gemeinsame Bausteine
   Texte aus Eingaben werden immer als Text eingesetzt (textContent), nie als HTML.
   ==================================================================== */
var EMOJIS = '🦊 🐸 🐙 🦄 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐵 🐔 🐧 🦉 🦅 🐝 🐢 🦖 🐬 🦈 🐳 🦀 🐿️ 🦔 🦥 🦩 🐌 🐲 👻 🤖 👽 🦸 🧙 🥷 🤠 🥸 😎 🤓 🥳 🍕 🥑 🌶️ 🍩 🥨 🧀 🍉 🌵 🌈 ⚡ 🔥 🚀 🎸 👑'.split(' ');
var BUEHNEN = ['#bfe9ff', '#d9d0ff', '#c9f3b8', '#bdf0e4', '#cfe4ff', '#e6d3fb', '#d4f2c4', '#b9ecf2', '#d6dcff', '#d3efff'];

// Aus der Adresse: ?p=… ist der persönliche Link-Code, ?admin=1 öffnet die Verwaltung
var KONFIG = (function () {
  var p = new URLSearchParams(location.search);
  return { code: String(p.get('p') || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 80), admin: p.get('admin') === '1' };
})();

var Z = null;                 // aktueller Zustand vom Server
var ansicht = { seite: 'start', ranking: 'liste', rankingId: '', verlaufId: '' };
var geladenUm = 0, begruessung = null;

// ---------- Bausteine ----------

/** Element bauen: h('div.klasse', {onclick: fn}, 'Text', element, …) */
function h(art, eigenschaften) {
  var teile = art.split('.'), el = document.createElement(teile[0]);
  if (teile.length > 1) el.className = teile.slice(1).join(' ');
  var e = eigenschaften || {};
  Object.keys(e).forEach(function (k) {
    var v = e[k];
    if (v == null || v === false) return;
    if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
    else if (k === 'style') Object.keys(v).forEach(function (s) { el.style.setProperty(s, v[s]); });
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  });
  for (var i = 2; i < arguments.length; i++) dazu(el, arguments[i]);
  return el;
}
function dazu(el, kind) {
  if (kind == null || kind === false) return;
  if (Array.isArray(kind)) kind.forEach(function (k) { dazu(el, k); });
  else el.appendChild(typeof kind === 'object' ? kind : document.createTextNode(String(kind)));
}
function leere(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

/**
 * Server-Aufruf über die Google-Adresse aus adresse.js. Liefert die Daten oder einen Fehler mit verständlichem Text.
 * credentials: 'omit' schickt keine Google-Anmeldung mit. Der Text-Inhalt (kein JSON-Typ) ist nötig, weil Google
 * die sonst übliche Vorab-Anfrage des Browsers nicht beantwortet.
 */
function server(funktion) {
  var argumente = Array.prototype.slice.call(arguments, 1);
  return new Promise(function (gut, schlecht) {
    var fertig = false;
    function fehler(text, art) { if (fertig) return; fertig = true; var e = new Error(text); e.art = art; schlecht(e); }
    setTimeout(function () { fehler('Das dauert gerade zu lange. Bitte prüfe deine Internetverbindung und versuch es noch einmal.', 'netz'); }, 45000);
    fetch(SERVER_ADRESSE, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', body: JSON.stringify({ funktion: funktion, argumente: argumente }) })
      .then(function (r) { return r.text(); })
      .then(function (antwort) {
        if (fertig) return;
        var a; try { a = JSON.parse(antwort); } catch (x) { return fehler('Google hat gerade nicht richtig geantwortet. Bitte versuch es noch einmal.', 'netz'); }
        if (!a.ok) return fehler(a.fehler, a.art);
        fertig = true; gut(a.daten);
      }, function () { fehler('Keine Verbindung. Bitte prüfe dein Internet und versuch es noch einmal.', 'netz'); });
  });
}

/** Führt fn aus und zeigt solange im Knopf, dass gearbeitet wird. */
function beschaeftigt(knopf, text, fn) {
  var alt = Array.prototype.slice.call(knopf.childNodes);
  knopf.disabled = true;
  leere(knopf); dazu(knopf, [h('span.kreisel', { 'aria-hidden': 'true' }), text]);
  function zurueck() { knopf.disabled = false; leere(knopf); dazu(knopf, alt); }
  return fn().then(function (x) { zurueck(); return x; }, function (e) { zurueck(); throw e; });
}

var meldungUhr;
function meldung(text) {
  var m = leere(document.getElementById('meldung'));
  m.appendChild(h('div', {}, text));
  clearTimeout(meldungUhr);
  meldungUhr = setTimeout(function () { leere(m); }, 3000 + text.length * 45);
}

/** Dialog über der Seite. inhalt(schliessen) liefert die Elemente. */
function dialog(titel, inhalt, breit, oben, danach) {
  var vorher = document.activeElement, app = document.getElementById('app');
  function schliessen() {
    if (!schleier.parentNode) return;
    schleier.remove();
    document.removeEventListener('keydown', taste);
    if (!document.querySelector('.schleier')) { app.removeAttribute('inert'); document.documentElement.classList.remove('fest'); }
    if (danach) danach();
    if (vorher && vorher.isConnected) vorher.focus({ preventScroll: true });
  }
  function taste(e) {
    var alle = document.querySelectorAll('.schleier');
    if (alle[alle.length - 1] !== schleier) return;
    if (e.key === 'Escape') schliessen();
    if (e.key === 'Tab') {
      var f = Array.prototype.filter.call(kasten.querySelectorAll('button,input,select,textarea,summary,a[href]'), function (x) { return !x.disabled && x.offsetParent; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  }
  var kasten = h('div.dialog' + (breit ? '.breit' : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': titel },
    h('div.dialog-kopf', {}, h('h2', {}, titel), h('button.zu', { type: 'button', 'aria-label': 'Schließen', onclick: schliessen }, '✕')));
  var schleier = h('div.schleier' + (oben ? '.oben' : ''), { onmousedown: function (e) { if (e.target === schleier) schliessen(); } }, kasten);
  dazu(kasten, inhalt(schliessen));
  document.body.appendChild(schleier);
  document.documentElement.classList.add('fest');
  app.setAttribute('inert', '');
  document.addEventListener('keydown', taste);
  var erstes = kasten.querySelector('[data-fokus]') || kasten.querySelector('.zu');
  erstes.focus({ preventScroll: true });
  return schliessen;
}

/** Rückfrage mit eigenem Text auf dem Knopf. aktion liefert ein Promise. */
function rueckfrage(titel, text, knopfText, laeuft, aktion) {
  dialog(titel, function (zu) {
    var fehler = h('p.fehlertext', { role: 'alert' });
    return [h('p', {}, text), fehler, h('div.abschluss', {},
      h('button.knopf.zwei', { type: 'button', 'data-fokus': true, onclick: zu }, 'Abbrechen'),
      h('button.knopf', { type: 'button', onclick: function (e) {
        beschaeftigt(e.currentTarget, laeuft, aktion).then(zu, function (x) { fehler.textContent = x.message; });
      } }, knopfText))];
  });
}

function gesicht(p, klein) { return h('span.gesicht', { style: { '--f': p.farbe }, 'aria-hidden': 'true' }, p.emoji); }

function auswahl(klasse, eintraege, aktiv, waehle, name) {
  return h('div.wahl' + klasse, { role: 'group', 'aria-label': name }, eintraege.map(function (e) {
    return h('button', { type: 'button', 'aria-pressed': String(e[0] === aktiv), onclick: function () { waehle(e[0]); } }, e[1]);
  }));
}

/** Emoji- und Farbauswahl für Profil und Verwaltung. */
function emojiFeld(start) {
  var eingabe = h('input', { value: start || '', maxlength: 20, 'aria-label': 'Eigenes Emoji', placeholder: 'oder eigenes Emoji eintippen' });
  var gitter = h('div.gitter', {}, EMOJIS.map(function (e) {
    return h('button', { type: 'button', 'aria-label': 'Emoji ' + e, onclick: function () { eingabe.value = e; zeige(); } }, e);
  }));
  function zeige() { Array.prototype.forEach.call(gitter.children, function (b) { b.setAttribute('aria-pressed', String(b.textContent === eingabe.value.trim())); }); }
  eingabe.addEventListener('input', zeige); zeige();
  return { el: h('div', {}, h('span.feldname', {}, 'Emoji'), gitter, h('div', { style: { 'margin-top': '8px' } }, eingabe)), wert: function () { return eingabe.value; } };
}
function farbFeld(farben, start) {
  var wert = start || farben[0];
  var gitter = h('div.gitter.farben', {}, farben.map(function (f, i) {
    return h('button', { type: 'button', style: { '--f': f }, 'aria-label': 'Farbe ' + (i + 1), onclick: function () { wert = f; zeige(); } });
  }));
  function zeige() { Array.prototype.forEach.call(gitter.children, function (b, i) { var an = farben[i] === wert; b.setAttribute('aria-pressed', String(an)); b.textContent = an ? '✓' : ''; }); }
  zeige();
  return { el: h('div', {}, h('span.feldname', {}, 'Farbe'), gitter), wert: function () { return wert; } };
}

/** Schwarze oder weiße Schrift, je nachdem was auf der Farbe besser lesbar ist. */
function schriftAuf(farbe) {
  var l = [1, 3, 5].map(function (i) { var v = parseInt(farbe.substr(i, 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
  var hell = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
  return 1.05 / (hell + 0.05) > (hell + 0.05) / 0.062 ? '#ffffff' : '#1d1a3d';
}

function neueKennung() {
  var s = 'e', z = new Uint8Array(20);
  (window.crypto || window.msCrypto).getRandomValues(z);
  for (var i = 0; i < z.length; i++) s += '0123456789abcdefghijklmnopqrstuv'[z[i] % 32];
  return s;
}

function vollbild(animation, titel, texte, knopf) {
  var b = h('div.buehne', { style: { '--b': BUEHNEN[1] } });
  dazu(leere(document.getElementById('app')), h('main.leer', {}, b, h('h1', {}, titel), (texte || []).map(function (t) { return h('p', {}, t); }), knopf));
  Figuren.zeige(b, animation);
}

// ---------- Start ----------

function starte() {
  document.documentElement.lang = 'de';
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(typeof SERVER_ADRESSE === 'string' ? SERVER_ADRESSE : '')) {
    return vollbild('plank', 'Noch nicht verbunden', ['In der Datei adresse.js fehlt noch die Web-App-URL von Google. Sie beginnt mit https://script.google.com/ und endet mit /exec.']);
  }
  if (KONFIG.admin) return starteVerwaltung();
  if (!KONFIG.code) return ohneLink();
  holeTimer();
  lade();
  document.addEventListener('visibilitychange', function () {
    // Nach einer längeren Pause frisch laden, aber niemanden beim Eintippen stören
    if (!document.hidden && Z && Date.now() - geladenUm > 15 * 60000 && !document.querySelector('.schleier,.feier')) lade(true);
  });
}

function ohneLink() {
  vollbild('standard', 'Fast geschafft!', ['Zum Mitmachen brauchst du deinen persönlichen Link.',
    'Öffne den Link, den du bekommen hast. Wenn er nicht mehr funktioniert, bitte die Person, die die Challenges verwaltet, um einen neuen.']);
}

function lade(leiseLaden) {
  if (!leiseLaden) vollbild('laufen', 'Gleich geht’s los', ['Deine Challenges werden geladen …']);
  server('apiLaden', KONFIG.code).then(function (z) {
    begruessung = z.begruessung;
    uebernimm(z);
  }).catch(function (e) {
    if (e.art === 'link') return ohneLink();
    if (leiseLaden) return;
    vollbild('plank', 'Kurze Unterbrechung', [e.message], h('button.knopf', { type: 'button', onclick: function () { lade(); } }, 'Noch einmal versuchen'));
  });
}

function uebernimm(z) { Z = z; geladenUm = Date.now(); zeichne(); }

/** Bei älteren Daten im Hintergrund nachladen, z. B. beim Wechsel zum Ranking. */
function auffrischen() {
  if (Date.now() - geladenUm < 60000) return;
  var stand = geladenUm;
  server('apiAktualisieren', KONFIG.code).then(function (z) {
    if (geladenUm === stand && !document.querySelector('.schleier,.feier')) uebernimm(z);
  }).catch(function () {});
}

function zeichne() {
  var app = document.getElementById('app'), oben = window.pageYOffset, wurzel = document.documentElement.style;
  wurzel.setProperty('--ich', Z.ich.farbe);
  wurzel.setProperty('--ich-text', schriftAuf(Z.ich.farbe));
  wurzel.setProperty('--figur', Z.ich.farbe);
  var seite = h('main.seite', {}, { start: seiteStart, ranking: seiteRanking, verlauf: seiteVerlauf }[ansicht.seite]());
  dazu(leere(app), [seite, h('nav.leiste', { 'aria-label': 'Hauptnavigation' }, [['start', '💪', 'Meine Challenges'], ['ranking', '🏆', 'Ranking'], ['verlauf', '📈', 'Verlauf']].map(function (s) {
    return h('button', { type: 'button', 'aria-current': ansicht.seite === s[0] ? 'page' : null, onclick: function () {
      leere(document.getElementById('meldung')); ansicht.seite = s[0]; zeichne(); window.scrollTo(0, 0); auffrischen();
    } }, h('span', { 'aria-hidden': 'true' }, s[1]), s[2]);
  }))]);
  Array.prototype.forEach.call(app.querySelectorAll('[data-figur]'), function (b) { Figuren.zeige(b, b.getAttribute('data-figur')); });
  if (ansicht.seite === 'verlauf') zeichneDiagramm();
  window.scrollTo(0, oben);
}

function kopf(titel, oben) {
  return h('header.kopf', {}, h('div', {}, oben && h('small', {}, oben), h('h1', {}, titel)),
    h('button.gesicht', { type: 'button', 'aria-label': 'Mein Profil', onclick: profil }, Z.ich.emoji));
}

// ---------- Meine Challenges ----------

function seiteStart() {
  var b = begruessung || { text: '', hinweise: [] };
  return [kopf('Hallo ' + Z.ich.name + '!', 'Challenges 2027'),
    h('p.blase', {}, b.text || 'Schön, dass du da bist!'),
    b.hinweise.length ? h('div.hinweise', {}, b.hinweise.map(function (x) {
      var c = finde(x.challengeId), inhalt = [h('span', { 'aria-hidden': 'true' }, x.symbol), h('span', {}, x.text)];
      return c && c.offen ? h('button.hinweis', { type: 'button', onclick: function () { eintragen(c); } }, inhalt) : h('div.hinweis', {}, inhalt);
    })) : null,
    h('h2.abschnitt', {}, 'Meine Challenges'),
    Z.challenges.length ? h('div.karten', {}, Z.challenges.map(karte)) : h('p', {}, 'Du bist noch bei keiner Challenge eingetragen. Gib der Person Bescheid, die die Challenges verwaltet.')];
}

function finde(id) { return Z.challenges.filter(function (c) { return c.id === id; })[0]; }
function buehne(c) { var i = Z.challenges.indexOf(c); return BUEHNEN[(i < 0 ? 0 : i) % BUEHNEN.length]; }

var TEMPOZEICHEN = { plan: '✅', voraus: '🚀', zurueck: '🐢', geschafft: '🏆', vorher: '⏳', ende: '🏁', ohne: 'ℹ️' };

function karte(c) {
  function auf() { if (c.offen) eintragen(c); }
  return h('article.karte' + (c.offen ? '.offen' : ''), { onclick: function (e) { if (!e.target.closest('button')) auf(); } },
    h('div.karte-oben', {}, h('div.buehne', { style: { '--b': buehne(c) }, 'data-figur': c.animation }),
      h('div', {}, h('h3', {}, c.emoji + ' ' + c.name), h('p.zahl', {}, c.summeZahl, h('small', {}, ' ' + c.einheit)))),
    c.meilensteine.length ? [
      h('div.balken', { role: 'img', 'aria-label': Math.floor(c.prozent) + ' Prozent bis ' + c.meilensteine[c.meilensteine.length - 1].name },
        h('i', { style: { width: c.prozent + '%' } }),
        c.meilensteine.map(function (m) { return h('div.marke' + (m.erreicht ? '.da' : ''), { style: { left: m.position + '%' } }, h('span', {}, m.symbol)); })),
      h('ul.ziele', {}, c.meilensteine.map(function (m) { return h('li' + (m.erreicht ? '.da' : ''), {}, (m.erreicht ? '✓ ' : '') + m.name + ' ' + m.zielZahl); }))
    ] : null,
    c.fehltText && h('p.fehlt', {}, c.fehltText),
    h('p.tempo.' + c.tempo.art, {}, TEMPOZEICHEN[c.tempo.art] + ' ' + c.tempo.text, c.tempo.proTagText && h('small', {}, c.tempo.proTagText)),
    h('div.karte-knoepfe', {}, c.offen && h('button.knopf', { type: 'button', 'aria-label': c.name + ' eintragen', onclick: auf }, eintragenKnopf(c)),
      h('button.knopf.zwei', { type: 'button', 'aria-label': 'So geht’s: ' + c.name, onclick: function () { soGehts(c, buehne(c)); } }, 'So geht’s')));
}

function soGehts(c, farbe) {
  dialog('So geht’s: ' + c.name, function () {
    var b = h('div.buehne.anleitung-bild', { style: { '--b': farbe } });
    Figuren.zeige(b, c.animation, true);
    return [b, h('p', {}, c.anleitung || 'Für diese Übung gibt es noch keine Anleitung.')];
  });
}

// ---------- Timer für Dauer-Challenges ----------
// Es gibt höchstens einen Timer: { id: Challenge, basis: Sekunden vor dem letzten Start, start: Zeitpunkt oder null }.
// Gerechnet wird mit der Uhrzeit. Dadurch stimmt die Zeit auch nach Bildschirmsperre, App-Wechsel oder Neuladen.
var TIMER = null, wachhalter = null;

function timerSchluessel() { return 'timer-' + KONFIG.code.slice(0, 8); }
function setzeTimer(t) {
  TIMER = t;
  // Ist der Speicher im Browser gesperrt, gilt der Timer nur bis zum Neuladen
  try { if (t) localStorage.setItem(timerSchluessel(), JSON.stringify(t)); else localStorage.removeItem(timerSchluessel()); } catch (x) {}
}
function holeTimer() {
  try {
    var t = JSON.parse(localStorage.getItem(timerSchluessel()));
    if (t && typeof t.id === 'string' && t.basis >= 0 && (t.start === null || t.start > 0)) TIMER = t;
  } catch (x) {}
}
function timerSekunden() { return TIMER.basis + (TIMER.start ? Math.max(0, Math.floor((Date.now() - TIMER.start) / 1000)) : 0); }
function uhrzeit(s) { return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }

/** Bildschirm anlassen, solange gemessen wird (falls der Browser das kann). */
function haltWach() {
  if (!TIMER || !TIMER.start) { if (wachhalter) { wachhalter.release().catch(function () {}); wachhalter = null; } return; }
  if (!navigator.wakeLock || document.hidden) return;
  navigator.wakeLock.request('screen').then(function (w) { if (TIMER && TIMER.start) wachhalter = w; else w.release(); }).catch(function () {});
}
document.addEventListener('visibilitychange', function () { if (!document.hidden && TIMER && TIMER.start) haltWach(); });

/** Alle sichtbaren Anzeigen des laufenden Timers weiterzählen. */
setInterval(function () {
  if (!TIMER || !TIMER.start) return;
  Array.prototype.forEach.call(document.querySelectorAll('[data-timer]'), function (e) { e.textContent = uhrzeit(timerSekunden()); });
}, 250);

function eintragenKnopf(c) {
  if (!TIMER || TIMER.id !== c.id) return '+ Eintragen';
  return TIMER.start ? ['⏱️ Läuft: ', h('span', { 'data-timer': true }, uhrzeit(timerSekunden()))] : uhrzeit(timerSekunden()) + ' speichern';
}

/** Wert eintragen oder (mit alt) einen bestehenden Eintrag bearbeiten. */
function eintragen(c, alt) {
  // Beim Schließen die Karte auffrischen, damit dort ein laufender Timer zu sehen ist
  function mitZeit() { if (c.typ === 'dauer' && !alt && ansicht.seite === 'start') zeichne(); }
  dialog((alt ? 'Eintrag ändern: ' : '') + c.emoji + ' ' + c.name, function (zu) {
    var kennung = neueKennung(), e = alt ? alt.eingabe : {}, felder = {};
    function feld(name, einheit, modus) {
      felder[name] = h('input', { inputmode: modus, autocomplete: 'off', maxlength: 9, enterkeyhint: 'done', 'aria-label': einheit, placeholder: '0', value: e[name] || '', 'data-fokus': name === 'text' || (alt && name === 'min') });
      return [felder[name], h('span', {}, einheit)];
    }
    var datum = h('input', { type: 'date', id: 'datum', min: c.start, max: c.maxDatum, value: alt ? alt.datum : c.maxDatum });
    var notiz = h('input', { id: 'notiz', maxlength: 140, value: alt ? alt.notiz : '' });
    var fehler = h('p.fehlertext', { role: 'alert' });
    var knopf = h('button.knopf.voll', { type: 'submit' }, 'Speichern');
    var werte = h('div.gross-eingabe', {}, c.typ === 'dauer' ? [feld('min', 'Min.', 'numeric'), feld('sek', 'Sek.', 'numeric')] : feld('text', c.einheit, c.typ === 'distanz' ? 'decimal' : 'numeric'));
    var mitTimer = c.typ === 'dauer' && !alt, eigener = mitTimer && TIMER && TIMER.id === c.id;
    var messung = h('div.messung', { hidden: true }), rest = h('div'), startKnopf, nullKnopf, pruefen;

    function zeigeWerte(s) { felder.min.value = s ? Math.floor(s / 60) : ''; felder.sek.value = s ? s % 60 : ''; }
    function zeigeTimer() {
      var laeuft = !!(TIMER && TIMER.id === c.id && TIMER.start), gemessen = !!(TIMER && TIMER.id === c.id && !TIMER.start);
      messung.hidden = !laeuft; rest.hidden = laeuft;
      leere(startKnopf); dazu(startKnopf, gemessen ? '▶️ Weiter messen' : '⏱️ Timer starten');
      nullKnopf.hidden = !gemessen;
      // Vergessener Timer: lieber einmal nachfragen
      pruefen.hidden = !(gemessen && TIMER.basis >= 3600);
      if (laeuft) {
        var b = h('div.buehne', { style: { '--b': buehne(c) } });
        dazu(leere(messung), [b, h('p.uhr', { role: 'timer', 'data-timer': true }, uhrzeit(timerSekunden())),
          h('button.knopf.voll.stopp', { type: 'button', onclick: stoppe }, '⏹️ Stopp'),
          h('p.leise', {}, 'Die Zeit läuft auch weiter, wenn du das Fenster schließt.')]);
        Figuren.zeige(b, c.animation);
      } else leere(messung);
    }
    function starteTimer() {
      fehler.textContent = '';
      var andere = TIMER && TIMER.id !== c.id && finde(TIMER.id);
      if (andere) {
        fehler.textContent = TIMER.start ? 'Bei ' + andere.name + ' läuft schon ein Timer. Stoppe ihn zuerst.' : 'Bei ' + andere.name + ' wartet noch eine gestoppte Zeit. Speichere sie zuerst oder setze sie zurück.';
        return;
      }
      // Schon eingetragene Zeit wird weitergezählt
      var m = felder.min.value.trim(), s = felder.sek.value.trim();
      if (!/^\d{0,4}$/.test(m) || !/^\d{0,5}$/.test(s)) { fehler.textContent = 'Bitte gib Minuten und Sekunden als ganze Zahlen ein oder lass die Felder leer.'; return; }
      setzeTimer({ id: c.id, basis: Number(m) * 60 + Number(s), start: Date.now() });
      haltWach(); zeigeTimer();
      messung.querySelector('.stopp').focus({ preventScroll: true });
    }
    function stoppe() {
      var s = timerSekunden();
      setzeTimer(s ? { id: c.id, basis: s, start: null } : null);
      haltWach(); zeigeWerte(s); zeigeTimer();
      (s ? knopf : startKnopf).focus({ preventScroll: true });
    }
    if (mitTimer) {
      startKnopf = h('button.knopf.zwei', { type: 'button', 'data-fokus': !eigener, onclick: starteTimer });
      nullKnopf = h('button.knopf.zwei', { type: 'button', onclick: function () { setzeTimer(null); zeigeWerte(0); zeigeTimer(); startKnopf.focus(); } }, 'Zurücksetzen');
      pruefen = h('p.leise', {}, 'Das war lang! Falls du das Stoppen vergessen hast, kannst du die Zeit hier anpassen.');
      if (eigener && !TIMER.start) zeigeWerte(TIMER.basis);
      zeigeTimer();
    }

    var formular = h('form', { novalidate: true, onsubmit: function (ev) {
      ev.preventDefault();
      if (knopf.disabled || rest.hidden) return;
      fehler.textContent = '';
      var eingabe = {}; Object.keys(felder).forEach(function (k) { eingabe[k] = felder[k].value; });
      if (!datum.value) { fehler.textContent = 'Bitte wähle ein gültiges Datum.'; return; }
      beschaeftigt(knopf, 'Wird gespeichert …', function () {
        return server(alt ? 'apiBearbeiten' : 'apiEintragen', KONFIG.code, { id: alt ? alt.id : kennung, challengeId: c.id, eingabe: eingabe, datum: datum.value, notiz: notiz.value });
      }).then(function (r) {
        if (mitTimer && TIMER && TIMER.id === c.id) setzeTimer(null);
        zu();
        uebernimm(r.zustand);
        var text = r.reaktion || (alt ? 'Eintrag geändert.' : 'Gespeichert.');
        if (r.feier) feiere(r.feier, text); else meldung(text);
      }, function (x) { fehler.textContent = x.message; });
    } },
      messung, rest);
    dazu(rest, [mitTimer ? h('div.timer-zeile', {}, startKnopf, nullKnopf) : null, werte, pruefen,
      h('div.datum-zeile', {}, h('label', { for: 'datum' }, 'Datum'), datum),
      // Speichern steht vor der Notiz, damit der Knopf auch bei offener Handytastatur zu sehen ist
      fehler, h('div.abschluss', {}, knopf),
      h('details', { open: !!(alt && alt.notiz) }, h('summary', {}, '+ Notiz hinzufügen'), h('label', { for: 'notiz' }, 'Notiz (für alle sichtbar)'), notiz)]);
    return formular;
  }, false, true, mitZeit);
}

// ---------- Feier ----------

function feiere(f, text) {
  var ruhig = Figuren.wenigBewegung();
  function zu() { el.remove(); clearInterval(uhr); document.removeEventListener('keydown', taste); document.getElementById('app').removeAttribute('inert'); if (text) meldung(text); }
  function taste(e) { if (e.key === 'Escape') zu(); }
  var weiter = h('button.knopf', { type: 'button', onclick: zu }, f.gross ? 'Verbeugen und weiter' : 'Weiter');
  var tanz = f.gross && !ruhig ? h('div.tanz', { 'aria-hidden': 'true' }, h('div'), h('div'), h('div')) : null;
  var el = h('div.feier' + (f.gross ? '.gross' : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': f.name + ' erreicht' },
    f.gross && h('div.strahlen', { 'aria-hidden': 'true' }),
    h('div.medaille', { 'aria-hidden': 'true' }, f.symbol), h('h2', {}, f.gross ? f.name.toUpperCase() + '!!!' : f.name + '!'),
    h('p', {}, (f.mitName ? '' : f.challenge + ': ') + f.zielText + ' geschafft'), h('p', {}, f.text), tanz, weiter);
  document.body.appendChild(el);
  document.getElementById('app').setAttribute('inert', '');
  document.addEventListener('keydown', taste);
  if (tanz) Array.prototype.forEach.call(tanz.children, function (d) { Figuren.zeige(d, 'standard'); });
  weiter.focus();
  var uhr = null;
  if (!ruhig) {
    konfetti(f.gross ? 220 : 50 + Math.round(90 * f.stufe));
    if (f.gross) { var n = 0; uhr = setInterval(function () { if (++n > 5) clearInterval(uhr); else konfetti(120); }, 900); }
  }
}

function konfetti(menge) {
  var c = h('canvas.konfetti', { 'aria-hidden': 'true' }), b = window.innerWidth, t = window.innerHeight;
  c.width = b; c.height = t;
  document.body.appendChild(c);
  var g = c.getContext('2d'), teile = [], start = null, zuletzt = 0;
  for (var i = 0; i < menge; i++) {
    var links = i % 2;
    teile.push({ x: links ? 0 : b, y: t * 0.75, vx: (links ? 1 : -1) * (0.15 + Math.random() * 0.85) * Math.min(b, 1100) * 0.95, vy: -(0.55 + Math.random() * 0.8) * t,
      w: Math.random() * 6, dw: (Math.random() - 0.5) * 14, g: 6 + Math.random() * 9, f: Z.farben[i % Z.farben.length] });
  }
  function bild(jetzt) {
    if (start === null) { start = zuletzt = jetzt; }
    var dt = Math.min(0.05, (jetzt - zuletzt) / 1000); zuletzt = jetzt;
    g.clearRect(0, 0, b, t);
    teile.forEach(function (p) {
      p.vy += 1.1 * t * dt; p.vx *= 1 - 1.1 * dt; if (p.vy > 0.42 * t) p.vy = 0.42 * t;
      p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.dw * dt;
      g.save(); g.translate(p.x, p.y); g.rotate(p.w); g.scale(1, Math.cos(p.w * 1.7)); g.fillStyle = p.f; g.fillRect(-p.g / 2, -p.g / 3, p.g, p.g / 1.5); g.restore();
    });
    if (jetzt - start < 4200) requestAnimationFrame(bild); else c.remove();
  }
  requestAnimationFrame(bild);
}

// ---------- Ranking ----------

function seiteRanking() {
  var teil = ansicht.ranking;
  return [kopf('Ranking'), h('div', { style: { 'margin-top': '-30px' } },
    auswahl('.gleich', [['liste', 'Rangliste'], ['medaillen', 'Medaillen'], ['neues', 'Anfeuern']], teil, function (x) { ansicht.ranking = x; zeichne(); }, 'Bereich')),
    teil === 'liste' ? rangliste() : teil === 'medaillen' ? medaillen() : aktivitaeten()];
}

function rangliste() {
  if (!Z.ranking.length) return h('p', {}, 'Es gibt noch keine Challenges.');
  var r = Z.ranking.filter(function (x) { return x.id === ansicht.rankingId; })[0] ||
    Z.ranking.filter(function (x) { return Z.challenges.length && x.id === Z.challenges[0].id; })[0] || Z.ranking[0];
  return [auswahl('', Z.ranking.map(function (x) { return [x.id, x.emoji + ' ' + x.name]; }), r.id, function (id) { ansicht.rankingId = id; merkeScroll(); }, 'Challenge'),
    r.zeilen.length ? h('p.leise.einheit', {}, 'Gesamtwert in ' + r.einheit) : null,
    r.zeilen.length ? h('ol.liste', {}, r.zeilen.map(function (z) {
      return h('li.zeile' + (z.ich ? '.ich' : ''), {}, h('div.reihe', {}, h('span.platz', { 'aria-label': 'Platz ' + z.platz }, z.platz + '.'), gesicht(z),
        h('div.mitte', {}, h('p.wer', {}, z.name + (z.ich ? ' (du)' : '')), h('p.leise', {}, z.titel)),
        h('div.wert.wert-zahl', {}, z.summeZahl)),
        h('div.reihe.fuss', {}, h('div.duenn', { 'aria-hidden': 'true' }, h('i', { style: { width: z.prozent + '%', '--f': z.farbe } })),
          h('span', {}, (z.meilenstein ? z.meilenstein.symbol + ' ' + z.meilenstein.name + ', ' : '') + z.prozentText)));
    })) : h('p', {}, 'Hier macht noch niemand mit.')];
}

/** Neu zeichnen, ohne dass die seitlich gescrollte Auswahl zurückspringt. */
function merkeScroll() {
  function lagen() { return Array.prototype.slice.call(document.querySelectorAll('.wahl')); }
  var x = lagen().map(function (w) { return w.scrollLeft; });
  zeichne();
  lagen().forEach(function (w, i) { w.scrollLeft = x[i] || 0; });
}

function medaillen() {
  var m = Z.medaillen;
  return [h('div.tabelle', { tabindex: 0, role: 'region', 'aria-label': 'Medaillenspiegel' }, h('table', {},
    h('thead', {}, h('tr', {}, h('th', { scope: 'col' }), m.spalten.map(function (s) { return h('th', { scope: 'col', title: s.name, 'aria-label': s.name }, s.emoji); }))),
    h('tbody', {}, m.zeilen.map(function (z) {
      return h('tr', {}, h('th', { scope: 'row' }, h('div', {}, gesicht(z), h('span', {}, z.name + (z.ich ? ' (du)' : '')))), z.zellen.map(function (x, i) {
        return h('td', { title: m.spalten[i].name + ': ' + (x.name || (x.dabei ? 'noch keine Medaille' : 'macht nicht mit')) },
          x.symbol ? h('span', { role: 'img', 'aria-label': x.name }, x.symbol) : h('span.leise', { 'aria-label': x.dabei ? 'noch keine Medaille' : 'macht nicht mit' }, x.dabei ? '·' : '–'));
      }));
    })))), h('p.leise', { style: { margin: '12px 4px' } }, 'Zum Vergleichen seitlich wischen. · noch keine Medaille, – macht nicht mit'),
    h('p.leise.legende-liste', {}, m.spalten.map(function (s) { return h('span', {}, s.emoji + ' ' + s.name); }))];
}

function aktivitaeten() {
  if (!Z.aktivitaeten.length) return h('p', {}, 'Noch keine Einträge. Wer macht den Anfang?');
  return h('ul.liste', {}, Z.aktivitaeten.map(function (a) {
    return h('li.zeile', {}, h('div.reihe', {}, gesicht(a), h('div.mitte', {}, h('p', {}, h('span.wer', {}, a.name + ': '), a.challengeEmoji + ' ' + a.text), h('p.leise', {}, a.datumText),
      a.notiz && h('p.notiz', {}, '„' + a.notiz + '“'))), anfeuern(a));
  }));
}

function anfeuern(a) {
  var el = h('div'), offen = false;
  function zeige() {
    var r = a.reaktionen;
    leere(el);
    if (a.ich && !r.liste.length) return;
    dazu(el, [h('div.anfeuern', {}, a.ich ? null : Z.reaktionsEmojis.map(function (e) {
      return h('button', { type: 'button', 'aria-pressed': String(r.meine === e), 'aria-label': 'Mit ' + e + ' reagieren', onclick: function () { reagiere(r.meine === e ? '' : e); } }, e);
    }), r.liste.length ? h('button.stand', { type: 'button', 'aria-expanded': String(offen), 'aria-label': 'Wer hat reagiert?', onclick: function () { offen = !offen; zeige(); } },
      r.liste.map(function (x) { return x.emoji + ' ' + x.anzahl; }).join('  ')) : null),
      offen && r.liste.length ? h('p.namen', {}, r.liste.map(function (x) { return x.emoji + ' ' + x.namen.join(', '); }).join('   ')) : null]);
  }
  var nummer = 0;
  function reagiere(neu) {
    // Sofort anzeigen, bei einem Fehler zurücknehmen
    var alt = a.reaktionen, meine = ++nummer, liste = [];
    Z.reaktionsEmojis.forEach(function (e) {
      var x = alt.liste.filter(function (y) { return y.emoji === e; })[0], namen = x ? x.namen.slice() : [];
      if (alt.meine === e) namen.splice(namen.indexOf(Z.ich.name), 1);
      if (neu === e) namen.push(Z.ich.name);
      if (namen.length) liste.push({ emoji: e, anzahl: namen.length, namen: namen });
    });
    a.reaktionen = { meine: neu, liste: liste };
    zeige();
    server('apiReaktion', KONFIG.code, { eintragId: a.id, emoji: neu }).then(function (r) {
      if (meine === nummer) { a.reaktionen = r.reaktionen; zeige(); }
    }, function (e) { if (meine === nummer) { a.reaktionen = alt; zeige(); } meldung(e.message); });
  }
  zeige();
  return el;
}

// ---------- Verlauf ----------

function verlaufChallenge() {
  return finde(ansicht.verlaufId) || (Z.verlauf.length && finde(Z.verlauf[0].challengeId)) || Z.challenges[0];
}

function seiteVerlauf() {
  var c = verlaufChallenge();
  if (!c) return [kopf('Verlauf'), h('p.blase', {}, 'Du bist noch bei keiner Challenge eingetragen.')];
  var meine = Z.verlauf.filter(function (e) { return e.challengeId === c.id; });
  return [kopf('Verlauf'), h('div', { style: { 'margin-top': '-30px' } },
    auswahl('', Z.challenges.map(function (x) { return [x.id, x.emoji + ' ' + x.name]; }), c.id, function (id) { ansicht.verlaufId = id; merkeScroll(); }, 'Challenge')),
    meine.some(function (e) { return e.zaehlt; }) ? h('div.diagramm', {}, h('div.legende', {}, h('span', {}, h('i'), 'Du'), c.meilensteine.length && !c.testphase ? h('span.soll', {}, h('i'), 'Plan für ' + c.meilensteine[c.meilensteine.length - 1].name) : null),
      h('div', { id: 'diagramm' }), h('div.zeiger', { id: 'zeiger', hidden: true })) : null,
    meine.length ? h('ul.liste', {}, meine.map(function (e) {
      return h('li.zeile', {}, h('div.reihe', {}, h('div.mitte', {}, h('p.wer', {}, e.wertText), h('p.leise', {}, e.datumText + (e.zaehlt ? '' : ', zählt nicht (außerhalb des Zeitraums)')), e.notiz && h('p.notiz', {}, '„' + e.notiz + '“'),
        e.reaktionen.liste.length ? h('p.namen', {}, e.reaktionen.liste.map(function (x) { return x.emoji + ' ' + x.namen.join(', '); }).join('   ')) : null),
        h('button.mini', { type: 'button', 'aria-label': 'Bearbeiten: ' + e.wertText + ', ' + e.datumText, onclick: function () { eintragen(c, e); } }, '✏️'),
        h('button.mini', { type: 'button', 'aria-label': 'Löschen: ' + e.wertText + ', ' + e.datumText, onclick: function () { loesche(c, e); } }, '🗑️')));
    })) : [h('p.zeile', {}, 'Bei ' + c.name + ' hast du noch nichts eingetragen.'), c.offen ? h('p', { style: { 'margin-top': '14px' } }, h('button.knopf', { type: 'button', onclick: function () { eintragen(c); } }, '+ Eintragen')) : null]];
}

function loesche(c, e) {
  rueckfrage('Eintrag löschen?', c.name + ': ' + e.wertText + ' (' + e.datumText + '). Das lässt sich nicht rückgängig machen.', 'Löschen', 'Wird gelöscht …', function () {
    return server('apiLoeschen', KONFIG.code, e.id).then(function (r) { uebernimm(r.zustand); meldung('Eintrag gelöscht.'); });
  });
}

/** Gesamtwert über die Zeit als Treppenlinie, dazu der Plan zum höchsten Meilenstein. */
function zeichneDiagramm() {
  var ziel = document.getElementById('diagramm'), c = verlaufChallenge();
  if (!ziel || !c) return;
  // In der Testphase beginnt das Diagramm beim ersten Eintrag, einen Plan gibt es erst ab dem Start
  var erster = Z.verlauf.reduce(function (d, e) { return e.challengeId === c.id && e.zaehlt && e.datum < d ? e.datum : d; }, c.maxDatum);
  var TAG = 86400000, t0 = Date.parse(c.testphase ? erster : c.start), t1 = Math.max(Date.parse(c.maxDatum), t0 + 6 * TAG);
  var je = {}, summe = 0, teiler = c.typ === 'dauer' ? 60 : 1;
  Z.verlauf.forEach(function (e) { if (e.challengeId === c.id && e.zaehlt) je[e.datum] = (je[e.datum] || 0) + e.wert / teiler; });
  var punkte = Object.keys(je).sort().map(function (d) { summe += je[d]; return { t: Date.parse(d), s: summe }; });
  var ms = c.meilensteine, hoch = ms.length && !c.testphase ? ms[ms.length - 1].ziel / teiler : 0, tage = (Date.parse(c.ende) - t0) / TAG + 1;
  function plan(t) { return hoch * ((t - t0) / TAG + 1) / tage; }
  var ymax = Math.max(summe, hoch ? plan(t1) : 0) * 1.12;
  // Der nächste Meilenstein soll als Ziel zu sehen sein, wenn er nicht zu weit weg ist
  ms.forEach(function (m) { var z = m.ziel / teiler; if (z > ymax && z < ymax * 1.5) ymax = z * 1.08; });

  var b = Math.max(260, ziel.clientWidth), H = 230, l = 48, r = 12, o = 12, u = 26;
  function x(t) { return l + (t - t0) / (t1 - t0) * (b - l - r); }
  function y(v) { return H - u - v / ymax * (H - o - u); }
  function zahl(v) { return v.toLocaleString('de-DE', { maximumFractionDigits: c.typ === 'distanz' ? 2 : c.typ === 'dauer' ? 1 : 0 }); }
  var stufe = Math.pow(10, Math.floor(Math.log10(ymax / 3))); stufe *= ymax / stufe > 15 ? 5 : ymax / stufe > 6 ? 2 : 1;
  var s = '<svg viewBox="0 0 ' + b + ' ' + H + '" height="' + H + '" role="img" aria-label="Verlauf, Gesamtwert ' + zahl(summe) + '">';
  for (var v = 0; v <= ymax; v += stufe) s += '<path d="M' + l + ' ' + y(v) + 'H' + (b - r) + '" stroke="var(--linie)" stroke-width="1"/><text x="' + (l - 7) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v.toLocaleString('de-DE') + '</text>';
  // Monatsanfänge oder, bei kurzer Zeit, Anfang und Ende beschriften
  var d = new Date(t0), marken = [];
  while (d.getTime() <= t1) { if (d.getUTCDate() === 1 || d.getTime() === t0) marken.push(d.getTime()); d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)); }
  if (marken.length < 3) marken = [t0, t1];
  var jede = Math.ceil(marken.length * 44 / (b - l - r)), kurz = marken.length > 2;
  marken.forEach(function (t, i) {
    if (i % jede) return;
    var ende = x(t) > b - 40;
    s += '<text x="' + x(t) + '" y="' + (H - 7) + '" text-anchor="' + (ende ? 'end' : 'start') + '">' + new Date(t).toLocaleDateString('de-DE', kurz ? { month: 'short', timeZone: 'UTC' } : { day: 'numeric', month: 'numeric', timeZone: 'UTC' }) + '</text>';
  });
  if (hoch) s += '<path d="M' + x(t0) + ' ' + y(plan(t0)) + 'L' + x(t1) + ' ' + y(plan(t1)) + '" stroke="var(--leise)" stroke-width="2" stroke-dasharray="5 5" fill="none"/>';
  var pfad = 'M' + x(t0) + ' ' + y(0); punkte.forEach(function (p) { pfad += 'H' + x(p.t) + 'V' + y(p.s); }); pfad += 'H' + x(Math.max(t0, Date.parse(c.maxDatum)));
  s += '<path d="' + pfad + 'V' + y(0) + 'Z" fill="var(--knopf)" opacity=".13"/><path d="' + pfad + '" fill="none" stroke="var(--knopf)" stroke-width="3" stroke-linejoin="round"/>';
  ms.forEach(function (m, i) {
    var z = m.ziel / teiler; if (z > ymax) return;
    s += '<path d="M' + l + ' ' + y(z) + 'H' + (b - r) + '" stroke="var(--tinte)" stroke-width="1.5" opacity=".55"/><text class="ziel" data-i="' + i + '" x="' + (l + 6) + '" y="' + (y(z) - 6) + '" style="fill:var(--tinte)"></text>';
  });
  s += '<g id="faden" visibility="hidden"><path d="M0 ' + o + 'V' + (H - u) + '" stroke="var(--tinte)" stroke-width="1"/><circle r="5.5" fill="var(--knopf)" stroke="var(--flaeche)" stroke-width="2"/></g></svg>';
  ziel.innerHTML = s;
  Array.prototype.forEach.call(ziel.querySelectorAll('.ziel'), function (t) { var m = ms[t.getAttribute('data-i')]; t.textContent = m.symbol + ' ' + m.name; });

  var svg = ziel.firstChild, faden = svg.querySelector('#faden'), zeiger = document.getElementById('zeiger');
  function weg() { faden.setAttribute('visibility', 'hidden'); zeiger.hidden = true; }
  function bewege(e) {
    var k = svg.getBoundingClientRect(), t = t0 + ((e.clientX - k.left) / k.width * b - l) / (b - l - r) * (t1 - t0);
    t = t0 + Math.round((Math.min(Math.max(t, t0), Date.parse(c.maxDatum)) - t0) / TAG) * TAG;
    var s = 0; punkte.forEach(function (p) { if (p.t <= t) s = p.s; });
    faden.setAttribute('visibility', 'visible'); faden.setAttribute('transform', 'translate(' + x(t) + ',0)'); faden.lastChild.setAttribute('cy', y(s));
    zeiger.hidden = false; zeiger.textContent = new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }) + ': ' + zahl(s) + ' ' + c.einheit;
    var links = x(t) / b * k.width + 14; zeiger.style.left = Math.max(8, Math.min(links - zeiger.offsetWidth / 2, k.width + 20 - zeiger.offsetWidth)) + 'px';
  }
  svg.addEventListener('pointermove', bewege); svg.addEventListener('pointerdown', bewege); svg.addEventListener('pointerleave', weg);
}
window.addEventListener('resize', function () { if (Z && ansicht.seite === 'verlauf') zeichneDiagramm(); });

// ---------- Profil ----------

function profil() {
  dialog('Mein Profil', function (zu) {
    var name = h('input', { id: 'name', maxlength: 30, autocomplete: 'off', value: Z.ich.name });
    var emoji = emojiFeld(Z.ich.emoji), farbe = farbFeld(Z.farben, Z.ich.farbe), fehler = h('p.fehlertext', { role: 'alert' });
    var knopf = h('button.knopf.voll', { type: 'submit' }, 'Speichern');
    return h('form', { novalidate: true, onsubmit: function (e) {
      e.preventDefault(); fehler.textContent = '';
      beschaeftigt(knopf, 'Wird gespeichert …', function () { return server('apiProfil', KONFIG.code, { name: name.value, emoji: emoji.wert(), farbe: farbe.wert() }); })
        .then(function (r) { zu(); uebernimm(r.zustand); meldung('Profil gespeichert.'); }, function (x) { fehler.textContent = x.message; });
    } }, h('label', { for: 'name' }, 'Name'), name, emoji.el, farbe.el, h('p.leise', { style: { 'margin-top': '14px' } }, 'Dein persönlicher Link bleibt dabei gleich.'), fehler, h('div.abschluss', {}, knopf));
  });
}
