import { GoogleGenerativeAI } from "@google/generative-ai";

if (!process.env.GEMINI_API_KEY) {
  console.warn("GEMINI_API_KEY is not set. Gemini AI analysis endpoints will fail.");
}

export const gemini = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");
