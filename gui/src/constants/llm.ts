import type { LlmProviderOption } from "@/types/app";

export const LLM_PROVIDERS: Record<string, LlmProviderOption> = {
  ollama: {
    name: "Ollama",
    baseUrl: "http://localhost:11434/v1",
    models: [
      "llama3.2",
      "llama3.1",
      "mistral",
      "qwen2.5",
      "gemma4:e4b",
      "codellama",
    ],
    requiresApiKey: false,
  },
  openai: {
    name: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-3.5-turbo"],
    requiresApiKey: true,
  },
  zhipu: {
    name: "智谱 GLM",
    baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    models: ["glm-4-plus", "glm-4-flash", "glm-4", "glm-4-airx", "glm-4-air"],
    requiresApiKey: true,
  },
  deepseek: {
    name: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    models: ["deepseek-chat", "deepseek-coder"],
    requiresApiKey: true,
  },
  azure: {
    name: "Azure OpenAI",
    baseUrl: "",
    models: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo"],
    requiresApiKey: true,
  },
  anthropic: {
    name: "Anthropic Claude",
    baseUrl: "https://api.anthropic.com/v1",
    models: [
      "claude-3-5-sonnet-latest",
      "claude-3-5-haiku-latest",
      "claude-3-opus-latest",
    ],
    requiresApiKey: true,
  },
  siliconflow: {
    name: "SiliconFlow",
    baseUrl: "https://api.siliconflow.cn/v1",
    models: [
      "Qwen/Qwen2.5-7B-Instruct",
      "deepseek-ai/DeepSeek-V2.5",
      "Pro/Qwen/Qwen2-72B-Instruct",
    ],
    requiresApiKey: true,
  },
};
