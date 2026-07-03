const todoTool = {
  name: "todo",
  description: "Add, list, complete, or clear todos for the current session only.",
  parameters: {
    type: "object",
    properties: {
      action: { type: "string", enum: ["add", "list", "complete", "clear"] },
      text: { type: "string", description: "Todo text for add, or exact/id text for complete." }
    },
    required: ["action"]
  },
  async execute(args, runtime) {
    const state = runtime.session.state;
    state.todos = state.todos || [];
    const action = args.action;
    if (action === "add") {
      if (!args.text) throw new Error("todo.text is required for add.");
      const item = { id: state.todos.length + 1, text: args.text, done: false };
      state.todos.push(item);
      return { action, item, todos: state.todos };
    }
    if (action === "list") return { action, todos: state.todos };
    if (action === "complete") {
      const target = String(args.text || "");
      const item = state.todos.find((todo) => String(todo.id) === target || todo.text.includes(target));
      if (!item) throw new Error("Todo not found.");
      item.done = true;
      return { action, item, todos: state.todos };
    }
    if (action === "clear") {
      state.todos = [];
      return { action, todos: state.todos };
    }
    throw new Error(`Unsupported todo action: ${action}`);
  }
};

module.exports = { todoTool };
