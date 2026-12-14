// Uso: node shoot.mjs <pastaDoApp> <saida> [perfil=u_davi]   (env: VP=desktop,mobile,w320  ONLY=inicio,estoque  FULL=1)
import fs from "node:fs"; import path from "node:path";
import { iniciar, vpDe } from "./harness.mjs";
const [root, out, uid = "u_davi"] = process.argv.slice(2);
const MODS = ["inicio", "rotinas", "portal", "tarefas", "estoque", "cardapio", "equipe", "caixa", "contas", "financeiro", "societario", "fornecedores", "patrimonio", "relatorios", "assistente", "backup", "usuarios"];
const only = process.env.ONLY ? process.env.ONLY.split(",") : MODS, vps = (process.env.VP || "desktop,mobile").split(",");
const H = await iniciar(root, uid), rel = [];
for (const vp of vps) {
  fs.mkdirSync(path.join(out, vp), { recursive: true });
  const { ctx, page, erros } = await H.contexto(vp);
  for (const m of only) {
    erros.length = 0;
    await page.goto(`${H.O}/app.html#/${m}`); await page.reload(); await page.waitForTimeout(900);
    const info = await page.evaluate(() => { const W = innerWidth; const bad = [...document.querySelectorAll("#conteudo *, #topbar *, #bottom *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > W + 1 && !e.closest(".kanban,.overflow-x-auto,dialog,table,#abas"); }).slice(0, 3).map((e) => e.tagName + "." + String(e.className).slice(0, 40)); return { sw: document.documentElement.scrollWidth, W, bad }; });
    if (!process.env.NOSHOT) await page.screenshot({ path: path.join(out, vp, `${m}.png`), fullPage: !!process.env.FULL });
    rel.push({ vp, m, hscroll: info.sw > info.W, bad: info.bad, erros: [...erros] });
  }
  await ctx.close();
}
fs.writeFileSync(path.join(out, "relatorio.json"), JSON.stringify(rel, null, 1));
for (const r of rel) if (r.hscroll || r.bad.length || r.erros.length) console.log(r.vp, r.m, r.hscroll ? "HSCROLL" : "", r.bad.join("|"), r.erros.join(" ; "));
console.log("fim", rel.length); await H.fechar();
