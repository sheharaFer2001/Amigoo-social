import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateProfileDto {
  // Bio is optional when updating, and capped at 160 characters
  @IsOptional()
  @IsString()
  @MaxLength(160, { message: 'Bio cannot exceed 160 characters' })
  bio?: string;

  // Storage key returned by POST /media/presign (e.g., "avatars/<userId>/<uuid>.jpg")
  @IsOptional()
  @IsString()
  @MaxLength(255)
  avatarKey?: string;
}