# prompt-improver

Servidor MCP (`stdio`) em Rust para o Antigravity que melhora prompts usando a API REST nativa do Gemini (`v1beta/interactions`, sem streaming).

## Build

```powershell
cargo test
cargo build --release
```

O binário final fica em `target/release/prompt-improver.exe`.

## Variáveis de Ambiente

| Variável | Padrão | Descrição |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | *(obrigatória)* | Chave da API do Google Gemini. |
| `GEMINI_MODEL` | `gemini-4-hydrogen` | Modelo principal. |
| `GEMINI_FALLBACK_MODEL` | `gemini-3.8-flash` | Modelo de fallback automático em caso de erro (vazio desativa). |
| `GEMINI_THINKING_LEVEL` | `low` | Nível de thinking (`low`, `medium`, `high`, `xhigh`, ou `default`). |
| `PROMPT_IMPROVER_TIMEOUT_SECS` | `30` | Timeout HTTP em segundos. |
| `PROMPT_IMPROVER_DEFAULT_STYLE` | `balanced` | Estilo padrão (`coding`, `architecture`, `debugging`, `research`, `writing`, `system-prompt`, `concise`, `balanced` ou texto livre). |
| `PROMPT_IMPROVER_DEFAULT_LANGUAGE` | `auto` | Idioma padrão da resposta (`auto` preserva o idioma do prompt original). |
| `PROMPT_IMPROVER_SYSTEM_PROMPT_FILE` | *(opcional)* | Caminho de um arquivo `.md`/`.txt` com instruções customizadas de sistema. |

## Ferramenta MCP

- `improve_prompt(prompt, context?, style?, language?, mode?, detail_level?)`
