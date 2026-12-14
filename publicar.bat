@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul
title ALT BURGUER - Publicar no GitHub
cd /d "%~dp0"
echo.
echo ===== ALT BURGUER: enviar atualizacoes para o GitHub =====
echo.

where git >nul 2>nul
if errorlevel 1 goto semgit

if not exist ".gitignore" (
  > ".gitignore" echo *.zip
  >> ".gitignore" echo Thumbs.db
  >> ".gitignore" echo .vscode/
)

if exist ".git" goto temrepo
echo Primeira vez: vamos ligar esta pasta ao seu repositorio do GitHub.
echo O repositorio precisa estar VAZIO (sem README).
echo.
set /p REPO=Cole o endereco do repositorio (termina em .git): 
if "!REPO!"=="" goto fim
git init -b main
git remote add origin "!REPO!"

:temrepo
set "GNAME="
for /f "delims=" %%i in ('git config user.name') do set "GNAME=%%i"
if defined GNAME goto temnome
echo.
set /p GN=Seu nome: 
set /p GE=Seu e-mail do GitHub: 
git config user.name "!GN!"
git config user.email "!GE!"

:temnome
git add -A
git diff --cached --quiet
if not errorlevel 1 goto semmudanca
set "AGORA=%date% %time:~0,5%"
git commit -m "Atualizacao !AGORA!"
echo.
echo Enviando para o GitHub (na primeira vez pode abrir uma janela para voce entrar na sua conta)...
git push -u origin main
if errorlevel 1 goto erro
echo.
echo ===== PRONTO! Atualizacoes enviadas. =====
echo O site no GitHub Pages atualiza em 1 a 2 minutos.
echo Lembre: se houve mudanca no arquivo firestore.rules, publique-o tambem no console do Firebase.
goto fim

:semmudanca
echo.
echo Nao ha nenhuma mudanca nova para enviar.
goto fim

:semgit
echo O Git nao esta instalado neste computador.
echo Baixe em https://git-scm.com/download/win , instale (pode clicar em Next em tudo) e abra este arquivo de novo.
goto fim

:erro
echo.
echo ===== NAO FOI POSSIVEL ENVIAR =====
echo Copie as mensagens acima e me mande para eu ajudar.

:fim
echo.
pause
