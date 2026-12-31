import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const bundled = await esbuild.build({
  entryPoints: ['src/app.ts'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2022',
  loader: { '.svg': 'text' },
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
      --ag-blue: #2da8ff;
      --ag-green: #34ce62;
      --ag-yellow: #ffd612;
      --ag-coral: #f85c5c;
      --ag-blue-ink: #1d4ed8;
      --ag-green-ink: #047857;
      --ag-amber-ink: #b45309;
      --ag-coral-ink: #be123c;
      --ag-blue-soft: rgba(45, 168, 255, 0.12);
      --ag-blue-border: rgba(45, 168, 255, 0.34);
      --ag-green-soft: rgba(52, 206, 98, 0.12);
      --ag-green-border: rgba(52, 206, 98, 0.34);
      --ag-amber-soft: rgba(245, 158, 11, 0.13);
      --ag-amber-border: rgba(245, 158, 11, 0.38);
      --ag-coral-soft: rgba(248, 92, 92, 0.12);
      --ag-coral-border: rgba(248, 92, 92, 0.34);
    }
    @media (prefers-color-scheme: dark) {
      :root:not([data-theme="light"]) {
        --ag-blue-ink: #7dd3fc;
        --ag-green-ink: #6ee7b7;
        --ag-amber-ink: #fcd34d;
        --ag-coral-ink: #fda4af;
        --ag-blue-soft: rgba(45, 168, 255, 0.16);
        --ag-green-soft: rgba(52, 206, 98, 0.16);
        --ag-amber-soft: rgba(245, 158, 11, 0.18);
        --ag-coral-soft: rgba(248, 92, 92, 0.16);
      }
    }
    :root[data-theme="dark"] {
      --ag-blue-ink: #7dd3fc;
      --ag-green-ink: #6ee7b7;
      --ag-amber-ink: #fcd34d;
      --ag-coral-ink: #fda4af;
      --ag-blue-soft: rgba(45, 168, 255, 0.16);
      --ag-green-soft: rgba(52, 206, 98, 0.16);
      --ag-amber-soft: rgba(245, 158, 11, 0.18);
      --ag-coral-soft: rgba(248, 92, 92, 0.16);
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
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      padding-top: 2px;
    }
    .header-meta {
      position: absolute;
      top: 0;
      right: 0;
    }
    .brand-title {
      font-weight: 700;
      font-size: 14px;
      letter-spacing: 0.02em;
      color: var(--color-text-primary, #f2f2f2);
      line-height: 1.1;
    }
    .babel-mascot {
      display: flex;
      flex-direction: column;
      align-items: center;
      user-select: none;
    }
    /* Fixed vertical space above the fish so speech bubbles never cause layout shift */
    .babel-bubble-slot {
      height: 26px;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      margin-bottom: 2px;
      pointer-events: none;
    }
    .babel-bubble-svg {
      width: 34px;
      height: 23px;
      display: block;
      image-rendering: pixelated;
      transform-origin: bottom center;
      animation:
        babel-bubble-pop 0.24s cubic-bezier(0.22, 1.4, 0.36, 1) both,
        babel-bubble-float 2.4s ease-in-out 0.24s infinite;
    }
    .babel-bubble-svg.is-exiting {
      animation: babel-bubble-out 0.16s ease-in forwards;
    }
    .babel-bubble-svg .px-border {
      fill: var(--color-border-primary, #444);
    }
    .babel-bubble-svg .px-fill {
      fill: var(--color-background-secondary, #1e1e1e);
    }
    .babel-bubble-svg .px-ink {
      fill: var(--color-text-primary, #f2f2f2);
    }
    .babel-sprite {
      width: 60px;
      height: 44px;
      padding: 0;
      border: none;
      background: transparent;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      border-radius: 10px;
      transition: transform 0.2s ease;
    }
    .babel-sprite:hover {
      opacity: 1;
    }
    .babel-sprite:focus-visible {
      outline: 1px solid var(--color-ring-primary, #6ea8fe);
      outline-offset: 2px;
    }
    .babel-sprite svg {
      width: 100%;
      height: 100%;
      display: block;
      overflow: visible;
      image-rendering: pixelated;
    }
    /* Entrance animation when opening the Babel tab */
    .babel-mascot.is-entering .babel-sprite {
      animation: babel-swim-in 0.72s cubic-bezier(0.22, 1.25, 0.36, 1) both;
    }
    /* Ready lean when hovering/focusing "Melhorar prompt" */
    .babel-mascot.is-ready:not(.is-entering) .babel-sprite {
      transform: translateX(3px) rotate(-6deg) scale(1.05);
    }
    /* Idle & reactive mascot animations */
    .babel-mascot #babel-fish {
      transform-box: fill-box;
      transform-origin: center;
      animation: babel-float 2.8s ease-in-out infinite;
    }
    .babel-mascot #babel-eyelids {
      opacity: 0;
      animation: babel-blink 4.5s steps(1, end) infinite;
    }
    .babel-mascot #babel-bubble-blue,
    .babel-mascot #babel-bubble-green,
    .babel-mascot #babel-bubble-coral {
      transform-box: fill-box;
      transform-origin: center;
    }
    .babel-mascot #babel-bubble-coral {
      animation: babel-bubble-stream 2.6s ease-out 0s infinite;
    }
    .babel-mascot #babel-bubble-green {
      animation: babel-bubble-stream 3.0s ease-out 0.85s infinite;
    }
    .babel-mascot #babel-bubble-blue {
      animation: babel-bubble-stream 3.3s ease-out 1.7s infinite;
    }
    .babel-mascot[data-state="loading"] #babel-fish {
      animation: babel-float-fast 1.1s ease-in-out infinite;
    }
    .babel-mascot[data-state="loading"] #babel-bubble-coral {
      animation: babel-bubble-stream-fast 1.0s ease-out 0s infinite;
    }
    .babel-mascot[data-state="loading"] #babel-bubble-green {
      animation: babel-bubble-stream-fast 1.0s ease-out 0.32s infinite;
    }
    .babel-mascot[data-state="loading"] #babel-bubble-blue {
      animation: babel-bubble-stream-fast 1.0s ease-out 0.64s infinite;
    }
    .babel-mascot.is-pulsing .babel-sprite {
      animation: babel-hop 0.28s cubic-bezier(0.22, 1.35, 0.36, 1);
    }
    .babel-mascot.is-shaking .babel-sprite {
      animation: babel-shake 0.32s ease-in-out;
    }
    .babel-dot-1 { animation: babel-dot-wave 1s ease-in-out infinite; }
    .babel-dot-2 { animation: babel-dot-wave 1s ease-in-out 0.18s infinite; }
    .babel-dot-3 { animation: babel-dot-wave 1s ease-in-out 0.36s infinite; }
    .babel-sparkle-main { animation: babel-sparkle-pulse 0.85s ease-in-out infinite; }
    .babel-sparkle-mini { animation: babel-sparkle-pulse 0.85s ease-in-out 0.42s infinite; }

    @keyframes babel-swim-in {
      0% { opacity: 0; transform: translateX(-28px) translateY(4px) rotate(-8deg) scale(0.88); }
      65% { opacity: 1; transform: translateX(4px) translateY(-2px) rotate(3deg) scale(1.04); }
      100% { opacity: 1; transform: translateX(0) translateY(0) rotate(0deg) scale(1); }
    }
    @keyframes babel-float {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-2.4px); }
    }
    @keyframes babel-float-fast {
      0%, 100% { transform: translateY(0px) rotate(0deg); }
      50% { transform: translateY(-3px) rotate(-3deg); }
    }
    @keyframes babel-blink {
      0%, 95%, 100% { opacity: 0; }
      95.5%, 99% { opacity: 1; }
    }
    /* Bubbles rising from near the mouth in an upward zig-zag trajectory */
    @keyframes babel-bubble-stream {
      0% { transform: translate(-5px, 5px) scale(0.45); opacity: 0; }
      18% { transform: translate(-2.5px, 2.5px) scale(0.85); opacity: 0.95; }
      55% { transform: translate(1px, -1.5px) scale(1.05); opacity: 1; }
      82% { transform: translate(-1px, -5px) scale(0.95); opacity: 0.7; }
      100% { transform: translate(0.8px, -8px) scale(0.75); opacity: 0; }
    }
    @keyframes babel-bubble-stream-fast {
      0% { transform: translate(-5px, 5px) scale(0.5); opacity: 0; }
      22% { transform: translate(-2px, 1.5px) scale(0.95); opacity: 1; }
      65% { transform: translate(1.2px, -3.5px) scale(1.08); opacity: 0.95; }
      100% { transform: translate(-0.6px, -8.5px) scale(0.8); opacity: 0; }
    }
    @keyframes babel-hop {
      0% { transform: translateY(0px) scale(1); }
      45% { transform: translateY(-6px) scale(1.06); }
      100% { transform: translateY(0px) scale(1); }
    }
    @keyframes babel-shake {
      0%, 100% { transform: translateX(0px); }
      20% { transform: translateX(-5px) rotate(-4deg); }
      45% { transform: translateX(5px) rotate(4deg); }
      70% { transform: translateX(-3px) rotate(-2deg); }
      88% { transform: translateX(2px); }
    }
    @keyframes babel-bubble-pop {
      0% { opacity: 0; transform: translateY(4px) scale(0.65); }
      68% { opacity: 1; transform: translateY(-1px) scale(1.06); }
      100% { opacity: 1; transform: translateY(0px) scale(1); }
    }
    @keyframes babel-bubble-float {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-2px); }
    }
    @keyframes babel-bubble-out {
      0% { opacity: 1; transform: translateY(0px) scale(1); }
      100% { opacity: 0; transform: translateY(-2px) scale(0.85); }
    }
    @keyframes babel-dot-wave {
      0%, 60%, 100% { transform: translateY(0px); }
      30% { transform: translateY(-1.5px); }
    }
    @keyframes babel-sparkle-pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.35; }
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
      gap: 10px;
      padding: 7px 11px;
      border-radius: 11px;
      background: var(--color-background-primary, #121212);
      border: 1px solid var(--color-border-primary, #2e2e2e);
      cursor: pointer;
      user-select: none;
      font-size: 12px;
      font-weight: 600;
      color: var(--color-text-primary, #f2f2f2);
      transition: border-color 0.16s ease, background 0.16s ease, box-shadow 0.16s ease;
    }
    .filter-toggle:hover {
      border-color: var(--ag-blue-border);
    }
    .filter-toggle:focus-visible {
      outline: none;
      border-color: var(--ag-blue);
      box-shadow: 0 0 0 2px var(--ag-blue-soft);
    }
    .filter-toggle.is-open {
      border-color: var(--ag-blue-border);
      background: var(--ag-blue-soft);
    }
    .filter-toggle-left {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .ag-dots {
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }
    .ag-dot {
      width: 7px;
      height: 7px;
      border-radius: 999px;
      display: inline-block;
    }
    .ag-dot.blue { background: var(--ag-blue); }
    .ag-dot.green { background: var(--ag-green); }
    .ag-dot.coral { background: var(--ag-coral); }
    .filter-toggle-right {
      display: inline-flex;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
      min-width: 0;
      flex: 1 1 auto;
      flex-wrap: nowrap;
      overflow: hidden;
    }
    .filter-summary {
      display: inline-flex;
      align-items: center;
      justify-content: flex-end;
      flex-wrap: nowrap;
      gap: 4px;
      min-width: 0;
      overflow: hidden;
    }
    .filter-toggle.is-open .filter-summary {
      display: none;
    }
    .summary-tag {
      display: inline-flex;
      align-items: center;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
      line-height: 1.3;
      white-space: nowrap;
      flex-shrink: 0;
      border: 1px solid transparent;
    }
    .summary-tag.tag-blue {
      flex-shrink: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      display: inline-block;
      background: var(--ag-blue-soft);
      color: var(--ag-blue-ink);
      border-color: var(--ag-blue-border);
    }
    .summary-tag.tag-green {
      background: var(--ag-green-soft);
      color: var(--ag-green-ink);
      border-color: var(--ag-green-border);
    }
    .summary-tag.tag-amber {
      background: var(--ag-amber-soft);
      color: var(--ag-amber-ink);
      border-color: var(--ag-amber-border);
    }
    .summary-tag.tag-coral {
      background: var(--ag-coral-soft);
      color: var(--ag-coral-ink);
      border-color: var(--ag-coral-border);
    }
    .filter-chevron {
      width: 14px;
      height: 14px;
      flex-shrink: 0;
      color: var(--color-text-secondary, #9e9e9e);
      transition: transform 0.18s ease;
    }
    .filter-toggle.is-open .filter-chevron {
      transform: rotate(180deg);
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
      grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
      gap: 10px;
    }
    .chip-group {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
    }
    .chip {
      padding: 4px 10px;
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
      border-color: var(--ag-blue-border);
      color: var(--ag-blue-ink);
      outline: none;
    }
    .chip.active {
      background: #2563eb;
      color: #ffffff;
      border-color: #2563eb;
      font-weight: 600;
    }
    .segmented-group {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(0, 1fr);
      gap: 3px;
      padding: 3px;
      border-radius: 9px;
      background: var(--color-background-primary, #121212);
      border: 1px solid var(--color-border-primary, #2e2e2e);
    }
    .seg-btn {
      padding: 4px 6px;
      font-size: 11.5px;
      font-weight: 500;
      border-radius: 6px;
      border: 1px solid transparent;
      background: transparent;
      color: var(--color-text-secondary, #9e9e9e);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      cursor: pointer;
      transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease;
    }
    .seg-btn:hover,
    .seg-btn:focus-visible {
      color: var(--color-text-primary, #f2f2f2);
      outline: none;
    }
    .seg-btn.active {
      font-weight: 600;
      background: var(--color-background-secondary, #1e1e1e);
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
    }
    .segmented-group[data-tone="blue"] .seg-btn.active {
      color: var(--ag-blue-ink);
      border-color: var(--ag-blue-border);
      background: var(--ag-blue-soft);
    }
    .segmented-group[data-tone="green"] .seg-btn.active {
      color: var(--ag-green-ink);
      border-color: var(--ag-green-border);
      background: var(--ag-green-soft);
    }
    .segmented-group[data-tone="amber"] .seg-btn.active {
      color: var(--ag-amber-ink);
      border-color: var(--ag-amber-border);
      background: var(--ag-amber-soft);
    }
    .segmented-group[data-tone="coral"] .seg-btn.active {
      color: var(--ag-coral-ink);
      border-color: var(--ag-coral-border);
      background: var(--ag-coral-soft);
    }
    .filter-desc {
      height: 34px;
      font-size: 11px;
      line-height: 1.4;
      color: var(--color-text-secondary, #9e9e9e);
      overflow: hidden;
      transition: color 0.12s ease;
    }
    .filter-desc.is-preview {
      color: var(--color-text-primary, #f2f2f2);
    }
    .cta-gradient-wrap {
      width: 100%;
      padding: 1.5px;
      border-radius: 10px;
      background: linear-gradient(135deg, var(--ag-blue), var(--ag-green), var(--ag-yellow), var(--ag-coral));
    }
    .cta-primary-btn {
      width: 100%;
      justify-content: space-between;
      padding: 8px 12px;
      border-radius: 8.5px;
      border: none;
      background: var(--color-background-inverse, #18181b);
      color: var(--color-text-inverse, #ffffff);
      font-size: 12.5px;
      font-weight: 600;
    }
    .cta-left {
      display: inline-flex;
      align-items: center;
      gap: 7px;
    }
    .cta-sparkle {
      width: 13px;
      height: 13px;
      flex-shrink: 0;
    }
    .cta-kbd {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11px;
      font-weight: 500;
      padding: 1px 6px;
      border-radius: 5px;
      background: rgba(127, 127, 127, 0.24);
      opacity: 0.88;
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
      <div id="mascot-mount"></div>
      <div class="brand-title">Babel</div>
      <div class="header-meta">
        <span id="model-badge" class="badge" style="display:none"></span>
      </div>
    </div>

    <div class="card">
      <div>
        <label for="prompt-input">Seu rascunho</label>
        <textarea id="prompt-input" placeholder="Escreva ou cole aqui o prompt que você quer melhorar..."></textarea>
      </div>

      <div id="filter-toggle" class="filter-toggle" role="button" tabindex="0" aria-expanded="false">
        <span class="filter-toggle-left">
          <span class="ag-dots" aria-hidden="true">
            <span class="ag-dot blue"></span>
            <span class="ag-dot green"></span>
            <span class="ag-dot coral"></span>
          </span>
          <span id="filter-toggle-label">Ajustar filtros</span>
        </span>
        <span class="filter-toggle-right">
          <span id="filter-summary" class="filter-summary"></span>
          <svg class="filter-chevron" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4 6l4 4 4-4"></path>
          </svg>
        </span>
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
              <label>Etapa</label>
              <div id="stage-chips" class="segmented-group" data-tone="blue" role="group" aria-label="Etapa"></div>
              <div id="stage-desc" class="filter-desc"></div>
            </div>
            <div class="filter-group">
              <label>Modo</label>
              <div id="mode-chips" class="segmented-group" data-tone="green" role="group" aria-label="Modo"></div>
              <div id="mode-desc" class="filter-desc"></div>
            </div>
            <div class="filter-group">
              <label>Detalhe</label>
              <div id="detail-chips" class="segmented-group" data-tone="amber" role="group" aria-label="Detalhe"></div>
              <div id="detail-desc" class="filter-desc"></div>
            </div>
            <div class="filter-group">
              <label>Idioma</label>
              <div id="language-chips" class="segmented-group" data-tone="coral" role="group" aria-label="Idioma"></div>
              <div id="language-desc" class="filter-desc"></div>
            </div>
          </div>
        </div>
      </div>

      <div class="actions">
        <div class="cta-gradient-wrap">
          <button id="improve-btn" class="cta-primary-btn" type="button">
            <span class="cta-left">
              <svg class="cta-sparkle" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M8 1.5l1.6 4.2 4.4 1.6-4.4 1.6L8 13.5l-1.6-4.6L2 7.3l4.4-1.6L8 1.5z"></path>
              </svg>
              <span id="improve-btn-label">Melhorar prompt</span>
            </span>
            <kbd class="cta-kbd">Ctrl ↵</kbd>
          </button>
        </div>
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
