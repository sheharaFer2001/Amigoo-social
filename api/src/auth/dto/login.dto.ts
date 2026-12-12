import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  // User must provide a valid email format
  @IsEmail()
  email: string;

  // Password cannot be empty
  @IsString()
  @MinLength(1)
  password: string;
}