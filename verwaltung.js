/* verwaltung.js – Verwaltung unter ?admin=1. Die PIN bleibt nur im Arbeitsspeicher der Seite. */
var PIN = '', A = null, adminTeil = 'personen';

var ANIMATIONEN = [['standard', 'Neutral (Hampelmann)'], ['dehnen', 'Dehnen'], ['situps', 'Sit-ups'], ['burpees', 'Burpees'], ['liegestuetze', 'Liegestütze'], ['kniebeugen', 'Kniebeugen'],
  ['plank', 'Plank'], ['klimmzuege', 'Klimmzüge'], ['laufen', 'Laufen'], ['radfahren', 'Radfahren'], ['schwimmen', 'Schwimmen']];

function starteVerwaltung() {
  var pin = h('input', { id: 'pin', type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: 20 }), fehler = h('p.fehlertext', { role: 'alert' });
  var knopf = h('button.knopf.voll', { type: 'submit' }, 'Öffnen');
  dazu(leere(document.getElementById('app')), h('main.leer', {}, h('h1', {}, 'Verwaltung'), h('form', { style: { width: '100%', 'text-align': 'left' }, onsubmit: function (e) {
    e.preventDefault(); fehler.textContent = '';
    beschaeftigt(knopf, 'Wird geprüft …', function () { return server('apiVerwaltung', pin.value, 'laden', { adresse: seitenAdresse() }); })
      .then(function (a) { PIN = pin.value; A = a; zeichneAdmin(); }, function (x) { fehler.textContent = x.message; pin.select(); });
  } }, h('label', { for: 'pin' }, 'PIN'), pin, fehler, h('div.abschluss', {}, knopf))));
  pin.focus();
}

function admin(aktion, daten) {
  return server('apiVerwaltung', PIN, aktion, daten).then(function (a) { A = a; zeichneAdmin(); return a; });
}

function zeichneAdmin() {
  var oben = window.pageYOffset;
  dazu(leere(document.getElementById('app')), h('main.seite', {}, h('header.admin-kopf', {}, h('h1', {}, 'Verwaltung'), h('p.leise', {}, 'Challenges 2027')),
    auswahl('.gleich', [['personen', 'Personen'], ['challenges', 'Challenges']], adminTeil, function (x) { adminTeil = x; zeichneAdmin(); window.scrollTo(0, 0); }, 'Bereich'),
    { personen: adminPersonen, challenges: adminChallenges }[adminTeil]()));
  window.scrollTo(0, oben);
}

// ---------- Personen und Links ----------

/** Adresse dieser Webseite, damit beginnen alle persönlichen Links. */
function seitenAdresse() { return location.origin + location.pathname.replace(/index\.html$/, ''); }
function link(p) { return seitenAdresse() + '?p=' + p.code; }

function adminPersonen() {
  return [h('p', { style: { margin: '4px 0 16px' } }, h('button.knopf', { type: 'button', onclick: function () { personBearbeiten(); } }, '+ Neue Person')),
    A.personen.length ? h('ul.liste', {}, A.personen.map(function (p) {
      return h('li.zeile' + (p.aktiv ? '' : '.inaktiv'), {}, h('div.reihe', {}, gesicht(p), h('div.mitte', {}, h('p.wer', {}, p.name), h('p.leise', {}, p.besuch ? 'Zuletzt da: ' + p.besuch : 'War noch nicht da'))),
        h('div.knopfreihe', {},
          p.aktiv ? [h('button.knopf.klein', { type: 'button', onclick: function (e) { kopiere(link(p), e.currentTarget.closest('.zeile')); } }, 'Link kopieren'),
            navigator.share ? h('button.knopf.klein.zwei', { type: 'button', onclick: function (e) { teile(p, e.currentTarget.closest('.zeile')); } }, 'Link teilen') : null] : null,
          p.aktiv ? h('button.knopf.klein.zwei', { type: 'button', onclick: function () {
            rueckfrage('Link erneuern?', 'Der bisherige Link von ' + p.name + ' funktioniert danach nicht mehr. Alle Einträge bleiben erhalten. Schick den neuen Link anschließend an ' + p.name + '.', 'Link erneuern', 'Wird erneuert …',
              function () { return admin('linkErneuern', { id: p.id }).then(function () { meldung('Neuer Link für ' + p.name + ' ist bereit.'); }); });
          } }, 'Link erneuern') : null,
          h('button.knopf.klein.zwei', { type: 'button', onclick: function () { personBearbeiten(p); } }, 'Bearbeiten'),
          h('button.knopf.klein.zwei', { type: 'button', onclick: function () {
            var d = { id: p.id, name: p.name, emoji: p.emoji, farbe: p.farbe, aktiv: !p.aktiv };
            if (!p.aktiv) return admin('person', d).catch(function (x) { meldung(x.message); });
            rueckfrage(p.name + ' deaktivieren?', 'Der Link funktioniert dann nicht mehr, und ' + p.name + ' verschwindet aus dem Ranking. Die Einträge bleiben gespeichert, du kannst das jederzeit rückgängig machen.', 'Deaktivieren', 'Wird gespeichert …',
              function () { return admin('person', d); });
          } }, p.aktiv ? 'Deaktivieren' : 'Wieder aktivieren')));
    })) : h('p', {}, 'Noch keine Personen angelegt.')];
}

function personBearbeiten(p) {
  dialog(p ? 'Person bearbeiten' : 'Neue Person', function (zu) {
    var frei = A.farben.filter(function (f) { return !A.personen.some(function (x) { return x.farbe === f; }); });
    var emojis = EMOJIS.filter(function (e) { return !A.personen.some(function (x) { return x.emoji === e; }); });
    var name = h('input', { id: 'name', maxlength: 30, autocomplete: 'off', value: p ? p.name : '', 'data-fokus': true });
    var emoji = emojiFeld(p ? p.emoji : emojis[Math.floor(Math.random() * emojis.length)]), farbe = farbFeld(A.farben, p ? p.farbe : frei[0]);
    var alle = h('input', { type: 'checkbox', checked: true }), fehler = h('p.fehlertext', { role: 'alert' }), knopf = h('button.knopf.voll', { type: 'submit' }, p ? 'Speichern' : 'Anlegen');
    return h('form', { novalidate: true, onsubmit: function (e) {
      e.preventDefault(); fehler.textContent = '';
      beschaeftigt(knopf, 'Wird gespeichert …', function () {
        return admin('person', { id: p ? p.id : '', name: name.value, emoji: emoji.wert(), farbe: farbe.wert(), aktiv: p ? p.aktiv : true, alleChallenges: alle.checked });
      }).then(function () { zu(); meldung(p ? 'Gespeichert.' : 'Angelegt. Den persönlichen Link findest du direkt bei der Person.'); }, function (x) { fehler.textContent = x.message; });
    } }, h('label', { for: 'name' }, 'Name'), name, p ? null : h('label.haken', { style: { 'margin-top': '12px' } }, alle, 'Macht bei allen aktiven Challenges mit'), emoji.el, farbe.el, fehler, h('div.abschluss', {}, knopf));
  });
}

/** Kopieren mit Ausweichlösungen, weil Browser das in eingebetteten Seiten unterschiedlich erlauben. */
function kopiere(text, zeile) {
  function alterWeg() {
    var t = h('textarea', { value: text, style: { position: 'fixed', top: '0', opacity: '0' } }), ok = false;
    document.body.appendChild(t); t.select();
    try { ok = document.execCommand('copy'); } catch (x) {}
    t.remove();
    if (ok) return meldung('Link kopiert.');
    var alt = zeile.querySelector('.link-feld');
    var feld = alt || h('input.link-feld', { readonly: true, 'aria-label': 'Persönlicher Link', value: text });
    if (!alt) zeile.appendChild(feld);
    feld.focus(); feld.select();
    meldung('Bitte den markierten Link von Hand kopieren.');
  }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { meldung('Link kopiert.'); }, alterWeg);
  else alterWeg();
}

function teile(p, zeile) {
  navigator.share({ title: 'Challenges 2027', text: 'Hallo ' + p.name + ', das ist dein persönlicher Link zu Challenges 2027. Bitte nicht weitergeben, wer ihn hat, kann für dich eintragen.', url: link(p) })
    .catch(function (x) { if (x.name !== 'AbortError') kopiere(link(p), zeile); });
}

// ---------- Challenges ----------

function adminChallenges() {
  return [h('p', { style: { margin: '4px 0 16px' } }, h('button.knopf', { type: 'button', onclick: function () { challengeBearbeiten(); } }, '+ Neue Challenge')),
    h('ul.liste', {}, A.challenges.map(function (c, i) {
      var aktive = c.teilnehmer.filter(function (id) { return A.personen.some(function (p) { return p.id === id && p.aktiv; }); }).length;
      function schieb(richtung) { return function (e) {
        var b = e.currentTarget; b.disabled = true;
        admin('verschieben', { id: c.id, richtung: richtung }).catch(function (x) { b.disabled = false; meldung(x.message); });
      }; }
      return h('li.zeile' + (c.aktiv ? '' : '.inaktiv'), {}, h('div.reihe', {}, h('div.mitte', {}, h('p.wer', {}, c.emoji + ' ' + c.name), h('p.leise', {}, c.zeitraum + ', ' + (aktive === 1 ? '1 Person' : aktive + ' Personen')),
        h('p.leise', {}, c.meilensteine.length ? c.meilensteine.map(function (m) { return m.symbol + ' ' + m.name + ' ' + m.zielText; }).join(', ') : 'Keine Meilensteine')),
        h('button.mini', { type: 'button', disabled: i === 0, 'aria-label': c.name + ' nach oben', onclick: schieb(-1) }, '↑'),
        h('button.mini', { type: 'button', disabled: i === A.challenges.length - 1, 'aria-label': c.name + ' nach unten', onclick: schieb(1) }, '↓')),
        h('div.knopfreihe', {}, h('button.knopf.klein.zwei', { type: 'button', onclick: function () { challengeBearbeiten(c); } }, 'Bearbeiten'),
          h('button.knopf.klein.zwei', { type: 'button', onclick: function (e) {
            var d = Object.assign({}, c, { aktiv: !c.aktiv });
            beschaeftigt(e.currentTarget, 'Wird gespeichert …', function () { return admin('challenge', d); }).catch(function (x) { meldung(x.message); });
          } }, c.aktiv ? 'Deaktivieren' : 'Wieder aktivieren')));
    }))];
}

function challengeBearbeiten(c) {
  dialog(c ? 'Challenge bearbeiten' : 'Neue Challenge', function (zu) {
    var d = c || { name: '', emoji: '🎯', typ: 'anzahl', einheit: '', start: '2027-01-01', ende: '2027-12-31', animation: 'standard', anleitung: '', aktiv: true,
      teilnehmer: A.personen.filter(function (p) { return p.aktiv; }).map(function (p) { return p.id; }),
      meilensteine: [{ name: 'Bronze', symbol: '🥉', farbe: '#b8692e', ziel: '' }, { name: 'Silber', symbol: '🥈', farbe: '#7d8da3', ziel: '' }, { name: 'Gold', symbol: '🥇', farbe: '#d99a00', ziel: '' }] };
    function eingabe(id, wert, mehr) { return h('input', Object.assign({ id: 'c-' + id, value: wert, autocomplete: 'off' }, mehr)); }
    function liste(id, werte, wert) { var s = h('select', { id: 'c-' + id }, werte.map(function (w) { return h('option', { value: w[0] }, w[1]); })); s.value = wert; return s; }
    function mit(id, text, el) { return h('div', {}, h('label', { for: 'c-' + id }, text), el); }

    var name = eingabe('name', d.name, { maxlength: 40, 'data-fokus': !c }), emoji = eingabe('emoji', d.emoji, { maxlength: 20 });
    var typ = liste('typ', [['anzahl', 'Anzahl (z. B. Liegestütze)'], ['dauer', 'Dauer (Minuten)'], ['distanz', 'Distanz (Kilometer)']], d.typ);
    typ.disabled = !!(c && c.hatEintraege);
    var einheit = eingabe('einheit', d.einheit, { maxlength: 30, placeholder: 'z. B. Liegestütze' }), einheitFeld = mit('einheit', 'Einheit', einheit);
    var start = eingabe('start', d.start, { type: 'date' }), ende = eingabe('ende', d.ende, { type: 'date' });
    var animation = liste('animation', ANIMATIONEN, d.animation), buehne = h('div.buehne', { style: { margin: '10px 0' } });
    var anleitung = h('textarea', { id: 'c-anleitung', rows: 4, maxlength: 600, value: d.anleitung });
    function zeigeAnimation() { Figuren.zeige(buehne, animation.value); }
    animation.addEventListener('change', zeigeAnimation); zeigeAnimation();

    var zielTitel = h('span.feldname'), ziele = h('div'), zeilen = [];
    function zeigeTyp() { einheitFeld.hidden = typ.value !== 'anzahl'; zielTitel.textContent = 'Meilensteine, Ziel in ' + { anzahl: 'Stück', dauer: 'Minuten', distanz: 'Kilometern' }[typ.value]; }
    typ.addEventListener('change', zeigeTyp); zeigeTyp();
    function zielZeile(m) {
      var z = { id: m.id, farbe: m.farbe, symbol: h('input', { value: m.symbol, maxlength: 20, 'aria-label': 'Symbol' }), name: h('input', { value: m.name, maxlength: 20, 'aria-label': 'Name des Meilensteins', placeholder: 'Name' }),
        ziel: h('input', { value: m.ziel, inputmode: 'decimal', 'aria-label': 'Zielwert', placeholder: 'Ziel' }) };
      var el = h('div.ziel-zeile', {}, z.symbol, z.name, z.ziel, h('button.mini', { type: 'button', 'aria-label': 'Meilenstein entfernen', onclick: function () { zeilen.splice(zeilen.indexOf(z), 1); el.remove(); } }, '✕'));
      zeilen.push(z); ziele.appendChild(el);
    }
    d.meilensteine.forEach(zielZeile);

    var haken = A.personen.filter(function (p) { return p.aktiv || d.teilnehmer.indexOf(p.id) >= 0; }).map(function (p) {
      return { id: p.id, el: h('input', { type: 'checkbox', checked: d.teilnehmer.indexOf(p.id) >= 0 }), p: p };
    });
    var fehler = h('p.fehlertext', { role: 'alert' }), knopf = h('button.knopf.voll', { type: 'submit' }, c ? 'Speichern' : 'Anlegen');
    return h('form', { novalidate: true, onsubmit: function (e) {
      e.preventDefault(); fehler.textContent = '';
      beschaeftigt(knopf, 'Wird gespeichert …', function () {
        return admin('challenge', { id: c ? c.id : '', name: name.value, emoji: emoji.value, typ: typ.value, einheit: einheit.value, start: start.value, ende: ende.value, animation: animation.value,
          anleitung: anleitung.value, aktiv: d.aktiv, teilnehmer: haken.filter(function (x) { return x.el.checked; }).map(function (x) { return x.id; }),
          meilensteine: zeilen.map(function (z) { return { id: z.id, name: z.name.value, symbol: z.symbol.value, farbe: z.farbe, ziel: z.ziel.value }; }) });
      }).then(function () { zu(); meldung('Gespeichert.'); }, function (x) { fehler.textContent = x.message; });
    } }, h('div.zwei-spalten', {}, mit('name', 'Name', name), mit('emoji', 'Emoji', emoji), mit('typ', 'Was wird gezählt?', typ), einheitFeld, mit('start', 'Start', start), mit('ende', 'Ende', ende)),
      typ.disabled ? h('p.leise', { style: { 'margin-top': '6px' } }, 'Was gezählt wird, lässt sich nicht mehr ändern, weil es schon Einträge gibt.') : null,
      h('div.kasten', {}, zielTitel, ziele, h('button.knopf.klein.zwei', { type: 'button', style: { margin: '4px 0 12px' }, onclick: function () { zielZeile({ name: '', symbol: '🏅', farbe: '#7b4fd6', ziel: '' }); zeilen[zeilen.length - 1].name.focus(); } }, '+ Meilenstein')),
      h('div.kasten', {}, h('span.feldname', {}, 'Wer macht mit?'), haken.length ? h('div.zwei-spalten', {}, haken.map(function (x) { return h('label.haken', {}, x.el, x.p.emoji + ' ' + x.p.name + (x.p.aktiv ? '' : ' (deaktiviert)')); })) : h('p.leise', {}, 'Noch keine Personen angelegt.')),
      mit('animation', 'Animation', animation), buehne, mit('anleitung', 'Kurzanleitung (zwei bis drei Sätze, was zählt als eine Wiederholung?)', anleitung),
      fehler, h('div.abschluss', {}, knopf));
  }, true);
}

// Alles ist geladen, los geht’s
starte();
