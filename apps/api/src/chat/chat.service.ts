import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { convertToModelMessages, stepCountIs, streamText } from "ai";
import type { UIMessage } from "ai";
import { DRIZZLE } from "../database/drizzle.module";
import type { DrizzleDatabase } from "../database/drizzle.module";
import { chatMessages, chats } from "../database/schema";
import { createGoogleProvider } from "../common/google-provider";
import { CalendarService } from "../calendar/calendar.service";
import { createCalendarTools } from "../calendar/calendar.tools";
import { RagService } from "../rag/rag.service";
import { createSearchNotesTool } from "../rag/rag.tools";

// "gemini-2.5-flash" was retired for new projects; the "-latest" alias tracks
// whichever current model Google recommends instead of a dated version.
const CHAT_MODEL_ID = "gemini-flash-latest";
const MAX_AGENT_STEPS = 5;

const SYSTEM_PROMPT = `You are a helpful personal AI assistant.

You can manage the user's Google Calendar (create, list, and delete events) and search their
personal notes and documents. Use the available tools whenever they would help answer the
user's request instead of guessing. Always confirm what you actually did after a calendar
write operation, including if it was refused (e.g. by a safety restriction).`;

@Injectable()
export class ChatService {
  private readonly model: ReturnType<ReturnType<typeof createGoogleProvider>>;

  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDatabase,
    configService: ConfigService,
    private readonly calendarService: CalendarService,
    private readonly ragService: RagService,
  ) {
    this.model = createGoogleProvider(configService)(CHAT_MODEL_ID);
  }

  async streamChat(input: { chatId?: string; messages: UIMessage[] }) {
    const chatId = input.chatId ?? (await this.createChat());
    const modelMessages = await convertToModelMessages(input.messages);

    const tools = {
      ...createCalendarTools(this.calendarService),
      searchNotes: createSearchNotesTool(this.ragService),
    };

    const result = streamText({
      model: this.model,
      system: SYSTEM_PROMPT,
      messages: modelMessages,
      tools,
      stopWhen: stepCountIs(MAX_AGENT_STEPS),
      onFinish: async ({ responseMessages }) => {
        await this.persistExchange(chatId, input.messages, responseMessages);
      },
    });

    return { chatId, result };
  }

  private async createChat(): Promise<string> {
    const [chat] = await this.db.insert(chats).values({}).returning();
    return chat.id;
  }

  private async persistExchange(
    chatId: string,
    uiMessages: UIMessage[],
    responseMessages: ReadonlyArray<{ role: string }>,
  ): Promise<void> {
    const lastUserMessage = [...uiMessages].reverse().find((message) => message.role === "user");
    const rows: Array<{ chatId: string; role: string; content: unknown }> = [];

    if (lastUserMessage) {
      rows.push({ chatId, role: "user", content: lastUserMessage });
    }
    for (const message of responseMessages) {
      rows.push({ chatId, role: message.role, content: message });
    }

    if (rows.length > 0) {
      await this.db.insert(chatMessages).values(rows);
    }
  }
}
