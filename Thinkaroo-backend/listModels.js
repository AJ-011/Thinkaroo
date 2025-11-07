// thinkaroo-backend/listModels.js

require('dotenv').config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function run() {
  console.log("Fetching available models...");
  const models = await genAI.getGenerativeModels();

  console.log("---------------------------");
  console.log("Available Models:");
  for (const model of models) {
    // We only care about models that support the 'generateContent' method
    if (model.supportedGenerationMethods.includes("generateContent")) {
      console.log(model.name);
    }
  }
  console.log("---------------------------");
}

run();