// Escala, folgas e frequência (funções puras). Usa o horário e os dias da ficha do funcionário + folgas lançadas pelos sócios.
import { diaSemana, somaDias } from "./rotinas.js";
import { diaFortaleza } from "./ponto.js";

export const TIPOS_FOLGA = { folga: "Folga", atestado: "Atestado", ferias: "Férias", extra: "Dia extra de trabalho" };
const hm = (s) => (/^\d{2}:\d{2}$/.test(s || "") ? s : "");
export const msDe = (dia, hhmm) => Date.parse(`${dia}T${hhmm}:00-03:00`);
const fimPrevistoMs = (dia, e, s) => { let f = msDe(dia, s); if (f <= msDe(dia, e)) f += 864e5; return f; };   // turno que passa da meia-noite

export function jornadaHoras(ficha = {}) {
  if (ficha.jornada > 0) return ficha.jornada;
  if (hm(ficha.horaEntrada) && hm(ficha.horaSaida)) return (fimPrevistoMs("2000-01-01", ficha.horaEntrada, ficha.horaSaida) - msDe("2000-01-01", ficha.horaEntrada)) / 36e5;
  return 0;
}

// O que está previsto para a pessoa neste dia (escala fixa da ficha + folgas e dias extras lançados)
export function previstoNoDia(ficha = {}, folgas = [], dia) {
  const f = folgas.find((x) => x.data === dia), temHorario = !!(hm(ficha.horaEntrada) && hm(ficha.horaSaida));
  if (f && f.tipo !== "extra") return { trabalha: false, folga: f.tipo, obs: f.obs || "" };
  if (f && f.tipo === "extra") return temHorario ? { trabalha: true, extra: true, entrada: ficha.horaEntrada, saida: ficha.horaSaida } : { trabalha: false, folga: null, semEscala: true };
  if (!temHorario || !(ficha.dias || []).length) return { trabalha: false, folga: null, semEscala: true };
  if (!(ficha.dias || []).includes(diaSemana(dia))) return { trabalha: false, folga: null, semEscala: false };
  return { trabalha: true, entrada: ficha.horaEntrada, saida: ficha.horaSaida };
}

// turnos: resultado de agruparTurnos. Status: folga | sem_escala | nao_escalado | futuro | aguardando | nao_chegou | falta | atraso | ok
export function analisarDia({ ficha, folgas = [], turnos = [], dia, agoraMs, tolMin = 10, tolExtraMin = 15 }) {
  const p = previstoNoDia(ficha, folgas, dia), reais = turnos.filter((t) => t.dia === dia && t.inicio != null), seg = reais.reduce((s, t) => s + (t.segundos || 0), 0);
  const base = { dia, segundos: seg, trabalhou: reais.length > 0 };
  if (!p.trabalha) return { ...base, status: p.folga ? "folga" : p.semEscala ? "sem_escala" : "nao_escalado", folga: p.folga || null };
  const hoje = diaFortaleza(agoraMs);
  const out = { ...base, previstoEntrada: p.entrada, previstoSaida: p.saida, atrasoMin: 0, extraMin: 0, incompleto: reais.some((t) => t.incompleto) };
  if (!reais.length) {
    if (dia > hoje) return { ...out, status: "futuro" };
    if (dia < hoje) return { ...out, status: "falta" };
    if (agoraMs > fimPrevistoMs(dia, p.entrada, p.saida)) return { ...out, status: "falta" };
    return { ...out, status: agoraMs > msDe(dia, p.entrada) + tolMin * 6e4 ? "nao_chegou" : "aguardando" };
  }
  const primeiro = Math.min(...reais.map((t) => t.inicio)), atraso = Math.round((primeiro - msDe(dia, p.entrada)) / 6e4);
  out.atrasoMin = atraso > tolMin ? atraso : 0;
  const j = jornadaHoras(ficha) * 3600;
  if (j > 0 && seg > j + tolExtraMin * 60) out.extraMin = Math.round((seg - j) / 60);
  return { ...out, status: out.atrasoMin ? "atraso" : "ok" };
}

export function analisarMes({ ficha, folgas = [], turnos = [], mes, agoraMs, tolMin, tolExtraMin }) {
  const [a, m] = mes.split("-").map(Number), n = new Date(Date.UTC(a, m, 0)).getUTCDate(), dias = [];
  for (let d = 1; d <= n; d++) dias.push(analisarDia({ ficha, folgas, turnos, dia: `${mes}-${String(d).padStart(2, "0")}`, agoraMs, tolMin, tolExtraMin }));
  const c = (s) => dias.filter((x) => x.status === s);
  const tot = { previstos: dias.filter((x) => ["ok", "atraso", "falta", "nao_chegou"].includes(x.status)).length, presentes: dias.filter((x) => ["ok", "atraso"].includes(x.status)).length,
    faltas: c("falta").length, atrasos: c("atraso").length, atrasoMin: c("atraso").reduce((s, x) => s + x.atrasoMin, 0), extraMin: dias.reduce((s, x) => s + (x.extraMin || 0), 0), folgas: c("folga").length, incompletos: dias.filter((x) => x.incompleto).length };
  return { dias, tot };
}

export const semana = (dia) => { const ini = somaDias(dia, -diaSemana(dia)); return Array.from({ length: 7 }, (_, i) => somaDias(ini, i)); };   // domingo a sábado
export const fmtMin = (m) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
