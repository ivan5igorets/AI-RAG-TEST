import { Body, Controller, Post, Res } from "@nestjs/common";
import type { Response } from "express";
import { ChatStreamDto } from "./dto/chat-stream.dto";
import { ChatService } from "./chat.service";

@Controller("chat")
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Post("stream")
  async stream(@Body() dto: ChatStreamDto, @Res() res: Response): Promise<void> {
    const { chatId, result } = await this.chatService.streamChat({
      chatId: dto.chatId,
      messages: dto.messages,
    });

    res.setHeader("X-Chat-Id", chatId);
    await result.pipeUIMessageStreamToResponse(res);
  }
}
