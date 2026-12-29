import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const bundled = await esbuild.build({
  entryPoints: ['src/app.ts'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2022',
  write: false,
});

const jsCode = bundled.outputFiles[0].text;

const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Babel — Melhorador de Prompts</title>
  <style>
    :root {
      color-scheme: light dark;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 14px;
      background: var(--color-background-primary, #121212);
      color: var(--color-text-primary, #f2f2f2);
      font-family: var(--font-sans, system-ui, -apple-system, Segoe UI, Roboto, sans-serif);
      font-size: 13px;
      line-height: 1.45;
    }
    .shell {
      display: flex;
      flex-direction: column;
      gap: 12px;
      max-width: 820px;
      margin: 0 auto;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 600;
      font-size: 15px;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 500;
      background: var(--color-background-secondary, #1e1e1e);
      color: var(--color-text-secondary, #a8a8a8);
      border: 1px solid var(--color-border-primary, #2e2e2e);
    }
    .card {
      background: var(--color-background-secondary, #1b1b1b);
      border: 1px solid var(--color-border-primary, #2d2d2d);
      border-radius: 10px;
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    label {
      display: block;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--color-text-secondary, #a8a8a8);
      margin-bottom: 4px;
    }
    textarea, select {
      width: 100%;
      background: var(--color-background-primary, #121212);
      color: var(--color-text-primary, #f2f2f2);
      border: 1px solid var(--color-border-primary, #333);
      border-radius: 8px;
      padding: 8px 10px;
      font-family: inherit;
      font-size: 13px;
      outline: none;
    }
    textarea:focus, select:focus {
      border-color: var(--color-ring-primary, #6ea8fe);
    }
    textarea {
      resize: vertical;
      min-height: 76px;
    }
    #context-input {
      min-height: 48px;
    }
    #improved-output {
      min-height: 130px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 12.5px;
    }
    .filter-toggle {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 10px;
      border-radius: 8px;
      background: var(--color-background-primary, #121212);
      border: 1px solid var(--color-border-primary, #2e2e2e);
      cursor: pointer;
      user-select: none;
      font-size: 12px;
      font-weight: 600;
      color: var(--color-text-primary, #f2f2f2);
    }
    .filter-toggle:hover {
      border-color: var(--color-ring-primary, #6ea8fe);
    }
    .filter-summary {
      font-size: 11px;
      font-weight: 400;
      color: var(--color-text-secondary, #a8a8a8);
    }
    .filters-panel {
      display: none;
      flex-direction: column;
      gap: 10px;
      padding-top: 2px;
    }
    .filters-panel.open {
      display: flex;
    }
    .output-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 4px;
    }
    .output-header label {
      margin-bottom: 0;
    }
    .copy-inline-btn {
      padding: 4px 9px;
      font-size: 11.5px;
      font-weight: 600;
      border-radius: 6px;
      gap: 5px;
    }
    .copy-inline-btn svg {
      width: 13px;
      height: 13px;
      flex-shrink: 0;
    }
    .filters {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .filter-group {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }
    .filter-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
      gap: 10px;
    }
    .chip-group {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
    }
    .chip {
      padding: 4px 9px;
      font-size: 11.5px;
      font-weight: 500;
      border-radius: 999px;
      border: 1px solid var(--color-border-primary, #333);
      background: var(--color-background-primary, #121212);
      color: var(--color-text-secondary, #b5b5b5);
      cursor: pointer;
      transition: border-color 0.12s ease, background 0.12s ease, color 0.12s ease;
    }
    .chip:hover,
    .chip:focus-visible {
      border-color: var(--color-ring-primary, #6ea8fe);
      color: var(--color-text-primary, #f2f2f2);
      outline: none;
    }
    .chip.active {
      background: var(--color-background-inverse, #f2f2f2);
      color: var(--color-text-inverse, #121212);
      border-color: transparent;
      font-weight: 600;
    }
    .filter-desc {
      height: 32px;
      font-size: 11px;
      line-height: 1.4;
      color: var(--color-text-secondary, #9e9e9e);
      overflow: hidden;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      border-radius: 8px;
      padding: 7px 12px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      border: 1px solid var(--color-border-primary, #333);
      background: var(--color-background-tertiary, #262626);
      color: var(--color-text-primary, #f2f2f2);
      transition: opacity 0.15s ease;
    }
    button:hover:not(:disabled) { opacity: 0.9; }
    button:disabled { opacity: 0.5; cursor: not-allowed; }
    button.primary {
      background: var(--color-background-inverse, #f2f2f2);
      color: var(--color-text-inverse, #121212);
      border-color: transparent;
    }
    .hint {
      font-size: 11px;
      color: var(--color-text-secondary, #9a9a9a);
      margin-left: auto;
    }
    .status {
      display: none;
      font-size: 12px;
      color: var(--color-text-secondary, #a8a8a8);
    }
    .error {
      display: none;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--color-background-danger, #3a1616);
      color: var(--color-text-danger, #ffb4b4);
      border: 1px solid var(--color-border-danger, #6b2424);
      font-size: 12px;
      white-space: pre-wrap;
    }
    #result-section {
      display: none;
      flex-direction: column;
      gap: 10px;
    }
    .sub-box {
      display: none;
      padding: 8px 10px;
      border-radius: 8px;
      background: var(--color-background-primary, #121212);
      border: 1px solid var(--color-border-primary, #2e2e2e);
    }
    .sub-box p { margin: 0; }
    .sub-box ul {
      margin: 4px 0 0 18px;
      padding: 0;
    }
    .sub-box li { margin-bottom: 3px; }
  </style>
</head>
<body>
  <div class="shell">
    <div class="header">
      <div class="brand">Babel <span class="badge">Melhorador de Prompts</span></div>
      <span id="model-badge" class="badge" style="display:none"></span>
    </div>

    <div class="card">
      <div>
        <label for="prompt-input">Seu rascunho</label>
        <textarea id="prompt-input" placeholder="Escreva ou cole aqui o prompt que você quer melhorar..."></textarea>
      </div>

      <div id="filter-toggle" class="filter-toggle" role="button" tabindex="0" aria-expanded="false">
        <span id="filter-toggle-label">▸ Expandir filtros</span>
        <span id="filter-summary" class="filter-summary">Equilibrado · Reescrever · Equilibrado · Automático</span>
      </div>

      <div id="filters-panel" class="filters-panel">
        <div>
          <label for="context-input">Contexto (opcional)</label>
          <textarea id="context-input" placeholder="Ex.: stack, restrições, público-alvo, formato esperado..."></textarea>
        </div>

        <div class="filters">
          <div class="filter-group">
            <label>Estilo</label>
            <div id="style-chips" class="chip-group" role="group" aria-label="Estilo"></div>
            <div id="style-desc" class="filter-desc"></div>
          </div>
          <div class="filter-row">
            <div class="filter-group">
              <label>Modo</label>
              <div id="mode-chips" class="chip-group" role="group" aria-label="Modo"></div>
              <div id="mode-desc" class="filter-desc"></div>
            </div>
            <div class="filter-group">
              <label>Detalhe</label>
              <div id="detail-chips" class="chip-group" role="group" aria-label="Detalhe"></div>
              <div id="detail-desc" class="filter-desc"></div>
            </div>
            <div class="filter-group">
              <label>Idioma</label>
              <div id="language-chips" class="chip-group" role="group" aria-label="Idioma"></div>
              <div id="language-desc" class="filter-desc"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="actions">
        <button id="improve-btn" class="primary" type="button">Melhorar prompt</button>
        <span class="hint">Ctrl+Enter para gerar</span>
      </div>
      <div id="status-bar" class="status"></div>
      <div id="error-box" class="error"></div>
    </div>

    <div id="result-section" class="card">
      <div id="diagnosis-box" class="sub-box">
        <label>Diagnóstico</label>
        <p id="diagnosis-text"></p>
      </div>

      <div>
        <div class="output-header">
          <label for="improved-output">Prompt melhorado (editável antes de aprovar)</label>
          <button id="copy-btn" class="copy-inline-btn" type="button" title="Copiar prompt melhorado">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
            <span id="copy-btn-label">Copiar</span>
          </button>
        </div>
        <textarea id="improved-output"></textarea>
      </div>

      <div class="actions">
        <button id="send-btn" class="primary" type="button" style="display:none">Aprovar e enviar</button>
        <button id="context-btn" type="button" style="display:none">Usar como contexto</button>
      </div>

      <div id="changes-box" class="sub-box">
        <label>Principais melhorias</label>
        <ul id="changes-list"></ul>
      </div>

      <div id="questions-box" class="sub-box">
        <label>Perguntas em aberto</label>
        <ul id="questions-list"></ul>
      </div>
    </div>
  </div>
  <script>${jsCode}</script>
</body>
</html>
`;

const outDir = path.resolve('..', 'assets');
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, 'babel-app.html');
fs.writeFileSync(outFile, html, 'utf8');
console.log(`Built ${outFile} (${Buffer.byteLength(html, 'utf8')} bytes)`);
