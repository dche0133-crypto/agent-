function stripThinkBlocks(text) {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

function stripCodeFence(text) {
  const trimmed = text.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

function extractJsonObject(text) {
  const cleaned = stripCodeFence(stripThinkBlocks(text));
  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end === -1 || end <= start) throw new Error("No JSON object found in LLM output.");
    return JSON.parse(cleaned.slice(start, end + 1));
  }
}

function parseAgentOutput(text) {
  const json = extractJsonObject(text);
  if (!json || typeof json !== "object") throw new Error("LLM output must be a JSON object.");
  const thought = typeof json.thought === "string" ? json.thought : "";
  if (json.action === "final") {
    if (typeof json.answer !== "string") throw new Error("Final answer must include string answer.");
    return { action: "final", thought, answer: json.answer };
  }
  if (json.action === "tool") {
    const call = json.tool || {};
    if (!call.name || typeof call.name !== "string") throw new Error("Tool call must include tool.name.");
    return { action: "tool", thought, tool: { name: call.name, arguments: call.arguments || {} } };
  }
  throw new Error("action must be either final or tool.");
}

module.exports = { parseAgentOutput, extractJsonObject, stripThinkBlocks, stripCodeFence };
