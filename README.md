# Minimal Vibe Agent

一个从零实现的最小可用 Agent。主流程不依赖 LangGraph、OpenHands、OpenClaw 等 agent 框架，包含 LLM 决策、工具注册、工具执行循环、session 隔离、context 压缩、trace 日志和测试用例。

## 运行方式

环境要求：Node.js 20+。

`.env` 支持以下变量：

```env
DEEPSEEK_API_KEY=你的 key
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
# 可选。若设置为 enabled/disabled，代码会转换为 DeepSeek 需要的对象格式。
DEEPSEEK_THINKING=disabled
```

启动 CLI：

```bash
npm start
```

运行测试：

```bash
npm test
```

CLI 里先输入 `user id` 和 `session id`。例如：

```text
user id [userA]: A
session id [window1]: window1
> 查香港天气，并记一个待办：带伞
> /trace
> /exit
```

再开一个终端输入同一个 `user id`、不同 `session id`，就是同一用户的另一个独立窗口。

## 系统设计

核心文件：

- `src/agent.js`：Agent loop。接收用户输入，调用 LLM 判断 final/tool，执行工具，再继续 loop 或返回最终答案。
- `src/llm.js`：真实 LLM API 客户端，调用 OpenAI-compatible chat completions。
- `src/parser.js`：解析 LLM 输出，提取 `thought`、tool call 或 final answer。
- `src/tools/registry.js`：工具注册机制，每个工具包含 `name`、`description`、`parameters` JSON Schema 和 `execute()`。
- `src/tools/*`：内置工具，包括 `calculator`、`search`、`todo`、`weather`。
- `src/sessionStore.js`：基于文件的 session 管理。
- `test/agent.test.js`：覆盖工具循环、解析、session 隔离、context 压缩和带工具追问状态。

Agent loop：

1. 接收用户输入，追加到当前 session。
2. 把系统提示词、工具 schema、summary、session state 和最近消息发给 LLM。
3. LLM 返回 JSON：要么 `final`，要么 `tool`。
4. 如果是工具调用，执行工具并把工具结果写回上下文。
5. 继续 loop，直到 LLM 返回最终答案或达到最大 loop 次数。

## Memory 与 Context 管理

每个 session 存在 `data/sessions/{userId}__{sessionId}.json`。

放入 context 的信息：

- 用户输入：必须放入，支持连续对话和追问。
- assistant 最终回答：放入，支持纯对话追问。
- 工具结果：放入，支持“刚才那个结果继续算/总结/记下来”。
- 当前 session state：如 todos，单独作为 system message 注入，避免遗漏结构化状态。
- Agent thought：只保存简短摘要，不保存完整推理链路。

压缩策略：

- `maxRecentMessages` 默认保留最近 12 条消息。
- 超出的旧消息会被压缩到 `session.summary`。
- summary 只保留简短事实：用户说了什么、最终回答是什么、工具返回了什么。

## Trace 与异常处理

每轮运行返回并保存 trace：

- LLM 原始输出摘要
- 解析出的 action
- 工具名、参数和结果
- 工具异常信息

CLI 中输入 `/trace` 可以查看上一轮 trace。

异常处理包括：

- LLM API 缺 key 或 HTTP 错误。
- LLM 输出 JSON 解析失败。
- 未知工具。
- 工具参数错误。
- calculator 除零或非法表达式。

## 测试用例

测试使用 Node.js 内置 `node:test`，不调用真实 LLM，使用 `FakeLLM` 保证稳定：

- LLM 输出解析：tool call / final answer。
- calculator 工具循环：先调用工具，再最终回答。
- 同一用户不同窗口 session 隔离。
- context 过长后的基础压缩。
- weather + todo 多工具连续 loop。

## 提交材料建议

- 代码链接：把本目录推到 GitHub/Gitee 后提交仓库地址。
- 终端录屏：录制 `npm test` 和 `npm start` 的一次交互，展示工具调用与 `/trace`。
- README：本文件已经包含运行方式、系统设计、memory 召回时机与放置方式。
- AI Prompt 与问题解决记录：见 `docs/PROMPTS_AND_NOTES.md`。
