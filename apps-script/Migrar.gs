// MIGRAÇÃO ÚNICA DE E-MAILS (altburguer.com.br -> grupoaltfood.com)
// Troca o e-mail do login MANTENDO o mesmo usuário (mesmo UID), então ponto, rostos, tarefas e histórico continuam ligados.
// Também atualiza o campo "email" na coleção usuarios (o tablet de ponto usa esse campo).
// Senhas não mudam. Use: 1) simularMigracaoEmails  2) migrarEmails
const DOMINIO_ANTIGO = 'altburguer.com.br';
const DOMINIO_NOVO = 'grupoaltfood.com';
const ESCOPO_AUTH = 'https://www.googleapis.com/auth/cloud-platform';

function novoEmail(email) {
  const e = String(email || '').trim().toLowerCase();
  const sufixo = '@' + DOMINIO_ANTIGO;
  return e.slice(-sufixo.length) === sufixo ? e.slice(0, -sufixo.length) + '@' + DOMINIO_NOVO : null;
}

function listarLogins(token) {
  const out = []; let pagina = '';
  do {
    const r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/projects/' + PROJECT_ID + '/accounts:batchGet?maxResults=500' + (pagina ? '&nextPageToken=' + pagina : ''),
      { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('auth_lista_' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
    const j = JSON.parse(r.getContentText());
    (j.users || []).forEach(function (u) { out.push({ uid: u.localId, email: u.email }); });
    pagina = j.nextPageToken || '';
  } while (pagina);
  return out;
}

function planoMigracao(token) {
  const logins = listarLogins(token);
  const existentes = {}; logins.forEach(function (l) { existentes[String(l.email).toLowerCase()] = true; });
  return logins.map(function (l) {
    const novo = novoEmail(l.email);
    if (!novo) return { uid: l.uid, de: l.email, para: null, nota: 'fica como está' };
    if (existentes[novo]) return { uid: l.uid, de: l.email, para: null, nota: 'JÁ EXISTE ' + novo + ' (não mexo)' };
    return { uid: l.uid, de: l.email, para: novo, nota: 'trocar' };
  });
}

// PASSO 1: só mostra o que seria feito (não altera nada). Veja em Execuções / Registro.
function simularMigracaoEmails() {
  const plano = planoMigracao(tokenServico(ESCOPO_AUTH));
  plano.forEach(function (p) { Logger.log(p.de + '  ->  ' + (p.para || '-') + '   [' + p.nota + ']'); });
  Logger.log('Total: ' + plano.length + ' | a trocar: ' + plano.filter(function (p) { return p.para; }).length);
}

// PASSO 2: troca de verdade. Pode rodar de novo sem problema (quem já foi trocado é ignorado).
function migrarEmails() {
  const tokenAuth = tokenServico(ESCOPO_AUTH);
  const tokenFs = tokenServico();
  let ok = 0, falhas = 0;
  planoMigracao(tokenAuth).filter(function (p) { return p.para; }).forEach(function (p) {
    try {
      const r = UrlFetchApp.fetch('https://identitytoolkit.googleapis.com/v1/projects/' + PROJECT_ID + '/accounts:update',
        { method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + tokenAuth }, muteHttpExceptions: true,
          payload: JSON.stringify({ localId: p.uid, email: p.para, emailVerified: false }) });
      if (r.getResponseCode() !== 200) throw new Error('auth_' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 160));
      // atualiza o cadastro no sistema (se o documento existir)
      const f = UrlFetchApp.fetch(BASE_FS + '/usuarios/' + p.uid + '?updateMask.fieldPaths=email&currentDocument.exists=true',
        { method: 'patch', contentType: 'application/json', headers: { Authorization: 'Bearer ' + tokenFs }, muteHttpExceptions: true,
          payload: JSON.stringify({ fields: { email: { stringValue: p.para } } }) });
      if (f.getResponseCode() !== 200) Logger.log('AVISO ' + p.de + ': login trocado, mas o cadastro em usuarios não atualizou (' + f.getResponseCode() + ')');
      Logger.log('OK   ' + p.de + ' -> ' + p.para); ok++;
    } catch (e) { Logger.log('FALHA ' + p.de + ': ' + e.message); falhas++; }
  });
  Logger.log('Concluído. Trocados: ' + ok + ' | falhas: ' + falhas);
}
