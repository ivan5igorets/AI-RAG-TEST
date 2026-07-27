import { IsISO8601, IsNotEmpty, IsOptional, IsString } from "class-validator";

export class CreateEventDto {
  @IsString()
  @IsNotEmpty()
  summary!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsISO8601()
  startDateTime!: string;

  @IsISO8601()
  endDateTime!: string;

  @IsOptional()
  @IsString()
  timeZone?: string;
}
