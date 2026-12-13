import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateCommentDto {
  // Comment text cannot be empty and is capped at 300 characters
  @IsString()
  @IsNotEmpty({ message: 'Comment cannot be empty' })
  @MaxLength(300, { message: 'Comment cannot exceed 300 characters' })
  content: string;
}