"use client";

import { useState } from "react";
import { API_URL } from "@/lib/api-client";

type SourceType = "note" | "upload" | "url";

type IndexedDocument = {
  id: string;
  title: string;
  chunkCount: number;
};

export default function DocumentsPage() {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [sourceType, setSourceType] = useState<SourceType>("note");
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const [result, setResult] = useState<IndexedDocument | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus("saving");
    setErrorMessage(null);
    setResult(null);

    try {
      const response = await fetch(`${API_URL}/rag/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content, sourceType }),
      });

      if (!response.ok) {
        throw new Error(`Сервер ответил ${response.status}`);
      }

      const data: IndexedDocument = await response.json();
      setResult(data);
      setTitle("");
      setContent("");
      setStatus("idle");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Неизвестная ошибка");
      setStatus("error");
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-6">
      <h1 className="mb-4 text-xl font-semibold">Добавить заметку</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-sm font-medium">Заголовок</label>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            className="w-full rounded-md border border-black/10 bg-transparent px-3 py-2 outline-none dark:border-white/10"
          />
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Тип источника</label>
          <select
            value={sourceType}
            onChange={(event) => setSourceType(event.target.value as SourceType)}
            className="w-full rounded-md border border-black/10 bg-transparent px-3 py-2 outline-none dark:border-white/10"
          >
            <option value="note">Заметка</option>
            <option value="upload">Загруженный файл</option>
            <option value="url">Ссылка</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium">Содержимое</label>
          <textarea
            value={content}
            onChange={(event) => setContent(event.target.value)}
            required
            rows={10}
            className="w-full rounded-md border border-black/10 bg-transparent px-3 py-2 outline-none dark:border-white/10"
          />
        </div>

        <button
          type="submit"
          disabled={status === "saving"}
          className="rounded-md bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
        >
          {status === "saving" ? "Сохраняю…" : "Сохранить и проиндексировать"}
        </button>
      </form>

      {result && (
        <p className="mt-4 text-sm text-green-700 dark:text-green-400">
          Готово: «{result.title}» разбито на {result.chunkCount} чанк(ов) и проиндексировано.
        </p>
      )}
      {errorMessage && (
        <p className="mt-4 text-sm text-red-600 dark:text-red-400">Ошибка: {errorMessage}</p>
      )}
    </div>
  );
}
