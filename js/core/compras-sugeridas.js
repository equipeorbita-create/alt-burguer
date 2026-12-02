// Lista de compras automática e alerta de CMV. Funções puras (sem Firebase).
import { criarCalc, indicadores } from "./custos.js";
import { estoqueDe } from "./estoque-calc.js";

const r3 = (n) => Math.round(n * 1000) / 1000;
const norm = (s) => String(s || "").trim().toLowerCase();

// Último local/fornecedor onde cada insumo foi comprado (olhando as compras mais recentes primeiro)
export function ultimoFornecedor(compras) {
  const m = {};
  [...compras].sort((a, b) => String(b.data || "").localeCompare(String(a.data || ""))).forEach((c) => (c.itens || []).forEach((i) => { if (i.insumoId && !m[i.insumoId] && c.local) m[i.insumoId] = c.local; }));
  return m;
}

// vezes = repor até quantas vezes o estoque mínimo (2 = comprar o suficiente para ficar com o dobro do mínimo)
export function sugerirCompras({ insumos, lotes, compras, fornecedores = [], custos = {}, vezes = 2 }) {
  const forn = ultimoFornecedor(compras), itens = [];
  for (const i of insumos) {
    if (i.ativo === false || !(i.estoqueMinimo > 0) || !(i.qtdEmbalagem > 0)) continue;
    const atual = estoqueDe(lotes, i.id);
    if (!(atual < i.estoqueMinimo)) continue;
    const alvo = Math.max(i.estoqueMinimo * vezes, i.estoqueMinimo), faltante = Math.max(alvo - atual, 0);
    const emb = Math.max(1, Math.ceil(r3(faltante / i.qtdEmbalagem)));
    const preco = custos[i.id]?.precoEmbalagem;
    itens.push({ insumoId: i.id, nome: i.nome, unidade: i.unidade, qtdEmbalagem: i.qtdEmbalagem, atual: r3(atual), minimo: i.estoqueMinimo, emb, preco: preco > 0 ? preco : null, total: preco > 0 ? Math.round(preco * emb * 100) / 100 : null, local: forn[i.id] || "" });
  }
  const grupos = new Map();
  for (const it of itens.sort((a, b) => a.nome.localeCompare(b.nome))) {
    const k = it.local || "";
    if (!grupos.has(k)) { const f = fornecedores.find((x) => norm(x.nome) === norm(k)); grupos.set(k, { local: k, telefone: f?.telefone || "", itens: [] }); }
    grupos.get(k).itens.push(it);
  }
  return [...grupos.values()].sort((a, b) => (a.local === "") - (b.local === "") || a.local.localeCompare(b.local));
}

export const totalGrupo = (g, sel = null) => Math.round(g.itens.filter((i) => !sel || sel(i)).reduce((s, i) => s + (i.total || 0), 0) * 100) / 100;

export function mensagemPedido(grupo, itens, loja = "ALT BURGUER") {
  const n = (x) => String(x).replace(".", ",");
  return `Olá${grupo.local ? ", " + grupo.local : ""}! Aqui é da ${loja}. Gostaria de pedir:\n` + itens.map((i) => `• ${n(i.emb)} × ${i.nome} (embalagem ${n(i.qtdEmbalagem)} ${i.unidade})`).join("\n") + "\nPode confirmar disponibilidade e prazo de entrega? Obrigado!";
}
export function linkWhatsApp(telefone, texto) {
  const d = String(telefone || "").replace(/\D/g, "");
  return `https://wa.me/${d ? (d.length <= 11 ? "55" : "") + d : ""}?text=${encodeURIComponent(texto)}`;
}

// ---------- CMV ----------
export const metaDe = (r, precos, cfg) => precos[r.id]?.metaCMV ?? cfg?.metaCMVporCategoria?.[r.categoria] ?? cfg?.metaCMV ?? 30;

// pratos ativos, com preço, cujo CMV passou da meta. customs pode trazer custos novos (ex.: depois de uma compra).
export function pratosAcima({ insumos, receitas, custos, precos, cfg }) {
  const calc = criarCalc({ insumos, receitas, custos }), out = [];
  for (const r of receitas) {
    if (r.tipo !== "prato" || r.ativo === false) continue;
    const preco = precos[r.id]?.precoVenda, c = calc.custoReceita(r);
    if (!(preco > 0) || c.incompleto) continue;
    const meta = metaDe(r, precos, cfg), ind = indicadores({ custo: c.total, preco, meta, taxasPct: cfg?.taxasPct || 0 });
    if (ind.cmv > meta) out.push({ id: r.id, nome: r.nome, cmv: ind.cmv, meta, custo: c.total, preco, sugerido: ind.sugerido });
  }
  return out.sort((a, b) => (b.cmv - b.meta) - (a.cmv - a.meta));
}
// pratos que NÃO estavam acima da meta e passaram a estar
export const novosAcima = (antes, depois) => { const s = new Set(antes.map((p) => p.id)); return depois.filter((p) => !s.has(p.id)); };
// aplica os novos custos unitários (insumoId -> custo por unidade base) sobre o mapa de custos
export const comNovosCustos = (custos, novos) => { const o = { ...custos }; for (const [id, v] of Object.entries(novos)) o[id] = { ...(o[id] || {}), custoUnitario: v }; return o; };
