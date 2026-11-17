/**
 * Chat + embeddings. Azure OpenAI when configured, otherwise OpenRouter.
 * Light tasks use the cheap deployment/model. Answers use the stronger one.
 */

export type ModelTier = "light" | "strong";

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export function azureChatConfigured() {
  return Boolean(
    process.env.AZURE_OPENAI_ENDPOINT &&
      process.env.AZURE_OPENAI_API_KEY &&
      process.env.AZURE_OPENAI_DEPLOYMENT,
  );
}

export function hasChatModel() {
  return azureChatConfigured() || Boolean(process.env.OPENROUTER_API_KEY);
}

function azureDeployment(tier: ModelTier) {
  if (tier === "light" && process.env.AZURE_OPENAI_DEPLOYMENT_LIGHT)
    return process.env.AZURE_OPENAI_DEPLOYMENT_LIGHT;
  return process.env.AZURE_OPENAI_DEPLOYMENT || "";
}

function openRouterModel(tier: ModelTier) {
  if (tier === "light")
    return process.env.OPENROUTER_LIGHT_MODEL || "openai/gpt-4o-mini";
  return process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";
}

export async function completeChat(opts: {
  tier: ModelTier;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
}): Promise<string | null> {
  if (azureChatConfigured()) {
    const endpoint = process.env.AZURE_OPENAI_ENDPOINT!.replace(/\/$/, "");
    const deployment = azureDeployment(opts.tier);
    const version = process.env.AZURE_OPENAI_API_VERSION || "2024-10-21";
    try {
      const response = await fetch(
        `${endpoint}/openai/deployments/${deployment}/chat/completions?api-version=${version}`,
        {
          method: "POST",
          signal: AbortSignal.timeout(20000),
          headers: {
            "api-key": process.env.AZURE_OPENAI_API_KEY!,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            temperature: opts.temperature ?? 0,
            max_tokens: opts.maxTokens ?? 700,
            response_format: opts.json ? { type: "json_object" } : undefined,
            messages: opts.messages,
          }),
        },
      );
      if (response.ok) {
        const json = (await response.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        return json.choices?.[0]?.message?.content || null;
      }
      console.error("Azure OpenAI chat failed:", response.status);
    } catch (error) {
      console.error("Azure OpenAI chat error:", error);
    }
  }

  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return null;
  try {
    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        signal: AbortSignal.timeout(20000),
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
          "X-Title": "Welcly",
        },
        body: JSON.stringify({
          model: openRouterModel(opts.tier),
          temperature: opts.temperature ?? 0,
          max_tokens: opts.maxTokens ?? 700,
          response_format: opts.json ? { type: "json_object" } : undefined,
          messages: opts.messages,
        }),
      },
    );
    if (!response.ok) return null;
    const json = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    return json.choices?.[0]?.message?.content || null;
  } catch {
    return null;
  }
}
