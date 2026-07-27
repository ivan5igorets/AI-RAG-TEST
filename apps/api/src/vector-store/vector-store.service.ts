import { Inject, Injectable } from "@nestjs/common";
import { cosineDistance, desc, gt, sql } from "drizzle-orm";
import { DRIZZLE } from "../database/drizzle.module";
import type { DrizzleDatabase } from "../database/drizzle.module";
import { documentChunks } from "../database/schema";

export interface NewChunk {
  chunkIndex: number;
  content: string;
  embedding: number[];
}

export interface SimilarChunk {
  id: string;
  documentId: string;
  content: string;
  similarity: number;
}

@Injectable()
export class VectorStoreService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDatabase) {}

  async insertChunks(documentId: string, chunks: NewChunk[]): Promise<void> {
    if (chunks.length === 0) return;
    await this.db.insert(documentChunks).values(
      chunks.map((chunk) => ({
        documentId,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        embedding: chunk.embedding,
      })),
    );
  }

  async searchSimilar(
    queryEmbedding: number[],
    topK = 5,
    minSimilarity?: number,
  ): Promise<SimilarChunk[]> {
    const similarity = sql<number>`1 - (${cosineDistance(documentChunks.embedding, queryEmbedding)})`;

    return this.db
      .select({
        id: documentChunks.id,
        documentId: documentChunks.documentId,
        content: documentChunks.content,
        similarity,
      })
      .from(documentChunks)
      .where(minSimilarity !== undefined ? gt(similarity, minSimilarity) : undefined)
      .orderBy((t) => desc(t.similarity))
      .limit(topK);
  }
}
