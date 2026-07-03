const { ToolRegistry } = require("./registry");
const { calculatorTool } = require("./calculator");
const { searchTool } = require("./search");
const { todoTool } = require("./todo");
const { weatherTool } = require("./weather");

function createDefaultRegistry() {
  return new ToolRegistry()
    .register(calculatorTool)
    .register(searchTool)
    .register(todoTool)
    .register(weatherTool);
}

module.exports = { createDefaultRegistry, calculatorTool, searchTool, todoTool, weatherTool };
