import OpenAI from "openai";

if (!process.env.OPENAI_API_KEY) {
  console.warn("OPENAI_API_KEY is not set. AI analysis endpoints will fail.");
}

export const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

