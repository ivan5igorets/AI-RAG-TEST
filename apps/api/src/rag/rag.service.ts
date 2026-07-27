import { Inject, Injectable } from "@nestjs/common";
import { inArray } from "drizzle-orm";
import { DRIZZLE } from "../database/drizzle.module";
import type { DrizzleDatabase } from "../database/drizzle.module";
import { documents } from "../database/schema";
import { EmbeddingService } from "../vector-store/embedding.service";
import { VectorStoreService } from "../vector-store/vector-store.service";

const CHUNK_SIZE = 800;
const CHUNK_OVERLAP = 100;

export function chunkText(text: string, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP): string[] {
  const normalized = text.trim().replace(/\r\n/g, "\n");
  if (normalized.length === 0) return [];
  if (normalized.length <= chunkSize) return [normalized];

  const chunks: string[] = [];
  let start = 0;
  while (start < normalized.length) {
    const hardEnd = Math.min(start + chunkSize, normalized.length);
    let sliceEnd = hardEnd;

    if (hardEnd < normalized.length) {
      // Prefer breaking on a paragraph or sentence boundary over a mid-word cut.
      const paragraphBoundary = normalized.lastIndexOf("\n\n", hardEnd);
      const sentenceBoundary = normalized.lastIndexOf(". ", hardEnd);
      const boundary = Math.max(paragraphBoundary, sentenceBoundary);
      if (boundary > start + chunkSize * 0.5) {
        sliceEnd = boundary + 1;
      }
    }

    const chunk = normalized.slice(start, sliceEnd).trim();
    if (chunk.length > 0) chunks.push(chunk);

    if (sliceEnd >= normalized.length) break;
    start = Math.max(sliceEnd - overlap, start + 1);
  }
  return chunks;
}

export interface IndexedDocument {
  id: string;
  title: string;
  chunkCount: number;
}

export interface SearchResult {
  documentId: string;
  documentTitle: string;
  content: string;
  similarity: number;
}

@Injectable()
export class RagService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDatabase,
    private readonly embeddingService: EmbeddingService,
    private readonly vectorStoreService: VectorStoreService,
  ) {}

  async indexDocument(params: {
    title: string;
    content: string;
    sourceType: string;
    userId?: string;
  }): Promise<IndexedDocument> {
    const [document] = await this.db
      .insert(documents)
      .values({
        title: params.title,
        rawContent: params.content,
        sourceType: params.sourceType,
        userId: params.userId,
      })
      .returning();

    const chunks = chunkText(params.content);
    const embeddings = await this.embeddingService.embedTexts(chunks);

    await this.vectorStoreService.insertChunks(
      document.id,
      chunks.map((content, index) => ({
        chunkIndex: index,
        content,
        embedding: embeddings[index],
      })),
    );

    return { id: document.id, title: document.title, chunkCount: chunks.length };
  }

  async search(query: string, topK = 5): Promise<SearchResult[]> {
    const queryEmbedding = await this.embeddingService.embedText(query);
    const similarChunks = await this.vectorStoreService.searchSimilar(queryEmbedding, topK);
    if (similarChunks.length === 0) return [];

    const documentIds = [...new Set(similarChunks.map((chunk) => chunk.documentId))];
    const relatedDocuments = await this.db
      .select({ id: documents.id, title: documents.title })
      .from(documents)
      .where(inArray(documents.id, documentIds));
    const titleById = new Map(relatedDocuments.map((doc) => [doc.id, doc.title]));

    return similarChunks.map((chunk) => ({
      documentId: chunk.documentId,
      documentTitle: titleById.get(chunk.documentId) ?? "Untitled",
      content: chunk.content,
      similarity: chunk.similarity,
    }));
  }
}
