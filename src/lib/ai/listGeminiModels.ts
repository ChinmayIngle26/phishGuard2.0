import { gemini } from "./geminiClient";

/**
 * Utility function to list available Gemini models
 * Useful for debugging which models are available in your region/API key
 */
export async function listAvailableGeminiModels() {
  try {
    // Note: The SDK doesn't have a direct listModels method in the same way
    // This is a helper to test which models work
    const testModels = [
      "gemini-1.5-flash-001",
      "gemini-1.5-pro-001",
      "gemini-1.5-flash",
      "gemini-1.5-pro",
      "gemini-pro",
    ];

    const available: string[] = [];
    const unavailable: string[] = [];

    for (const modelName of testModels) {
      try {
        const model = gemini.getGenerativeModel({ model: modelName });
        // Try a simple test call
        await model.generateContent("test");
        available.push(modelName);
      } catch (error: any) {
        if (error.message?.includes("404") || error.message?.includes("not found")) {
          unavailable.push(modelName);
        } else {
          // Other errors might mean the model exists but there's another issue
          available.push(modelName + " (exists but may have other issues)");
        }
      }
    }

    return { available, unavailable };
  } catch (error) {
    console.error("Error listing Gemini models:", error);
    return { available: [], unavailable: [] };
  }
}
