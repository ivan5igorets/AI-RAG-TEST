import { ConfigService } from "@nestjs/config";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { GoogleGenerativeAIProvider } from "@ai-sdk/google";

export function createGoogleProvider(configService: ConfigService): GoogleGenerativeAIProvider {
  return createGoogleGenerativeAI({
    apiKey: configService.getOrThrow<string>("GOOGLE_GENERATIVE_AI_API_KEY"),
  });
}
