import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { MulterModule } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';

import { VideosService } from './videos.service';
import { VideosController } from './videos.controller';
import { VideoProcessor } from './processors/video.processor';
import { FileUploadService } from './services/file-upload.service';
import { VideoAnalysisService } from './services/video-analysis.service';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'video-processing',
    }),
    MulterModule.registerAsync({
      useFactory: async (configService: ConfigService) => ({
        dest: './uploads',
        limits: {
          fileSize: 500 * 1024 * 1024, // 500MB
        },
        fileFilter: (req, file, cb) => {
          const allowedMimes = [
            'video/mp4',
            'video/mpeg',
            'video/quicktime',
            'video/x-msvideo',
            'video/webm',
          ];
          
          if (allowedMimes.includes(file.mimetype)) {
            cb(null, true);
          } else {
            cb(new Error('不支持的视频格式'), false);
          }
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [VideosController],
  providers: [
    VideosService,
    VideoProcessor,
    FileUploadService,
    VideoAnalysisService,
  ],
  exports: [VideosService],
})
export class VideosModule {}