use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use async_trait::async_trait;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use crate::config::Config;
use crate::provider::{
    build_system_instruction, build_user_message, ImproveOutput, ImproveRequest, PromptProvider,
    ProviderResult,
};

pub struct GeminiProvider {
    client: Client,
    config: Config,
    cooldowns: Mutex<HashMap<String, Instant>>,
}

#[derive(Debug, Serialize)]
struct InteractionRequest {
    model: String,
    system_instruction: String,
    input: String,
    response_format: ResponseFormat,
    #[serde(skip_serializing_if = "Option::is_none")]
    generation_config: Option<GenerationConfig>,
}

#[derive(Debug, Serialize)]
struct ResponseFormat {
    #[serde(rename = "type")]
    format_type: String,
    mime_type: String,
    schema: Value,
}

#[derive(Debug, Serialize)]
struct GenerationConfig {
    thinking_level: String,
}

#[derive(Debug, Deserialize)]
struct InteractionResponse {
    #[serde(default)]
    steps: Vec<Step>,
    #[serde(default)]
    error: Option<ApiError>,
}

#[derive(Debug, Deserialize)]
struct Step {
    #[serde(rename = "type", default)]
    step_type: String,
    #[serde(default)]
    content: Vec<ContentPart>,
}

#[derive(Debug, Deserialize)]
struct ContentPart {
    #[serde(rename = "type", default)]
    part_type: Option<String>,
    #[serde(default)]
    text: Option<String>,
}

#[derive(Debug, Deserialize)]
struct ApiError {
    #[serde(default)]
    message: Option<String>,
}

impl GeminiProvider {
    pub fn new(config: Config) -> Result<Self, String> {
        let client = Client::builder()
            .timeout(config.timeout)
            .build()
            .map_err(|e| format!("failed to initialize HTTP client: {e}"))?;

        Ok(Self {
            client,
            config,
            cooldowns: Mutex::new(HashMap::new()),
        })
    }

    fn ordered_candidates(&self) -> Vec<String> {
        let mut all = vec![self.config.model.clone()];
        for fb in &self.config.fallback_models {
            if !all.contains(fb) {
                all.push(fb.clone());
            }
        }

        if self.config.cooldown.is_zero() {
            return all;
        }

        let now = Instant::now();
        let mut healthy = Vec::new();
        let mut cooling = Vec::new();

        if let Ok(mut map) = self.cooldowns.lock() {
            map.retain(|_, until| *until > now);
            for model in all {
                if map.contains_key(&model) {
                    cooling.push(model);
                } else {
                    healthy.push(model);
                }
            }
        } else {
            return all;
        }

        healthy.extend(cooling);
        healthy
    }

    fn mark_cooldown(&self, model: &str) {
        if self.config.cooldown.is_zero() {
            return;
        }
        if let Ok(mut map) = self.cooldowns.lock() {
            map.insert(model.to_string(), Instant::now() + self.config.cooldown);
        }
    }

    fn clear_cooldown(&self, model: &str) {
        if let Ok(mut map) = self.cooldowns.lock() {
            map.remove(model);
        }
    }

    async fn call_model(
        &self,
        api_key: &str,
        model: &str,
        system_instruction: &str,
        user_message: &str,
    ) -> Result<ImproveOutput, String> {
        let url = format!("{}/interactions", self.config.base_url);

        let generation_config = self
            .config
            .thinking_level
            .as_deref()
            .and_then(|level| normalize_thinking_level_for_model(model, level))
            .map(|thinking_level| GenerationConfig { thinking_level });

        let body = InteractionRequest {
            model: model.to_string(),
            system_instruction: system_instruction.to_string(),
            input: user_message.to_string(),
            response_format: ResponseFormat {
                format_type: "text".to_string(),
                mime_type: "application/json".to_string(),
                schema: response_schema(),
            },
            generation_config,
        };

        let resp = self
            .client
            .post(&url)
            .header("x-goog-api-key", api_key)
            .header("Content-Type", "application/json")
            .json(&body)
            .send()
            .await
            .map_err(|e| format_reqwest_error(model, &e))?;

        let status = resp.status();
        let raw_body = resp
            .text()
            .await
            .map_err(|e| format!("failed reading response body from '{model}': {e}"))?;

        if !status.is_success() {
            let api_msg = serde_json::from_str::<InteractionResponse>(&raw_body)
                .ok()
                .and_then(|r| r.error)
                .and_then(|e| e.message)
                .unwrap_or_else(|| truncate(&raw_body, 300));
            return Err(format!("Gemini API HTTP {status} for '{model}': {api_msg}"));
        }

        let parsed: InteractionResponse = serde_json::from_str(&raw_body)
            .map_err(|e| format!("failed to parse Gemini API JSON for '{model}': {e}"))?;

        let text = extract_text_from_response(&parsed)
            .ok_or_else(|| format!("Gemini API returned no text content for '{model}'"))?;

        parse_improve_output(&text)
    }

    async fn race_first_two(
        &self,
        api_key: &str,
        first: &str,
        second: &str,
        system_instruction: &str,
        user_message: &str,
    ) -> Result<(String, ImproveOutput), Vec<String>> {
        let mut errors = Vec::new();
        let first_fut = self.call_model(api_key, first, system_instruction, user_message);
        tokio::pin!(first_fut);

        // Wait up to hedge_delay for the primary model before hedging with the second.
        let delay = tokio::time::sleep(self.config.hedge_delay);
        tokio::pin!(delay);

        tokio::select! {
            res = &mut first_fut => {
                match res {
                    Ok(out) => {
                        self.clear_cooldown(first);
                        return Ok((first.to_string(), out));
                    }
                    Err(err) => {
                        self.mark_cooldown(first);
                        eprintln!("[prompt-improver] model '{first}' failed ({err}); falling back to '{second}'");
                        errors.push(format!("'{first}': {err}"));
                        match self.call_model(api_key, second, system_instruction, user_message).await {
                            Ok(out) => {
                                self.clear_cooldown(second);
                                return Ok((second.to_string(), out));
                            }
                            Err(err2) => {
                                self.mark_cooldown(second);
                                errors.push(format!("'{second}': {err2}"));
                                return Err(errors);
                            }
                        }
                    }
                }
            }
            _ = &mut delay => {
                eprintln!("[prompt-improver] model '{first}' slow (>{}s); hedging in parallel with '{second}'", self.config.hedge_delay.as_secs());
            }
        }

        // Hedge: run second in parallel with the still-in-flight first.
        let second_fut = self.call_model(api_key, second, system_instruction, user_message);
        tokio::pin!(second_fut);

        tokio::select! {
            res1 = &mut first_fut => {
                match res1 {
                    Ok(out) => {
                        self.clear_cooldown(first);
                        Ok((first.to_string(), out))
                    }
                    Err(err1) => {
                        self.mark_cooldown(first);
                        errors.push(format!("'{first}': {err1}"));
                        match second_fut.await {
                            Ok(out) => {
                                self.clear_cooldown(second);
                                Ok((second.to_string(), out))
                            }
                            Err(err2) => {
                                self.mark_cooldown(second);
                                errors.push(format!("'{second}': {err2}"));
                                Err(errors)
                            }
                        }
                    }
                }
            }
            res2 = &mut second_fut => {
                match res2 {
                    Ok(out) => {
                        self.clear_cooldown(second);
                        Ok((second.to_string(), out))
                    }
                    Err(err2) => {
                        self.mark_cooldown(second);
                        errors.push(format!("'{second}': {err2}"));
                        match first_fut.await {
                            Ok(out) => {
                                self.clear_cooldown(first);
                                Ok((first.to_string(), out))
                            }
                            Err(err1) => {
                                self.mark_cooldown(first);
                                errors.push(format!("'{first}': {err1}"));
                                Err(errors)
                            }
                        }
                    }
                }
            }
        }
    }
}

#[async_trait]
impl PromptProvider for GeminiProvider {
    async fn improve(&self, req: &ImproveRequest) -> Result<ProviderResult, String> {
        let api_key = self.config.api_key.as_deref().ok_or_else(|| {
            "GEMINI_API_KEY environment variable is not set. Set GEMINI_API_KEY in your environment or in the plugin's mcp_config.json.".to_string()
        })?;

        let system_instruction =
            build_system_instruction(self.config.custom_system_prompt.as_deref());
        let user_message = build_user_message(
            req,
            &self.config.default_style,
            &self.config.default_language,
        );

        let candidates = self.ordered_candidates();
        let mut errors = Vec::new();
        let mut start_idx = 0;

        if candidates.len() >= 2 && self.config.hedge_delay > Duration::ZERO {
            match self
                .race_first_two(
                    api_key,
                    &candidates[0],
                    &candidates[1],
                    &system_instruction,
                    &user_message,
                )
                .await
            {
                Ok((model_used, output)) => {
                    let used_fallback = model_used != self.config.model;
                    return Ok(ProviderResult {
                        output,
                        model_used,
                        used_fallback,
                    });
                }
                Err(race_errs) => {
                    errors.extend(race_errs);
                    start_idx = 2;
                }
            }
        }

        for (offset, model) in candidates[start_idx..].iter().enumerate() {
            let idx = start_idx + offset;
            match self
                .call_model(api_key, model, &system_instruction, &user_message)
                .await
            {
                Ok(output) => {
                    self.clear_cooldown(model);
                    return Ok(ProviderResult {
                        output,
                        model_used: model.clone(),
                        used_fallback: model != &self.config.model,
                    });
                }
                Err(err) => {
                    self.mark_cooldown(model);
                    if idx + 1 < candidates.len() {
                        eprintln!(
                            "[prompt-improver] model '{model}' failed ({err}); falling back to '{}'",
                            candidates[idx + 1]
                        );
                    }
                    errors.push(format!("'{model}': {err}"));
                }
            }
        }

        Err(format!("all models failed — {}", errors.join("; ")))
    }
}

fn response_schema() -> Value {
    json!({
        "type": "object",
        "properties": {
            "improved_prompt": {
                "type": "string",
                "description": "The final structured, ready-to-use improved prompt."
            },
            "key_changes": {
                "type": "array",
                "items": { "type": "string" },
                "description": "Concise bullet points summarizing what was improved."
            },
            "open_questions": {
                "type": "array",
                "items": { "type": "string" },
                "description": "Clarifying questions only if critical ambiguity remains."
            },
            "diagnosis": {
                "type": ["string", "null"],
                "description": "Short critique of the original prompt when mode is 'analyze'."
            }
        },
        "required": ["improved_prompt", "key_changes", "open_questions"]
    })
}

fn normalize_thinking_level_for_model(model: &str, level: &str) -> Option<String> {
    let lower_model = model.to_ascii_lowercase();
    match level.trim().to_ascii_lowercase().as_str() {
        "low" => Some("low".to_string()),
        "medium" => Some("medium".to_string()),
        "high" => Some("high".to_string()),
        "xhigh" => {
            if lower_model.contains("gemini-4-hydrogen") || lower_model.contains("gemini-4-neon") {
                Some("xhigh".to_string())
            } else {
                Some("high".to_string())
            }
        }
        "minimal" => {
            if lower_model.contains("gemini-4") || lower_model.contains("gemini-3.8") {
                Some("low".to_string())
            } else {
                Some("minimal".to_string())
            }
        }
        _ => None,
    }
}

fn extract_text_from_response(resp: &InteractionResponse) -> Option<String> {
    let combined: String = resp
        .steps
        .iter()
        .filter(|s| s.step_type == "model_output")
        .flat_map(|s| s.content.iter())
        .filter(|c| c.part_type.as_deref().unwrap_or("text") == "text")
        .filter_map(|c| c.text.as_deref())
        .collect::<Vec<_>>()
        .join("");

    let trimmed = combined.trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed.to_string())
    }
}

fn parse_improve_output(raw_text: &str) -> Result<ImproveOutput, String> {
    let cleaned = strip_markdown_fences(raw_text);
    if let Ok(output) = serde_json::from_str::<ImproveOutput>(cleaned) {
        if !output.improved_prompt.trim().is_empty() {
            return Ok(output);
        }
    }

    // Fallback: if model returned plain text instead of JSON, still return a usable result.
    Ok(ImproveOutput {
        improved_prompt: raw_text.trim().to_string(),
        key_changes: Vec::new(),
        open_questions: Vec::new(),
        diagnosis: None,
    })
}

fn strip_markdown_fences(text: &str) -> &str {
    let trimmed = text.trim();
    if let Some(rest) = trimmed.strip_prefix("```json") {
        if let Some(inner) = rest.strip_suffix("```") {
            return inner.trim();
        }
    }
    if let Some(rest) = trimmed.strip_prefix("```") {
        if let Some(inner) = rest.strip_suffix("```") {
            return inner.trim();
        }
    }
    trimmed
}

fn format_reqwest_error(model: &str, err: &reqwest::Error) -> String {
    let kind = if err.is_timeout() {
        "timeout"
    } else if err.is_connect() {
        "connection error"
    } else if err.is_request() {
        "request error"
    } else {
        "network error"
    };

    let mut details = Vec::new();
    let mut source = std::error::Error::source(err);
    while let Some(cause) = source {
        details.push(cause.to_string());
        source = cause.source();
    }

    if details.is_empty() {
        format!("request to model '{model}' failed ({kind}): {err}")
    } else {
        format!(
            "request to model '{model}' failed ({kind}): {err} | cause: {}",
            details.join(" -> ")
        )
    }
}

fn truncate(s: &str, max_chars: usize) -> String {
    let mut chars = s.chars();
    let collected: String = chars.by_ref().take(max_chars).collect();
    if chars.next().is_some() {
        format!("{collected}...")
    } else {
        collected
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::sync::Arc;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    #[test]
    fn clamps_thinking_level_for_fallback_model() {
        assert_eq!(
            normalize_thinking_level_for_model("gemini-3.8-flash", "xhigh").as_deref(),
            Some("high")
        );
        assert_eq!(
            normalize_thinking_level_for_model("gemini-3.8-flash", "minimal").as_deref(),
            Some("low")
        );
    }

    #[test]
    fn extracts_only_model_output_text_steps() {
        let resp = InteractionResponse {
            steps: vec![
                Step {
                    step_type: "thought".to_string(),
                    content: vec![ContentPart {
                        part_type: Some("text".to_string()),
                        text: Some("internal reasoning".to_string()),
                    }],
                },
                Step {
                    step_type: "model_output".to_string(),
                    content: vec![ContentPart {
                        part_type: Some("text".to_string()),
                        text: Some(
                            r#"{"improved_prompt":"Do X","key_changes":["Clearer"],"open_questions":[]}"#
                                .to_string(),
                        ),
                    }],
                },
            ],
            error: None,
        };

        let text = extract_text_from_response(&resp).unwrap();
        let out = parse_improve_output(&text).unwrap();
        assert_eq!(out.improved_prompt, "Do X");
        assert_eq!(out.key_changes, vec!["Clearer"]);
    }

    #[tokio::test]
    async fn circuit_breaker_skips_recently_failed_primary() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        let primary_hits = Arc::new(AtomicUsize::new(0));
        let hits_clone = Arc::clone(&primary_hits);

        let server = tokio::spawn(async move {
            // 1st improve(): primary fails (1) -> fallback succeeds (2)
            // 2nd improve(): primary is in cooldown, so fallback is called directly (3)
            for _ in 0..3 {
                let (mut socket, _) = listener.accept().await.unwrap();
                let mut buf = vec![0u8; 8192];
                let n = socket.read(&mut buf).await.unwrap();
                let req_str = String::from_utf8_lossy(&buf[..n]);

                let response = if req_str.contains("\"model\":\"gemini-3.5-flash-lite\"") {
                    hits_clone.fetch_add(1, Ordering::SeqCst);
                    let body = r#"{"error":{"message":"overloaded"}}"#;
                    format!(
                        "HTTP/1.1 503 Service Unavailable\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        body.len(),
                        body
                    )
                } else {
                    let body = r#"{"steps":[{"type":"model_output","content":[{"type":"text","text":"{\"improved_prompt\":\"Improved via fallback\",\"key_changes\":[\"Structured\"],\"open_questions\":[]}"}]}]}"#;
                    format!(
                        "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        body.len(),
                        body
                    )
                };

                socket.write_all(response.as_bytes()).await.unwrap();
            }
        });

        let config = Config {
            api_key: Some("test-key".to_string()),
            base_url: format!("http://{addr}/v1beta"),
            model: "gemini-3.5-flash-lite".to_string(),
            fallback_models: vec!["gemini-3.1-flash-lite".to_string()],
            thinking_level: Some("low".to_string()),
            timeout: Duration::from_secs(5),
            hedge_delay: Duration::from_secs(2),
            cooldown: Duration::from_secs(60),
            default_style: "balanced".to_string(),
            default_language: "auto".to_string(),
            custom_system_prompt: None,
        };

        let provider = GeminiProvider::new(config).unwrap();
        let req = ImproveRequest {
            prompt: "make it better".to_string(),
            context: None,
            style: None,
            language: None,
            mode: None,
            detail_level: None,
            is_first_prompt: None,
        };

        let first = provider.improve(&req).await.unwrap();
        assert_eq!(first.model_used, "gemini-3.1-flash-lite");
        assert!(first.used_fallback);

        let second = provider.improve(&req).await.unwrap();
        assert_eq!(second.model_used, "gemini-3.1-flash-lite");
        assert_eq!(primary_hits.load(Ordering::SeqCst), 1);

        server.await.unwrap();
    }
}
