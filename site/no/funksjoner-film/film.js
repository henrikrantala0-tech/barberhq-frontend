/* funksjoner.html: «Følg én time». Én blå time (#timen) er med hele veien og skifter form:
   knappen på bookingsiden → varselet → plassen i kalenderen → stolpen → storyen → SMS-en → raden → kunden → stempelet → «Kom i gang gratis».

   Lerretet (.lerret) er position:sticky, og ALT regnes ut fra scrollposisjonen: t = scroll / U. Ingen tilstand huskes, så reload midt i
   en scene, scroll tilbake og ankerlenker blir riktige av seg selv. Ingen biblioteker.
     K(element, { egenskap: [[t, verdi, kurve], …] })   egenskapene: x y z rx ry rz s sx sy (transform), o (opacity), w h r (px), ty (%), fn
   Redusert bevegelse, uten JS og svært lave skjermer: scenene er vanlige seksjoner under hverandre (film.css). */
(function () {
  'use strict';
  var rot = document.documentElement, film = document.getElementById('film'), lerret = document.getElementById('lerret');
  if (!film || !lerret) return;
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var redusert = matchMedia('(prefers-reduced-motion: reduce)');
  var NAV = 69, SLUTT = 6.1, ANKER = 4.16;

  /* ---------- Innholdet i kalenderen, stolpene og stempelkortet (vises også uten film) ---------- */
  var F = { b: '#4d8bff', g: '#3ecf7e', y: '#f5d93a', o: '#e0844a' };
  var DAG = [[600, 645, 'Adrian', 'Skinfade + Skjegg', 'y'], [645, 675, 'Kristian', 'Saksklipp', 'g'], [675, 705, 'William', 'Skinfade', 'b'], [735, 765, 'Aksel', 'BarneKlipp', 'o'],
    [765, 795, 'Jakob', 'Saksklipp', 'g'], [795, 840, 'Theodor', 'Skinfade + Skjegg', 'y'], [840, 870, 'Noah', 'Saksklipp', 'g'], [870, 900, 'Isak', 'BarneKlipp', 'o'],
    [900, 930, 'Jonas', 'Skinfade', 'b'], [930, 975, 'Magnus', 'Skinfade + Skjegg', 'y'], [975, 1005, 'Elias', 'Saksklipp', 'g'], [1005, 1035, 'Oskar', 'Skinfade', 'b']];
  var JONAS = 8, PPM = 1.17, KTOPP = 92, KH = KTOPP + (1035 - 600) * PPM;
  // [ukedag, kunder, kroner]: 14 dager til og med fredag 29. januar. Fredagen er dagen i kalenderen over (12 timer, 4 746 kr).
  var DAGER = [['lør', 8, 3148], ['søn', 0, 0], ['man', 5, 1699], ['tir', 7, 2648], ['ons', 4, 1399], ['tor', 10, 3897], ['fre', 11, 4397], ['lør', 7, 2798], ['søn', 0, 0], ['man', 4, 1549],
    ['tir', 8, 2998], ['ons', 6, 2298], ['tor', 9, 3547], ['fre', 12, 4746]];
  var KUNDER = DAGER.reduce(function (a, d) { return a + d[1]; }, 0), KR = DAGER.reduce(function (a, d) { return a + d[2]; }, 0), MAKS = 4746;
  var kl = function (m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2); };
  var tusen = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0'); };
  var blkHtml = function (b) { return '<b>' + b[2] + '</b><time>' + kl(b[0]) + '–' + kl(b[1]) + '</time><span>' + b[3] + '</span>'; };
  var HAKE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.5"/></svg>';
  var kal = $('#kal'), stempler = $('#stempler');
  (function bygg() {
    var h = '<div class="kal-topp"><span class="kal-dato">Fredag 29. jan</span><div class="kal-dager">' + ['MAN 25', 'TIR 26', 'ONS 27', 'TOR 28', 'FRE 29', 'LØR 30', 'SØN 31'].map(function (d) {
      var p = d.split(' '); return '<span' + (p[1] === '29' ? ' class="paa"' : '') + '>' + p[0] + '<b>' + p[1] + '</b></span>'; }).join('') + '</div></div>';
    for (var m = 600; m <= 1020; m += 60) h += '<span class="kal-kl" style="top:' + (KTOPP + (m - 600) * PPM) + 'px">' + kl(m) + '</span><span class="kal-linje" style="top:' + (KTOPP + (m - 600) * PPM) + 'px"></span>';
    DAG.forEach(function (b, i) { h += '<div class="blk" data-i="' + i + '" style="--b:' + F[b[4]] + ';top:' + (KTOPP + (b[0] - 600) * PPM) + 'px;height:' + ((b[1] - b[0]) * PPM - 2) + 'px">' + blkHtml(b) + '</div>'; });
    kal.innerHTML = h; kal.style.height = KH + 'px';
    $('#stolper').innerHTML = DAGER.map(function (d) { return '<i style="height:' + Math.max(1.5, d[2] / MAKS * 100) + '%"></i>'; }).join('');
    for (var s = '', i = 0; i < 10; i++) s += '<div class="stp' + (i === 9 ? ' siste' : '') + '"><i>' + HAKE + '</i></div>';
    stempler.innerHTML = s; $('#tKunder').textContent = KUNDER; $('#tKr').textContent = tusen(KR);
  })();

  /* ---------- Motoren ---------- */
  var E = { lin: function (p) { return p; }, io: function (p) { return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }, s: function (p) { return p * p * (3 - 2 * p); },
    ut: function (p) { return 1 - Math.pow(1 - p, 3); }, inn: function (p) { return p * p * p; }, sprett: function (p) { var c = 1.5; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); } };
  var spor = [];
  function verdi(k, t) {
    if (t <= k[0][0]) return k[0][1]; var n = k.length - 1; if (t >= k[n][0]) return k[n][1];
    for (var i = 1; i <= n; i++) if (t < k[i][0]) { var a = k[i - 1], b = k[i], p = (t - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * (E[b[2]] || E.s)(p); }
    return k[n][1];
  }
  var TR = ['x', 'y', 'z', 'rx', 'ry', 'rz', 's', 'sx', 'sy', 'ty'];
  function K(el, p, valg) {
    if (!el) return; var a = Infinity, b = -Infinity, tr = [];
    for (var n in p) { if (n === 'fn') continue; a = Math.min(a, p[n][0][0]); b = Math.max(b, p[n][p[n].length - 1][0]); if (TR.indexOf(n) >= 0) tr.push(n); }
    spor.push({ el: el, p: p, a: a, b: b, tr: tr, skjul: !(valg && valg.synlig), sist: {}, forrige: null });
  }
  var HVIL = 'translate3d(0px,0px,0px)';
  function f2(v) { return Math.round(v * 100) / 100; }
  function skriv(q, t) {
    var side = t <= q.a ? -1 : t >= q.b ? 1 : 0; if (side && q.forrige === side) return; q.forrige = side;
    var p = q.p, st = q.el.style, l = q.sist, v = {};
    for (var n in p) if (n !== 'fn') v[n] = verdi(p[n], t);
    if (p.o) { var o = f2(v.o); if (l.o !== o) { l.o = o; st.opacity = o; if (q.skjul) st.visibility = o <= 0 ? 'hidden' : 'visible'; } if (o <= 0 && q.skjul) { q.forrige = side || null; if (!side) return; } }
    if (q.tr.length) {
      var s = '';
      if ('ty' in v) s = 'translate3d(0,' + f2(v.ty) + '%,0)'; else s = 'translate3d(' + f2(v.x || 0) + 'px,' + f2(v.y || 0) + 'px,' + f2(v.z || 0) + 'px)';
      if (v.rx) s += ' rotateX(' + f2(v.rx) + 'deg)'; if (v.ry) s += ' rotateY(' + f2(v.ry) + 'deg)'; if (v.rz) s += ' rotateZ(' + f2(v.rz) + 'deg)';
      if ('s' in v && v.s !== 1) s += ' scale(' + Math.round(v.s * 1e4) / 1e4 + ')'; if ('sx' in v || 'sy' in v) s += ' scale(' + Math.round((v.sx == null ? 1 : v.sx) * 1e4) / 1e4 + ',' + Math.round((v.sy == null ? 1 : v.sy) * 1e4) / 1e4 + ')';
      if (s === HVIL || s === 'translate3d(0,0%,0)') s = 'none';   // i ro: ingen egen flate, så teksten tegnes skarpt (will-change låste den til en halv piksel)
      if (l.t !== s) { l.t = s; st.transform = s; }
    }
    if ('w' in v) { var w = f2(v.w) + 'px', h = f2(v.h) + 'px'; if (l.w !== w) { l.w = w; st.width = w; } if (l.h !== h) { l.h = h; st.height = h; } }
    if ('r' in v) { var r = f2(v.r) + 'px'; if (l.r !== r) { l.r = r; st.borderRadius = r; } }
    if (p.fn) p.fn(v, t, st);
  }
  function tekst(navn, inn, ut) {
    var sc = $('[data-sc="' + navn + '"]'), tx = $('.tx', sc);
    $$('.l>span', tx).forEach(function (s, i) { var a = inn + i * .028, k = [];
      if (inn > 0) k.push([a, 140], [a + .11, 0, 'ut']); else k.push([0, 0]);
      if (ut) k.push([ut + i * .014, 0], [ut + .075 + i * .014, -140, 'inn']); K(s, { ty: k }, { synlig: 1 }); });
    $$('p', tx).forEach(function (p) { var o = [], y = [];
      if (inn > 0) { o.push([inn + .06, 0], [inn + .15, 1]); y.push([inn + .06, 18], [inn + .15, 0, 'ut']); } else { o.push([0, 1]); y.push([0, 0]); }
      if (ut) { o.push([ut, 1], [ut + .06, 0]); y.push([ut, 0], [ut + .07, -14, 'inn']); } K(p, { o: o, y: y }, { synlig: 1 }); });
    K(tx, { v: [[inn ? inn - .02 : -2, 0], [inn ? inn + .08 : -1, 1], [ut || 99, 1], [(ut || 99) + .09, 0]], fn: function (v, t, st) { st.setProperty('--skygge', f2(v.v)); } });
  }

  /* ---------- Stolpene (canvas): sylindere på et mørkt gulv, sett av et kamera som går rundt dem ---------- */
  var cv = $('#graf'), cx = cv.getContext('2d'), G = null;
  var STOPP = [[0, 12, 22, 48], [.16, 42, 74, 156], [.42, 77, 139, 255], [.66, 63, 176, 255], [.9, 62, 207, 126], [1, 178, 243, 205]];
  function kamera(t) { var k = G.kam, o = {}; for (var n in k) o[n] = verdi(k[n], t); return o; }
  function proj(k, x, y, z) {
    var vx = x - k.tx, ca = Math.cos(k.yaw), sa = Math.sin(k.yaw), cp = Math.cos(k.pit), sp = Math.sin(k.pit), x1 = vx * ca + z * sa, z1 = -vx * sa + z * ca, d = k.d + z1 * cp - y * sp, f = G.f / Math.max(.5, d);
    return { x: k.ox + x1 * f, y: k.oy - (y * cp + z1 * sp) * f, f: f, d: d };
  }
  function tak(t) { var k = kamera(t); return Math.min(G.hm, G.plass / Math.max(proj(k, 0, 0, 0).f, proj(k, 13, 0, 0).f) / Math.cos(k.pit)); }
  function hoyde(i, t) { if (i === 13) return Math.min(tak(t), verdi(G.hIdag, t)); var a = 2.41 + (12 - i) * .020; return DAGER[i][2] / MAKS * tak(t) * verdi([[a, 0], [a + .16, 1, 'ut']], t); }
  function boksen(i, t) { var k = kamera(t), h = i === 14 ? G.hm * .1 : hoyde(i, t), b = proj(k, i, 0, 0), a = proj(k, i, h, 0), w = 2 * R * b.f; return { x: b.x - w / 2, y: a.y, w: w, h: b.y - a.y }; }
  var R = .36;
  function tegnGraf(t) {
    var paa = t > 2.33 && t < 3.16; if (!paa) { if (G.synlig !== false) { cv.style.visibility = 'hidden'; G.synlig = false; } return; }
    if (G.synlig !== true) { cv.style.visibility = 'visible'; G.synlig = true; }
    var alfa = verdi([[2.34, 0], [2.375, 1], [2.98, 1], [3.08, 0]], t), form = verdi([[2.40, 0], [2.52, 1]], t), k = kamera(t), hmt = tak(t), i, c = cx;
    c.setTransform(G.dpr, 0, 0, G.dpr, 0, 0); c.clearRect(0, 0, G.w, G.h); c.globalAlpha = alfa;
    var rekke = []; for (i = 0; i < 14; i++) rekke.push({ i: i, p: proj(k, i, 0, 0) }); rekke.sort(function (a, b) { return b.p.d - a.p.d; });
    // Lyset på gulvet
    var g0 = proj(k, 7, 0, 0), gr = c.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, 'rgba(77,139,255,.20)'); gr.addColorStop(1, 'rgba(77,139,255,0)');
    c.save(); c.globalAlpha = alfa * form; c.translate(g0.x, g0.y); c.scale(Math.min(G.w * .8, 9 * g0.f), Math.min(G.h * .12, 60 + 200 * k.pit)); c.fillStyle = gr; c.fillRect(-1, -1, 2, 2); c.restore();
    rekke.forEach(function (o) {
      var j = o.i, p = o.p, h = hoyde(j, t), w = R * p.f, el = w * Math.sin(Math.max(0, k.pit)) * form; if (p.x + w < -40 || p.x - w > G.w + 40 || p.d < 1) return;
      if (h < .05) { if (DAGER[j][2] === 0 && t > 2.5) { c.globalAlpha = alfa * verdi([[2.5, 0], [2.6, 1]], t); c.fillStyle = '#26282d'; c.beginPath(); c.ellipse(p.x, p.y, w, Math.max(1.5, el), 0, 0, 7); c.fill(); c.globalAlpha = alfa; } return; }
      var q = proj(k, j, h, 0), topp = proj(k, j, hmt, 0), hel = p.y - topp.y, bh = p.y - q.y, r0 = 4 * (1 - form);
      var lg = c.createLinearGradient(0, p.y, 0, p.y - hel); STOPP.forEach(function (s) { lg.addColorStop(s[0], 'rgb(' + s[1] + ',' + s[2] + ',' + s[3] + ')'); });
      var sk = c.createLinearGradient(p.x - w, 0, p.x + w, 0); sk.addColorStop(0, 'rgba(0,4,20,' + .55 * form + ')'); sk.addColorStop(.36, 'rgba(255,255,255,' + .16 * form + ')'); sk.addColorStop(.62, 'rgba(0,4,20,' + .05 * form + ')'); sk.addColorStop(1, 'rgba(0,4,20,' + .62 * form + ')');
      // Speiling i gulvet
      if (form > .05) { var sh = Math.min(bh * .55, 130), sg = c.createLinearGradient(0, p.y, 0, p.y + sh); sg.addColorStop(0, 'rgba(66,116,220,' + .30 * form + ')'); sg.addColorStop(1, 'rgba(40,70,150,0)'); c.fillStyle = sg; c.fillRect(p.x - w, p.y, 2 * w, sh); }
      var kropp = function () { c.beginPath(); if (el < .6) { if (c.roundRect) c.roundRect(p.x - w, q.y, 2 * w, bh, [r0 + 2, r0 + 2, 0, 0]); else c.rect(p.x - w, q.y, 2 * w, bh); return; }
        c.moveTo(p.x - w, q.y); c.lineTo(p.x - w, p.y); c.ellipse(p.x, p.y, w, el, 0, Math.PI, 0, true); c.lineTo(p.x + w, q.y); c.ellipse(p.x, q.y, w, el, 0, 0, Math.PI, true); c.closePath(); };
      kropp(); c.fillStyle = lg; c.fill(); if (form > .02) { c.fillStyle = sk; c.fill(); }
      if (el >= .6) { var n = h / hmt, a = STOPP[0], b = STOPP[5]; for (var s = 1; s < 6; s++) if (n <= STOPP[s][0]) { a = STOPP[s - 1]; b = STOPP[s]; break; } var m = Math.min(1, (n - a[0]) / (b[0] - a[0] || 1));
        c.beginPath(); c.ellipse(p.x, q.y, w, el, 0, 0, 7); c.fillStyle = 'rgb(' + [1, 2, 3].map(function (x) { return Math.min(255, Math.round((a[x] + (b[x] - a[x]) * m) * 1.02 + 46)); }).join(',') + ')'; c.fill(); }
    });
    var la = verdi([[2.64, 0], [2.74, 1]], t);
    if (la > 0) { c.globalAlpha = alfa * la; c.textAlign = 'center'; c.textBaseline = 'top'; c.font = '600 ' + G.fs + 'px Inter,system-ui,sans-serif';
      for (i = 0; i < 15; i++) { var l = proj(k, i, 0, -.6), d = i === 14 ? 'lør' : DAGER[i][0]; c.fillStyle = i === 13 ? '#fff' : '#85858b'; c.fillText(G.bred ? d.toUpperCase() : d.charAt(0).toUpperCase(), l.x, l.y + 9); }
      var b = boksen(14, t); c.globalAlpha = alfa * la * verdi([[2.94, 1], [2.97, 0]], t); c.strokeStyle = '#4d8bff'; c.lineWidth = 1.5; c.setLineDash([4, 3]); c.strokeRect(b.x, b.y, b.w, b.h); c.setLineDash([]); }
    c.globalAlpha = 1;
  }

  /* ---------- Oppsettet: alle mål i piksler for denne skjermen ---------- */
  var U = 600, W = 0, H = 0, tall, timen = $('#timen'), flater = {};
  function rel(el) { var x = 0, y = 0, e = el; while (e && e !== lerret) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight }; }
  function flate(n, html, css) { var d = document.createElement('div'); d.className = 'fl fl-' + n; d.innerHTML = html || ''; if (css) d.style.cssText = css; timen.appendChild(d); flater[n] = d; return d; }
  function plass(sc, k) { var e = $('[data-sc="' + sc + '"]'); ['topp', 'bunn', 'midt', 'hoyre'].forEach(function (c) { e.classList.remove(c); }); k.split(' ').forEach(function (c) { e.classList.add(c); }); return e; }

  function oppsett() {
    W = lerret.clientWidth; H = $('[data-sc="hero"]').clientHeight; var B = W >= 900, lav = H < 640, brett = !B && W >= 600, m = parseFloat(getComputedStyle(rot).getPropertyValue('--m')) || 22;
    m = $('[data-sc="hero"] .tx').offsetLeft; var sp = (W - 2 * m - 64) / 2, vm = m + sp / 2, hm0 = W - m - sp / 2; U = B ? Math.max(640, Math.min(900, H * .92)) : Math.max(540, Math.min(620, H * .75));
    rot.style.setProperty('--spor', Math.round(SLUTT * U) + 'px'); rot.style.setProperty('--anker', Math.round(ANKER * U) + 'px');
    spor = []; $$('[style]', lerret).forEach(function (e) { ['transform', 'opacity', 'visibility', 'clipPath', 'borderRadius'].forEach(function (p) { e.style[p] = ''; }); });
    timen.innerHTML = ''; flater = {};
    var P = B ? { hero: 'midt', side: 'midt', varsel: 'midt hoyre', kal: 'midt', tall: 'bunn', story: 'midt hoyre', sms: 'bunn', reb: 'bunn', vinn: 'midt hoyre', verv: 'midt', lojal: 'midt', plan: 'topp' }
      : { hero: 'topp', side: 'topp', varsel: 'bunn', kal: 'bunn', tall: 'bunn', story: 'topp', sms: 'bunn', reb: 'bunn', vinn: 'topp', verv: 'bunn', lojal: 'bunn', plan: 'topp' };
    var l0 = lerret.getBoundingClientRect().top; for (var n in P) { var tx = $('.tx', plass(n, P[n])), y0 = tx.getBoundingClientRect().top - l0; tx.style.transform = 'translateY(' + f2(Math.round(y0) - y0) + 'px)'; }   // hele piksler, ellers blir teksten uskarp
    var under = function (n) { var t = $('[data-sc="' + n + '"] .tx'); return t.offsetTop + t.offsetHeight; }, over = function (n) { return $('[data-sc="' + n + '"] .tx').offsetTop; };

    tekst('hero', 0, .17); tekst('side', .25, B ? 1.01 : .88); tekst('varsel', B ? 1.15 : 1.03, 1.45); tekst('kal', 1.57, 2.13); tekst('tall', 2.23, 2.97); tekst('story', B ? 3.09 : 3.03, 3.39);
    tekst('sms', B ? 3.53 : 3.50, 3.80); tekst('reb', 3.90, 4.29); tekst('vinn', 4.36, B ? 4.66 : 4.70); tekst('verv', 4.79, 5.20); tekst('lojal', 5.28, 5.70); tekst('plan', 5.77, 0);

    /* 0–1,1: bookingsiden. Tre utseender i vifte → én side → fargen tørker over → kameraet går ned til knappen. */
    var pw = B ? Math.min(380, H * .47, W * .28) : Math.min(W * .84, H * .46), ph = pw * 826 / 390, sx = B ? hm0 + 24 : W / 2;
    var ark = [$('.ark1'), $('.ark2'), $('.ark3')]; ark.forEach(function (a) { a.style.width = pw + 'px'; });
    var hy = B ? H * .60 : under('hero') + ph * .47, sy = B ? H * .56 + ph * .06 : under('side') + 20 + ph / 2, by = (B ? H * .5 : H * .56) - (785 / 826 - .5) * ph;
    var V = B ? [[0, 0, 0], [-pw * .64, -34, -260], [pw * .72, 44, -300]] : [[0, 0, 0], [-W * .47, 50, -190], [W * .50, 74, -230]];
    var hs = [{ rx: B ? 8 : 30, ry: B ? -22 : 0, rz: B ? 3 : -9 }, { rx: B ? 8 : 30, ry: B ? -22 : 0, rz: B ? 3 : -9 }, { rx: B ? 8 : 30, ry: B ? -22 : 0, rz: B ? 3 : -9 }];
    ark.forEach(function (a, i) { var v = V[i], h = hs[i];
      K(a, { x: [[0, sx + v[0] - pw / 2], [.42, sx - pw / 2, 'io'], [1.10, sx - pw / 2]], y: [[0, hy + v[1] - ph / 2], [.42, sy - ph / 2, 'io'], [.88, sy - ph / 2 - 14, 'lin'], [1.09, by - ph / 2, 'io'], [1.28, by - ph / 2 - 40]],
        z: [[0, v[2]], [.42, 0, 'io'], [1.10, 0], [1.28, -260]], rx: [[0, h.rx], [.44, 0, 'io']], ry: [[0, h.ry], [.44, 0, 'io']], rz: [[0, h.rz], [.44, 0, 'io']],
        o: i === 2 ? [[1.09, 1], [1.165, 0]] : [[i ? .92 : .68, 1], [i ? .921 : .681, 0]],
        v: i === 2 ? [[0, 0], [.01, 0]] : [[i ? .74 : .48, 0], [i ? .92 : .68, 1, 's']],
        fn: i === 2 ? null : function (v, t, st) { var y = -22 + v.v * 144; st.clipPath = v.v <= 0 ? '' : 'polygon(-6% ' + f2(y + 11) + '%,106% ' + f2(y - 11) + '%,106% 106%,-6% 106%)'; } }); });

    /* Den blå timen. Hver form er et rektangel [x, y, bredde, høyde, radius] og en flate med eget innhold. */
    var kn = { x: sx - pw / 2 + 16 / 390 * pw, y: by - ph / 2 + 759 / 826 * ph, w: 358 / 390 * pw, h: 52 / 826 * ph, r: 12 * pw / 390 };
    var vw = B ? Math.min(460, sp) : Math.min(W - 2 * m, brett ? 440 : 360), vh = B ? 96 : 76, va = { x: B ? vm - vw / 2 : (W - vw) / 2, y: B ? H * .55 - vh / 2 : H * .41, w: vw, h: vh, r: B ? 26 : 22 };
    var ur = $('.ur'); var urx = B ? vm - ur.offsetWidth / 2 : (W - ur.offsetWidth) / 2; K(ur, { x: [[1.1, urx], [1.11, urx]], y: [[1.16, va.y - ur.offsetHeight + 34], [1.29, va.y - ur.offsetHeight - (B ? 34 : 26), 'ut'], [1.44, va.y - ur.offsetHeight - (B ? 34 : 26)], [1.56, va.y - ur.offsetHeight - 90, 'inn']], o: [[1.165, 0], [1.26, 1], [1.45, 1], [1.53, 0]] });
    // Kalenderen: kameraet tett på 15:00 → hele dagen på skrå → rett opp og klemt sammen til én stolpe
    var KW = B ? Math.min(440, sp * .92) : Math.min(350, W - 26); kal.style.width = KW + 'px'; var ks = B ? Math.min(1.45, sp / (KW - 44)) : (W - 28) / (KW - 44), kcx = B ? hm0 : W / 2, klx = B ? kcx : 14 - (44 - KW / 2) * ks;
    var j = DAG[JONAS], jy = KTOPP + (j[0] - 600) * PPM, jh = (j[1] - j[0]) * PPM - 2, jm = B ? H * .5 : H * .40;
    var k0 = { x: klx, y: jm - (jy + jh / 2 - KH / 2) * ks }, blk = { x: klx + (44 - KW / 2) * ks, y: jm - jh / 2 * ks, w: (KW - 44) * ks, h: jh * ks, r: 7 * ks };
    var kf = B ? Math.min(1.1, (H - 110) / KH) : Math.min(W / KW * .84, (over('kal') - NAV + (lav ? 46 : 78)) / KH), ky = B ? H * .53 : NAV + (over('kal') - NAV) * (lav ? .57 : .52);

    /* Stolpene */
    var oy = B ? H * .70 : over('tall') - (lav ? 34 : 52), gt = B ? NAV + H * .09 : $('#tall').offsetTop + $('#tall').offsetHeight + 24, bredde = B ? sp + 90 : W - 24, f = 1000, d1 = f * 15.3 / bredde, hm = Math.max(4, (oy - gt) / (f / d1) / 1.02);
    if (B) { oy = H * .80; hm = (oy - H * .16) / (f / d1); }
    var ox1 = B ? W - m - bredde / 2 : W / 2, w0 = B ? 64 : 48, d0 = f * 2 * R / w0, h0px = B ? H * .5 : Math.min(H * .34, oy - gt), dpr = Math.min(2, window.devicePixelRatio || 1);
    G = { f: f, hm: hm, plass: B ? oy - H * .15 : oy - gt, w: W, h: H, dpr: dpr, bred: B, fs: B ? 11.5 : 10.5, hIdag: [[2.40, h0px / (f / d0)], [2.62, hm, 's']],
      kam: { tx: [[2.40, 13], [2.60, 8.6, 's'], [2.82, 7], [3.2, 7]], d: [[2.40, d0], [2.58, d1 * .72, 's'], [2.82, d1 * 1.0, 's'], [3.12, d1 * .9]], yaw: [[2.40, 0], [2.58, .72, 's'], [2.84, 0, 's']], pit: [[2.40, 0], [2.56, .20], [2.86, .07, 's']],
        ox: [[2.40, B ? ox1 : W / 2], [2.8, ox1]], oy: [[2.36, oy], [3, oy]] } };
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var st0 = boksen(13, 2.36), KD = KH - KTOPP;   // stolpen kalenderdagen skal bli til
    K(kal.parentNode === lerret ? kal : $('.kalrom') || kal, {}, {});
    K(kal, { x: [[1.64, k0.x - KW / 2], [1.90, kcx - KW / 2 - (B ? 0 : 6), 's'], [2.14, kcx - KW / 2 - (B ? 0 : 14)], [2.36, st0.x + st0.w / 2 - KW / 2 - 22 * (st0.w / (KW - 44)), 'io']],
      y: [[1.64, k0.y - KH / 2], [1.90, ky - KH / 2, 's'], [2.14, ky - KH / 2 - 14], [2.36, st0.y + st0.h / 2 - KH / 2 - KTOPP / 2 * (st0.h / KD), 'io']],
      rx: [[1.64, 0], [1.90, B ? 16 : 26, 's'], [2.14, B ? 12 : 20], [2.34, 0, 'io']], ry: [[1.64, 0], [1.90, B ? -24 : 0, 's'], [2.14, B ? -18 : 0], [2.34, 0, 'io']], rz: [[1.64, 0], [1.90, B ? 5 : -9, 's'], [2.14, B ? 3 : -6], [2.34, 0, 'io']],
      sx: [[1.64, ks], [1.90, kf, 's'], [2.14, kf * 1.03], [2.36, st0.w / (KW - 44), 'io']], sy: [[1.64, ks], [1.90, kf, 's'], [2.14, kf * 1.03], [2.36, st0.h / KD, 'io']], o: [[1.48, 0], [1.62, 1], [2.372, 1], [2.40, 0]] });
    var rekkefolge = [9, 7, 6, 10, 5, 11, 4, 3, 2, 1, 0];
    $$('.blk', kal).forEach(function (b, i) { var a = 1.66 + rekkefolge.indexOf(i) * .028;
      if (i === JONAS) K(b, { o: [[1.638, 0], [1.64, 1]] }); else K(b, { o: [[a, 0], [a + .05, 1]], z: [[a, 190], [a + .1, 0, 'ut']], y: [[a, i < JONAS ? -46 : 46], [a + .1, 0, 'ut']] });
      $$('b,time,span', b).forEach(function (e) { K(e, { o: [[2.14, 1], [2.24, 0]] }, { synlig: 1 }); }); });
    $$('.kal-topp,.kal-kl,.kal-linje', kal).forEach(function (e) { K(e, { o: [[2.13, 1], [2.22, 0]] }, { synlig: 1 }); });
    K(kalGrad, { o: [[2.20, 0], [2.35, 1]] });

    /* Tallene over stolpene */
    tall = tall || $('#tall'); K(tall, { o: [[2.36, 0], [2.46, 1], [2.95, 1], [3.03, 0]], y: [[2.36, 26], [2.48, 0, 'ut'], [2.95, 0], [3.03, -16]] });
    K($('#tKunder'), { v: [[2.42, 12], [2.80, KUNDER, 's']], fn: function (v, t, st) { var s = String(Math.round(v.v)); if (this.s !== s) { this.s = s; $('#tKunder').textContent = s; } } }, { synlig: 1 });
    K($('#tKr'), { v: [[2.42, 4746], [2.80, KR, 's']], fn: function (v) { var s = tusen(v.v); if (this.s !== s) { this.s = s; $('#tKr').textContent = s; } } }, { synlig: 1 });

    /* Storyen vokser ut av den tomme lørdagen */
    var tom = boksen(14, 2.96), sm = B ? { h: H * .74 } : { h: Math.min((H - under('story') - 34) * (lav ? 1.25 : 1.06), W * .76 * 16 / 9) }; sm.w = sm.h * 9 / 16; sm.x = B ? vm - sm.w / 2 : (W - sm.w) / 2; sm.y = B ? (H + NAV - sm.h) / 2 : under('story') + 26; sm.r = 24;

    /* SMS: et stort tall teller dagene, og prikken går langs linjalen */
    var bw = B ? 440 : Math.min(W - 2 * m, brett ? 380 : 316), b1 = maal('<p>Hei Jonas! Minner om timen din hos Grand Barber i morgen kl 15:00.</p>', bw, B), b2 = maal('<p>Hei Jonas! Klar for ny time hos Grand Barber? <u>trybarberhq.com/grand-barber</u></p>', bw, B);
    var stort = $('#storttall'); stort.firstChild.textContent = '35'; stort.lastChild.textContent = 'dager siden sist'; var stp = B ? Math.min(320, H * .38) : Math.min(W * .60, H * (lav ? .205 : .27)); rot.style.setProperty('--st', stp + 'px'); stort.dataset.s = ''; var sty = B ? NAV + H * .09 : NAV + H * .045, liy = sty + stort.offsetHeight + (B ? 30 : lav ? 16 : 26), lx = m, lw = W - 2 * m;
    var luft = over('reb') - liy, by1 = B ? liy - b2 - 44 : liy + Math.max(lav ? 16 : 26, (luft - b2) * .42), bx = B ? W - m - bw : m, s1 = { x: bx, y: by1, w: bw, h: b1, r: 24 }, s2 = { x: B ? bx : W - m - bw, y: by1, w: bw, h: b2, r: 24 };
    var prikk = function (p) { return { x: lx + lw * p - 8, y: liy - 8, w: 16, h: 16, r: 8 }; };
    K(stort, { x: [[3.46, m], [3.47, m]], y: [[3.48, sty + 40], [3.62, sty, 'ut'], [4.27, sty], [4.36, sty - 40, 'inn']], o: [[3.48, 0], [3.58, 1], [4.27, 1], [4.35, 0]], v: [[3.861, -1], [4.02, 35, 's']],
      fn: function (v) { var d = Math.round(v.v), s = String(Math.abs(d)), l = d < 0 ? 'dag før timen' : d === 0 ? 'timen er i dag' : d === 1 ? 'dag siden sist' : 'dager siden sist'; if (stort.dataset.s !== s + l) { stort.dataset.s = s + l; stort.firstChild.textContent = s; stort.lastChild.textContent = l; } } });
    linjal.style.width = lw + 'px'; K(linjal, { x: [[3.5, lx], [3.51, lx]], y: [[3.5, liy], [3.51, liy]], o: [[3.76, 0], [3.84, 1], [4.24, 1], [4.33, 0]], v: [[3.861, 0], [4.02, 1, 's']], fn: function (v, t, st) { st.setProperty('--p', f2(v.v * 100) + '%'); } });

    /* Lista: SMS-en blir raden til Emil */
    var liste = $('#liste'), lb = B ? sp - 12 : W - 2 * m; liste.style.width = lb + 'px'; var ly = B ? H * .24 : under('vinn') + (lav ? 10 : 26), lix = m;
    K(liste, { x: [[4.3, lix], [4.31, lix]], y: [[4.3, ly], [4.82, ly - 22, 'lin']], o: [[4.34, 0], [4.36, 1], [4.70, 1], [4.77, 0]] }, { synlig: 1 });
    var rader = $$('li', liste), li = rader[1], rad = { x: lix - 12, y: ly + li.offsetTop + 2 - 10, w: lb + 24, h: li.offsetHeight - 4, r: 14 };
    rader.forEach(function (r, i) { var a = 4.36 + i * .032; K(r, { y: [[a, 90 + i * 24], [a + .15, 0, 'ut']], o: i === 1 ? [[4.47, 0], [4.50, 1]] : [[a, 0], [a + .1, 1], [4.60, 1], [4.66, .32]] }, { synlig: 1 }); });

    /* Verving: raden blir kunden, og kunden tar med seg en venn */
    var vb = $('.verv'), vw2 = B ? sp - 20 : Math.min(W - 2 * m, brett ? 560 : 340), nd = B ? 148 : brett ? 140 : 96; rot.style.setProperty('--nd', nd + 'px'); vb.style.width = vw2 + 'px'; var vx = B ? W - m - vw2 : (W - vw2) / 2, vy = B ? H * .5 - 50 : NAV + (over('verv') - NAV) * .56 - 72;
    K(vb, { x: [[4.7, vx], [4.71, vx]], y: [[4.7, vy], [4.71, vy]], o: [[4.80, 0], [4.86, 1], [5.20, 1], [5.27, 0]] });
    K($('.n1 em'), { o: [[4.7, 0], [4.71, 0]] }); K($('.n1 b'), { o: [[4.88, 0], [4.96, 1]] }); K($('.traad span'), { sx: [[4.92, 0], [5.04, 1, 's']] }, { synlig: 1 });
    K($('.n2'), { s: [[5.0, .4], [5.10, 1, 'sprett']], o: [[5.0, 0], [5.05, 1]] }); $$('.node i').forEach(function (e, i) { K(e, { o: [[5.08 + i * .02, 0], [5.14 + i * .02, 1]], y: [[5.08 + i * .02, 12], [5.14 + i * .02, 0, 'ut']] }); });
    var kr = { x: vx, y: vy, w: nd, h: nd, r: nd / 2 }, lenke = $('.lenke'), lk = lenke.offsetWidth;
    K(lenke, { x: [[4.90, 0], [5.06, vw2 - lk, 'io']], y: [[4.90, 24], [4.97, 0, 'ut']], o: [[4.90, 0], [4.96, 1]] });

    /* Lojalitet: ti stempler. Det tiende er timen, og de ni andre flyr til punktene i lista. */
    var sb = B ? sp - 20 : Math.min(W - 2 * m, brett ? 560 : 340); sb = 5 * Math.floor((sb - 48) / 5) + 48; stempler.style.width = sb + 'px'; var hs2 = stempler.offsetHeight, stx = Math.round(B ? W - m - sb : (W - sb) / 2), sty2 = Math.round(B ? H * .5 - hs2 / 2 + 30 : NAV + (over('lojal') - NAV) * .58 - hs2 / 2), kt = $('.korttall');
    K(kt, { x: [[5.2, stx], [5.21, stx]], y: [[5.26, sty2 - kt.offsetHeight - 6], [5.38, sty2 - kt.offsetHeight - 34, 'ut']], o: [[5.26, 0], [5.34, 1], [5.70, 1], [5.76, 0]], v: [[5.36, 0], [5.375, 1], [5.61, 10, 'lin']],
      fn: function (v) { var s = String(Math.floor(v.v + .001)); if (this.s !== s) { this.s = s; $('b', kt).textContent = s; kt.classList.toggle('fullt', s === '10'); } } });
    stempler.style.transform = ''; var st = $$('.stp', stempler), pl = $('.planer'), lav2 = H < 620; if (!B) { var pad = Math.max(3, Math.min(13, (H - 560) / 7 * .5 - 11 + 5)); pl.style.setProperty('--lp', f2(pad) + 'px'); } pl.style.top = (under('plan') + (B ? 34 : lav2 ? 12 : 26)) + 'px';
    var cr = $('.cta-rad'); if (B) { cr.style.left = m + 'px'; cr.style.right = 'auto'; cr.style.width = '360px'; } else if (brett) { cr.style.left = m + 'px'; cr.style.right = 'auto'; cr.style.width = '420px'; } else { cr.style.left = cr.style.right = cr.style.width = ''; }
    cr.style.top = Math.min(H - cr.offsetHeight - (lav2 ? 8 : 22), pl.offsetTop + pl.offsetHeight + (B ? 34 : 30)) + 'px';
    var punkter = $$('.plan-g li').slice(0, 5).concat($$('.plan-v li').slice(0, 4));
    st.forEach(function (s, i) { var ax = stx + s.offsetLeft, ay = sty2 + s.offsetTop, a = 5.24 + i * .011, fyll = 5.38 + i * .024, q = punkter[i], g = q && rel(q), w = s.offsetWidth, fl = 5.70 + i * .008;
      var X = [[a, ax - s.offsetLeft]], Y = [[a, ay - s.offsetTop + 40], [a + .1, ay - s.offsetTop, 'ut']], S = [[a, .5], [a + .1, 1, 'ut']], O = [[a, 0], [a + .06, 1]];
      if (q) { var pr = B ? 8 : 7, py = g.y + parseFloat(getComputedStyle(q, '::before').top) + pr / 2; X.push([fl, X[0][1]], [fl + .22, g.x + pr / 2 - w / 2 - s.offsetLeft, 'io']); Y.push([fl, Y[1][1]], [fl + .22, py - w / 2 - s.offsetTop, 'io']); S.push([fl, 1], [fl + .22, pr / w, 'io']); O.push([fl + .22, 1], [fl + .24, 0]); } else O.push([5.70, 1], [5.74, 0]);
      K(s, { x: X, y: Y, s: S, o: O }); K($('i', s), i === 9 ? { o: [[5, 0], [5.01, 0]] } : { o: [[fyll, 0], [fyll + .03, 1]], s: [[fyll, 1.7], [fyll + .055, 1, 'ut']] });
      K($('svg', s), { o: [[fl, 1], [fl + .08, 0]] }, { synlig: 1 }); });
    var t10 = { x: stx + st[9].offsetLeft, y: sty2 + st[9].offsetTop, w: st[9].offsetWidth, h: st[9].offsetWidth, r: st[9].offsetWidth / 2 };
    $$('.plan').forEach(function (p, c) { K($('h3', p), { o: [[5.82 + c * .03, 0], [5.90 + c * .03, 1]], y: [[5.82 + c * .03, 18], [5.92 + c * .03, 0, 'ut']] }, { synlig: 1 }); K($('.pris', p), { o: [[5.85 + c * .03, 0], [5.93 + c * .03, 1]] }, { synlig: 1 });
      $$('li', p).forEach(function (e, i) { var a = 5.86 + i * .014 + c * .02; K(e, { o: [[a, 0], [a + .07, 1]], x: [[a, 10], [a + .08, 0, 'ut']] }, { synlig: 1 }); }); });
    var c0 = rel($('#cta')), ct = { x: c0.x, y: c0.y, w: c0.w, h: c0.h, r: c0.h / 2 };
    K($('#cta'), { o: [[5.955, 0], [5.96, 1]] }, { synlig: 1 }); K($('.cta-note'), { o: [[5.95, 0], [6.02, 1]] }, { synlig: 1 });
    K($('[data-sc="plan"]'), { v: [[5.9, 0], [5.95, 1]], fn: function (v) { $('[data-sc="plan"]').classList.toggle('slutt', v.v > .5); } }, { synlig: 1 });

    /* Formene til timen, i rekkefølge: [t fra, t til, form] */
    var p0 = prikk(0), p1 = prikk(1), ap = [[1.085, kn], [1.12, kn], [1.28, va], [1.46, va], [1.64, blk], [1.645, blk], [2.955, tom], [3.16, sm], [3.42, sm], [3.60, s1], [3.77, s1], [3.86, p0], [3.861, p0], [4.02, p1], [4.13, s2], [4.29, s2], [4.47, rad], [4.70, { x: rad.x, y: rad.y - 13, w: rad.w, h: rad.h, r: 14 }], [4.86, kr], [5.20, kr], [5.36, t10], [5.70, t10], [5.93, ct], [5.96, ct]];
    var T = { x: [], y: [], w: [], h: [], r: [] }; ap.forEach(function (a) { for (var q in T) T[q].push([a[0], q === 'x' || q === 'y' ? Math.round(a[1][q]) : a[1][q], a[0] === 4.02 ? 's' : 'io']); });
    T.o = [[1.084, 0], [1.085, 1], [1.640, 1], [1.645, 0], [2.95, 0], [2.96, 1], [5.955, 1], [5.965, 0]]; T.rz = [[2.96, 0], [3.16, B ? -5 : -4], [3.40, B ? -3 : -2], [3.58, 0]]; K(timen, T);
    var u = pw / 390, vis = function (n, a, b, c, d) { K(flater[n], { o: [[a, 0], [b, 1], [c, 1], [d, 0]] }); };
    flate('knapp', '<span>Velg dato og tid</span>', 'background:#0071e3;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:' + 15 * u + 'px'); K(flater.knapp, { o: [[1.12, 1], [1.22, 0]] });
    flate('varsel', '<div class="varsel" style="width:' + vw + 'px;height:' + vh + 'px;max-width:none;border-radius:0;' + (B ? 'font-size:18px;gap:16px;padding:0 20px' : '') + '"><img src="icons/icon-192.png" alt="" ' + (B ? 'style="width:52px;height:52px;border-radius:13px"' : '') + '><span><b>Ny booking</b>Jonas, fredag 15:00, Skinfade</span></div>', 'background:#1d1d21;box-shadow:inset 0 0 0 1px #33333a'); vis('varsel', 1.13, 1.22, 1.52, 1.58); K($('.varsel', flater.varsel), { o: [[1.45, 1], [1.515, 0]] }, { synlig: 1 });
    flate('blk', '<div class="blk" style="--b:#4d8bff;left:0;right:auto;top:0;width:' + (KW - 44) + 'px;height:' + jh + 'px;transform:scale(' + ks + ');transform-origin:0 0">' + blkHtml(j) + '</div>', 'background:#17223a'); vis('blk', 1.50, 1.56, 1.8, 1.81); $$('.blk>*', flater.blk).forEach(function (e) { K(e, { o: [[1.545, 0], [1.60, 1]] }, { synlig: 1 }); });
    flate('story', '<img src="funksjoner-film/story.webp" alt="" style="width:100%;height:auto;display:block">', 'background:#dfe8fa;box-shadow:inset 0 0 0 2px #4d8bff'); K(flater.story, { o: [[2.95, 0], [2.951, 1], [3.50, 1], [3.51, 0]] }); K($('img', flater.story), { o: [[2.99, 0], [3.09, 1]] }, { synlig: 1 });
    var bob = 'padding:' + (B ? '20px 26px' : '14px 18px') + ';font-size:' + (B ? 21 : 16.5) + 'px;line-height:1.42;letter-spacing:-.01em;width:' + bw + 'px';
    flate('sms1', '<p style="' + bob + '">Hei Jonas! Minner om timen din hos Grand Barber i morgen kl 15:00.</p>', 'background:#28282e'); vis('sms1', 3.42, 3.49, 3.77, 3.81);
    flate('prikk', '', 'background:#4d8bff'); vis('prikk', 3.77, 3.82, 4.04, 4.09);
    flate('sms2', '<p style="' + bob + '">Hei Jonas! Klar for ny time hos Grand Barber? <u>trybarberhq.com/grand-barber</u></p>', 'background:#1c3f8f'); vis('sms2', 4.04, 4.10, 4.32, 4.42);
    flate('rad', '', 'background:rgba(77,139,255,.17);box-shadow:inset 0 0 0 1.5px #4d8bff'); vis('rad', 4.32, 4.40, 4.72, 4.80);
    flate('kunde', '<b>E</b>', 'background:#14213d;box-shadow:inset 0 0 0 2px #4d8bff;display:grid;place-items:center;font-size:' + (B ? 46 : 36) + 'px;letter-spacing:-.04em'); vis('kunde', 4.72, 4.80, 5.24, 5.32); $('b', flater.kunde).style.fontWeight = 800;
    flate('tom', '', 'box-shadow:inset 0 0 0 2px #4d8bff;background:#101a30'); vis('tom', 5.24, 5.32, 5.60, 5.62);
    flate('stempel', HAKE, 'background:#4d8bff;display:grid;place-items:center'); K(flater.stempel, { o: [[5.60, 0], [5.625, 1], [5.72, 1], [5.82, 0]], s: [[5.60, 1.8], [5.655, 1, 'ut']] }); $('svg', flater.stempel).style.cssText = 'width:46%;height:46%;fill:none;stroke:#fff;stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round';
    flate('cta', '<span>Kom i gang gratis</span>', 'background:#2563eb;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:18px;letter-spacing:-.02em;white-space:nowrap'); K(flater.cta, { o: [[5.71, 0], [5.80, 1]] }); K($('span', flater.cta), { o: [[5.85, 0], [5.92, 1]] }, { synlig: 1 });

    /* Lyset følger timen */
    var mid = function (r) { return [r.x + r.w / 2, r.y + r.h / 2]; }, L = [[0, [sx, hy], .9, B ? 1.25 : .85], [.6, [sx, sy], .45, 1], [1.10, mid(kn), .5, .8], [1.26, mid(va), 1, B ? 1.1 : .8], [1.46, mid(va), .8, .9], [1.66, mid(blk), .8, 1], [2.0, [kcx, ky], .35, 1.2], [2.36, [st0.x, st0.y + st0.h / 2], .5, .9], [2.6, [ox1, oy], .3, 1.1], [2.96, [tom.x, tom.y], .35, .8], [3.18, mid(sm), .9, B ? 1.15 : .95],
      [3.42, mid(sm), .7, 1], [3.60, mid(s1), .45, .8], [3.86, mid(p0), .5, .5], [4.02, mid(p1), .7, .6], [4.13, mid(s2), .9, .9], [4.47, mid(rad), .5, .9], [4.86, mid(kr), .8, .6], [5.10, [vx + vw2 / 2, vy + nd / 2], .7, .85], [5.36, mid(t10), .3, .5], [5.62, mid(t10), .35, .5], [5.70, mid(t10), 1, .7], [5.95, mid(ct), .8, .8]];
    var gl = { x: [], y: [], s: [], o: [] }; L.forEach(function (l) { gl.x.push([l[0], l[1][0]]); gl.y.push([l[0], l[1][1]]); gl.o.push([l[0], l[2]]); gl.s.push([l[0], l[3]]); }); K($('.glo'), gl);
    G.synlig = null; rot.classList.add('film-klar');
  }
  // Høyden på en SMS-boble med akkurat denne teksten og bredden
  function maal(html, w, B) { var d = document.createElement('div'); d.style.cssText = 'position:absolute;visibility:hidden;left:0;top:0;width:' + w + 'px;padding:' + (B ? '20px 26px' : '14px 18px') + ';font-size:' + (B ? 21 : 16.5) + 'px;line-height:1.42;letter-spacing:-.01em'; d.innerHTML = html; lerret.appendChild(d); var h = d.offsetHeight; lerret.removeChild(d); return h; }

  /* ---------- Kjøringen ---------- */
  var linjal, kalGrad, naa = 0, rulle = 0, sistTid = 0, paa = false;
  function maalT() { return Math.max(0, Math.min(SLUTT, (window.pageYOffset - film.offsetTop) / U)); }
  function tegn(t) { for (var i = 0; i < spor.length; i++) skriv(spor[i], t); tegnGraf(t); }
  function ramme(tid) {
    rulle = 0; if (!paa) return; var mt = maalT(), d = mt - naa, dt = Math.min(50, tid - sistTid || 16); sistTid = tid;
    if (Math.abs(d) > 1.2 || Math.abs(d) < .0006) naa = mt; else naa += d * (1 - Math.exp(-dt / TREG));
    tegn(naa); if (naa !== mt) rulle = requestAnimationFrame(ramme);
  }
  var TREG = matchMedia('(pointer:coarse)').matches ? 45 : 95;
  function vekk() { if (!rulle && paa) { sistTid = performance.now(); rulle = requestAnimationFrame(ramme); } }
  function start() {
    var skal = !redusert.matches && window.innerHeight >= 440 && window.CSS && CSS.supports('position', 'sticky');
    if (!skal) { if (paa || rot.classList.contains('film-paa')) { paa = false; rot.classList.remove('film-paa', 'film-klar'); rydd(); } return; }
    rot.classList.add('film-paa');
    if (!linjal) { linjal = document.createElement('div'); linjal.className = 'linjal'; linjal.setAttribute('aria-hidden', 'true'); lerret.insertBefore(linjal, timen); $('#storttall').innerHTML = '<b></b><span></span>';
      var ur = document.createElement('div'); ur.className = 'ur'; ur.setAttribute('aria-hidden', 'true'); ur.innerHTML = '<span>Mandag 25. januar</span><b>20:15</b>'; lerret.insertBefore(ur, timen);
      kalGrad = document.createElement('div'); kalGrad.className = 'kal-grad'; kalGrad.style.top = KTOPP + 'px'; kal.appendChild(kalGrad);
      var rom = document.createElement('div'); rom.className = 'kalrom'; kal.parentNode.insertBefore(rom, kal); rom.appendChild(kal);
      var an = $('#fa-kunder-tilbake'); film.insertBefore(an, film.firstChild); }
    paa = true; oppsett(); naa = maalT(); tegn(naa);
  }
  function rydd() { $$('[style]', lerret).forEach(function (e) { ['transform', 'opacity', 'visibility', 'clipPath', 'width', 'height', 'top', 'left', 'right'].forEach(function (p) { if (!e.closest('#kal') || e.id === 'kal') e.style[p] = ''; }); });
    kal.style.height = KH + 'px'; $('#tKunder').textContent = KUNDER; $('#tKr').textContent = tusen(KR); var an = $('#fa-kunder-tilbake'), s = $('.sc-reb'); if (an && an.parentNode !== s) s.insertBefore(an, s.firstChild); }

  window.bhqFilm = { framme: function () { return !paa || naa === maalT(); } };   // for vaktene: utjevningen har nådd scrollposisjonen
  start();
  if (paa && location.hash === '#fa-kunder-tilbake') { var y = film.offsetTop + ANKER * U; window.scrollTo(0, y); naa = maalT(); tegn(naa); }
  window.addEventListener('scroll', vekk, { passive: true });
  var sw = window.innerWidth, sh = H, rt;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { var h = $('[data-sc="hero"]').clientHeight; if (window.innerWidth === sw && h === sh && paa) return;
    var del = paa ? maalT() : 0; sw = window.innerWidth; start(); sh = $('[data-sc="hero"]').clientHeight; if (paa && del > 0 && del < SLUTT) { window.scrollTo(0, film.offsetTop + del * U); naa = maalT(); tegn(naa); } }, 120); });
  if (redusert.addEventListener) redusert.addEventListener('change', start);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (paa) { oppsett(); naa = maalT(); tegn(naa); } });
  // Tastatur: får knappen fokus før den er kommet, går siden dit
  $('#cta').addEventListener('focus', function () { if (paa && maalT() < 5.97) { window.scrollTo(0, film.offsetTop + SLUTT * U); } });
})();
