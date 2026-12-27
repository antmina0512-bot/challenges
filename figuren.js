/**
 * figuren.js – die Übungsfigur „Zappel“ und alle Bewegungsabläufe.
 *
 * Jede Übung beschreibt nur, wo Hüfte, Hände und Füße zu einem Zeitpunkt p (0 bis 1) sind.
 * Knie und Ellbogen werden daraus berechnet, deshalb bleiben aufgestützte Hände und Füße
 * wirklich am Boden. Aus den berechneten Stellungen entstehen CSS-Animationen auf Inline-SVG.
 *
 * Winkel in Grad, im Uhrzeigersinn, 0 = nach rechts. Die Figur schaut nach rechts.
 * Endung V = dem Betrachter zugewandte Seite (vorn), H = abgewandte Seite (hinten).
 */
var Figuren = (function () {
  var G = 146;                       // Höhe des Bodens
  var RUMPF = 40, ARM = 21, BEIN = 23;
  var RAD = Math.PI / 180;

  function strecke(p, winkel, l) { return [p[0] + Math.cos(winkel * RAD) * l, p[1] + Math.sin(winkel * RAD) * l]; }
  function winkel(a, b) { return Math.atan2(b[1] - a[1], b[0] - a[0]) / RAD; }
  function abstand(a, b) { return Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])); }

  /** Zwei gleich lange Glieder von a zum Ziel. seite bestimmt, wohin das Gelenk knickt. */
  function glied(a, ziel, laenge, seite) {
    var d = Math.min(abstand(a, ziel), 2 * laenge - 0.01), w = winkel(a, ziel);
    var w1 = w + seite * Math.acos(d / 2 / laenge) / RAD;
    var gelenk = strecke(a, w1, laenge), w2 = winkel(gelenk, strecke(a, w, d));
    return { a: a, w1: w1, gelenk: gelenk, w2: w2, ende: strecke(gelenk, w2, laenge) };
  }

  /** Weicher Verlauf durch Stützpunkte ohne Überschwingen (monotone kubische Interpolation, periodisch). */
  function verlauf(punkte) {
    var n = punkte.length - 1; // letzter Punkt (p = 1) entspricht dem ersten
    var x = punkte.map(function (q) { return q[0]; }), y = punkte.map(function (q) { return q[1]; });
    function steigung(i) { return (y[i + 1] - y[i]) / (x[i + 1] - x[i]); }
    var m = [];
    for (var i = 0; i <= n; i++) {
      var l = steigung((i - 1 + n) % n), r = steigung(i % n);
      m.push(l * r <= 0 ? 0 : 2 * l * r / (l + r));
    }
    return function (p) {
      var k = 0; while (k < n - 1 && p > x[k + 1]) k++;
      var h = x[k + 1] - x[k], t = (p - x[k]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * y[k] + (t3 - 2 * t2 + t) * h * m[k] + (-2 * t3 + 3 * t2) * y[k + 1] + (t3 - t2) * h * m[k + 1];
    };
  }

  /** Macht aus Schlüsselstellungen [[p, {huefte:[x,y], ...}], ...] eine Funktion p -> Stellung. */
  function ablauf(schluessel) {
    var spuren = {}, erste = schluessel[0][1];
    Object.keys(erste).forEach(function (f) {
      var paar = Array.isArray(erste[f]);
      (paar ? [0, 1] : [0]).forEach(function (i) {
        spuren[f + i] = verlauf(schluessel.map(function (s) { return [s[0], paar ? s[1][f][i] : s[1][f]]; }));
      });
    });
    return function (p) {
      var o = {};
      Object.keys(erste).forEach(function (f) { o[f] = Array.isArray(erste[f]) ? [spuren[f + 0](p), spuren[f + 1](p)] : spuren[f + 0](p); });
      return o;
    };
  }

  /** Gestreckter Körper von den Zehen bis zur Schulter (Plank, Liegestütze). */
  function brett(knoechel, schulterY) {
    var l = RUMPF + 2 * BEIN - 0.1, dy = schulterY - knoechel[1], dx = Math.sqrt(l * l - dy * dy);
    var w = Math.atan2(dy, dx) / RAD;
    return { huefte: strecke(knoechel, w, 2 * BEIN - 0.1), rumpf: w };
  }

  function welle(p, mal) { return Math.sin(2 * Math.PI * (mal || 1) * p); }

  // ------------------------------------------------------------------
  //  Die Übungen
  // ------------------------------------------------------------------
  var liste = Object.create(null);

  // World's Greatest Stretch: tiefer Ausfallschritt, Arm zur Decke, über die Stützposition Seite wechseln
  liste.dehnen = (function () {
    var vorn = [113, G - 5], hinten = [50, G - 9];
    var halb = [
      [0, vorn, 0, hinten, 62, [132, G - 3], 0],
      [0.14, vorn, 0, hinten, 62, [132, G - 3], 0],
      [0.24, vorn, 0, hinten, 62, [162, G - 64], -22],
      [0.34, vorn, 0, hinten, 62, [121, G - 84], -42],
      [0.56, vorn, 0, hinten, 62, [121, G - 84], -42],
      [0.64, vorn, 0, hinten, 62, [162, G - 64], -22],
      [0.72, vorn, 0, hinten, 62, [132, G - 3], 0],
      [0.77, vorn, 0, hinten, 62, [132, G - 3], 0],
      [0.82, [82, G - 15], 35, hinten, 62, [132, G - 3], 0, 0.5],
      [0.87, hinten, 62, hinten, 62, [132, G - 3], 0, 1],
      [0.94, hinten, 62, [86, G - 15], 25, [132, G - 3], 0, 0.5]
    ];
    var schluessel = [];
    [0, 1].forEach(function (seite) {
      var a = seite ? 'H' : 'V', b = seite ? 'V' : 'H';
      halb.forEach(function (h) {
        var st = h[7] || 0, s = { huefte: [93 - 1.2 * st, G - 22 - 6.2 * st], rumpf: -33 + 8.3 * st, kopf: h[6] }; // st = Anteil Stützposition
        s['fuss' + a] = h[1]; s['sohle' + a] = h[2]; s['fuss' + b] = h[3]; s['sohle' + b] = h[4];
        s['hand' + a] = h[5];
        // Beide Hände stehen neben dem Fuß, leicht versetzt
        if (h[5][1] === G - 3) s['hand' + a] = [seite ? 126 : 132, G - 3];
        s['hand' + b] = [seite ? 132 : 126, G - 3];
        schluessel.push([(seite + h[0]) / 2, s]);
      });
    });
    schluessel.push([1, schluessel[0][1]]);
    return { dauer: 11, bilder: [0.03, 0.22, 0.72], haupt: 0.22, stellung: ablauf(schluessel), kulisse: matte(32, 150) };
  })();

  liste.situps = (function () {
    var s = function (rumpf, kopf) { return { rumpf: rumpf, kopf: kopf }; };
    var a = ablauf([[0, s(-177, 14)], [0.08, s(-177, 14)], [0.42, s(-64, 12)], [0.5, s(-64, 12)], [0.92, s(-177, 14)], [1, s(-177, 14)]]);
    return { dauer: 3.2, bilder: [0, 0.24, 0.46], haupt: 0.3, kulisse: matte(18, 124), stellung: function (p) {
      var o = a(p); o.huefte = [98, G - 11];
      o.fussV = [126, G - 5]; o.fussH = [131, G - 5]; o.sohleV = o.sohleH = 0;
      o.handV = o.handH = 'schlaefe';
      return o;
    } };
  })();

  liste.burpees = (function () {
    var b = brett([42, G - 8], G - 44);
    var stand = { huefte: [94, G - 50], rumpf: -90, kopf: 0, handV: [99, G - 50], handH: [97, G - 50], fussV: [92, G - 5], fussH: [97, G - 5], sohleV: 0, sohleH: 0 };
    var hocke = { huefte: [80, G - 25], rumpf: -18, kopf: -15, handV: [122, G - 3], handH: [118, G - 3], fussV: [92, G - 8], fussH: [97, G - 8], sohleV: 22, sohleH: 22 };
    var stuetz = { huefte: b.huefte, rumpf: b.rumpf, kopf: -15, handV: [122, G - 3], handH: [118, G - 3], fussV: [42, G - 8], fussH: [42, G - 8], sohleV: 72, sohleH: 72 };
    var flug = { huefte: [84, G - 34], rumpf: -13, kopf: -15, handV: [122, G - 3], handH: [118, G - 3], fussV: [66, G - 18], fussH: [69, G - 18], sohleV: 60, sohleH: 60 };
    var absprung = { huefte: [90, G - 36], rumpf: -62, kopf: -8, handV: [104, G - 44], handH: [100, G - 44], fussV: [92, G - 5], fussH: [97, G - 5], sohleV: 0, sohleH: 0 };
    var sprung = { huefte: [94, G - 76], rumpf: -90, kopf: -12, handV: [109, G - 154], handH: [104, G - 155], fussV: [90, G - 31], fussH: [96, G - 31], sohleV: 60, sohleH: 60 };
    var landung = { huefte: [90, G - 41], rumpf: -75, kopf: 0, handV: [120, G - 78], handH: [117, G - 78], fussV: [92, G - 5], fussH: [97, G - 5], sohleV: 0, sohleH: 0 };
    return { dauer: 4, bilder: [0.15, 0.36, 0.57, 0.74], haupt: 0.74, rahmen: 'translate(18,24) scale(.835)', stellung: ablauf([[0, stand], [0.05, stand],
      [0.15, hocke], [0.19, hocke], [0.25, flug], [0.31, stuetz], [0.42, stuetz], [0.48, flug], [0.54, hocke], [0.58, hocke], [0.65, absprung], [0.74, sprung], [0.84, landung], [0.94, stand], [1, stand]]) };
  })();

  liste.liegestuetze = (function () {
    var y = verlauf([[0, G - 44], [0.06, G - 44], [0.45, G - 17], [0.53, G - 17], [0.92, G - 44], [1, G - 44]]);
    return { dauer: 2.4, bilder: [0, 0.49], haupt: 0, stellung: function (p) {
      var k = [44, G - 8], b = brett(k, y(p));
      return { huefte: b.huefte, rumpf: b.rumpf, kopf: -20, handV: [127, G - 3], handH: [123, G - 3], fussV: k, fussH: k, sohleV: 74, sohleH: 74 };
    } };
  })();

  liste.kniebeugen = (function () {
    var oben = { huefte: [100, G - 50], rumpf: -90, kopf: 0, handV: [105, G - 50], handH: [102, G - 50], fussV: [97, G - 5], fussH: [103, G - 5], sohleV: 0, sohleH: 0 };
    var unten = { huefte: [77, G - 27], rumpf: -54, kopf: 22, handV: [140, G - 63], handH: [138, G - 65], fussV: [97, G - 5], fussH: [103, G - 5], sohleV: 0, sohleH: 0 };
    return { dauer: 2.8, bilder: [0, 0.5], haupt: 0.5, stellung: ablauf([[0, oben], [0.08, oben], [0.44, unten], [0.54, unten], [0.92, oben], [1, oben]]) };
  })();

  liste.plank = {
    dauer: 6, bilder: [0], haupt: 0, stellung: function (p) {
      var k = [50, G - 8], b = brett(k, G - 25 - 0.9 * welle(p, 2) );
      return { huefte: b.huefte, rumpf: b.rumpf, kopf: -14, handV: [155, G - 4], handH: [152, G - 4], fussV: k, fussH: k, sohleV: 76, sohleH: 76 };
    },
    kulisse: '<circle cx="100" cy="46" r="27" fill="#fff" stroke="#1d1a3d" stroke-width="5"/><path d="M100 10v9M93 9h14M122 21l5-5" stroke="#1d1a3d" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M100 25v5M100 62v5M79 46h5M116 46h5" stroke="#1d1a3d" stroke-width="3" stroke-linecap="round"/>',
    teile: [{ name: 'zeiger', svg: '<path d="M0 0v-17" stroke="#d81e4e" stroke-width="4" stroke-linecap="round"/><circle r="4" fill="#1d1a3d"/>', lage: function (p) { return [100, 46, 360 * p]; } }]
  };

  liste.klimmzuege = (function () {
    var bar = 40, y = verlauf([[0, 76], [0.1, 76], [0.46, 38], [0.56, 38], [0.93, 76], [1, 76]]);
    return { dauer: 3.2, bilder: [0, 0.5], haupt: 0.5, frontal: true, rahmen: 'translate(14,-2) scale(.86)', stellung: function (p) {
      var s = y(p);
      return { huefte: [100, s + RUMPF], rumpf: -90, kopf: 0, handV: [123, bar], handH: [77, bar], fussV: [107, s + RUMPF + 44], fussH: [93, s + RUMPF + 44], sohleV: 0, sohleH: 0 };
    }, kulisse: '<path d="M30 174V' + bar + 'H170V174" fill="none" stroke="#5b5790" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>' };
  })();

  liste.laufen = (function () {
    // Weg eines Fußes relativ zur Hüfte: aufsetzen, nach hinten schieben, anfersen, Knie nach vorn
    var fx = verlauf([[0, 17], [0.18, -1], [0.36, -19], [0.52, -27], [0.7, -6], [0.86, 19], [1, 17]]);
    var fy = verlauf([[0, 0], [0.18, 0], [0.36, 0], [0.52, -19], [0.7, -20], [0.86, -10], [1, 0]]);
    var fw = verlauf([[0, -6], [0.08, 0], [0.24, 0], [0.36, 38], [0.52, 78], [0.7, 30], [0.86, -14], [1, -6]]);
    return { dauer: 0.85, bilder: [0.02, 0.3, 0.52], haupt: 0.02, stellung: function (p) {
      var q = (p + 0.5) % 1, hx = 98, hy = G - 46 + 2 * Math.cos(4 * Math.PI * (p - 0.18)), h = [hx, hy], w = -80, s = strecke(h, w, RUMPF);
      function hand(richtung) { var o = 92 + 48 * richtung; return strecke(strecke(s, o, ARM), o - 88, ARM); }
      var c = Math.cos(2 * Math.PI * p);
      return { huefte: h, rumpf: w, kopf: 4, handV: hand(c), handH: hand(-c), fussV: [hx + fx(p), G - 5 + fy(p)], fussH: [hx + fx(q), G - 5 + fy(q)], sohleV: fw(p), sohleH: fw(q) };
    }, teile: boden(50, -100) };
  })();

  liste.radfahren = (function () {
    var kurbel = [97, 119], r = 10;
    function pedal(w) { return strecke(kurbel, w, r); }
    var rad = '<circle r="23" fill="none" stroke="#1d1a3d" stroke-width="5"/><path d="M-21 0H21M0-21V21M-15-15L15 15M-15 15L15-15" stroke="#5b5790" stroke-width="1.5"/><circle r="4" fill="#1d1a3d"/>';
    return { dauer: 1.1, bilder: [0, 0.25], haupt: 0, stellung: function (p) {
      var w = 360 * p, a = pedal(w), b = pedal(w + 180);
      return { huefte: [83, 77], rumpf: -50, kopf: 8, handV: [135, 71], handH: [133, 71], fussV: [a[0] - 4, a[1] - 7], fussH: [b[0] - 4, b[1] - 7],
        sohleV: 12 + 10 * Math.sin(w * RAD), sohleH: 12 - 10 * Math.sin(w * RAD) };
    }, teile: boden(50, -150).concat([
      { name: 'rad1', svg: rad, lage: function (p) { return [58, 121, 360 * p]; } },
      { name: 'rad2', svg: rad, lage: function (p) { return [144, 121, 360 * p]; } },
      { name: 'kurbelH', svg: '<path d="M0 0H10" stroke="#5b5790" stroke-width="4"/><path d="M6 0h8" stroke="#1d1a3d" stroke-width="5" stroke-linecap="round"/>', lage: function (p) { return [97, 119, 360 * p + 180]; } },
      { name: 'rahmen', svg: '<path d="M58 121L97 119L85 91L58 121M85 91L132 87L97 119M144 121L130 78L137 71" fill="none" stroke="#12a5a5" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><path d="M85 91L82 85" stroke="#1d1a3d" stroke-width="4"/><path d="M72 85H92" stroke="#1d1a3d" stroke-width="6" stroke-linecap="round"/>' },
      { name: 'kurbelV', svg: '<circle r="6" fill="#1d1a3d"/><path d="M0 0H10" stroke="#1d1a3d" stroke-width="4"/>', lage: function (p) { return [97, 119, 360 * p]; }, davor: true }
    ]) };
  })();

  liste.schwimmen = (function () {
    var wasser = 'M-60 0q10-7 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0V90H-60Z';
    return { dauer: 2, bilder: [0.02, 0.27, 0.77], haupt: 0.77, badekappe: true, stellung: function (p) {
      var h = [90, 88 + 1.2 * welle(p, 2)], w = -5, s = strecke(h, w, RUMPF);
      function hand(q) { var tief = Math.max(0, welle(q)); return strecke(s, 360 * q, 41 - 12 * tief); }
      return { huefte: h, rumpf: w, kopf: -26, handV: hand(p), handH: hand((p + 0.5) % 1), fussV: [46, 91 + 7 * welle(p, 3)], fussH: [46, 91 - 7 * welle(p, 3)], sohleV: 168, sohleH: 168 };
    }, ohneBoden: true, teile: [
      { name: 'wasserH', svg: '<path d="' + wasser + '" fill="#7cc8f5"/>', lage: function (p) { return [-40 * p, 84, 0]; } },
      { name: 'wasserV', svg: '<path d="' + wasser + '" fill="#2f9bea" opacity=".62"/>', lage: function (p) { return [-80 * p + 10, 93, 0]; }, davor: true }
    ] };
  })();

  // Neutrale Bewegung für eigene Challenges: Hampelmann
  liste.standard = (function () {
    var zu = { huefte: [100, G - 50], rumpf: -90, kopf: 0, handV: [126, G - 47], handH: [74, G - 47], fussV: [106, G - 5], fussH: [94, G - 5], sohleV: 0, sohleH: 0 };
    var auf = { huefte: [100, G - 50], rumpf: -90, kopf: 0, handV: [125, G - 119], handH: [75, G - 119], fussV: [122, G - 11], fussH: [78, G - 11], sohleV: 0, sohleH: 0 };
    var mitte = { huefte: [100, G - 54], rumpf: -90, kopf: 0, handV: [150, G - 94], handH: [50, G - 94], fussV: [114, G - 11], fussH: [86, G - 11], sohleV: 0, sohleH: 0 };
    auf.huefte = [100, G - 46]; auf.fussV = [122, G - 5]; auf.fussH = [78, G - 5];
    return { dauer: 1.3, bilder: [0, 0.5], haupt: 0.5, frontal: true, stellung: ablauf([[0, zu], [0.06, zu], [0.25, mitte], [0.46, auf], [0.54, auf], [0.75, mitte], [0.94, zu], [1, zu]]) };
  })();

  function matte(x, breite) { return '<rect x="' + x + '" y="' + (G - 1) + '" width="' + breite + '" height="6" rx="3" fill="#7b4fd6"/>'; }
  function boden(raster, weg) {
    var s = ''; for (var x = 0; x < 420; x += raster) s += 'M' + x + ' 0h' + raster * 0.45;
    return [{ name: 'boden', svg: '<path d="' + s + '" stroke="#1d1a3d" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/>', lage: function (p) { return [weg * p, G + 7, 0]; } }];
  }

  // ------------------------------------------------------------------
  //  Stellung -> Lage aller Körperteile
  // ------------------------------------------------------------------
  function koerper(u, p) {
    var s = u.stellung(p), f = u.frontal, h = s.huefte, schulter = strecke(h, s.rumpf, RUMPF - 4);
    if (!f) schulter = strecke(h, s.rumpf, RUMPF);
    var kopf = strecke(strecke(schulter, s.rumpf, 8), s.rumpf + s.kopf, 13);
    function ziel(z, versatz) { return z === 'schlaefe' ? strecke(kopf, s.rumpf + s.kopf - 90 + versatz, 5) : z; }
    var sV = f ? [schulter[0] + 11, schulter[1]] : schulter, sH = f ? [schulter[0] - 11, schulter[1]] : schulter;
    var hV = f ? [h[0] + 6, h[1]] : h, hH = f ? [h[0] - 6, h[1]] : h;
    var zV = ziel(s.handV, 0), zH = ziel(s.handH, 0);
    var aV = glied(sV, zV, ARM, 1), aH = glied(sH, zH, ARM, f ? -1 : 1);
    var bV = glied(hV, s.fussV, BEIN, -1), bH = glied(hH, s.fussH, BEIN, f ? 1 : -1);
    function lage(g, w) { return [g[0], g[1], w]; }
    return {
      fehler: Math.max(abstand(aV.ende, zV), abstand(aH.ende, zH), abstand(bV.ende, s.fussV), abstand(bH.ende, s.fussH)),
      teile: { oaH: lage(aH.a, aH.w1), uaH: lage(aH.gelenk, aH.w2), osH: lage(bH.a, bH.w1), usH: lage(bH.gelenk, bH.w2), fuH: lage(bH.ende, s.sohleH),
        rumpf: lage(h, s.rumpf), osV: lage(bV.a, bV.w1), usV: lage(bV.gelenk, bV.w2), fuV: lage(bV.ende, s.sohleV),
        kopf: lage(kopf, s.rumpf + 90 + s.kopf), oaV: lage(aV.a, aV.w1), uaV: lage(aV.gelenk, aV.w2) }
    };
  }

  // ------------------------------------------------------------------
  //  Aussehen
  // ------------------------------------------------------------------
  function strich(x1, x2, breite, farbe) { return '<path d="M' + x1 + ' 0H' + x2 + '" stroke="' + farbe + '" stroke-width="' + breite + '" stroke-linecap="round"/>'; }

  function aussehen(teil, u) {
    var hinten = /H$/.test(teil), haut = hinten ? '#dd9a72' : '#ffc7a0', stoff = 'var(--figur,#d81e4e)', hose = hinten ? '#1b1a45' : '#2f2d6b';
    var socke = hinten ? '#d5d3e6' : '#fff', schuh = hinten ? '#d99a00' : '#ffc928';
    switch (teil.slice(0, 2)) {
      case 'oa': return strich(0, 21, 8.5, haut) + strich(0, 6, 11, stoff) + (hinten ? strich(0, 6, 11, 'rgba(0,0,0,.25)') : '');
      case 'ua': return strich(0, 20, 7.5, haut) + '<path d="M14-3.8V3.8" stroke="' + socke + '" stroke-width="4"/><circle cx="21" r="5" fill="' + haut + '"/>';
      case 'os': return strich(0, 23, 11, haut) + strich(0, 12, 14, hose);
      case 'us': if (u.badekappe) return strich(0, 22, 8.5, haut);
        return strich(0, 22, 8.5, haut) + '<path d="M11 0H21" stroke="' + socke + '" stroke-width="9.5"/><path d="M14-4.7V4.7" stroke="' + stoff + '" stroke-width="2.5"/>';
      case 'fu': if (u.badekappe) return '<path d="M-3-4H4Q14 0 13 4H-3Z" fill="' + haut + '"/>';
        return u.frontal ? '<path d="M-7 5V1a7 7 0 0 1 14 0V5Z" fill="' + schuh + '"/><path d="M-7 5H7" stroke="#1d1a3d" stroke-width="3" stroke-linecap="round"/>'
        : '<path d="M-6 5V-3Q0-7 5-3Q14-2 14 5Z" fill="' + schuh + '"/><path d="M-6 5H14" stroke="#1d1a3d" stroke-width="3" stroke-linecap="round"/>';
      case 'ru': return (u.frontal ? '<rect x="-7" y="-13" width="48" height="26" rx="11" fill="' + stoff + '"/><path d="M-1-13V13" stroke="' + hose + '" stroke-width="12" stroke-linecap="round"/>'
        : '<rect x="-6" y="-10.5" width="51" height="21" rx="10" fill="' + stoff + '"/><path d="M-1-4V4" stroke="' + hose + '" stroke-width="13" stroke-linecap="round"/>') +
        '<circle cx="24" cy="0" r="6.5" fill="#fff"/><path d="M27 0H21" stroke="#1d1a3d" stroke-width="2.6" stroke-linecap="round"/>';
      default: return kopfBild(u);
    }
  }

  function kopfBild(u) {
    var stoff = 'var(--figur,#d81e4e)', auge = function (x, y, r, dx) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fff" stroke="#1d1a3d" stroke-width="1.2"/><circle cx="' + (x + dx) + '" cy="' + (y + 0.5) + '" r="' + r * 0.48 + '" fill="#1d1a3d"/>'; };
    var haare = '<path d="M-6-11L-10-20L-2-14L0-23L4-14L10-19L8-10Z" fill="#1d1a3d"/>';
    var schaedel = '<circle r="14" fill="#ffc7a0"/>';
    if (u.frontal) {
      return haare + schaedel + '<path d="M-13.4-5.5Q0-10 13.4-5.5" fill="none" stroke="' + stoff + '" stroke-width="5"/>' + auge(-5, 0, 4.4, 0.6) + auge(5, 0, 4.4, -0.6) +
        '<circle cy="4" r="3" fill="#f2874f"/><path d="M-6 8Q0 13 6 8Z" fill="#1d1a3d"/><path d="M-1.5 9h3v2.5h-3z" fill="#fff"/>';
    }
    var gesicht = '<circle cx="14" cy="3.5" r="3.6" fill="#f2874f"/><path d="M3 8Q8 12 12 7.5Z" fill="#1d1a3d"/><path d="M7.5 8.7h2.6v2.4h-2.6z" fill="#fff"/>';
    if (u.badekappe) {
      return schaedel + '<path d="M-13.6-1A14 14 0 0 1 12-7.5Z" fill="' + stoff + '" stroke="' + stoff + '" stroke-width="2"/><path d="M-13-1L4-1" stroke="#1d1a3d" stroke-width="2"/><rect x="2" y="-6" width="12" height="8.5" rx="4" fill="#bfe9ff" stroke="#1d1a3d" stroke-width="2"/><circle cx="9" cy="-1.5" r="1.9" fill="#1d1a3d"/>' + gesicht;
    }
    return haare + '<path d="M-12-5L-23-9L-20-3L-24 1L-12-2Z" fill="' + stoff + '"/>' + schaedel + '<path d="M-13.2-4.5Q0-9 13-5.5" fill="none" stroke="' + stoff + '" stroke-width="5"/>' +
      auge(3.5, 0, 4, 1.2) + auge(10, 0, 3.6, 1.2) + gesicht;
  }

  var REIHENFOLGE = ['oaH', 'uaH', 'osH', 'usH', 'fuH', 'rumpf', 'osV', 'usV', 'fuV', 'kopf', 'oaV', 'uaV'];

  /** Alle beweglichen Teile einer Übung zum Zeitpunkt p. */
  function lagen(u, p) {
    var l = koerper(u, p).teile;
    (u.teile || []).forEach(function (t) { if (t.lage) l[t.name] = t.lage(p); });
    return l;
  }

  function hole(name) { return liste[name] || liste.standard; }

  /** SVG einer Übung. p = fester Zeitpunkt für Standbilder, sonst Animation. */
  function svg(name, p) {
    if (!liste[name]) name = 'standard';
    var u = hole(name), l = lagen(u, p == null ? u.haupt : p);
    function teil(n, inhalt) {
      var q = l[n];
      return '<g class="t-' + n + '"' + (q ? ' style="transform:' + css(q) + '"' : '') + '>' + inhalt + '</g>';
    }
    function extra(davor) { return (u.teile || []).filter(function (t) { return !!t.davor === davor; }).map(function (t) { return teil(t.name, t.svg); }).join(''); }
    return '<svg viewBox="0 0 200 160" class="figur' + (p == null ? ' f-' + name : '') + '" aria-hidden="true" focusable="false">' +
      (u.ohneBoden ? '' : '<rect x="0" y="' + G + '" width="200" height="14" fill="#1d1a3d" opacity=".13"/>') +
      '<g' + (u.rahmen ? ' transform="' + u.rahmen + '"' : '') + ' fill="none">' + (u.kulisse || '') + extra(false) +
      REIHENFOLGE.map(function (n) { return teil(n, aussehen(n, u)); }).join('') + extra(true) + '</g></svg>';
  }

  function rund(x) { return Math.round(x * 100) / 100; }
  function css(q) { return 'translate(' + rund(q[0]) + 'px,' + rund(q[1]) + 'px) rotate(' + rund(q[2]) + 'deg)'; }

  /** Erzeugt die CSS-Animationen einer Übung. */
  function stil(name) {
    var u = hole(name), n = u.dauer > 8 ? 90 : u.dauer > 3 ? 60 : 36, spuren = {}, vorher = {};
    for (var i = 0; i <= n; i++) {
      var l = lagen(u, i / n);
      Object.keys(l).forEach(function (t) {
        var q = l[t].slice(), v = vorher[t];
        // Winkel fortlaufend halten, sonst dreht sich ein Teil beim Sprung von 359 auf 0 Grad zurück
        if (v != null) { while (q[2] - v > 180) q[2] -= 360; while (q[2] - v < -180) q[2] += 360; }
        vorher[t] = q[2];
        (spuren[t] = spuren[t] || []).push(css(q));
      });
    }
    return Object.keys(spuren).map(function (t) {
      var s = spuren[t], id = 'k-' + name + '-' + t;
      var bilder = s.map(function (x, i) {
        if (i && i < n && s[i - 1] === x && s[i + 1] === x) return '';
        return rund(i / n * 100) + '%{transform:' + x + '}';
      }).join('');
      return '@keyframes ' + id + '{' + bilder + '}.f-' + name + ' .t-' + t + '{animation:' + id + ' ' + u.dauer + 's linear infinite paused}';
    }).join('\n');
  }

  // ------------------------------------------------------------------
  //  Anzeige im Browser
  // ------------------------------------------------------------------
  var geladen = {}, beobachter = null;

  function wenigBewegung() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }

  /** Bewegungsablauf erst berechnen, wenn die Übung zum ersten Mal zu sehen ist. */
  function ladeStil(name) {
    if (geladen[name]) return;
    geladen[name] = true;
    var s = document.createElement('style');
    s.textContent = stil(name);
    document.head.appendChild(s);
  }

  /** Zeigt die Übung im Element ziel. Läuft nur, solange sie sichtbar ist. */
  function zeige(ziel, name, gross) {
    if (!liste[name]) name = 'standard';
    if (wenigBewegung()) {
      var u = liste[name];
      ziel.innerHTML = gross ? '<div class="standbilder">' + u.bilder.map(function (p, i) {
        return '<div>' + svg(name, p) + (u.bilder.length > 1 ? '<b>' + (i + 1) + '</b>' : '') + '</div>';
      }).join('') + '</div>' : svg(name, u.haupt);
      return;
    }
    ziel.innerHTML = svg(name);
    var bild = ziel.firstChild;
    bild.setAttribute('data-uebung', name);
    if (!window.IntersectionObserver) { ladeStil(name); bild.classList.add('laeuft'); return; }
    if (!beobachter) {
      beobachter = new IntersectionObserver(function (e) {
        e.forEach(function (x) {
          if (x.isIntersecting) ladeStil(x.target.getAttribute('data-uebung'));
          x.target.classList.toggle('laeuft', x.isIntersecting);
          if (!x.target.isConnected) beobachter.unobserve(x.target);
        });
      });
    }
    beobachter.observe(bild);
  }

  /** Für die Tests: größte Abweichung von Händen und Füßen und Sprung zwischen Ende und Anfang. */
  function pruefe(name) {
    var u = liste[name], a = 0;
    for (var i = 0, bei = 0; i <= 200; i++) { var f = koerper(u, i / 200).fehler; if (f > a) { a = f; bei = i / 200; } }
    var s = 0, x = koerper(u, 0).teile, y = koerper(u, 1).teile;
    Object.keys(x).forEach(function (t) { s = Math.max(s, abstand(x[t], y[t])); });
    return { abweichung: a, sprung: s, bei: bei };
  }

  return { liste: liste, svg: svg, stil: stil, zeige: zeige, pruefe: pruefe, wenigBewegung: wenigBewegung };
})();
