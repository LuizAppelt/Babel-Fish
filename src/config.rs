use std::env;
use std::fs;
use std::time::Duration;

pub const DEFAULT_BASE_URL: &str = "https://generativelanguage.googleapis.com/v1beta";
pub const DEFAULT_MODEL: &str = "gemini-4-hydrogen";
pub const DEFAULT_FALLBACK_MODEL: &str = "gemini-3.8-flash";
pub const DEFAULT_SECOND_FALLBACK_MODEL: &str = "gemini-3.5-flash-lite";
pub const DEFAULT_THINKING_LEVEL: &str = "low";
pub const DEFAULT_TIMEOUT_SECS: u64 = 15;
pub const DEFAULT_STYLE: &str = "balanced";
pub const DEFAULT_LANGUAGE: &str = "auto";

#[derive(Debug, Clone)]
pub struct Config {
    pub api_key: Option<String>,
    pub base_url: String,
    pub model: String,
    pub fallback_model: Option<String>,
    pub thinking_level: Option<String>,
    pub timeout: Duration,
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

        let fallback_model = match env::var("GEMINI_FALLBACK_MODEL") {
            Ok(val) => {
                let trimmed = val.trim().to_string();
                if trimmed.is_empty() {
                    None
                } else {
                    Some(trimmed)
                }
            }
            Err(_) => {
                if model == DEFAULT_FALLBACK_MODEL {
                    None
                } else {
                    Some(DEFAULT_FALLBACK_MODEL.to_string())
                }
            }
        };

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
            fallback_model,
            thinking_level,
            timeout: Duration::from_secs(timeout_secs),
            default_style,
            default_language,
            custom_system_prompt,
        }
    }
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
    fn default_constants_match_requirements() {
        assert_eq!(DEFAULT_MODEL, "gemini-4-hydrogen");
        assert_eq!(DEFAULT_FALLBACK_MODEL, "gemini-3.8-flash");
        assert_eq!(DEFAULT_THINKING_LEVEL, "low");
    }
}
