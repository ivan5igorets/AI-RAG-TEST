import { IsIn, IsNotEmpty, IsOptional, IsString } from "class-validator";

export class IndexDocumentDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsNotEmpty()
  content!: string;

  @IsIn(["note", "upload", "url"])
  sourceType!: "note" | "upload" | "url";

  @IsOptional()
  @IsString()
  userId?: string;
}
