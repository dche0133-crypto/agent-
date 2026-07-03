class ToolRegistry {
  constructor() {
    this.tools = new Map();
  }

  register(tool) {
    for (const field of ["name", "description", "parameters", "execute"]) {
      if (!tool[field]) throw new Error(`Tool is missing required field: ${field}`);
    }
    if (this.tools.has(tool.name)) throw new Error(`Duplicate tool: ${tool.name}`);
    this.tools.set(tool.name, tool);
    return this;
  }

  listSchemas() {
    return [...this.tools.values()].map(({ name, description, parameters }) => ({
      name,
      description,
      parameters
    }));
  }

  async execute(name, args, runtime = {}) {
    const tool = this.tools.get(name);
    if (!tool) throw new Error(`Unknown tool: ${name}`);
    return tool.execute(args || {}, runtime);
  }
}

module.exports = { ToolRegistry };
