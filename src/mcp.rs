use std::sync::Arc;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tokio::io::{AsyncBufRead, AsyncBufReadExt, AsyncWrite, AsyncWriteExt, BufReader};

use crate::provider::{format_markdown, ImproveRequest, PromptProvider};

const PROTOCOL_VERSION: &str = "2024-11-05";
const SERVER_NAME: &str = "prompt-improver";
const SERVER_VERSION: &str = env!("CARGO_PKG_VERSION");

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
                        "tools": {}
                    },
                    "serverInfo": {
                        "name": SERVER_NAME,
                        "version": SERVER_VERSION
                    }
                }),
            ))
        }
        "ping" => Some(JsonRpcResponse::ok(id, json!({}))),
        "tools/list" => Some(JsonRpcResponse::ok(id, json!({ "tools": [improve_prompt_tool_def()] }))),
        "tools/call" => Some(handle_tool_call(id, req.params, provider).await),
        other => Some(JsonRpcResponse::err(
            id,
            -32601,
            format!("Method not found: {other}"),
        )),
    }
}

async fn handle_tool_call(
    id: Value,
    params: Value,
    provider: &Arc<dyn PromptProvider>,
) -> JsonRpcResponse {
    let Some(name) = params.get("name").and_then(Value::as_str) else {
        return JsonRpcResponse::err(id, -32602, "Missing tool name");
    };

    if name != "improve_prompt" {
        return JsonRpcResponse::err(id, -32602, format!("Unknown tool: {name}"));
    }

    let args = params.get("arguments").cloned().unwrap_or_else(|| json!({}));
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
            JsonRpcResponse::ok(
                id,
                json!({
                    "content": [{
                        "type": "text",
                        "text": formatted
                    }],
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
        "description": "Rewrites and structures a raw prompt into a clear, high-signal, ready-to-use prompt using the native Gemini API.",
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
                }
            },
            "required": ["prompt"]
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
    async fn handles_initialize_list_and_call() {
        let input = concat!(
            "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"initialize\",\"params\":{\"protocolVersion\":\"2024-11-05\"}}\n",
            "{\"jsonrpc\":\"2.0\",\"method\":\"notifications/initialized\"}\n",
            "{\"jsonrpc\":\"2.0\",\"id\":2,\"method\":\"tools/list\"}\n",
            "{\"jsonrpc\":\"2.0\",\"id\":3,\"method\":\"tools/call\",\"params\":{\"name\":\"improve_prompt\",\"arguments\":{\"prompt\":\"cria um app\"}}}\n"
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

        assert_eq!(lines.len(), 3);
        assert_eq!(lines[0]["id"], 1);
        assert_eq!(lines[0]["result"]["serverInfo"]["name"], "prompt-improver");
        assert_eq!(lines[1]["id"], 2);
        assert_eq!(lines[1]["result"]["tools"][0]["name"], "improve_prompt");
        assert_eq!(lines[2]["id"], 3);
        assert_eq!(lines[2]["result"]["isError"], false);
        assert!(lines[2]["result"]["content"][0]["text"]
            .as_str()
            .unwrap()
            .contains("Structured: cria um app"));
    }
}
