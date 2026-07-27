import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createGoogleGenerativeAI, GoogleGenerativeAIEmbeddingProviderOptions } from "@ai-sdk/google";
import { embed, embedMany } from "ai";
import type { EmbeddingModel } from "ai";

// gemini-embedding-001 is the current Gemini embedding model (successor to the
// retired text-embedding-004); outputDimensionality is pinned to 768 to match
// the `vector(768)` column defined in the document_chunks schema.
export const EMBEDDING_MODEL_ID = "gemini-embedding-001";
export const EMBEDDING_DIMENSIONS = 768;

@Injectable()
export class EmbeddingService {
  private readonly model: EmbeddingModel;
  private readonly providerOptions: { google: GoogleGenerativeAIEmbeddingProviderOptions } = {
    google: { outputDimensionality: EMBEDDING_DIMENSIONS },
  };

  constructor(configService: ConfigService) {
    const google = createGoogleGenerativeAI({
      apiKey: configService.getOrThrow<string>("GOOGLE_GENERATIVE_AI_API_KEY"),
    });
    this.model = google.embedding(EMBEDDING_MODEL_ID);
  }

  async embedText(text: string): Promise<number[]> {
    const { embedding } = await embed({
      model: this.model,
      value: text,
      providerOptions: this.providerOptions,
    });
    return embedding;
  }

  async embedTexts(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const { embeddings } = await embedMany({
      model: this.model,
      values: texts,
      providerOptions: this.providerOptions,
    });
    return embeddings;
  }
}
