const { getConfig } = require("./config");

function chatCompletionsUrl(baseUrl) {
  const clean = baseUrl.replace(/\/+$/, "");
  if (clean.endsWith("/chat/completions")) return clean;
  if (clean.endsWith("/v1")) return `${clean}/chat/completions`;
  return `${clean}/v1/chat/completions`;
}

class OpenAICompatibleLLM {
  constructor(config = getConfig()) {
    this.config = config;
  }

  async complete(messages, options = {}) {
    if (!this.config.apiKey) {
      throw new Error("Missing API key. Set DEEPSEEK_API_KEY or OPENAI_API_KEY in .env.");
    }

    const body = {
      model: this.config.model,
      messages,
      temperature: options.temperature ?? 0.2,
      response_format: { type: "json_object" }
    };

    if (this.config.reasoningEffort) body.reasoning_effort = this.config.reasoningEffort;
    if (this.config.thinking) body.thinking = normalizeThinking(this.config.thinking);

    const response = await fetch(chatCompletionsUrl(this.config.baseUrl), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    const text = await response.text();
    if (!response.ok) {
      throw new Error(`LLM API error ${response.status}: ${text.slice(0, 500)}`);
    }

    const json = JSON.parse(text);
    const content = json.choices?.[0]?.message?.content;
    if (!content) throw new Error("LLM API returned no assistant content.");
    return content;
  }
}

function normalizeThinking(value) {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("{")) return JSON.parse(trimmed);
  if (["enabled", "disabled"].includes(trimmed)) return { type: trimmed };
  if (trimmed === "true") return { type: "enabled" };
  if (trimmed === "false") return { type: "disabled" };
  return value;
}

module.exports = { OpenAICompatibleLLM, chatCompletionsUrl, normalizeThinking };
