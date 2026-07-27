import { IsArray, IsOptional, IsString } from "class-validator";
import type { UIMessage } from "ai";

export class ChatStreamDto {
  @IsOptional()
  @IsString()
  chatId?: string;

  @IsArray()
  messages!: UIMessage[];
}
