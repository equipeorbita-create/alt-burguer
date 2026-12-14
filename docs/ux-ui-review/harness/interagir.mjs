// Prints de estados: gaveta, busca, menu recolhido, janela de cadastro, login. Uso: node interagir.mjs <app> <saida>
import fs from "node:fs"; import path from "node:path"; import { iniciar } from "./harness.mjs";
const [root, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const H = await iniciar(root); const sh = (p, n) => p.screenshot({ path: path.join(out, n + ".png") });
{ const { ctx, page } = await H.contexto("mobile");
  await page.goto(`${H.O}/app.html#/inicio`); await page.reload(); await page.waitForTimeout(700);
  await page.click("#mais"); await page.waitForTimeout(400); await sh(page, "mobile-gaveta");
  await page.click("#scrim", { position: { x: 380, y: 400 } }); await page.waitForTimeout(300);
  await page.click("#buscar"); await page.fill("#bsq", "comp"); await page.waitForTimeout(300); await sh(page, "mobile-busca");
  await page.keyboard.press("Escape");
  await page.goto(`${H.O}/app.html#/estoque`); await page.waitForTimeout(700);
  await page.click("#raiz >> text=Novo insumo"); await page.waitForTimeout(500); await sh(page, "mobile-janela");
  await ctx.close(); }
{ const { ctx, page } = await H.contexto("desktop");
  await page.goto(`${H.O}/app.html#/inicio`); await page.reload(); await page.waitForTimeout(700);
  await page.keyboard.press("Control+k"); await page.fill("#bsq", "est"); await page.waitForTimeout(300); await sh(page, "desktop-busca");
  await page.keyboard.press("Escape"); await page.click("#recolher"); await page.waitForTimeout(400); await sh(page, "desktop-menu-recolhido");
  await page.goto(`${H.O}/app.html#/estoque`); await page.waitForTimeout(700);
  await page.click("#raiz >> text=Novo insumo"); await page.waitForTimeout(500); await sh(page, "desktop-janela");
  await ctx.close(); }
{ const { ctx, page } = await H.contexto("mobile", false); await page.goto(`${H.O}/index.html`); await page.waitForTimeout(500); await sh(page, "mobile-login"); await ctx.close(); }
{ const { ctx, page } = await H.contexto("desktop", false); await page.goto(`${H.O}/index.html`); await page.waitForTimeout(500); await sh(page, "desktop-login"); await ctx.close(); }
await H.fechar(); console.log("ok");
