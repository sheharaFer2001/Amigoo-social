import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketCorsCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'crypto';
import { PresignUploadDto } from './dto/predesign-upload.dto';

@Injectable()
export class MediaService implements OnModuleInit {
  private readonly logger = new Logger(MediaService.name);
  private readonly bucket = process.env.S3_BUCKET || 'amigo-media';
  private readonly publicBaseUrl =
    process.env.S3_PUBLIC_URL || 'http://localhost:9000/amigo-media';

  // Initialize S3Client configured for local MinIO (forcePathStyle is required for MinIO)
  private readonly s3 = new S3Client({
    region: process.env.S3_REGION || 'us-east-1',
    endpoint: process.env.S3_ENDPOINT || 'http://localhost:9000',
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY || 'amigo_minio_user',
      secretAccessKey: process.env.S3_SECRET_KEY || 'amigo_minio_password',
    },
  });

  // Automatically ensure the storage bucket exists and allows public image reads on app startup
  async onModuleInit() {
    try {
      await this.s3.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      this.logger.log(`Creating MinIO bucket "${this.bucket}"...`);
      await this.s3.send(new CreateBucketCommand({ Bucket: this.bucket }));

      // Allow anyone with the image URL to view (GET) uploaded images
      const publicReadPolicy = {
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Principal: '*',
            Action: ['s3:GetObject'],
            Resource: [`arn:aws:s3:::${this.bucket}/*`],
          },
        ],
      };

      await this.s3.send(
        new PutBucketPolicyCommand({
          Bucket: this.bucket,
          Policy: JSON.stringify(publicReadPolicy),
        }),
      );
      this.logger.log(`Bucket "${this.bucket}" created with public-read access.`);
    }

    // Ensure browser uploads from the Next.js frontend pass S3 CORS preflight checks
    const allowedOrigins = (
      process.env.CORS_ORIGINS || 'http://localhost:3001,http://localhost:3000'
    )
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);

    await this.s3.send(
      new PutBucketCorsCommand({
        Bucket: this.bucket,
        CORSConfiguration: {
          CORSRules: [
            {
              AllowedOrigins: allowedOrigins,
              AllowedMethods: ['GET', 'PUT', 'POST', 'HEAD'],
              AllowedHeaders: ['*'],
              ExposeHeaders: ['ETag'],
              MaxAgeSeconds: 3600,
            },
          ],
        },
      }),
    );
  }

  // Generate a temporary 5-minute presigned URL for direct client upload
  async createPresignedUpload(userId: string, dto: PresignUploadDto) {
    // Map MIME type to a clean file extension
    const extMap: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    };
    const ext = extMap[dto.contentType];

    // Build a unique storage path: e.g., posts/<userId>/<uuid>.jpg
    const key = `${dto.folder}/${userId}/${randomUUID()}.${ext}`;

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: dto.contentType,
    });

    // Sign the PUT URL so it expires in 300 seconds (5 minutes)
    const uploadUrl = await getSignedUrl(this.s3, command, { expiresIn: 300 });

    return {
      uploadUrl, // Client sends binary image via HTTP PUT to this URL
      key,       // Save this key in Postgres (avatarKey or post media)
      publicUrl: `${this.publicBaseUrl}/${key}`, // Direct URL to view the image afterward
    };
  }
}