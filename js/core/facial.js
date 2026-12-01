// Comparação de rostos (funções puras). O "modelo" do rosto é uma lista de 128 números, não uma foto.
export const LIMIAR = 0.5;   // distância máxima para ser a mesma pessoa (o padrão da biblioteca é 0,6; 0,5 é mais rígido)
export const arred4 = (n) => Math.round(n * 1e4) / 1e4;
export const validoModelo = (d) => Array.isArray(d) && d.length === 128 && d.every(Number.isFinite);
export const distancia = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0));
export const mediaDescritores = (ds) => ds[0].map((_, i) => ds.reduce((s, d) => s + d[i], 0) / ds.length);
// As amostras do cadastro precisam parecer a mesma pessoa entre si (evita cadastrar com rosto tremido ou de duas pessoas)
export const consistente = (ds, max = 0.45) => ds.every((a, i) => ds.every((b, j) => i >= j || distancia(a, b) <= max));
export const reconhece = (vivo, modelo) => { const d = distancia(vivo, modelo); return { ok: d < LIMIAR, dist: d }; };
