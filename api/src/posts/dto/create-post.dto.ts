import {
  ArrayMaxSize,
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreatePostDto {
  @IsString()
  @IsNotEmpty({ message: 'Post content cannot be empty' })
  @MaxLength(500, { message: 'Post content cannot exceed 500 characters' })
  content: string;

  // Optional array of uploaded MinIO keys (up to 4 images per post)
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(4, { message: 'You can attach up to 4 images per post' })
  @IsString({ each: true })
  mediaKeys?: string[];
}