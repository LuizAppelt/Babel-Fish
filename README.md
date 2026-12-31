<div align="center">
  <img src="assets/babel-logo-animated.svg" alt="Babel-Fish Logo" width="144" height="114" />
  <h1>Babel-Fish</h1>
  <p><strong>Melhorador, auxiliar e revisador de prompts em Rust + MCP App — transforme rascunhos vagos em prompts claros, estruturados e prontos para uso sem sair do seu agente.</strong></p>

  <p>
    <a href="https://github.com/LuizAppelt/Babel-Fish/releases/latest">
      <img src="https://img.shields.io/github/v/release/LuizAppelt/Babel-Fish?style=flat-square&label=Release&color=f5b82e" alt="Release" />
    </a>
    <a href="https://github.com/LuizAppelt/Babel-Fish/actions/workflows/ci.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/LuizAppelt/Babel-Fish/ci.yml?branch=main&style=flat-square&label=CI" alt="CI" />
    </a>
    <img src="https://img.shields.io/badge/Rust-2021-DEA584?style=flat-square&logo=rust&logoColor=black" alt="Rust" />
    <img src="https://img.shields.io/badge/Tokio-Async-1C1C1C?style=flat-square&logo=rust&logoColor=white" alt="Tokio" />
    <img src="https://img.shields.io/badge/TypeScript-MCP_App-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/esbuild-Bundle-FFCF00?style=flat-square&logo=esbuild&logoColor=black" alt="esbuild" />
    <img src="https://img.shields.io/badge/MCP-stdio_%2B_UI-6E40C9?style=flat-square" alt="MCP" />
    <img src="https://img.shields.io/badge/Gemini_API-Interactions-8E75B2?style=flat-square&logo=googlegemini&logoColor=white" alt="Gemini API" />
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/License-MIT-34CE62?style=flat-square" alt="License MIT" />
    </a>
  </p>
</div>

---

## Por que o Babel-Fish existe?

Escrever bons prompts todos os dias cansa: quando você está no meio de uma tarefa técnica, acaba mandando instruções curtas ou ambíguas — e o modelo responde fora do alvo, fazendo você perder tempo corrigindo o rumo.

O **Babel-Fish** funciona como seu **auxiliar e revisador de prompts** direto dentro do chat do agente (como o **Antigravity**), com três pilares claros:

1. **Melhoria e revisão com contexto real**: reescreve ou analisa seu rascunho destacando pontos fracos, mudanças feitas e dúvidas abertas — sem inventar requisitos, arquivos ou APIs que você não pediu.
2. **Respeito ao momento da conversa**: diferencia **Nova conversa** (`first_prompt`) de **Continuação** (`follow_up`), eliminando o clássico *"Aja como um especialista..."* quando você só quer dar continuidade a um papo já em andamento.
3. **Ultraleve e resiliente**: um único executável nativo em **Rust** (`babel-fish.exe`) com a interface HTML embutida no binário, *hedged requests* em paralelo e *circuit breaker* com fallback automático entre modelos Gemini.

---

## Principais Funcionalidades

### Melhorador & Revisador de Prompts
- **Dois modos de atuação**:
  - `rewrite`: foca direto na versão refinada e estruturada do seu prompt.
  - `analyze`: faz primeiro um diagnóstico objetivo das fraquezas do rascunho e depois entrega a versão melhorada.
- **Presets de estilo + estilo livre**: `balanced`, `coding`, `architecture`, `debugging`, `research`, `writing`, `system-prompt`, `concise` ou instruções personalizadas.
- **Controle de detalhamento e idioma**: nível `concise` (Baixo), `balanced` (Médio) ou `detailed` (Alto), com detecção automática de idioma (`auto`) ou idioma fixo (`pt-BR`, `en`, etc.).
- **Estágio da conversa (`is_first_prompt`)**: evita boilerplate desnecessário em mensagens de continuação.

### Interface Interativa (MCP App) + Mascote Animado
- **UI embutida no servidor (`ui://babel/app.html`)**: funciona inline no chat (`show_babel`) ou no painel lateral (`open_babel`), sem precisar subir servidor web separado.
- **Mascote Babel Fish reativo**: sprite pixel-art animado com bolhas coloridas saindo da boca e reações em tempo real (digitando, filtrando, carregando, pronto, sucesso, celebração e erro).
- **Fluxo de revisão antes de enviar**: edite o prompt melhorado, revise o resumo de mudanças e perguntas em aberto, copie ou aprove direto para o chat.

### Engine Gemini Resiliente em Rust
- **API REST nativa do Gemini (`v1beta/interactions`)** com saída estruturada em JSON.
- **Hedged requests**: se o modelo principal demorar mais que `PROMPT_IMPROVER_HEDGE_DELAY_SECS` (padrão `6s`), o próximo modelo da fila é disparado em paralelo e vence quem responder primeiro.
- **Circuit breaker com cooldown**: modelos que falham entram em quarentena temporária (`120s` por padrão) para não travar as próximas chamadas.
- **Cadeia de fallback configurável**: lista personalizável via `GEMINI_FALLBACK_MODELS`.

---

## Arquitetura

O **Babel-Fish** empacota o servidor MCP (`stdio`) e a interface interativa em um único binário nativo, falando direto com a API REST do Gemini:

![Arquitetura do Babel-Fish](docs/babel-architecture.svg)

<details>
<summary><strong>Resumo dos componentes da arquitetura</strong></summary>

- **Servidor MCP (`src/mcp.rs` + `src/main.rs`)**: loop JSON-RPC 2.0 sobre `stdin`/`stdout` expondo `improve_prompt`, `show_babel`, `open_babel` e o recurso `ui://babel/app.html` (com HTML embutido via `include_str!`).
- **Contrato e Prompting (`src/provider.rs`)**: define a trait `PromptProvider`, regras de `first_prompt` vs. `follow_up`, presets de estilo e formatação em Markdown + `structuredContent`.
- **Configuração (`src/config.rs`)**: carrega variáveis de ambiente (`GEMINI_API_KEY`, lista de fallbacks, timeout, hedge delay, cooldown e prompt de sistema customizado por arquivo).
- **Cliente Gemini (`src/gemini.rs`)**: executa chamadas à API `v1beta/interactions` com schema JSON, ajuste automático de `thinking_level`, *hedged requests* e *circuit breaker* em memória.
- **Frontend MCP App (`ui/src/app.ts` + `ui/src/babel-mascot.ts` + `ui/build.mjs`)**: interface TypeScript empacotada com `esbuild` em um único arquivo autossuficiente (`assets/babel-app.html`).

</details>

---

## Preview

> Espaço reservado para capturas de tela e GIFs da interface do Babel-Fish.

| Mascote & Filtros (MCP App) | Prompt Melhorado & Diagnóstico |
| :---: | :---: |
| *(adicione um print ou GIF aqui)* | *(adicione um print ou GIF aqui)* |

---

## Estrutura do Projeto

```text
Babel-Fish/
├── .github/workflows/       # CI (cargo test + build UI) e Release automática do .exe
├── assets/
│   ├── babel_mascot.svg     # Mascote pixel-art usado na interface
│   ├── babel-logo-animated.svg  # Logo animado com bolhas para o README
│   └── babel-app.html       # Bundle HTML único embutido no binário Rust
├── docs/
│   └── babel-architecture.svg   # Diagrama de arquitetura
├── src/
│   ├── main.rs              # Ponto de entrada do servidor MCP stdio
│   ├── config.rs            # Leitura de variáveis de ambiente e defaults
│   ├── provider.rs          # Trait PromptProvider, presets e montagem de prompts
│   ├── gemini.rs            # Cliente Gemini Interactions + hedge + circuit breaker
│   └── mcp.rs               # Protocolo JSON-RPC 2.0, tools e MCP App resource
├── ui/
│   ├── src/
│   │   ├── app.ts           # Lógica da interface interativa MCP App
│   │   ├── babel-mascot.ts  # Máquina de estados e animações do mascote
│   │   └── svg.d.ts         # Tipagem para importação de SVG
│   ├── build.mjs            # Empacotador esbuild -> assets/babel-app.html
│   └── package.json
├── .env.example             # Modelo de variáveis de ambiente
├── mcp_config.example.json  # Modelo pronto para o mcp_config.json
├── Cargo.toml               # Manifesto Rust (gera babel-fish.exe)
└── LICENSE                  # Licença MIT
```

---

## Instalação e Configuração

Você pode instalar o **Babel-Fish** de três jeitos: baixando o `.exe` pronto, pedindo para o seu próprio agente configurar tudo, ou compilando do zero.

### Pré-requisito: Chave da API do Google Gemini

1. Crie ou copie sua chave gratuita em **[Google AI Studio — API Keys](https://aistudio.google.com/apikey)**.
2. Essa chave vai no campo `GEMINI_API_KEY` dentro do arquivo de configuração MCP do seu ambiente:
   - **Windows (Antigravity):**
     ```text
     %USERPROFILE%\.gemini\antigravity\mcp_config.json
     ```
     *(por exemplo: `C:\Users\SEU_USUARIO\.gemini\antigravity\mcp_config.json`)*
   - **macOS / Linux (Antigravity):**
     ```text
     ~/.gemini/antigravity/mcp_config.json
     ```
   - *(Opcional)* Se preferir, você também pode definir `GEMINI_API_KEY` como variável de ambiente do sistema operacional — o binário lê automaticamente.

---

### Opção 1 — Baixar `babel-fish.exe` pronto (Windows)

1. Acesse a **[última Release](https://github.com/LuizAppelt/Babel-Fish/releases/latest)** e baixe o arquivo `babel-fish.exe` (e, se quiser conferir a integridade, o `SHA256SUMS.txt`).
2. Salve o executável em uma pasta fixa, por exemplo:
   ```text
   C:\Users\SEU_USUARIO\.gemini\antigravity\bin\babel-fish.exe
   ```
3. Abra (ou crie) o arquivo `%USERPROFILE%\.gemini\antigravity\mcp_config.json` e adicione o servidor `babel-fish` (veja também [`mcp_config.example.json`](mcp_config.example.json)):

```json
{
  "mcpServers": {
    "babel-fish": {
      "command": "C:/Users/SEU_USUARIO/.gemini/antigravity/bin/babel-fish.exe",
      "env": {
        "GEMINI_API_KEY": "SUA_CHAVE_GEMINI_AQUI",
        "PROMPT_IMPROVER_DEFAULT_LANGUAGE": "auto",
        "PROMPT_IMPROVER_DEFAULT_STYLE": "balanced"
      }
    }
  }
}
```

4. Reinicie o Antigravity/cliente MCP para carregar as ferramentas `improve_prompt`, `show_babel` e `open_babel`.

---

### Opção 2 — Pedir para o seu agente configurar tudo

Copie e cole o comando abaixo no chat do seu agente (como o Antigravity), trocando apenas a sua chave:

```text
Instale e configure o servidor MCP Babel-Fish para mim:
1. Baixe o `babel-fish.exe` da última release de https://github.com/LuizAppelt/Babel-Fish/releases/latest
2. Salve em `%USERPROFILE%\.gemini\antigravity\bin\babel-fish.exe`
3. Registre o servidor `babel-fish` em `%USERPROFILE%\.gemini\antigravity\mcp_config.json` (preservando os servidores que já existirem lá) usando `GEMINI_API_KEY` = "COLE_SUA_CHAVE_AQUI"
4. Me confirme o caminho salvo e se o JSON ficou válido.
```

---

### Opção 3 — Compilar localmente (Rust + Node.js)

**Pré-requisitos:** Rust/Cargo (stable) e, caso queira editar a interface, Node.js 20+.

```powershell
# 1. Clone o repositório
git clone https://github.com/LuizAppelt/Babel-Fish.git
cd Babel-Fish

# 2. (Opcional) Recompile a interface MCP App -> assets/babel-app.html
cd ui
npm ci
npm run build
cd ..

# 3. Rode os testes e gere o binário otimizado
cargo test
cargo build --release
```

O executável final será gerado em `target/release/babel-fish.exe`.

---

## Variáveis de Ambiente

Todas as variáveis opcionais podem ser definidas no bloco `"env"` do `mcp_config.json` ou no ambiente do sistema (modelo em [`.env.example`](.env.example)):

| Variável | Padrão | Descrição |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | *(obrigatória)* | Chave da API do Google Gemini ([gerar aqui](https://aistudio.google.com/apikey)). |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Modelo principal. |
| `GEMINI_FALLBACK_MODELS` | `gemini-3.1-flash-lite,gemini-flash-lite-latest,gemini-3.8-flash,gemini-3.6-flash` | Lista separada por vírgula de modelos de fallback automático (vazio desativa). |
| `GEMINI_THINKING_LEVEL` | `low` | Nível de thinking (`low`, `medium`, `high`, `xhigh` ou `default`). |
| `PROMPT_IMPROVER_TIMEOUT_SECS` | `15` | Timeout HTTP por tentativa, em segundos. |
| `PROMPT_IMPROVER_HEDGE_DELAY_SECS` | `6` | Tempo em segundos antes de disparar o próximo modelo em paralelo (*hedged request*; `0` desativa). |
| `PROMPT_IMPROVER_COOLDOWN_SECS` | `120` | Tempo de cooldown do *circuit breaker* em segundos para modelos que falharam (`0` desativa). |
| `PROMPT_IMPROVER_DEFAULT_STYLE` | `balanced` | Estilo padrão (`coding`, `architecture`, `debugging`, `research`, `writing`, `system-prompt`, `concise`, `balanced` ou texto livre). |
| `PROMPT_IMPROVER_DEFAULT_LANGUAGE` | `auto` | Idioma padrão da resposta (`auto` preserva o idioma do prompt original). |
| `PROMPT_IMPROVER_SYSTEM_PROMPT_FILE` | *(opcional)* | Caminho de um arquivo `.md`/`.txt` com instruções customizadas de sistema. |

---

## Ferramentas MCP Expostas

| Ferramenta | Descrição |
| :--- | :--- |
| `improve_prompt` | Reescreve ou analisa um prompt (`prompt`, `context?`, `style?`, `language?`, `mode?`, `detail_level?`, `is_first_prompt?`) retornando Markdown e `structuredContent`. |
| `show_babel` | Renderiza a interface interativa do Babel inline no chat com rascunho e estágio pré-selecionados. |
| `open_babel` | Abre a interface interativa do Babel no painel auxiliar / entrada global. |

---

## Roadmap

- [x] Servidor MCP nativo em Rust (`stdio`, JSON-RPC 2.0)
- [x] Interface interativa MCP App embutida no binário + mascote pixel-art animado
- [x] Detecção de estágio da conversa (`Nova conversa` vs. `Continuação`)
- [x] *Hedged requests* e *circuit breaker* com cadeia configurável de modelos Gemini
- [x] CI automatizado e publicação de `babel-fish.exe` com SHA-256 via GitHub Releases
- [ ] Builds automáticos também para **macOS** e **Linux** nas Releases
- [ ] Histórico local de prompts melhorados na interface
- [ ] Presets customizáveis salvos pelo usuário

---

<div align="center">
  Feito com foco em clareza, velocidade e prompts que realmente funcionam.
</div>
