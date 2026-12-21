/**
 * The only LLM call in the app. Kept behind a tiny interface so the provider is swappable and
 * tests can run without a network or an API key.
 */

export interface LlmCompletion {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

export interface IntakeLlm {
  readonly model: string;
  complete(system: string, user: string, jsonSchema: object): Promise<LlmCompletion>;
}

export class LlmTimeoutError extends Error {}
export class LlmHttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

interface OpenAiCompatibleOptions {
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs: number;
  maxOutputTokens?: number;
}

/**
 * Any OpenAI-compatible chat-completions endpoint with JSON-schema structured output
 * (OpenAI, Groq, Together, Gemini's OpenAI endpoint, ...). Plain fetch, no SDK.
 */
export class OpenAiCompatibleLlm implements IntakeLlm {
  readonly model: string;

  constructor(private opts: OpenAiCompatibleOptions) {
    this.model = opts.model;
  }

  async complete(system: string, user: string, jsonSchema: object): Promise<LlmCompletion> {
    let res: Response;
    try {
      res = await fetch(`${this.opts.baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${this.opts.apiKey}`,
        },
        body: JSON.stringify({
          model: this.opts.model,
          temperature: 0,
          max_tokens: this.opts.maxOutputTokens ?? 2000,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
          response_format: {
            type: "json_schema",
            json_schema: { name: "workload", strict: true, schema: jsonSchema },
          },
        }),
        signal: AbortSignal.timeout(this.opts.timeoutMs),
      });
    } catch (err) {
      if (err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError")) {
        throw new LlmTimeoutError(`Intake model timed out after ${this.opts.timeoutMs}ms`);
      }
      throw err;
    }
    if (!res.ok) {
      throw new LlmHttpError(res.status, `Intake model returned HTTP ${res.status}`);
    }
    const body = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    return {
      text: body.choices?.[0]?.message?.content ?? "",
      inputTokens: body.usage?.prompt_tokens ?? 0,
      outputTokens: body.usage?.completion_tokens ?? 0,
    };
  }
}
