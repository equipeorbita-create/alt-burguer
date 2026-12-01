/**
 * ALT BURGUER · Receptor de fotos para o Google Drive
 * Cole este código em script.google.com (veja o passo a passo no guia ATUALIZAR-FASE8).
 * As fotos são guardadas no Drive de quem publicar este script, em "ALT BURGUER - Fotos".
 */
const API_KEY = 'COLE_AQUI_A_apiKey_DO_FIREBASE';      // a mesma de js/firebase-config.js
const PROJECT_ID = 'COLE_AQUI_O_projectId_DO_FIREBASE'; // o mesmo de js/firebase-config.js
const PASTA_RAIZ = 'ALT BURGUER - Fotos';
const MAX_BYTES = 8 * 1024 * 1024;

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (!usuarioAutorizado(d.token)) return saida({ ok: false, erro: 'nao_autorizado' });
    const bytes = Utilities.base64Decode(d.dados || '');
    if (!bytes.length || bytes.length > MAX_BYTES) return saida({ ok: false, erro: 'tamanho_invalido' });
    const nome = (limpa(d.nome) || 'foto') + '.jpg';
    const arq = pastaDe(d.pasta).createFile(Utilities.newBlob(bytes, 'image/jpeg', nome));
    if (d.privada !== true) arq.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);   // fotos de rosto (ponto) ficam privadas
    return saida({ ok: true, id: arq.getId(), url: 'https://drive.google.com/file/d/' + arq.getId() + '/view' });
  } catch (err) {
    return saida({ ok: false, erro: String(err) });
  }
}

// Só aceita quem está logado no sistema E tem cadastro ativo (usa as mesmas regras do Firebase)
function usuarioAutorizado(token) {
  if (!token) return false;
  const r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + API_KEY,
    { method: 'post', contentType: 'application/json', payload: JSON.stringify({ idToken: token }), muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return false;
  const u = (JSON.parse(r.getContentText()).users || [])[0];
  if (!u) return false;
  const f = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT_ID + '/databases/(default)/documents/usuarios/' + u.localId,
    { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  if (f.getResponseCode() !== 200) return false;
  const campos = JSON.parse(f.getContentText()).fields || {};
  return !!(campos.ativo && campos.ativo.booleanValue === true);
}

function pastaDe(sub) {
  const it = DriveApp.getFoldersByName(PASTA_RAIZ);
  const raiz = it.hasNext() ? it.next() : DriveApp.createFolder(PASTA_RAIZ);
  const nome = limpa(sub) || 'Geral';
  const it2 = raiz.getFoldersByName(nome);
  return it2.hasNext() ? it2.next() : raiz.createFolder(nome);
}
const limpa = (s) => String(s || '').replace(/[^\w\- ]+/g, '').trim().slice(0, 80);
const saida = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

// Rode esta função UMA vez no editor para autorizar o acesso ao Drive e à internet.
function autorizar() {
  DriveApp.getRootFolder();
  UrlFetchApp.fetch('https://www.google.com');
}
