import { Type } from "class-transformer";
import { IsISO8601, IsInt, IsOptional, Max, Min } from "class-validator";

export class ListEventsDto {
  @IsOptional()
  @IsISO8601()
  timeMin?: string;

  @IsOptional()
  @IsISO8601()
  timeMax?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  maxResults?: number;
}
