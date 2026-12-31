use std::env;
use std::fs;
use std::sync::Arc;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tokio::io::{AsyncBufRead, AsyncBufReadExt, AsyncWrite, AsyncWriteExt, BufReader};

use crate::provider::{format_markdown, ImproveRequest, PromptProvider};

const PROTOCOL_VERSION: &str = "2024-11-05";
const SERVER_NAME: &str = "prompt-improver";
const SERVER_VERSION: &str = env!("CARGO_PKG_VERSION");
const BABEL_APP_URI: &str = "ui://babel/app.html";
const MCP_APP_MIME: &str = "text/html;profile=mcp-app";
const EMBEDDED_BABEL_HTML: &str = include_str!("../assets/babel-app.html");

#[derive(Debug, Deserialize)]
struct JsonRpcRequest {
    #[allow(dead_code)]
    jsonrpc: Option<String>,
    id: Option<Value>,
    method: String,
    #[serde(default)]
    params: Value,
}

#[derive(Debug, Serialize)]
struct JsonRpcResponse {
    jsonrpc: &'static str,
    id: Value,
    #[serde(skip_serializing_if = "Option::is_none")]
    result: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<JsonRpcError>,
}

#[derive(Debug, Serialize)]
struct JsonRpcError {
    code: i64,
    message: String,
}

impl JsonRpcResponse {
    fn ok(id: Value, result: Value) -> Self {
        Self {
            jsonrpc: "2.0",
            id,
            result: Some(result),
            error: None,
        }
    }

    fn err(id: Value, code: i64, message: impl Into<String>) -> Self {
        Self {
            jsonrpc: "2.0",
            id,
            result: None,
            error: Some(JsonRpcError {
                code,
                message: message.into(),
            }),
        }
    }
}

pub async fn run_stdio_server<R, W>(
    reader: R,
    mut writer: W,
    provider: Arc<dyn PromptProvider>,
) -> Result<(), String>
where
    R: AsyncBufRead + Unpin,
    W: AsyncWrite + Unpin,
{
    let mut lines = reader.lines();

    while let Some(line) = lines
        .next_line()
        .await
        .map_err(|e| format!("failed reading stdin: {e}"))?
    {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }

        let response = match serde_json::from_str::<JsonRpcRequest>(trimmed) {
            Ok(req) => handle_request(req, &provider).await,
            Err(err) => Some(JsonRpcResponse::err(
                Value::Null,
                -32700,
                format!("Parse error: {err}"),
            )),
        };

        if let Some(resp) = response {
            let mut serialized = serde_json::to_string(&resp)
                .map_err(|e| format!("failed serializing response: {e}"))?;
            serialized.push('\n');
            writer
                .write_all(serialized.as_bytes())
                .await
                .map_err(|e| format!("failed writing stdout: {e}"))?;
            writer
                .flush()
                .await
                .map_err(|e| format!("failed flushing stdout: {e}"))?;
        }
    }

    Ok(())
}

pub async fn run_default_stdio(provider: Arc<dyn PromptProvider>) -> Result<(), String> {
    let stdin = BufReader::new(tokio::io::stdin());
    let stdout = tokio::io::stdout();
    run_stdio_server(stdin, stdout, provider).await
}

async fn handle_request(
    req: JsonRpcRequest,
    provider: &Arc<dyn PromptProvider>,
) -> Option<JsonRpcResponse> {
    // Notifications have no id and expect no response.
    let id = req.id?;

    match req.method.as_str() {
        "initialize" => {
            let client_protocol = req
                .params
                .get("protocolVersion")
                .and_then(Value::as_str)
                .unwrap_or(PROTOCOL_VERSION);

            Some(JsonRpcResponse::ok(
                id,
                json!({
                    "protocolVersion": client_protocol,
                    "capabilities": {
                        "tools": {},
                        "resources": {}
                    },
                    "serverInfo": {
                        "name": SERVER_NAME,
                        "version": SERVER_VERSION
                    }
                }),
            ))
        }
        "ping" => Some(JsonRpcResponse::ok(id, json!({}))),
        "tools/list" => Some(JsonRpcResponse::ok(
            id,
            json!({ "tools": [improve_prompt_tool_def(), show_babel_tool_def(), open_babel_tool_def()] }),
        )),
        "tools/call" => Some(handle_tool_call(id, req.params, provider).await),
        "resources/list" => Some(JsonRpcResponse::ok(
            id,
            json!({
                "resources": [{
                    "uri": BABEL_APP_URI,
                    "name": "Babel Prompt Improver",
                    "description": "Interactive UI for refining, filtering, and approving prompts before sending.",
                    "mimeType": MCP_APP_MIME,
                    "_meta": {
                        "ui": {
                            "prefersBorder": false
                        }
                    }
                }]
            }),
        )),
        "resources/read" => Some(handle_resource_read(id, req.params)),
        other => Some(JsonRpcResponse::err(
            id,
            -32601,
            format!("Method not found: {other}"),
        )),
    }
}

fn load_babel_html() -> String {
    if let Ok(path) = env::var("BABEL_APP_HTML_PATH") {
        let trimmed = path.trim();
        if !trimmed.is_empty() {
            match fs::read_to_string(trimmed) {
                Ok(content) if !content.trim().is_empty() => return content,
                Ok(_) => eprintln!("[prompt-improver] ignoring empty BABEL_APP_HTML_PATH: {trimmed}"),
                Err(err) => eprintln!("[prompt-improver] failed reading BABEL_APP_HTML_PATH ({trimmed}): {err}"),
            }
        }
    }
    EMBEDDED_BABEL_HTML.to_string()
}

fn handle_resource_read(id: Value, params: Value) -> JsonRpcResponse {
    let Some(uri) = params.get("uri").and_then(Value::as_str) else {
        return JsonRpcResponse::err(id, -32602, "Missing resource uri");
    };

    if uri != BABEL_APP_URI {
        return JsonRpcResponse::err(id, -32602, format!("Unknown resource URI: {uri}"));
    }

    JsonRpcResponse::ok(
        id,
        json!({
            "contents": [{
                "uri": BABEL_APP_URI,
                "mimeType": MCP_APP_MIME,
                "text": load_babel_html(),
                "_meta": {
                    "ui": {
                        "prefersBorder": false
                    }
                }
            }]
        }),
    )
}

async fn handle_tool_call(
    id: Value,
    params: Value,
    provider: &Arc<dyn PromptProvider>,
) -> JsonRpcResponse {
    let Some(name) = params.get("name").and_then(Value::as_str) else {
        return JsonRpcResponse::err(id, -32602, "Missing tool name");
    };

    let args = params.get("arguments").cloned().unwrap_or_else(|| json!({}));

    match name {
        "open_babel" | "show_babel" => {
            let structured = json!({
                "original_prompt": args.get("prompt").and_then(Value::as_str),
                "is_first_prompt": args.get("is_first_prompt").and_then(Value::as_bool)
            });
            JsonRpcResponse::ok(
                id,
                json!({
                    "content": [{
                        "type": "text",
                        "text": "Opened Babel prompt improver UI."
                    }],
                    "structuredContent": structured,
                    "isError": false
                }),
            )
        }
        "improve_prompt" => handle_improve_prompt(id, args, provider).await,
        other => JsonRpcResponse::err(id, -32602, format!("Unknown tool: {other}")),
    }
}

async fn handle_improve_prompt(
    id: Value,
    args: Value,
    provider: &Arc<dyn PromptProvider>,
) -> JsonRpcResponse {
    let improve_req: ImproveRequest = match serde_json::from_value(args) {
        Ok(r) => r,
        Err(err) => {
            return JsonRpcResponse::err(id, -32602, format!("Invalid arguments: {err}"));
        }
    };

    if improve_req.prompt.trim().is_empty() {
        return JsonRpcResponse::ok(
            id,
            json!({
                "content": [{
                    "type": "text",
                    "text": "Error: 'prompt' must be a non-empty string."
                }],
                "isError": true
            }),
        );
    }

    match provider.improve(&improve_req).await {
        Ok(result) => {
            let formatted = format_markdown(&result);
            let structured = json!({
                "original_prompt": improve_req.prompt,
                "context": improve_req.context,
                "style": improve_req.style,
                "mode": improve_req.mode,
                "detail_level": improve_req.detail_level,
                "language": improve_req.language,
                "is_first_prompt": improve_req.is_first_prompt.unwrap_or(false),
                "improved_prompt": result.output.improved_prompt,
                "key_changes": result.output.key_changes,
                "open_questions": result.output.open_questions,
                "diagnosis": result.output.diagnosis,
                "model_used": result.model_used,
                "used_fallback": result.used_fallback
            });
            JsonRpcResponse::ok(
                id,
                json!({
                    "content": [{
                        "type": "text",
                        "text": formatted
                    }],
                    "structuredContent": structured,
                    "isError": false
                }),
            )
        }
        Err(err) => JsonRpcResponse::ok(
            id,
            json!({
                "content": [{
                    "type": "text",
                    "text": format!("Failed to improve prompt: {err}")
                }],
                "isError": true
            }),
        ),
    }
}

fn improve_prompt_tool_def() -> Value {
    json!({
        "name": "improve_prompt",
        "title": "Improve Prompt (Babel)",
        "description": "Rewrites and structures a raw prompt into a clear, high-signal, ready-to-use prompt using the native Gemini API.",
        "_meta": {
            "ui": {
                "resourceUri": BABEL_APP_URI
            }
        },
        "inputSchema": {
            "type": "object",
            "properties": {
                "prompt": {
                    "type": "string",
                    "description": "The original prompt to improve."
                },
                "context": {
                    "type": "string",
                    "description": "Optional background context, stack, constraints, or target audience."
                },
                "style": {
                    "type": "string",
                    "description": "Optional style preset (coding, architecture, debugging, research, writing, system-prompt, concise, balanced) or custom style guidance."
                },
                "language": {
                    "type": "string",
                    "description": "Optional output language (e.g. 'auto' to match input language, 'pt-BR', 'en')."
                },
                "mode": {
                    "type": "string",
                    "enum": ["rewrite", "analyze"],
                    "description": "Use 'rewrite' (default) to focus on the improved prompt, or 'analyze' to include a brief diagnosis of weaknesses."
                },
                "detail_level": {
                    "type": "string",
                    "enum": ["concise", "balanced", "detailed"],
                    "description": "Controls how detailed the resulting prompt should be."
                },
                "is_first_prompt": {
                    "type": "boolean",
                    "description": "Set true only for the first prompt of a brand-new conversation (allows self-contained role/setup). Set false (default) for follow-up prompts to avoid 'act as an expert...' boilerplate."
                }
            },
            "required": ["prompt"]
        }
    })
}

fn show_babel_tool_def() -> Value {
    json!({
        "name": "show_babel",
        "title": "Babel (Inline)",
        "description": "Renders the interactive Babel UI inline in the chat so the user can draft, filter, preview, and approve an improved prompt.",
        "_meta": {
            "ui": {
                "resourceUri": BABEL_APP_URI
            }
        },
        "inputSchema": {
            "type": "object",
            "properties": {
                "prompt": {
                    "type": "string",
                    "description": "Optional draft prompt to prefill in the Babel UI."
                },
                "is_first_prompt": {
                    "type": "boolean",
                    "description": "Optional flag to preselect 'Nova conversa' (true) or 'Continuação' (false)."
                }
            }
        }
    })
}

fn open_babel_tool_def() -> Value {
    json!({
        "name": "open_babel",
        "title": "Babel",
        "description": "Opens the interactive Babel UI to draft, filter, preview, and approve an improved prompt before sending it to the chat.",
        "_meta": {
            "ui": {
                "resourceUri": BABEL_APP_URI
            },
            "com.google.antigravity/ui": {
                "entrypoints": [
                    { "type": "aux_pane", "title": "Babel" },
                    { "type": "global", "title": "Babel" }
                ]
            }
        },
        "inputSchema": {
            "type": "object",
            "properties": {
                "prompt": {
                    "type": "string",
                    "description": "Optional draft prompt to prefill in the Babel UI."
                },
                "is_first_prompt": {
                    "type": "boolean",
                    "description": "Optional flag to preselect 'Nova conversa' (true) or 'Continuação' (false)."
                }
            }
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::provider::{ImproveOutput, ProviderResult};
    use async_trait::async_trait;

    struct MockProvider;

    #[async_trait]
    impl PromptProvider for MockProvider {
        async fn improve(&self, req: &ImproveRequest) -> Result<ProviderResult, String> {
            Ok(ProviderResult {
                output: ImproveOutput {
                    improved_prompt: format!("Structured: {}", req.prompt),
                    key_changes: vec!["Added structure".to_string()],
                    open_questions: vec![],
                    diagnosis: None,
                },
                model_used: "gemini-4-hydrogen".to_string(),
                used_fallback: false,
            })
        }
    }

    #[tokio::test]
    async fn handles_initialize_resources_list_and_call() {
        let input = concat!(
            "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"initialize\",\"params\":{\"protocolVersion\":\"2024-11-05\"}}\n",
            "{\"jsonrpc\":\"2.0\",\"method\":\"notifications/initialized\"}\n",
            "{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"tools/list\"}\n",
            "{\"jsonrpc\":\"2.0\",\"id\":3,\"method\":\"resources/list\"}\n",
            "{\"jsonrpc\":\"2.0\",\"id\":4,\"method\":\"resources/read\",\"params\":{\"uri\":\"ui://babel/app.html\"}}\n",
            "{\"jsonrpc\":\"2.0\",\"id\":5,\"method\":\"tools/call\",\"params\":{\"name\":\"open_babel\",\"arguments\":{}}}\n",
            "{\"jsonrpc\":\"2.0\",\"id\":6,\"method\":\"tools/call\",\"params\":{\"name\":\"improve_prompt\",\"arguments\":{\"prompt\":\"cria um app\"}}}\n"
        );

        let reader = BufReader::new(input.as_bytes());
        let mut output = Vec::new();
        let provider: Arc<dyn PromptProvider> = Arc::new(MockProvider);

        run_stdio_server(reader, &mut output, provider)
            .await
            .unwrap();

        let text = String::from_utf8(output).unwrap();
        let lines: Vec<Value> = text
            .lines()
            .map(|l| serde_json::from_str(l).unwrap())
            .collect();

        assert_eq!(lines.len(), 6);
        assert_eq!(lines[0]["result"]["capabilities"]["resources"], json!({}));
        assert_eq!(lines[1]["result"]["tools"].as_array().unwrap().len(), 3);
        assert_eq!(lines[2]["result"]["resources"][0]["uri"], BABEL_APP_URI);
        assert_eq!(lines[3]["result"]["contents"][0]["mimeType"], MCP_APP_MIME);
        assert!(lines[3]["result"]["contents"][0]["text"]
            .as_str()
            .unwrap()
            .contains("<!DOCTYPE html>"));
        assert_eq!(lines[4]["result"]["isError"], false);
        assert_eq!(lines[5]["result"]["isError"], false);
        assert_eq!(
            lines[5]["result"]["structuredContent"]["improved_prompt"],
            "Structured: cria um app"
        );
    }
}
