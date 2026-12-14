// Clica em todas as abas de cada módulo e em "Novo/Nova" para conferir que nada quebra. Uso: node percorrer.mjs <app>
import { iniciar } from "./harness.mjs";
const H = await iniciar(process.argv[2]); let abas = 0, janelas = 0; const falhas = [];
const MODS = ["inicio", "rotinas", "portal", "tarefas", "estoque", "cardapio", "equipe", "caixa", "contas", "financeiro", "societario", "fornecedores", "patrimonio", "relatorios", "assistente", "backup", "usuarios"];
for (const vp of ["desktop", "mobile"]) { const { ctx, page, erros } = await H.contexto(vp);
  for (const m of MODS) {
    await page.goto(`${H.O}/app.html#/${m}`); await page.reload(); await page.waitForTimeout(700);
    const n = await page.locator("#abas .btn-alt").count();
    for (let i = 0; i < n; i++) { await page.locator("#abas .btn-alt").nth(i).click(); await page.waitForTimeout(250); abas++; }
    for (const re of [/^Nov[oa]/, /Personalizar/]) { const b = page.locator("#conteudo button", { hasText: re }).first(); if (await b.count()) { await b.click(); await page.waitForTimeout(300); if (await page.locator("dialog[open]").count()) { janelas++; await page.keyboard.press("Escape"); await page.waitForTimeout(150); } } }
    if (erros.length) { falhas.push(`${vp} ${m}: ${erros.join(" ; ")}`); erros.length = 0; }
    const sw = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth); if (sw) falhas.push(`${vp} ${m}: rolagem horizontal após interações`);
  }
  // navegação pelo menu
  await page.goto(`${H.O}/app.html#/inicio`); await page.reload(); await page.waitForTimeout(600);
  if (vp === "mobile") { await page.click("#mais"); await page.waitForTimeout(300); }
  await page.locator('#menu a[data-k="contas"]').click(); await page.waitForTimeout(500);
  if (!(await page.evaluate(() => location.hash === "#/contas" && document.querySelector("#titulo").textContent === "Contas"))) falhas.push(`${vp}: menu não navegou`);
  if (vp === "mobile" && (await page.evaluate(() => document.querySelector("#lateral").classList.contains("aberta")))) falhas.push("gaveta não fechou após navegar");
  await ctx.close(); }
console.log({ abas, janelas, falhas }); await H.fechar();
