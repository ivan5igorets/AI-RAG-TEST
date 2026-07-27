"use client";

import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, getToolName, isToolUIPart } from "ai";
import type { UIMessage } from "ai";
import { API_URL } from "@/lib/api-client";

const TOOL_STATUS_LABEL: Record<string, string> = {
  "input-streaming": "готовит вызов…",
  "input-available": "выполняется…",
  "output-available": "готово",
  "output-error": "ошибка",
};

function MessagePart({ part }: { part: UIMessage["parts"][number] }) {
  if (part.type === "text") {
    return <p className="whitespace-pre-wrap">{part.text}</p>;
  }

  if (isToolUIPart(part)) {
    const toolName = getToolName(part);
    const statusLabel = TOOL_STATUS_LABEL[part.state] ?? part.state;

    return (
      <div className="rounded-md border border-black/10 bg-black/5 px-3 py-2 text-sm dark:border-white/10 dark:bg-white/5">
        <div className="font-medium">
          🛠 {toolName} — {statusLabel}
        </div>
        {part.state === "output-available" && (
          <pre className="mt-1 overflow-x-auto text-xs opacity-80">
            {JSON.stringify(part.output, null, 2)}
          </pre>
        )}
        {part.state === "output-error" && (
          <p className="mt-1 text-xs text-red-600 dark:text-red-400">{part.errorText}</p>
        )}
      </div>
    );
  }

  return null;
}

export default function ChatPage() {
  const [input, setInput] = useState("");
  const { messages, sendMessage, status, error } = useChat({
    transport: new DefaultChatTransport({ api: `${API_URL}/chat/stream` }),
  });

  const isBusy = status === "submitted" || status === "streaming";

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if (!text || isBusy) return;
    sendMessage({ text });
    setInput("");
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-6">
      <div className="flex-1 space-y-4 overflow-y-auto pb-4">
        {messages.length === 0 && (
          <p className="text-sm text-black/50 dark:text-white/50">
            Спроси что-нибудь о своих заметках или календаре.
          </p>
        )}
        {messages.map((message) => (
          <div
            key={message.id}
            className={
              message.role === "user"
                ? "ml-auto max-w-[80%] rounded-lg bg-blue-600 px-3 py-2 text-white"
                : "mr-auto max-w-[80%] space-y-2"
            }
          >
            {message.parts.map((part, index) => (
              <MessagePart key={index} part={part} />
            ))}
          </div>
        ))}
        {error && (
          <p className="text-sm text-red-600 dark:text-red-400">
            Ошибка: {error.message}
          </p>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2 border-t border-black/10 pt-4 dark:border-white/10">
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Напиши сообщение…"
          disabled={isBusy}
          className="flex-1 rounded-md border border-black/10 bg-transparent px-3 py-2 outline-none disabled:opacity-50 dark:border-white/10"
        />
        <button
          type="submit"
          disabled={isBusy || !input.trim()}
          className="rounded-md bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
        >
          Отправить
        </button>
      </form>
    </div>
  );
}
