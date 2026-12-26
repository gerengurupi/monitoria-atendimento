/* Quadro para mural e WhatsApp. Um desenho só (em milímetros) serve para o PDF (A4 deitado) e para a imagem. */
(function () {
  'use strict';
  var L = 297, A = 210, M = 9, VAO = 3, COL = (L - 2 * M - 4 * VAO) / 5, TOPO = 36, PE = 9;
  function quebra(p, texto, tam, neg, larg) {
    var r = [], l = ''; texto.split(' ').forEach(function (w) { while (p.largura(w, tam, neg) > larg && w.length > 1) { var k = w.length - 1; while (k > 1 && p.largura(w.slice(0, k), tam, neg) > larg) k--; if (l) { r.push(l); l = ''; } r.push(w.slice(0, k)); w = w.slice(k); } var t = l ? l + ' ' + w : w; if (p.largura(t, tam, neg) > larg) { r.push(l); l = w; } else l = t; }); if (l) r.push(l); return r;
  }
  /** Cada horário vira uma caixa com linhas já quebradas. e = escala. */
  function caixa(p, x, cfg, e) {
    var h = x.h, ls = [], add = function (t, tam, neg, cor) { quebra(p, t, tam * e, neg, COL - 6).forEach(function (s) { ls.push({ s: s, tam: tam * e, neg: neg, cor: cor }); }); };
    add(x.ini + ' às ' + x.fim, 11, true, corDe(h.disciplina)); add(h.disciplina, 11.5, true, '#1b2a21'); add(h.sala, 10, true, '#1b2a21'); add(h.nome + (h.tipo === 'Monitor' ? ' (monitoria)' : ''), 9.5, false, '#1b2a21'); add(N.textoTurmas(h.turmas, cfg), 8.5, false, '#4a5850'); if (h.obs) add(h.obs, 8.5, false, '#4a5850');
    return { ls: ls, cor: corDe(h.disciplina), alt: ls.reduce(function (n, l) { return n + l.tam * .43; }, 0) + 3.6 * e };
  }
  /** Páginas: cada uma tem 5 listas de caixas. Usa a maior letra que cabe em uma folha; se não couber, continua na próxima. */
  function paginar(p, lista, cfg, limite) {
    var es = encontros(lista), dias, escalas = limite === Infinity ? [1] : [1.4, 1.25, 1.12, 1, .92, .85, .78, .72], i, alt = function (d) { return d.reduce(function (n, c) { return n + c.alt + 2; }, 0); };
    for (i = 0; i < escalas.length; i++) { dias = N.DIAS.map(function (_, d) { return es.filter(function (x) { return x.dia === d; }).map(function (x) { return caixa(p, x, cfg, escalas[i]); }); }); if (dias.every(function (d) { return alt(d) <= limite; })) return [dias]; }
    var pags = []; dias.forEach(function (d, k) { var n = 0, y = 0; d.forEach(function (c) { if (y && y + c.alt > limite) { n++; y = 0; } while (pags.length <= n) pags.push([[], [], [], [], []]); pags[n][k].push(c); y += c.alt + 2; }); }); return pags;
  }
  /** QR branco no canto: leva ao horário atualizado, já na turma do quadro. */
  function qr(p, link, x, y, lado) { var q = qrcode(0, 'M'); q.addData(link); q.make(); var n = q.getModuleCount(), m = lado / (n + 4); p.ret(x, y, lado, lado, '#ffffff'); for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (q.isDark(i, j)) p.ret(x + (j + 2) * m, y + (i + 2) * m, m * 1.02, m * 1.02, '#10261a'); }
  function pinta(p, dias, b, cfg, alt, pag) {
    var nome = b.nome, site = new URL('./', location.href).href;
    p.ret(0, 0, L, alt, '#ffffff'); p.ret(0, 0, L, 22, '#1c6d30'); p.ret(0, 22, L, 1.2, '#cd191e');
    p.texto('Monitoria e atendimento', M, 10.5, 19, true, '#ffffff'); p.texto('IFTO Campus Gurupi. Semestre ' + cfg.semestre + (pag ? '. ' + pag : ''), M, 17.5, 11, false, '#ffffff');
    var t = 19; while (p.largura(nome, t, true) > 125) t -= 1; p.texto(nome, L - M - 24 - p.largura(nome, t, true), 11.5, t, true, '#ffffff'); var ap = 'Aponte a câmera para ver o horário atualizado'; p.texto(ap, L - M - 24 - p.largura(ap, 9.5, false), 17.5, 9.5, false, '#ffffff');
    qr(p, site + (b.turma ? '#' + new URLSearchParams([['turma', b.turma]]) : ''), L - M - 20.5, .7, 20.5);
    dias.forEach(function (d, k) {
      var x = M + k * (COL + VAO), y = TOPO; p.ret(x, 26, COL, 7.5, '#e3f1e6'); p.texto(N.DIAS[k], x + 3, 31.3, 12.5, true, '#1e6b2c');
      if (!d.length) p.texto('Sem atendimento', x + 3, y + 5, 9.5, false, '#5b6961');
      d.forEach(function (c) { p.ret(x, y, COL, c.alt, '#f3f7f4'); p.ret(x, y, COL, .9, c.cor); var ty = y + 1.6; c.ls.forEach(function (l) { ty += l.tam * .43; p.texto(l.s, x + 3, ty, l.tam, l.neg, l.cor); }); y += c.alt + 2; });
    });
    p.texto('Horários atualizados em ' + site.replace(/^https?:\/\//, ''), M, alt - 4, 9, false, '#4a5850'); var g = 'Emitido em ' + new Date().toLocaleDateString('pt-BR'); p.texto(g, L - M - p.largura(g, 9, false), alt - 4, 9, false, '#4a5850');
  }
  /** blocos: [{nome, lista}] */
  function pdf(blocos, cfg) {
    var doc = new jspdf.jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' }), n = 0;
    var p = { ret: function (x, y, w, h, c) { doc.setFillColor(c); doc.rect(x, y, w, h, 'F'); }, texto: function (t, x, y, tam, neg, c) { doc.setFont('helvetica', neg ? 'bold' : 'normal'); doc.setFontSize(tam); doc.setTextColor(c); doc.text(t, x, y); }, largura: function (t, tam, neg) { doc.setFont('helvetica', neg ? 'bold' : 'normal'); doc.setFontSize(tam); return doc.getTextWidth(t); } };
    blocos.forEach(function (b) { var ps = paginar(p, b.lista, cfg, A - TOPO - PE); ps.forEach(function (d, i) { if (n++) doc.addPage(); pinta(p, d, b, cfg, A, ps.length > 1 ? 'Folha ' + (i + 1) + ' de ' + ps.length : ''); }); });
    return doc.output('blob');
  }
  function imagem(b, cfg) {
    var E = 7, PT = .3528, cv = document.createElement('canvas'), x = cv.getContext('2d'), fonte = function (tam, neg) { x.font = (neg ? '700 ' : '400 ') + tam * PT * E + 'px Figtree, Arial, sans-serif'; };
    var p = { ret: function (a, y, w, h, c) { x.fillStyle = c; x.fillRect(a * E, y * E, w * E, h * E); }, texto: function (t, a, y, tam, neg, c) { fonte(tam, neg); x.fillStyle = c; x.fillText(t, a * E, y * E); }, largura: function (t, tam, neg) { fonte(tam, neg); return x.measureText(t).width / E; } };
    return Promise.all([document.fonts.load('700 20px Figtree'), document.fonts.load('400 20px Figtree')]).then(function () {
      var dias = paginar(p, b.lista, cfg, Infinity)[0], alt = Math.max(110, TOPO + PE + 3 + Math.max.apply(null, dias.map(function (d) { return d.reduce(function (n, c) { return n + c.alt + 2; }, 0); })));
      cv.width = L * E; cv.height = Math.ceil(alt * E); pinta(p, dias, b, cfg, alt, ''); return new Promise(function (ok) { cv.toBlob(ok, 'image/png'); });
    });
  }
  window.Quadro = { pdf: pdf, imagem: imagem };
})();
