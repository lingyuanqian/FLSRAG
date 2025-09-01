import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { 
  IsString, 
  IsOptional, 
  IsArray, 
  IsBoolean, 
  IsNumber, 
  IsEnum,
  IsUrl,
  MaxLength,
  Min,
} from 'class-validator';
import { LicenseType, Visibility } from '@prisma/client';

export class CreateVideoDto {
  @ApiProperty({
    description: '视频标题',
    example: 'AI如何改变视频创作',
    maxLength: 200,
  })
  @IsString()
  @MaxLength(200, { message: '标题最多200个字符' })
  title: string;

  @ApiPropertyOptional({
    description: '视频描述',
    example: '探讨人工智能在视频创作领域的革命性影响',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000, { message: '描述最多2000个字符' })
  description?: string;

  @ApiProperty({
    description: '视频文件URL',
    example: 'https://example.com/videos/my-video.mp4',
  })
  @IsUrl({}, { message: '请提供有效的视频URL' })
  videoUrl: string;

  @ApiPropertyOptional({
    description: '缩略图URL',
    example: 'https://example.com/thumbnails/my-video.jpg',
  })
  @IsOptional()
  @IsUrl({}, { message: '请提供有效的缩略图URL' })
  thumbnail?: string;

  @ApiProperty({
    description: '视频时长（秒）',
    example: 180,
    minimum: 1,
  })
  @IsNumber()
  @Min(1, { message: '视频时长必须大于0' })
  duration: number;

  @ApiProperty({
    description: '文件大小（字节）',
    example: 52428800,
    minimum: 1,
  })
  @IsNumber()
  @Min(1, { message: '文件大小必须大于0' })
  fileSize: number;

  @ApiPropertyOptional({
    description: '视频分辨率',
    example: '1920x1080',
  })
  @IsOptional()
  @IsString()
  resolution?: string;

  @ApiPropertyOptional({
    description: '视频格式',
    example: 'mp4',
  })
  @IsOptional()
  @IsString()
  format?: string;

  @ApiPropertyOptional({
    description: '视频标签',
    example: ['AI', '视频创作', '科技'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional({
    description: '视频分类',
    example: ['教育', '科技'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  categories?: string[];

  @ApiPropertyOptional({
    description: '是否AI生成',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  aiGenerated?: boolean;

  @ApiPropertyOptional({
    description: '生成脚本的提示词',
    example: '创建一个关于AI视频创作的教程',
  })
  @IsOptional()
  @IsString()
  scriptPrompt?: string;

  @ApiPropertyOptional({
    description: '使用的风格模型ID',
    example: 'model_123',
  })
  @IsOptional()
  @IsString()
  styleModel?: string;

  @ApiPropertyOptional({
    description: '许可类型',
    enum: LicenseType,
    example: LicenseType.PLATFORM_ONLY,
  })
  @IsOptional()
  @IsEnum(LicenseType)
  licenseType?: LicenseType;

  @ApiPropertyOptional({
    description: '是否允许商业使用',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  commercialUse?: boolean;

  @ApiPropertyOptional({
    description: '是否允许二次创作',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  derivativeWorks?: boolean;

  @ApiPropertyOptional({
    description: '是否需要署名',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  attribution?: boolean;

  @ApiPropertyOptional({
    description: '授权价格',
    example: 99.99,
    minimum: 0,
  })
  @IsOptional()
  @IsNumber()
  @Min(0, { message: '价格不能为负数' })
  price?: number;

  @ApiPropertyOptional({
    description: '可见性',
    enum: Visibility,
    example: Visibility.PUBLIC,
  })
  @IsOptional()
  @IsEnum(Visibility)
  visibility?: Visibility;
}