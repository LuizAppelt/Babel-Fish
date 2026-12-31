use std::env;
use std::fs;
use std::time::Duration;

pub const DEFAULT_BASE_URL: &str = "https://generativelanguage.googleapis.com/v1beta";
pub const DEFAULT_MODEL: &str = "gemini-3.5-flash-lite";
pub const DEFAULT_FALLBACK_MODELS: &[&str] = &[
    "gemini-3.1-flash-lite",
    "gemini-flash-lite-latest",
    "gemini-3.8-flash",
    "gemini-3.6-flash",
];
pub const DEFAULT_THINKING_LEVEL: &str = "low";
pub const DEFAULT_TIMEOUT_SECS: u64 = 15;
pub const DEFAULT_HEDGE_DELAY_SECS: u64 = 6;
pub const DEFAULT_COOLDOWN_SECS: u64 = 120;
pub const DEFAULT_STYLE: &str = "balanced";
pub const DEFAULT_LANGUAGE: &str = "auto";

#[derive(Debug, Clone)]
pub struct Config {
    pub api_key: Option<String>,
    pub base_url: String,
    pub model: String,
    pub fallback_models: Vec<String>,
    pub thinking_level: Option<String>,
    pub timeout: Duration,
    pub hedge_delay: Duration,
    pub cooldown: Duration,
    pub default_style: String,
    pub default_language: String,
    pub custom_system_prompt: Option<String>,
}

impl Config {
    pub fn from_env() -> Self {
        let api_key = env_non_empty("GEMINI_API_KEY");
        let base_url = env_non_empty("GEMINI_BASE_URL")
            .unwrap_or_else(|| DEFAULT_BASE_URL.to_string())
            .trim_end_matches('/')
            .to_string();

        let model = env_non_empty("GEMINI_MODEL").unwrap_or_else(|| DEFAULT_MODEL.to_string());

        let fallback_models = parse_fallback_models(
            &model,
            env::var("GEMINI_FALLBACK_MODELS").ok().as_deref(),
            env::var("GEMINI_FALLBACK_MODEL").ok().as_deref(),
        );

        let thinking_level = match env::var("GEMINI_THINKING_LEVEL") {
            Ok(val) => {
                let normalized = val.trim().to_ascii_lowercase();
                if normalized.is_empty() || normalized == "default" {
                    None
                } else {
                    Some(normalized)
                }
            }
            Err(_) => Some(DEFAULT_THINKING_LEVEL.to_string()),
        };

        let timeout_secs = env_non_empty("PROMPT_IMPROVER_TIMEOUT_SECS")
            .and_then(|v| v.parse::<u64>().ok())
            .filter(|&v| v > 0)
            .unwrap_or(DEFAULT_TIMEOUT_SECS);

        let hedge_delay_secs = env::var("PROMPT_IMPROVER_HEDGE_DELAY_SECS")
            .ok()
            .and_then(|v| v.trim().parse::<u64>().ok())
            .unwrap_or(DEFAULT_HEDGE_DELAY_SECS);

        let cooldown_secs = env::var("PROMPT_IMPROVER_COOLDOWN_SECS")
            .ok()
            .and_then(|v| v.trim().parse::<u64>().ok())
            .unwrap_or(DEFAULT_COOLDOWN_SECS);

        let default_style = env_non_empty("PROMPT_IMPROVER_DEFAULT_STYLE")
            .unwrap_or_else(|| DEFAULT_STYLE.to_string());

        let default_language = env_non_empty("PROMPT_IMPROVER_DEFAULT_LANGUAGE")
            .unwrap_or_else(|| DEFAULT_LANGUAGE.to_string());

        let custom_system_prompt =
            env_non_empty("PROMPT_IMPROVER_SYSTEM_PROMPT_FILE").and_then(|path| {
                match fs::read_to_string(&path) {
                    Ok(content) if !content.trim().is_empty() => Some(content),
                    Ok(_) => {
                        eprintln!(
                            "[prompt-improver] ignoring empty PROMPT_IMPROVER_SYSTEM_PROMPT_FILE: {path}"
                        );
                        None
                    }
                    Err(err) => {
                        eprintln!(
                            "[prompt-improver] failed to read PROMPT_IMPROVER_SYSTEM_PROMPT_FILE ({path}): {err}"
                        );
                        None
                    }
                }
            });

        Self {
            api_key,
            base_url,
            model,
            fallback_models,
            thinking_level,
            timeout: Duration::from_secs(timeout_secs),
            hedge_delay: Duration::from_secs(hedge_delay_secs),
            cooldown: Duration::from_secs(cooldown_secs),
            default_style,
            default_language,
            custom_system_prompt,
        }
    }
}

pub fn parse_fallback_models(
    primary: &str,
    plural_env: Option<&str>,
    singular_env: Option<&str>,
) -> Vec<String> {
    let raw_list: Vec<String> = if let Some(plural) = plural_env {
        plural
            .split(',')
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .collect()
    } else if let Some(singular) = singular_env {
        let trimmed = singular.trim();
        if trimmed.is_empty() {
            Vec::new()
        } else {
            vec![trimmed.to_string()]
        }
    } else {
        DEFAULT_FALLBACK_MODELS
            .iter()
            .map(|s| (*s).to_string())
            .collect()
    };

    let mut deduped = Vec::new();
    for m in raw_list {
        if m != primary && !deduped.contains(&m) {
            deduped.push(m);
        }
    }
    deduped
}

fn env_non_empty(key: &str) -> Option<String> {
    env::var(key).ok().and_then(|v| {
        let trimmed = v.trim().to_string();
        if trimmed.is_empty() {
            None
        } else {
            Some(trimmed)
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn default_lightweight_chain_excludes_hydrogen() {
        assert_eq!(DEFAULT_MODEL, "gemini-3.5-flash-lite");
        assert!(!DEFAULT_FALLBACK_MODELS.contains(&"gemini-4-hydrogen"));
        let fallbacks = parse_fallback_models(DEFAULT_MODEL, None, None);
        assert_eq!(
            fallbacks,
            vec![
                "gemini-3.1-flash-lite",
                "gemini-flash-lite-latest",
                "gemini-3.8-flash",
                "gemini-3.6-flash"
            ]
        );
    }

    #[test]
    fn parses_comma_separated_fallback_models() {
        let fallbacks = parse_fallback_models(
            "gemini-3.5-flash-lite",
            Some(" gemini-3.1-flash-lite , gemini-3.5-flash-lite , gemini-3.8-flash "),
            None,
        );
        assert_eq!(fallbacks, vec!["gemini-3.1-flash-lite", "gemini-3.8-flash"]);
    }
}
