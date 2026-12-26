// Simulador mínimo do Google Apps Script para testar o Codigo.gs no Node.
// Imita de propósito as "pegadinhas" do Sheets: converte "2026/2" em data, texto numérico em número
// e trata texto começando com = ou + como fórmula, a menos que a célula esteja formatada como texto (@).
const crypto = require('crypto');
const TZ = 'America/Araguaina';

function a1(s) {
  const m = s.match(/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/);
  const col = c => c.split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
  const r1 = +m[2], c1 = col(m[1]), r2 = m[3] ? +m[4] : r1, c2 = m[3] ? col(m[3]) : c1;
  return [r1, c1, r2 - r1 + 1, c2 - c1 + 1];
}

class Range {
  constructor(sh, r, c, nr, nc) {
    if (!(r >= 1 && c >= 1 && nr >= 1 && nc >= 1)) throw new Error(`Intervalo inválido em ${sh.name}: ${r},${c},${nr},${nc}`);
    this.sh = sh; this.r = r; this.c = c; this.nr = nr; this.nc = nc;
  }
  getSheet() { return this.sh; }
  getValues() {
    const out = [];
    for (let i = 0; i < this.nr; i++) { const row = []; for (let j = 0; j < this.nc; j++) row.push(this.sh.get(this.r + i, this.c + j)); out.push(row); }
    return out;
  }
  getValue() { return this.sh.get(this.r, this.c); }
  setValues(v) {
    if (v.length !== this.nr || v.some(l => l.length !== this.nc)) throw new Error(`setValues: dados ${v.length}x${v[0] && v[0].length} não cabem no intervalo ${this.nr}x${this.nc} (${this.sh.name})`);
    v.forEach((l, i) => l.forEach((x, j) => this.sh.set(this.r + i, this.c + j, x)));
    return this;
  }
  setValue(x) { this.sh.set(this.r, this.c, x); return this; }
  setNumberFormat(f) { if (this.r + this.nr - 1 > this.sh.maxR || this.c + this.nc - 1 > this.sh.maxC) throw new Error('Formato fora da grade da aba ' + this.sh.name); for (let i = 0; i < this.nr; i++) for (let j = 0; j < this.nc; j++) this.sh.fmt[(this.r + i) + ',' + (this.c + j)] = f; return this; }
  setFontWeight() { return this; } setBackground() { return this; }
  sort(col) {
    const v = this.getValues();
    v.sort((a, b) => String(a[col - 1]) < String(b[col - 1]) ? -1 : String(a[col - 1]) > String(b[col - 1]) ? 1 : 0);
    v.forEach((l, i) => l.forEach((x, j) => { this.sh.data[this.r + i - 1][this.c + j - 1] = x; }));
    return this;
  }
}

class Sheet {
  constructor(name) { this.name = name; this.data = []; this.fmt = {}; this.leituras = 0; this.maxR = 30; this.maxC = 6; }   // aba pequena de propósito
  getName() { return this.name; }
  getMaxRows() { return this.maxR; } getMaxColumns() { return this.maxC; }
  insertRowsAfter(pos, n) { if (pos !== this.maxR || !(n > 0)) throw new Error('insertRowsAfter inválido'); this.maxR += n; }
  insertColumnsAfter(pos, n) { if (pos !== this.maxC || !(n > 0)) throw new Error('insertColumnsAfter inválido'); this.maxC += n; }
  get(r, c) { const l = this.data[r - 1]; const v = l ? l[c - 1] : ''; return v === undefined ? '' : v; }
  set(r, c, x) {
    if (r > this.maxR || c > this.maxC) throw new Error(`Gravação fora da grade da aba ${this.name}: linha ${r}, coluna ${c} (grade ${this.maxR}x${this.maxC})`);
    while (this.data.length < r) this.data.push([]);
    const texto = this.fmt[r + ',' + c] === '@';
    if (x === null || x === undefined) x = '';
    if (String(x).length > 50000) throw new Error('célula com mais de 50000 caracteres');
    if (typeof x === 'string' && !texto) {
      if (/^\d{4}\/\d{1,2}$/.test(x)) { const p = x.split('/'); x = new Date(Date.UTC(+p[0], +p[1] - 1, 1, 3)); }       // vira data!
      else if (/^\d{4}-\d{2}-\d{2}$/.test(x)) { const p = x.split('-'); x = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 3)); }
      else if (/^[=+]/.test(x)) x = '#NAME?';                                                                          // vira fórmula!
      else if (/^-?\d+(\.\d+)?$/.test(x)) x = Number(x);                                                              // vira número!
    }
    if (typeof x === 'string' && texto) x = String(x);
    else if (texto && typeof x === 'number') x = String(x);
    this.data[r - 1][c - 1] = x;
  }
  getLastRow() { for (let i = this.data.length; i >= 1; i--) if ((this.data[i - 1] || []).some(v => v !== '' && v !== undefined)) return i; return 0; }
  getLastColumn() { return Math.max(0, ...this.data.map(l => l.length)); }
  getDataRange() { this.leituras++; return new Range(this, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); }
  getRange(a, b, c, d) { if (typeof a === 'string') return new Range(this, ...a1(a)); return new Range(this, a, b, c === undefined ? 1 : c, d === undefined ? 1 : d); }
  appendRow(l) { const r = this.getLastRow() + 1; l.forEach((x, j) => this.set(r, j + 1, x)); return this; }
  clear() { this.data = []; this.fmt = {}; return this; }
  clearContents() { this.data = []; return this; }
  deleteRows(pos, n) { if (pos < 1 || pos + n - 1 > this.maxR) throw new Error('deleteRows fora da grade'); this.data.splice(pos - 1, n); this.maxR -= n; }
  setFrozenRows() {} autoResizeColumns() {} setColumnWidths() {} setColumnWidth() {}
}

function criarAmbiente() {
  const amb = { arquivos: {}, acionadores: [], preso: false };
  const ss = {
    sheets: [], ativa: null, toasts: [],
    getSheetByName(n) { return this.sheets.find(s => s.name === n) || null; },
    insertSheet(n, i) { if (this.getSheetByName(n)) throw new Error('Já existe a aba ' + n); const s = new Sheet(n); if (i === undefined) this.sheets.push(s); else this.sheets.splice(i, 0, s); return s; },
    toast(m) { this.toasts.push(m); }, setActiveSheet(s) { this.ativa = s; },
    getSpreadsheetTimeZone() { return TZ; }, getId() { return 'ID_PLANILHA'; }
  };
  const ui = {
    alertas: [], respostaPrompt: null, respostaAlerta: 'YES',
    ButtonSet: { YES_NO: 'YES_NO', OK_CANCEL: 'OK_CANCEL' }, Button: { YES: 'YES', NO: 'NO', OK: 'OK', CANCEL: 'CANCEL' },
    createMenu() { const m = { itens: [], addItem(t, f) { m.itens.push([t, f]); return m; }, addSeparator() { return m; }, addToUi() { ui.menu = m.itens; } }; return m; },
    alert(...a) { this.alertas.push(a.join(' | ')); return this.respostaAlerta; },
    prompt(...a) { this.alertas.push('PROMPT ' + a.slice(0, 2).join(' | ')); const r = this.respostaPrompt; return { getSelectedButton: () => r === null ? 'CANCEL' : 'OK', getResponseText: () => r }; }
  };
  const props = {};
  const correio = { cota: 100, enviados: [] };
  const cache = { d: {}, gets: 0 };
  const agora = { t: Date.now() };
  const cacheSvc = {
    get(k) { cache.gets++; const e = cache.d[k]; return e && e.exp > agora.t ? e.v : null; },
    put(k, v, s) { if (k.length > 250) throw new Error('chave de cache longa'); if (Buffer.byteLength(String(v)) > 100000) throw new Error('valor de cache > 100KB'); cache.d[k] = { v: String(v), exp: agora.t + (s || 600) * 1000 }; },
    remove(k) { delete cache.d[k]; },
    getAll(ks) { const o = {}; ks.forEach(k => { const v = this.get(k); if (v !== null) o[k] = v; }); return o; },
    putAll(o, s) { Object.keys(o).forEach(k => this.put(k, o[k], s)); }
  };
  const fmtData = (d, tz, f) => {
    const p = {}; new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d).forEach(x => { p[x.type] = x.value; });
    return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('M', String(+p.month));
  };
  const pasta = { getId: () => 'PASTA', createFile: b => { const id = 'f' + Object.keys(amb.arquivos).length; amb.arquivos[id] = b; return { getId: () => id }; } };
  const g = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, getUi: () => ui, flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
    CacheService: { getScriptCache: () => cacheSvc },
    // a trava é uma só: pedir de novo dentro do mesmo pedido é erro de programação
    LockService: { getScriptLock: () => ({ waitLock() { if (amb.preso) throw new Error('trava pedida duas vezes'); amb.preso = true; }, releaseLock() { amb.preso = false; } }) },
    Utilities: {
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, txt) => Array.from(crypto.createHash('sha256').update(txt, 'utf8').digest()).map(b => b > 127 ? b - 256 : b),
      computeHmacSha256Signature: (txt, chave) => Array.from(crypto.createHmac('sha256', chave).update(txt, 'utf8').digest()).map(b => b > 127 ? b - 256 : b),
      getUuid: () => crypto.randomUUID(), formatDate: fmtData,
      base64Decode: t => { if (!/^[A-Za-z0-9+/]*={0,2}$/.test(t)) throw new Error('base64 inválido'); return Array.from(Buffer.from(t, 'base64')).map(b => b > 127 ? b - 256 : b); },
      base64Encode: bytes => Buffer.from(bytes.map(b => (b + 256) % 256)).toString('base64'),
      newBlob: (dados, tipo, nome) => ({ dados, tipo, nome, getAs(t) { return { dados: this.dados, tipo: t, nome: this.nome, setName(x) { this.nome = x; return this; } }; }, setName(x) { this.nome = x; return this; } })
    },
    // Drive de mentira: guarda os anexos em amb.arquivos
    DriveApp: { createFolder: () => pasta, getFolderById: () => pasta, getFileById: id => ({ getBlob: () => ({ getBytes: () => amb.arquivos[id].dados, getContentType: () => amb.arquivos[id].tipo }) }) },
    ScriptApp: { getProjectTriggers: () => amb.acionadores, newTrigger: f => { const t = { getHandlerFunction: () => f }, b = { timeBased: () => b, everyDays: () => b, atHour: x => { t.hora = x; return b; }, inTimezone: () => b, create: () => { amb.acionadores.push(t); return t; } }; return b; } },
    MailApp: { getRemainingDailyQuota: () => correio.cota, sendEmail: m => { if (correio.cota < 1) throw new Error('Service invoked too many times for one day: email.'); correio.cota--; correio.enviados.push(m); } },
    ContentService: { MimeType: { JSON: 'application/json' }, createTextOutput: txt => { const o = { conteudo: txt, tipo: 'text/plain', setMimeType(t) { o.tipo = t; return o; } }; return o; } }
  };
  // chama a API como o site chama: texto JSON para dentro, JSON para fora
  const api = (G, acao, dados) => JSON.parse(G.doPost({ postData: { contents: JSON.stringify(Object.assign({ acao }, dados || {})) } }).conteudo);
  Object.assign(amb, { g, ss, ui, props, cache, agora, api, correio });
  return amb;
}

function carregar(caminhoGs, amb) {
  const src = require('fs').readFileSync(caminhoGs, 'utf8');
  const nomes = Object.keys(amb.g), m = { exports: {} };
  new Function('module', ...nomes, src)(m, ...nomes.map(k => amb.g[k]));
  return m.exports;
}

module.exports = { criarAmbiente, carregar, Sheet, TZ };
