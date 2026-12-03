/**
 * ALT BURGUER · Backup automático do Firestore para o Google Drive (Fase 12)
 * Roda todo dia sozinho (gatilho) e também pelo botão "Fazer backup agora" no sistema.
 * Guarda um arquivo .json por dia em "ALT BURGUER - Backups" e mantém só os 30 mais recentes.
 * NÃO inclui os modelos de rosto (coleção "biometria"). Precisa da conta de serviço (veja o guia ATUALIZAR-FASE12).
 */
const PASTA_BACKUP = 'ALT BURGUER - Backups';
const MANTER = 30;
const EXCLUIR_COLECOES = ['biometria'];
const SUBCOLECOES = ['registros', 'historico'];   // ponto/{uid}/registros e insumos_custos/{id}/historico (lidas como "grupo de coleções")
const BASE_FS = 'https://firestore.googleapis.com/v1/projects/' + PROJECT_ID + '/databases/(default)/documents';

// ---------- funções puras (testadas em node) ----------
function decodificarValor(v) {
  if (v === undefined || v === null) return null;
  if ('nullValue' in v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('timestampValue' in v) return { __ts: v.timestampValue };
  if ('referenceValue' in v) return { __ref: v.referenceValue.split('/documents/')[1] || v.referenceValue };
  if ('geoPointValue' in v) return { __geo: v.geoPointValue };
  if ('bytesValue' in v) return { __bytes: v.bytesValue };
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decodificarValor);
  if ('mapValue' in v) return decodificarCampos(v.mapValue.fields || {});
  return null;
}
function decodificarCampos(f) {
  const o = {};
  Object.keys(f).forEach(function (k) { o[k] = decodificarValor(f[k]); });
  return o;
}
// "projects/x/databases/(default)/documents/ponto/abc/registros/r1" -> "ponto/abc/registros/r1"
const caminhoDe = (nome) => nome.split('/documents/')[1];
// arquivos: [{id, nome, ms}] -> ids a apagar (todos menos os N mais recentes)
function arquivosParaApagar(arquivos, manter) {
  return arquivos.slice().sort(function (a, b) { return b.ms - a.ms; }).slice(manter).map(function (a) { return a.id; });
}

// ---------- acesso ao Firestore com conta de serviço ----------
function tokenServico(escopo) {
  const cred = JSON.parse(PropertiesService.getScriptProperties().getProperty('SA_JSON') || 'null');
  if (!cred || !cred.private_key) throw new Error('sa_nao_configurada');
  const b64 = function (s) { return Utilities.base64EncodeWebSafe(s).replace(/=+$/, ''); };
  const agora = Math.floor(Date.now() / 1000);
  const entrada = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64(JSON.stringify({ iss: cred.client_email, scope: escopo || 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: agora, exp: agora + 3000 }));
  const sig = Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(entrada, cred.private_key)).replace(/=+$/, '');
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: entrada + '.' + sig }, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('sa_token_' + r.getResponseCode());
  return JSON.parse(r.getContentText()).access_token;
}

function api(token, caminho, opcoes) {
  const r = UrlFetchApp.fetch(BASE_FS + caminho, Object.assign({ headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true }, opcoes || {}));
  if (r.getResponseCode() !== 200) throw new Error('firestore_' + r.getResponseCode() + '_' + caminho.slice(0, 40));
  return JSON.parse(r.getContentText());
}

// Lê TODOS os documentos de uma coleção (ou grupo de coleções), de 2000 em 2000
function lerColecao(token, colecao, grupo) {
  const docs = []; let ultimo = null;
  for (let volta = 0; volta < 500; volta++) {
    const q = { from: [{ collectionId: colecao, allDescendants: !!grupo }], orderBy: [{ field: { fieldPath: '__name__' } }], limit: 2000 };
    if (ultimo) q.startAt = { values: [{ referenceValue: ultimo }], before: false };
    const linhas = api(token, ':runQuery', { method: 'post', contentType: 'application/json', payload: JSON.stringify({ structuredQuery: q }) }).filter(function (l) { return l.document; });
    linhas.forEach(function (l) { docs.push({ caminho: caminhoDe(l.document.name), dados: decodificarCampos(l.document.fields || {}) }); });
    if (linhas.length < 2000) break;
    ultimo = linhas[linhas.length - 1].document.name;
  }
  return docs;
}

function fazerBackup() {
  const trava = LockService.getScriptLock();
  if (!trava.tryLock(5000)) return { ok: false, erro: 'backup_em_andamento' };
  const inicio = Date.now();
  try {
    const token = tokenServico();
    const ids = (api(token, ':listCollectionIds', { method: 'post', contentType: 'application/json', payload: '{}' }).collectionIds || []).filter(function (c) { return EXCLUIR_COLECOES.indexOf(c) < 0; });
    const dados = {}; let total = 0;
    ids.forEach(function (c) { if (SUBCOLECOES.indexOf(c) >= 0) return; dados[c] = lerColecao(token, c, false); total += dados[c].length; });
    SUBCOLECOES.forEach(function (c) { dados['(sub) ' + c] = lerColecao(token, c, true); total += dados['(sub) ' + c].length; });
    const quando = Utilities.formatDate(new Date(), 'America/Fortaleza', "yyyy-MM-dd'T'HH-mm");
    const conteudo = JSON.stringify({ sistema: 'ALT BURGUER', projeto: PROJECT_ID, geradoEm: new Date().toISOString(), observacao: 'Datas aparecem como {"__ts": "..."}. Modelos de rosto (biometria) NÃO fazem parte do backup.', colecoes: dados });
    const pasta = pastaBackup();
    const arq = pasta.createFile(Utilities.newBlob(conteudo, 'application/json', 'backup-alt-burguer-' + quando + '.json'));
    const lista = listarBackups();
    arquivosParaApagar(lista, MANTER).forEach(function (id) { DriveApp.getFileById(id).setTrashed(true); });
    const res = { ok: true, nome: arq.getName(), docs: total, kb: Math.round(conteudo.length / 1024), segundos: Math.round((Date.now() - inicio) / 1000) };
    try { gravarStatus(token, res); } catch (e) { /* o backup já está salvo; só a tela de status ficou sem atualizar */ }
    return res;
  } catch (err) {
    const msg = String(err && err.message || err);
    try { gravarStatus(tokenServico(), { ok: false, erro: msg }); } catch (e) { /* sem token: nada a fazer */ }
    return { ok: false, erro: msg };
  } finally { trava.releaseLock(); }
}

// config/backup é mostrado na tela "Backup" do sistema
function gravarStatus(token, r) {
  const f = { ok: { booleanValue: !!r.ok }, em: { timestampValue: new Date().toISOString() } };
  if (r.ok) { f.nome = { stringValue: r.nome }; f.docs = { integerValue: String(r.docs) }; f.kb = { integerValue: String(r.kb) }; } else f.erro = { stringValue: String(r.erro).slice(0, 200) };
  api(token, '/config/backup', { method: 'patch', contentType: 'application/json', payload: JSON.stringify({ fields: f }) });
}

function pastaBackup() {
  const it = DriveApp.getFoldersByName(PASTA_BACKUP);
  return it.hasNext() ? it.next() : DriveApp.createFolder(PASTA_BACKUP);
}
function listarBackups() {
  const out = [], it = pastaBackup().getFiles();
  while (it.hasNext()) { const f = it.next(); if (/^backup-alt-burguer-.*\.json$/.test(f.getName())) out.push({ id: f.getId(), nome: f.getName(), ms: f.getDateCreated().getTime(), kb: Math.round(f.getSize() / 1024), url: f.getUrl() }); }
  return out.sort(function (a, b) { return b.ms - a.ms; });
}

// ---------- rodar uma vez no editor ----------
// Cria o gatilho diário (por volta das 3h da manhã) e já faz o primeiro backup para testar.
function ativarBackupDiario() {
  ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'backupDiario'; }).forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('backupDiario').timeBased().everyDays(1).atHour(3).inTimezone('America/Fortaleza').create();
  Logger.log(JSON.stringify(fazerBackup()));
}
function backupDiario() { fazerBackup(); }
