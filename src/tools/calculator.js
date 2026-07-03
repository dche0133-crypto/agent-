function tokenize(input) {
  const tokens = [];
  const re = /\s*([0-9]+(?:\.[0-9]+)?|[()+\-*/%^])\s*/gy;
  let match;
  let index = 0;
  while ((match = re.exec(input)) !== null) {
    if (match.index !== index) throw new Error("Invalid character in expression.");
    tokens.push(match[1]);
    index = re.lastIndex;
  }
  if (index !== input.length) throw new Error("Invalid character in expression.");
  return tokens;
}

function parseExpression(tokens) {
  let index = 0;

  function peek() {
    return tokens[index];
  }

  function consume(expected) {
    const token = tokens[index];
    if (expected && token !== expected) throw new Error(`Expected ${expected}.`);
    index += 1;
    return token;
  }

  function primary() {
    const token = peek();
    if (token === "-") {
      consume("-");
      return -primary();
    }
    if (token === "(") {
      consume("(");
      const value = additive();
      consume(")");
      return value;
    }
    if (!/^[0-9]/.test(token || "")) throw new Error("Expected number.");
    consume();
    return Number(token);
  }

  function power() {
    let value = primary();
    while (peek() === "^") {
      consume("^");
      value = value ** primary();
    }
    return value;
  }

  function multiplicative() {
    let value = power();
    while (["*", "/", "%"].includes(peek())) {
      const op = consume();
      const right = power();
      if ((op === "/" || op === "%") && right === 0) throw new Error("Division by zero.");
      if (op === "*") value *= right;
      if (op === "/") value /= right;
      if (op === "%") value %= right;
    }
    return value;
  }

  function additive() {
    let value = multiplicative();
    while (["+", "-"].includes(peek())) {
      const op = consume();
      const right = multiplicative();
      value = op === "+" ? value + right : value - right;
    }
    return value;
  }

  const result = additive();
  if (index !== tokens.length) throw new Error("Unexpected token.");
  return result;
}

const calculatorTool = {
  name: "calculator",
  description: "Evaluate a basic arithmetic expression. Supports +, -, *, /, %, ^ and parentheses.",
  parameters: {
    type: "object",
    properties: {
      expression: {
        type: "string",
        description: "Arithmetic expression, for example '(12 + 8) / 5'."
      }
    },
    required: ["expression"]
  },
  async execute(args) {
    if (!args.expression || typeof args.expression !== "string") {
      throw new Error("calculator.expression must be a string.");
    }
    const result = parseExpression(tokenize(args.expression));
    return { expression: args.expression, result };
  }
};

module.exports = { calculatorTool, tokenize, parseExpression };
