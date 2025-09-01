import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import * as compression from 'compression';
import * as helmet from 'helmet';
import * as cors from 'cors';

import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  // Security middleware
  app.use(helmet());
  app.use(compression());
  
  // CORS configuration
  app.use(cors({
    origin: configService.get('CORS_ORIGIN', 'http://localhost:3001'),
    credentials: true,
  }));

  // Global prefix
  app.setGlobalPrefix('api/v1');

  // Global pipes
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: {
      enableImplicitConversion: true,
    },
  }));

  // Global filters and interceptors
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());

  // Swagger documentation
  const config = new DocumentBuilder()
    .setTitle('AI Video Platform API')
    .setDescription('去中心化AI视频创作与分发平台 API 文档')
    .setVersion('1.0')
    .addBearerAuth()
    .addTag('auth', '身份认证')
    .addTag('users', '用户管理')
    .addTag('videos', '视频管理')
    .addTag('models', 'AI模型管理')
    .addTag('marketplace', '市场交易')
    .addTag('recommendations', '推荐系统')
    .addTag('blockchain', '区块链集成')
    .addTag('analytics', '数据分析')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });

  const port = configService.get('PORT', 3000);
  await app.listen(port);
  
  logger.log(`🚀 应用启动成功！`);
  logger.log(`📖 API文档: http://localhost:${port}/api`);
  logger.log(`🔗 API地址: http://localhost:${port}/api/v1`);
}

bootstrap().catch((error) => {
  Logger.error('❌ 应用启动失败:', error);
  process.exit(1);
});