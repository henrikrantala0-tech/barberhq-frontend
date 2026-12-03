/* BarberHQ — ÉN bildesjekk for alle stedene barberen velger bilder (03.12.2026): Din side (dinside-v2.js), kom-i-gang-skjemaet
   (kom-i-gang.html) og kamerarullen i plakat-editoren (dashboard.html). Før hadde hvert sted sin egen variant, og de var ulike
   (kom-i-gang avviste HEIC med tom MIME-type og all SVG; plakaten feilet stille).

   Reglene er backendens (src/routes/dashboard.js og src/routes/onboarding.js, multer): image/jpeg|png|webp|heic|heif, 20 MB,
   ellers 415 «… Bruk JPG, PNG, WebP eller HEIC.». Backend sender ikke lista, så den står her: endres backend, endres denne.
   - Endelsen avgjør når MIME-typen er tom (HEIC fra Windows/Chrome), og fila får da typen endelsen sier (medType) — ellers
     sendes den som application/octet-stream, som backend avviser.
   - SVG avvises av backend med vilje (kan inneholde script) og gjøres om til PNG her: tegnet som <img> (et SVG-bilde kjører
     aldri script og henter aldri eksterne ressurser) på et canvas, gjennomsiktig bakgrunn, lengste kant = maksKant.
   - 20 MB gjelder fila som SENDES (kalleren skalerer ned først der det gjøres).
   Ingen avhengigheter; window.BildeSjekk. */
(function () {
  var MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
  var TYPE_FOR_ENDELSE = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' };
  var MAKS_BYTE = 20 * 1024 * 1024;
  var TEKST = {
    format: 'Bruk JPG, PNG, WebP eller HEIC.',
    stor: 'Bildet er større enn 20 MB. Velg et mindre bilde, eller ta det på nytt med lavere oppløsning.',
    svg: 'Logoen kunne ikke tegnes. Lagre den som PNG eller JPG og prøv igjen.',
    uleselig: 'Bildet kunne ikke leses. Velg et annet bilde (JPG, PNG eller WebP).'
  };

  function endelse(fil) { var m = String((fil && fil.name) || '').match(/\.([^.]+)$/); return m ? m[1].toLowerCase() : ''; }
  function erSvg(fil) { return String(fil.type || '').toLowerCase() === 'image/svg+xml' || endelse(fil) === 'svg'; }
  function godtatt(fil) { var t = String(fil.type || '').toLowerCase(); return erSvg(fil) || MIME.indexOf(t) >= 0 || (!t && !!TYPE_FOR_ENDELSE[endelse(fil)]); }
  function medType(fil) {
    if (fil.type) return fil;
    var t = TYPE_FOR_ENDELSE[endelse(fil)];
    return t ? new File([fil], fil.name, { type: t, lastModified: fil.lastModified }) : fil;
  }

  async function svgTilPng(fil, maksKant) {
    var doc = new DOMParser().parseFromString(await fil.text(), 'image/svg+xml'), rot = doc.documentElement;
    if (!rot || rot.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) throw new Error('svg');
    Array.prototype.slice.call(rot.querySelectorAll('script, foreignObject')).forEach(function (n) { n.remove(); });
    function px(v) { var m = String(v || '').trim().match(/^([\d.]+)(px)?$/); return m ? parseFloat(m[1]) : 0; }
    var vb = String(rot.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    var w = px(rot.getAttribute('width')), h = px(rot.getAttribute('height'));
    if (!(w > 0 && h > 0) && vb.length === 4 && vb[2] > 0 && vb[3] > 0) { w = vb[2]; h = vb[3]; }
    if (!(w > 0 && h > 0)) throw new Error('svg');                                      // ingen størrelse å regne ut av
    if (!rot.getAttribute('viewBox')) rot.setAttribute('viewBox', '0 0 ' + w + ' ' + h);   // så den skalerer når width/height byttes
    var s = maksKant / Math.max(w, h), cw = Math.max(1, Math.round(w * s)), ch = Math.max(1, Math.round(h * s));
    rot.setAttribute('width', cw); rot.setAttribute('height', ch);
    var url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(rot)], { type: 'image/svg+xml' }));
    try {
      var im = await new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('svg')); }; i.src = url; });
      var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      cv.getContext('2d').drawImage(im, 0, 0, cw, ch);                                    // tomt canvas = gjennomsiktig bakgrunn
      var blob = await new Promise(function (res) { try { cv.toBlob(res, 'image/png'); } catch (e) { res(null); } });
      if (!blob) throw new Error('svg');
      return new File([blob], (fil.name || 'logo').replace(/\.[^.]+$/, '') + '.png', { type: 'image/png' });
    } finally { URL.revokeObjectURL(url); }
  }

  /* Felles første steg for én valgt fil: formatsjekk → SVG til PNG → riktig type. Størrelsen sjekkes av kalleren med storFil()
     på fila som faktisk sendes (Din side skalerer ned først). Gir { fil } eller { feil: 'format' | 'svg', tekst }. */
  async function forbered(fil, o) {
    o = o || {};
    if (!godtatt(fil)) return { feil: 'format', tekst: TEKST.format };
    if (erSvg(fil)) { try { return { fil: await svgTilPng(fil, o.maksKant || 2000) }; } catch (e) { return { feil: 'svg', tekst: TEKST.svg }; } }
    return { fil: medType(fil) };
  }
  function storFil(fil) { return !!fil && fil.size > MAKS_BYTE; }

  window.BildeSjekk = { MIME: MIME, MAKS_BYTE: MAKS_BYTE, TEKST: TEKST, erSvg: erSvg, godtatt: godtatt, medType: medType, svgTilPng: svgTilPng, forbered: forbered, storFil: storFil };
})();
