const WEATHER = {
  "hong kong": { location: "Hong Kong", condition: "cloudy", temperatureC: 29, advice: "Carry an umbrella if you go out." },
  "shenzhen": { location: "Shenzhen", condition: "humid", temperatureC: 31, advice: "Stay hydrated." },
  "beijing": { location: "Beijing", condition: "clear", temperatureC: 27, advice: "Good for outdoor plans." },
  "shanghai": { location: "Shanghai", condition: "rainy", temperatureC: 26, advice: "Rain gear recommended." }
};

const weatherTool = {
  name: "weather",
  description: "Get mocked weather for a city. Use it when the user asks about weather.",
  parameters: {
    type: "object",
    properties: {
      location: { type: "string", description: "City name, for example Hong Kong or Beijing." }
    },
    required: ["location"]
  },
  async execute(args) {
    const key = String(args.location || "").toLowerCase();
    const weather = WEATHER[key] || {
      location: args.location,
      condition: "unknown",
      temperatureC: null,
      advice: "No mocked weather is available for this location."
    };
    return weather;
  }
};

module.exports = { weatherTool, WEATHER };
