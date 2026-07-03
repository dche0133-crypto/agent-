const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { Agent } = require("../src/agent");
const { createDefaultRegistry } = require("../src/tools");
const { FileSessionStore } = require("../src/sessionStore");
const { parseAgentOutput } = require("../src/parser");
const { normalizeThinking } = require("../src/llm");

class FakeLLM {
  constructor(outputs) {
    this.outputs = [...outputs];
  }
  async complete() {
    if (this.outputs.length === 0) throw new Error("No fake LLM output left.");
    return this.outputs.shift();
  }
}

function tempStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "minimal-agent-"));
  return new FileSessionStore(dir);
}

test("parser extracts tool call and final answer JSON", () => {
  assert.deepEqual(parseAgentOutput('```json\n{"thought":"need math","action":"tool","tool":{"name":"calculator","arguments":{"expression":"2+3"}}}\n```'), {
    action: "tool",
    thought: "need math",
    tool: { name: "calculator", arguments: { expression: "2+3" } }
  });
  assert.equal(parseAgentOutput('{"thought":"done","action":"final","answer":"ok"}').answer, "ok");
});

test("llm config normalizes DeepSeek thinking option", () => {
  assert.deepEqual(normalizeThinking("enabled"), { type: "enabled" });
  assert.deepEqual(normalizeThinking("false"), { type: "disabled" });
  assert.deepEqual(normalizeThinking('{"type":"disabled"}'), { type: "disabled" });
});

test("agent loops through calculator tool then returns final", async () => {
  const agent = new Agent({
    llm: new FakeLLM([
      '{"thought":"calculate first","action":"tool","tool":{"name":"calculator","arguments":{"expression":"(10+5)*2"}}}',
      '{"thought":"answer with tool result","action":"final","answer":"结果是 30。"}'
    ]),
    registry: createDefaultRegistry(),
    sessionStore: tempStore()
  });
  const result = await agent.run({ userId: "A", sessionId: "win1", input: "算一下 (10+5)*2" });
  assert.equal(result.answer, "结果是 30。");
  assert.equal(result.trace.some((item) => item.type === "tool_result" && item.tool === "calculator"), true);
});

test("sessions are isolated for same user with different windows", async () => {
  const store = tempStore();
  const registry = createDefaultRegistry();
  const agent1 = new Agent({
    llm: new FakeLLM([
      '{"thought":"add todo","action":"tool","tool":{"name":"todo","arguments":{"action":"add","text":"查天气"}}}',
      '{"thought":"done","action":"final","answer":"已加入窗口1待办。"}'
    ]),
    registry,
    sessionStore: store
  });
  await agent1.run({ userId: "A", sessionId: "window1", input: "记一个待办：查天气" });

  const agent2 = new Agent({
    llm: new FakeLLM([
      '{"thought":"add todo","action":"tool","tool":{"name":"todo","arguments":{"action":"add","text":"写周报"}}}',
      '{"thought":"done","action":"final","answer":"已加入窗口2待办。"}'
    ]),
    registry,
    sessionStore: store
  });
  await agent2.run({ userId: "A", sessionId: "window2", input: "记一个待办：写周报" });

  assert.deepEqual(store.load("A", "window1").state.todos.map((item) => item.text), ["查天气"]);
  assert.deepEqual(store.load("A", "window2").state.todos.map((item) => item.text), ["写周报"]);
});

test("context is compressed after message limit", async () => {
  const outputs = Array.from({ length: 8 }, (_, index) =>
    `{"thought":"t${index}","action":"final","answer":"answer ${index}"}`
  );
  const agent = new Agent({
    llm: new FakeLLM(outputs),
    registry: createDefaultRegistry(),
    sessionStore: tempStore(),
    limits: { maxRecentMessages: 4 }
  });
  for (let i = 0; i < 8; i += 1) {
    await agent.run({ userId: "A", sessionId: "win", input: `message ${i}` });
  }
  const session = agent.sessionStore.load("A", "win");
  assert.equal(session.messages.length <= 4, true);
  assert.match(session.summary, /message 0/);
});

test("weather and todo tools support follow-up state", async () => {
  const agent = new Agent({
    llm: new FakeLLM([
      '{"thought":"get weather","action":"tool","tool":{"name":"weather","arguments":{"location":"Hong Kong"}}}',
      '{"thought":"add reminder","action":"tool","tool":{"name":"todo","arguments":{"action":"add","text":"带伞"}}}',
      '{"thought":"finalize","action":"final","answer":"香港多云，已记录待办：带伞。"}'
    ]),
    registry: createDefaultRegistry(),
    sessionStore: tempStore()
  });
  const result = await agent.run({ userId: "A", sessionId: "window1", input: "查香港天气并提醒我带伞" });
  assert.match(result.answer, /带伞/);
  assert.deepEqual(result.session.state.todos.map((item) => item.text), ["带伞"]);
});
