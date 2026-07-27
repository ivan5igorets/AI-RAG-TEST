import { tool } from "ai";
import { z } from "zod";
import { RagService } from "./rag.service";

export const searchNotesInputSchema = z.object({
  query: z.string().describe("The search query to find relevant notes or documents"),
  topK: z.number().int().min(1).max(20).optional().describe("How many results to return (default 5)"),
});

export function createSearchNotesTool(ragService: RagService) {
  return tool({
    description:
      "Search the user's personal notes and documents for information relevant to a query. " +
      "Use this whenever the user asks something that might be answered by their own notes.",
    inputSchema: searchNotesInputSchema,
    execute: async ({ query, topK }) => {
      const results = await ragService.search(query, topK ?? 5);
      return {
        results: results.map((r) => ({
          documentTitle: r.documentTitle,
          content: r.content,
          similarity: r.similarity,
        })),
      };
    },
  });
}
