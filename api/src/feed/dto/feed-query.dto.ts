import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class FeedQueryDto {
  // Optional UUID of the last post loaded on the previous page
  @IsOptional()
  @IsUUID('4', { message: 'Cursor must be a valid post UUID' })
  cursor?: string;

  // Number of posts to load per request (defaults to 10, capped at 50)
  @IsOptional()
  @Type(() => Number) // Converts query string "10" into number 10
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 10;
}