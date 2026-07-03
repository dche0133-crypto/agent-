# AI Prompt 与问题解决记录

## 核心 Agent Prompt

系统提示词由 `src/agent.js` 的 `buildSystemPrompt()` 生成，关键要求是：

```text
You are a minimal agent runtime. Decide whether to answer directly or call exactly one tool.
Return ONLY one JSON object. Do not use markdown.
Schemas:
...
Tool-call format:
{"thought":"short private reasoning summary","action":"tool","tool":{"name":"calculator","arguments":{"expression":"1+1"}}}
Final format:
{"thought":"short private reasoning summary","action":"final","answer":"your user-facing answer"}
Use tools for arithmetic, weather, todo changes, and search/look-up requests. Use prior session context to answer follow-ups.
```

## 设计取舍

- 不使用 LangGraph、OpenHands、OpenClaw 等 agent 框架，主循环写在 `Agent.run()`。
- LLM 不使用原生 function calling，而是根据工具 schema 输出统一 JSON，便于展示“解析 LLM 输出”的过程。
- 工具结果、用户输入、最终回答进入 session messages；思考过程只保存简短摘要，避免把完整推理链路塞进上下文。
- todo 状态放进 `session.state.todos`，每次构建上下文时单独注入当前 session state。
- context 超长时做基础压缩：保留最近消息，把较早消息压成 `session.summary`。
- search 和 weather 使用 mock 数据，calculator 与 todo 是真实执行逻辑。

## 问题解决记录

1. 本机没有可用 Python/Pip，但 Node.js 可用，所以实现改为零依赖 Node.js。
2. `.env` 里已有 DeepSeek API 变量名，LLM 客户端实现为 OpenAI-compatible `/v1/chat/completions` 调用。
3. 为了测试稳定性，单元测试使用 `FakeLLM`，运行真实 CLI 时才调用真实 LLM API。
4. 为了满足多窗口独立 session，文件名使用 `userId__sessionId.json`，同一用户不同窗口互不影响。
