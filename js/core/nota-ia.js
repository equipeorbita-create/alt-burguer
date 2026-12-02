// Leitura de nota fiscal por IA (foto ou PDF). Funções puras: pedem o texto da IA e o transformam no mesmo formato do XML (parseNFe).
import { DRIVE_URL } from "../drive-config.js";

const num = (v) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  let s = String(v ?? "").replace(/[^\d,.\-]/g, "");
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (s.includes(",")) s = s.replace(",", ".");
  const n = parseFloat(s); return Number.isFinite(n) ? n : 0;
};
const r2 = (n) => Math.round(n * 100) / 100;

// Aceita a resposta crua da IA (pode vir com ```json ... ```)
export function extrairJSON(txt) {
  const s = String(txt || "").replace(/```json|```/gi, "");
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("IA_SEM_JSON");
  try { return JSON.parse(s.slice(a, b + 1)); } catch (e) { throw new Error("IA_SEM_JSON"); }
}

// Devolve o mesmo formato de parseNFe + avisos de conferência
export function normalizarLeitura(j) {
  const itens = (Array.isArray(j?.itens) ? j.itens : []).map((i) => {
    const qCom = num(i.quantidade) || (num(i.valor_total) > 0 ? 1 : 0), vProd = r2(num(i.valor_total) || num(i.valor_unitario) * qCom), vDesc = r2(num(i.desconto));
    return { cProd: String(i.codigo || "").trim().slice(0, 40), ean: String(i.ean || "").replace(/\D/g, ""), xProd: String(i.descricao || "").trim().slice(0, 120),
      uCom: String(i.unidade || "UN").trim().toUpperCase().slice(0, 6), qCom, vUnCom: num(i.valor_unitario) || (qCom ? r2(vProd / qCom) : 0), vProd, vDesc };
  }).filter((i) => i.xProd && i.qCom > 0 && i.vProd > 0).slice(0, 50);
  if (!itens.length) throw new Error("IA_SEM_ITENS");
  const soma = r2(itens.reduce((s, i) => s + i.vProd - i.vDesc, 0)), total = r2(num(j.total)) || soma;
  const avisos = [];
  if (Math.abs(soma - total) > Math.max(1, total * 0.02)) avisos.push(`A soma dos itens (${soma.toFixed(2).replace(".", ",")}) não bate com o total da nota (${total.toFixed(2).replace(".", ",")}). Algum item pode ter sido lido errado ou faltar.`);
  const d = String(j.data || ""), data = /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : (/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d) ? d.replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, "$3-$2-$1") : "");
  return { nf: { chave: "", numero: String(j.numero || "").replace(/\D/g, "").slice(0, 12), serie: "", emissao: data, emitente: String(j.emitente || "").trim().slice(0, 100), cnpj: String(j.cnpj || "").replace(/\D/g, ""), total, itens }, avisos };
}

export const iaConfigurada = () => /^https:\/\/script\.google\.com\//.test(DRIVE_URL);

export const MSG_IA = {
  IA_SEM_JSON: "A IA não conseguiu ler essa nota. Tente uma foto mais nítida, reta e bem iluminada.",
  IA_SEM_ITENS: "Não encontrei itens na nota. Tente uma foto mais nítida ou use o XML.",
  IA_NAO_CONFIGURADA: "A leitura por IA ainda não foi configurada (chave do Gemini no Apps Script). Veja o guia.",
  IA_LIMITE: "O limite gratuito da IA foi atingido por agora. Tente de novo mais tarde.",
  IA_NAO_LIBERADA: "O assistente ainda não foi liberado para o seu perfil pelos sócios.",
  IA_FALHOU: "A IA não respondeu. Verifique a internet e tente de novo."
};
