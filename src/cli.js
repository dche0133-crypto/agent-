const readline = require("node:readline/promises");
const { stdin: input, stdout: output } = require("node:process");
const { OpenAICompatibleLLM } = require("./llm");
const { createDefaultRegistry } = require("./tools");
const { FileSessionStore } = require("./sessionStore");
const { Agent } = require("./agent");

async function main() {
  const rl = readline.createInterface({ input, output });
  const userId = (await rl.question("user id [userA]: ")) || "userA";
  const sessionId = (await rl.question("session id [window1]: ")) || "window1";

  const agent = new Agent({
    llm: new OpenAICompatibleLLM(),
    registry: createDefaultRegistry(),
    sessionStore: new FileSessionStore()
  });

  console.log(`Session ready: ${userId}/${sessionId}. Type /exit to quit, /trace to see last trace.`);
  let lastTrace = [];

  while (true) {
    const message = await rl.question("> ");
    if (!message.trim()) continue;
    if (message === "/exit") break;
    if (message === "/trace") {
      console.dir(lastTrace, { depth: null });
      continue;
    }
    try {
      const result = await agent.run({ userId, sessionId, input: message });
      lastTrace = result.trace;
      console.log(result.answer);
    } catch (error) {
      console.error(`Agent error: ${error.message}`);
    }
  }

  rl.close();
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { main };
