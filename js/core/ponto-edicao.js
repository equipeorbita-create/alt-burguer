// Edições de ponto feitas SÓ pelos sócios. O registro original nunca é alterado nem apagado:
// cada edição é um documento novo em ponto_edicoes. Esta função junta os dois (funções puras, sem Firebase).
// registros: [{id, tipo, ms, ...}]  edicoes: [{id, acao: "alterar"|"anular"|"incluir", registroId, tipo, emNovo(ms), motivo, porNome, ms(quando editou)}]
export const ACOES_EDICAO = { alterar: "Horário alterado", anular: "Registro anulado", incluir: "Registro incluído" };

export function aplicarEdicoes(registros, edicoes = []) {
  const eds = [...edicoes].sort((a, b) => (a.ms || 0) - (b.ms || 0));
  const base = new Map(registros.map((r) => [r.id, { ...r }]));
  const anulados = [];
  for (const e of eds) if (e.acao === "incluir") base.set("ed_" + e.id, { id: "ed_" + e.id, tipo: e.tipo, ms: e.emNovo, origem: "edicao", editado: true, incluido: true, motivoEdicao: e.motivo, editadoPorNome: e.porNome, editadoEmMs: e.ms });
  for (const e of eds) {
    if (e.acao === "incluir") continue;
    const r = base.get(e.registroId);
    if (!r) continue; // edição de um registro que não está carregado (outro mês)
    if (e.acao === "anular") { anulados.push({ ...r, motivoEdicao: e.motivo, editadoPorNome: e.porNome, editadoEmMs: e.ms }); base.delete(e.registroId); }
    else if (e.acao === "alterar") {
      if (r.msOriginal == null) { r.msOriginal = r.ms; r.tipoOriginal = r.tipo; }
      r.ms = e.emNovo; r.tipo = e.tipo || r.tipo; r.editado = true; r.motivoEdicao = e.motivo; r.editadoPorNome = e.porNome; r.editadoEmMs = e.ms;
    }
  }
  return { efetivos: [...base.values()].sort((a, b) => a.ms - b.ms), anulados };
}

// valida uma edição antes de gravar; devolve texto de erro ou null
export function validarEdicao({ acao, emNovo, motivo }, agoraMs, maxDias = 1830) {
  if (!ACOES_EDICAO[acao]) return "Ação inválida.";
  if (!motivo || motivo.trim().length < 5) return "Explique o motivo (mínimo 5 letras).";
  if (motivo.trim().length > 200) return "Motivo muito longo (máximo 200).";
  if (acao !== "anular") {
    if (!Number.isFinite(emNovo)) return "Informe dia e hora.";
    if (emNovo > agoraMs) return "O horário não pode estar no futuro.";
    if (agoraMs - emNovo > maxDias * 864e5) return "Horário fora do período de 5 anos.";
  }
  return null;
}
