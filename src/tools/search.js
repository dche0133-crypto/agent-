const MOCK_INDEX = [
  {
    title: "Minimal Agent Loop",
    url: "mock://docs/minimal-agent-loop",
    snippet: "A minimal agent receives user input, asks an LLM whether to answer or use a tool, executes the tool, then loops until it can answer."
  },
  {
    title: "Context Compression",
    url: "mock://docs/context-compression",
    snippet: "Keep the session summary, latest user messages, assistant final answers, and compact tool observations. Compress older turns when limits are exceeded."
  },
  {
    title: "DeepSeek API",
    url: "mock://docs/deepseek-api",
    snippet: "DeepSeek exposes an OpenAI-compatible chat completions API that can be called with an API key, model, and messages."
  }
];

const searchTool = {
  name: "search",
  description: "Search a small mocked knowledge index. Use it when the user asks to look up information.",
  parameters: {
    type: "object",
    properties: {
      query: { type: "string", description: "Search query." }
    },
    required: ["query"]
  },
  async execute(args) {
    const query = String(args.query || "").toLowerCase();
    const terms = query.split(/\s+/).filter(Boolean);
    const results = MOCK_INDEX.map((item) => {
      const text = `${item.title} ${item.snippet}`.toLowerCase();
      const score = terms.reduce((sum, term) => sum + (text.includes(term) ? 1 : 0), 0);
      return { ...item, score };
    })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(({ score, ...item }) => item);
    return { query: args.query, results };
  }
};

module.exports = { searchTool, MOCK_INDEX };
