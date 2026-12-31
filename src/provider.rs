use async_trait::async_trait;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Deserialize)]
pub struct ImproveRequest {
    pub prompt: String,
    #[serde(default)]
    pub context: Option<String>,
    #[serde(default)]
    pub style: Option<String>,
    #[serde(default)]
    pub language: Option<String>,
    #[serde(default)]
    pub mode: Option<String>,
    #[serde(default)]
    pub detail_level: Option<String>,
    #[serde(default)]
    pub is_first_prompt: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ImproveOutput {
    pub improved_prompt: String,
    #[serde(default)]
    pub key_changes: Vec<String>,
    #[serde(default)]
    pub open_questions: Vec<String>,
    #[serde(default)]
    pub diagnosis: Option<String>,
}

#[derive(Debug, Clone)]
pub struct ProviderResult {
    pub output: ImproveOutput,
    pub model_used: String,
    pub used_fallback: bool,
}

#[async_trait]
pub trait PromptProvider: Send + Sync {
    async fn improve(&self, req: &ImproveRequest) -> Result<ProviderResult, String>;
}

pub fn build_system_instruction(custom_override: Option<&str>) -> String {
    if let Some(custom) = custom_override {
        return format!(
            "{custom}\n\nAlways respond with valid JSON matching the requested schema."
        );
    }

    r#"You are an expert prompt engineer. Your job is to transform a user's rough or underspecified prompt into a clear, structured, high-signal, ready-to-use prompt.

Rules:
- Preserve the user's true intent; do not invent fake requirements, files, APIs, or facts.
- Make the improved prompt directly copy-pasteable and self-contained.
- Organize the improved prompt clearly only to the extent that adds clarity—avoid unnecessary fluff.
- Follow the `Conversation stage` field strictly:
  - If `Conversation stage` is `first_prompt`: make the prompt self-contained; you may define a brief role/expertise opening when it genuinely helps, plus goal, context, constraints, and expected output format.
  - If `Conversation stage` is `follow_up`: NEVER start with persona/role boilerplate such as "Aja como um especialista...", "Quero que você aja como...", or "Act as an expert...", and do NOT re-introduce the whole project from scratch. Go straight to the incremental objective, constraints, and expected output.
- Respect the requested language. If language is "auto", write the improved prompt, key_changes, open_questions, and diagnosis in the same language as the original prompt.
- Respect the requested detail_level ("concise", "balanced", "detailed") and style preset.
- If mode is "analyze", provide a concise diagnosis of the original prompt's weaknesses in `diagnosis` before presenting the improved prompt. If mode is "rewrite", keep `diagnosis` empty or null.
- Put 2 to 5 concise bullets in `key_changes` explaining what was improved.
- Put 0 to 4 genuinely helpful clarifying questions in `open_questions` ONLY if critical ambiguity remains; otherwise return an empty array.
- Return valid JSON strictly matching the response schema."#
        .to_string()
}

pub fn style_guidance(style: &str) -> String {
    match style.trim().to_ascii_lowercase().as_str() {
        "coding" => "coding: emphasize technical precision, target language/framework, edge cases, constraints, verification criteria, and expected code output.".to_string(),
        "architecture" => "architecture: emphasize system boundaries, trade-offs, non-functional requirements (latency, reliability, security), and structured design deliverables.".to_string(),
        "debugging" => "debugging: emphasize reproduction steps, observed vs expected behavior, environment details, root-cause hypotheses, and verification steps.".to_string(),
        "research" => "research: emphasize scope, comparison criteria, evidence/citations, assumptions, and structured synthesis.".to_string(),
        "writing" => "writing: emphasize audience, tone, structure, length, and key takeaways.".to_string(),
        "system-prompt" => "system-prompt: produce a clean, unambiguous system prompt with explicit role, behavioral rules, tool/output conventions, and guardrails.".to_string(),
        "concise" => "concise: produce the shortest high-signal prompt possible with zero filler.".to_string(),
        "balanced" | "" => "balanced: clear, well-structured, practical prompt suitable for general or technical tasks.".to_string(),
        other => format!("custom style requested by user: {other}"),
    }
}

pub fn build_user_message(
    req: &ImproveRequest,
    default_style: &str,
    default_language: &str,
) -> String {
    let style = req
        .style
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(default_style);
    let language = req
        .language
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or(default_language);
    let mode = req
        .mode
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("rewrite");
    let detail_level = req
        .detail_level
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("balanced");
    let stage = if req.is_first_prompt.unwrap_or(false) {
        "first_prompt"
    } else {
        "follow_up"
    };

    let mut message = String::new();
    message.push_str(&format!("Conversation stage: {stage}\n"));
    message.push_str(&format!("Mode: {mode}\n"));
    message.push_str(&format!("Detail level: {detail_level}\n"));
    message.push_str(&format!("Language: {language}\n"));
    message.push_str(&format!("Style: {}\n", style_guidance(style)));

    if let Some(ctx) = req.context.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        message.push_str("\nAdditional context:\n");
        message.push_str(ctx);
        message.push('\n');
    }

    message.push_str("\nOriginal prompt:\n");
    message.push_str(req.prompt.trim());
    message
}

pub fn format_markdown(result: &ProviderResult) -> String {
    let mut out = String::new();

    if let Some(diagnosis) = result
        .output
        .diagnosis
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
    {
        out.push_str("### Diagnosis\n");
        out.push_str(diagnosis);
        out.push_str("\n\n");
    }

    out.push_str("### Improved Prompt\n```text\n");
    out.push_str(result.output.improved_prompt.trim());
    out.push_str("\n```");

    if !result.output.key_changes.is_empty() {
        out.push_str("\n\n### Key Changes\n");
        for change in &result.output.key_changes {
            let trimmed = change.trim();
            if !trimmed.is_empty() {
                out.push_str(&format!("- {trimmed}\n"));
            }
        }
    }

    if !result.output.open_questions.is_empty() {
        out.push_str("\n### Open Questions\n");
        for question in &result.output.open_questions {
            let trimmed = question.trim();
            if !trimmed.is_empty() {
                out.push_str(&format!("- {trimmed}\n"));
            }
        }
    }

    if result.used_fallback {
        out.push_str(&format!(
            "\n_Model: `{}` (fallback)_",
            result.model_used
        ));
    } else {
        out.push_str(&format!("\n_Model: `{}`_", result.model_used));
    }

    out.trim_end().to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_user_message_with_defaults_and_context() {
        let req = ImproveRequest {
            prompt: "faz uma api em rust".to_string(),
            context: Some("usando axum e postgres".to_string()),
            style: Some("coding".to_string()),
            language: None,
            mode: None,
            detail_level: None,
            is_first_prompt: Some(false),
        };
        let msg = build_user_message(&req, "balanced", "auto");
        assert!(msg.contains("Conversation stage: follow_up"));
        assert!(msg.contains("Mode: rewrite"));
        assert!(msg.contains("Detail level: balanced"));
        assert!(msg.contains("Language: auto"));
        assert!(msg.contains("coding: emphasize technical precision"));
        assert!(msg.contains("usando axum e postgres"));
        assert!(msg.contains("faz uma api em rust"));
    }

    #[test]
    fn formats_markdown_with_fallback_note() {
        let res = ProviderResult {
            output: ImproveOutput {
                improved_prompt: "Create a REST API in Rust.".to_string(),
                key_changes: vec!["Added explicit deliverables".to_string()],
                open_questions: vec!["Which database driver?".to_string()],
                diagnosis: Some("Too vague.".to_string()),
            },
            model_used: "gemini-3.8-flash".to_string(),
            used_fallback: true,
        };
        let md = format_markdown(&res);
        assert!(md.contains("### Diagnosis\nToo vague."));
        assert!(md.contains("```text\nCreate a REST API in Rust.\n```"));
        assert!(md.contains("- Added explicit deliverables"));
        assert!(md.contains("- Which database driver?"));
        assert!(md.contains("_Model: `gemini-3.8-flash` (fallback)_"));
    }
}
