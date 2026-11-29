import { z, ZodSchema } from "zod";

// ============================================
// Provider-agnostic LLM interface
// ============================================

export interface LLMOptions {
  temperature?: number;
  maxTokens?: number;
  provider?: "gemini" | "ollama";
}

export interface LLMProvider {
  generateJson<T>(
    systemPrompt: string,
    userPrompt: string,
    schema: z.ZodType<T, z.ZodTypeDef, unknown>,
    options?: LLMOptions
  ): Promise<T>;
}

// ============================================
// Provider implementations
// ============================================

class GeminiProvider implements LLMProvider {
  async generateJson<T>(
    systemPrompt: string,
    userPrompt: string,
    schema: z.ZodType<T, z.ZodTypeDef, unknown>,
    options?: LLMOptions
  ): Promise<T> {
    const { GoogleGenAI } = await import("@google/genai");

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY not set");

    const ai = new GoogleGenAI({ apiKey });
    const model = process.env.GEMINI_MODEL || "gemini-3.8-flash";

    const response = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      config: {
        systemInstruction: systemPrompt,
        temperature: options?.temperature ?? 0.3,
        maxOutputTokens: options?.maxTokens ?? 4096,
        responseMimeType: "application/json",
      },
    });

    const text = response.text || "";
    const parsed = JSON.parse(text);
    return schema.parse(parsed);
  }
}

class OllamaProvider implements LLMProvider {
  async generateJson<T>(
    systemPrompt: string,
    userPrompt: string,
    schema: z.ZodType<T, z.ZodTypeDef, unknown>,
    options?: LLMOptions
  ): Promise<T> {
    const baseUrl = process.env.OLLAMA_BASE_URL || "http://localhost:11434";
    const model = process.env.OLLAMA_MODEL || "llama3.1";

    const response = await fetch(`${baseUrl}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        system: systemPrompt,
        prompt: userPrompt,
        format: "json",
        stream: false,
        options: {
          temperature: options?.temperature ?? 0.3,
          num_predict: options?.maxTokens ?? 4096,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama error: ${response.status} ${await response.text()}`);
    }

    const data = await response.json();
    const parsed = JSON.parse(data.response);
    return schema.parse(parsed);
  }
}

// ============================================
// Main interface with retry + fallback
// ============================================

function getProvider(name?: string): LLMProvider {
  const providerName = name || process.env.LLM_PROVIDER || "gemini";
  switch (providerName) {
    case "gemini":
      return new GeminiProvider();
    case "ollama":
      return new OllamaProvider();
    default:
      throw new Error(`Unknown LLM provider: ${providerName}`);
  }
}

export async function generateJson<T>(
  systemPrompt: string,
  userPrompt: string,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  options?: LLMOptions
): Promise<T> {
  const providerName = options?.provider || process.env.LLM_PROVIDER || "gemini";
  const fallbackName = process.env.LLM_FALLBACK_PROVIDER;
  const provider = getProvider(providerName);

  // Attempt 1
  try {
    return await provider.generateJson(systemPrompt, userPrompt, schema, options);
  } catch (firstError) {
    console.warn(`[LLM] Primary attempt failed (${providerName}):`, firstError);

    // Retry with error feedback (brief backoff for transient 503/429)
    await new Promise((r) => setTimeout(r, 1200));
    try {
      const retryPrompt = `${userPrompt}\n\n[IMPORTANT: Your previous response was invalid JSON or did not match the required schema. Error: ${firstError instanceof z.ZodError ? firstError.errors.map(e => `${e.path.join('.')}: ${e.message}`).join('; ') : String(firstError)}. Please return valid JSON matching the schema exactly.]`;
      return await provider.generateJson(systemPrompt, retryPrompt, schema, options);
    } catch (retryError) {
      console.warn(`[LLM] Retry failed (${providerName}):`, retryError);

      // Fallback provider
      if (fallbackName && fallbackName !== providerName) {
        try {
          console.log(`[LLM] Trying fallback provider: ${fallbackName}`);
          const fallback = getProvider(fallbackName);
          return await fallback.generateJson(systemPrompt, userPrompt, schema, options);
        } catch (fallbackError) {
          console.error(`[LLM] Fallback also failed (${fallbackName}):`, fallbackError);
        }
      }

      throw new Error(
        `All LLM attempts failed. Last error: ${retryError instanceof Error ? retryError.message : String(retryError)}`
      );
    }
  }
}
