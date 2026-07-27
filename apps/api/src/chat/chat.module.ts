import { Module } from "@nestjs/common";
import { CalendarModule } from "../calendar/calendar.module";
import { RagModule } from "../rag/rag.module";
import { ChatController } from "./chat.controller";
import { ChatService } from "./chat.service";

@Module({
  imports: [CalendarModule, RagModule],
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}
