import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as AWS from 'aws-sdk';
import * as ffmpeg from 'fluent-ffmpeg';
import * as path from 'path';
import * as fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class FileUploadService {
  private s3: AWS.S3;

  constructor(private configService: ConfigService) {
    this.s3 = new AWS.S3({
      accessKeyId: this.configService.get('AWS_ACCESS_KEY_ID'),
      secretAccessKey: this.configService.get('AWS_SECRET_ACCESS_KEY'),
      region: this.configService.get('AWS_REGION', 'us-east-1'),
    });
  }

  async uploadVideo(file: Express.Multer.File, userId: string) {
    try {
      // Generate unique filename
      const fileId = uuidv4();
      const ext = path.extname(file.originalname);
      const filename = `${fileId}${ext}`;
      const s3Key = `videos/${userId}/${filename}`;

      // Upload original video to S3
      const uploadParams = {
        Bucket: this.configService.get('S3_BUCKET'),
        Key: s3Key,
        Body: file.buffer,
        ContentType: file.mimetype,
        ACL: 'public-read',
      };

      const uploadResult = await this.s3.upload(uploadParams).promise();

      // Analyze video properties
      const videoInfo = await this.analyzeVideo(file.path || file.buffer);

      // Generate thumbnail
      const thumbnailUrl = await this.generateThumbnail(file, userId, fileId);

      return {
        id: fileId,
        url: uploadResult.Location,
        thumbnailUrl,
        duration: videoInfo.duration,
        resolution: videoInfo.resolution,
        format: videoInfo.format,
        size: file.size,
      };
    } catch (error) {
      throw new BadRequestException(`视频上传失败: ${error.message}`);
    }
  }

  private async analyzeVideo(filePath: string | Buffer): Promise<{
    duration: number;
    resolution: string;
    format: string;
  }> {
    return new Promise((resolve, reject) => {
      ffmpeg.ffprobe(filePath, (err, metadata) => {
        if (err) {
          reject(err);
          return;
        }

        const videoStream = metadata.streams.find(s => s.codec_type === 'video');
        if (!videoStream) {
          reject(new Error('未找到视频流'));
          return;
        }

        resolve({
          duration: Math.round(metadata.format.duration || 0),
          resolution: `${videoStream.width}x${videoStream.height}`,
          format: metadata.format.format_name || 'unknown',
        });
      });
    });
  }

  private async generateThumbnail(
    file: Express.Multer.File,
    userId: string,
    fileId: string,
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const thumbnailPath = `/tmp/thumbnail_${fileId}.jpg`;
      
      ffmpeg(file.path || file.buffer)
        .screenshots({
          timestamps: ['10%'],
          filename: `thumbnail_${fileId}.jpg`,
          folder: '/tmp',
          size: '1280x720',
        })
        .on('end', async () => {
          try {
            // Upload thumbnail to S3
            const thumbnailBuffer = fs.readFileSync(thumbnailPath);
            const s3Key = `thumbnails/${userId}/${fileId}.jpg`;

            const uploadParams = {
              Bucket: this.configService.get('S3_BUCKET'),
              Key: s3Key,
              Body: thumbnailBuffer,
              ContentType: 'image/jpeg',
              ACL: 'public-read',
            };

            const result = await this.s3.upload(uploadParams).promise();
            
            // Clean up temp file
            fs.unlinkSync(thumbnailPath);
            
            resolve(result.Location);
          } catch (error) {
            reject(error);
          }
        })
        .on('error', reject);
    });
  }

  async uploadImage(file: Express.Multer.File, userId: string, folder: string = 'images') {
    try {
      const fileId = uuidv4();
      const ext = path.extname(file.originalname);
      const filename = `${fileId}${ext}`;
      const s3Key = `${folder}/${userId}/${filename}`;

      const uploadParams = {
        Bucket: this.configService.get('S3_BUCKET'),
        Key: s3Key,
        Body: file.buffer,
        ContentType: file.mimetype,
        ACL: 'public-read',
      };

      const result = await this.s3.upload(uploadParams).promise();

      return {
        id: fileId,
        url: result.Location,
        size: file.size,
      };
    } catch (error) {
      throw new BadRequestException(`图片上传失败: ${error.message}`);
    }
  }

  async deleteFile(s3Key: string) {
    try {
      await this.s3.deleteObject({
        Bucket: this.configService.get('S3_BUCKET'),
        Key: s3Key,
      }).promise();
    } catch (error) {
      console.error('删除文件失败:', error);
    }
  }
}