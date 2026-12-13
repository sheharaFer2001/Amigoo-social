import { IsIn, IsString } from 'class-validator';

export class PresignUploadDto {
  // Only allow safe web image formats
  @IsString()
  @IsIn(['image/jpeg', 'image/png', 'image/webp'], {
    message: 'Only JPEG, PNG, and WebP images are allowed',
  })
  contentType: string;

  // Organize uploads into separate folders inside the bucket
  @IsString()
  @IsIn(['avatars', 'posts'], {
    message: 'Folder must be either avatars or posts',
  })
  folder: 'avatars' | 'posts';
}