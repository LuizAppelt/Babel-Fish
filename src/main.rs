mod config;
mod gemini;
mod mcp;
mod provider;

use std::sync::Arc;

use config::Config;
use gemini::GeminiProvider;
use provider::PromptProvider;

#[tokio::main]
async fn main() {
    let config = Config::from_env();

    let provider: Arc<dyn PromptProvider> = match GeminiProvider::new(config) {
        Ok(p) => Arc::new(p),
        Err(err) => {
            eprintln!("[prompt-improver] fatal startup error: {err}");
            std::process::exit(1);
        }
    };

    if let Err(err) = mcp::run_default_stdio(provider).await {
        eprintln!("[prompt-improver] server error: {err}");
        std::process::exit(1);
    }
}
