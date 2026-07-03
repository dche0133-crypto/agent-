const { parseAgentOutput } = require("./parser");

const DEFAULT_LIMITS = {
  maxLoopSteps: 6,
  maxRecentMessages: 12,
  maxTraceItems: 30,
  maxToolResultChars: 1200
};

function truncate(value, maxChars) {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > maxChars ? `${text.slice(0, maxChars)}...` : text;
}

function compressContext(session, limits = DEFAULT_LIMITS) {
  if (session.messages.length <= limits.maxRecentMessages) return;
  const overflow = session.messages.splice(0, session.messages.length - limits.maxRecentMessages);
  const facts = overflow
    .filter((message) => ["user", "assistant", "tool"].includes(message.role))
    .map((message) => {
      if (message.role === "tool") return `tool:${message.name}=>${truncate(message.content, 180)}`;
      return `${message.role}:${truncate(message.content, 180)}`;
    })
    .join(" | ");
  session.summary = [session.summary, facts].filter(Boolean).join("\n").slice(-4000);
}

function buildSystemPrompt(toolSchemas) {
  return [
    "You are a minimal agent runtime. Decide whether to answer directly or call exactly one tool.",
    "Return ONLY one JSON object. Do not use markdown.",
    "Schemas:",
    JSON.stringify(toolSchemas, null, 2),
    "Tool-call format:",
    '{"thought":"short private reasoning summary","action":"tool","tool":{"name":"calculator","arguments":{"expression":"1+1"}}}',
    "Final format:",
    '{"thought":"short private reasoning summary","action":"final","answer":"your user-facing answer"}',
    "Use tools for arithmetic, weather, todo changes, and search/look-up requests. Use prior session context to answer follow-ups."
  ].join("\n");
}

function buildMessages(session, registry) {
  const messages = [{ role: "system", content: buildSystemPrompt(registry.listSchemas()) }];
  if (session.summary) {
    messages.push({ role: "system", content: `Compressed session memory:\n${session.summary}` });
  }
  const todoState = session.state?.todos?.length ? JSON.stringify(session.state.todos) : "[]";
  messages.push({ role: "system", content: `Current session state: todos=${todoState}` });
  for (const message of session.messages) {
    if (message.role === "tool") {
      messages.push({
        role: "user",
        content: `Tool result from ${message.name}: ${message.content}`
      });
    } else if (message.role === "assistant_thought") {
      messages.push({
        role: "system",
        content: `Previous agent thought summary: ${message.content}`
      });
    } else {
      messages.push({ role: message.role, content: message.content });
    }
  }
  return messages;
}

class Agent {
  constructor({ llm, registry, sessionStore, limits = {} }) {
    this.llm = llm;
    this.registry = registry;
    this.sessionStore = sessionStore;
    this.limits = { ...DEFAULT_LIMITS, ...limits };
  }

  async run({ userId, sessionId, input }) {
    const session = this.sessionStore.load(userId, sessionId);
    session.messages.push({ role: "user", content: input, at: new Date().toISOString() });

    const localTrace = [];
    let finalAnswer = "";

    for (let step = 1; step <= this.limits.maxLoopSteps; step += 1) {
      const raw = await this.llm.complete(buildMessages(session, this.registry));
      let parsed;
      try {
        parsed = parseAgentOutput(raw);
      } catch (error) {
        parsed = {
          action: "final",
          thought: "LLM output parsing failed.",
          answer: `抱歉，模型输出格式无法解析：${error.message}`
        };
      }

      localTrace.push({
        step,
        type: parsed.action,
        thought: parsed.thought,
        raw: truncate(raw, 1000),
        at: new Date().toISOString()
      });
      if (parsed.thought) {
        session.messages.push({ role: "assistant_thought", content: parsed.thought, at: new Date().toISOString() });
      }

      if (parsed.action === "final") {
        finalAnswer = parsed.answer;
        session.messages.push({ role: "assistant", content: finalAnswer, at: new Date().toISOString() });
        break;
      }

      const call = parsed.tool;
      let result;
      try {
        result = await this.registry.execute(call.name, call.arguments, { session });
      } catch (error) {
        result = { error: error.message, tool: call.name, arguments: call.arguments };
      }
      const content = truncate(result, this.limits.maxToolResultChars);
      session.messages.push({ role: "tool", name: call.name, content, at: new Date().toISOString() });
      localTrace.push({
        step,
        type: "tool_result",
        tool: call.name,
        arguments: call.arguments,
        result: content,
        at: new Date().toISOString()
      });
    }

    if (!finalAnswer) {
      finalAnswer = "我已经到达本轮最大工具循环次数，请缩小问题或继续追问。";
      session.messages.push({ role: "assistant", content: finalAnswer, at: new Date().toISOString() });
    }

    session.traces.push(...localTrace);
    session.traces = session.traces.slice(-this.limits.maxTraceItems);
    compressContext(session, this.limits);
    this.sessionStore.save(session);
    return { answer: finalAnswer, trace: localTrace, session };
  }
}

module.exports = { Agent, buildMessages, buildSystemPrompt, compressContext, DEFAULT_LIMITS };
