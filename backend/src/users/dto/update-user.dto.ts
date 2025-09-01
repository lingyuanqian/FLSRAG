import { PartialType, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsBoolean, IsObject, MaxLength } from 'class-validator';
import { CreateUserDto } from './create-user.dto';

export class UpdateUserDto extends PartialType(CreateUserDto) {
  @ApiPropertyOptional({
    description: '邮箱验证状态',
  })
  @IsOptional()
  @IsBoolean()
  emailVerified?: boolean;

  @ApiPropertyOptional({
    description: '手机验证状态',
  })
  @IsOptional()
  @IsBoolean()
  phoneVerified?: boolean;

  @ApiPropertyOptional({
    description: '用户偏好设置',
    example: {
      recommendationMode: 'growth',
      contentTypes: ['tech', 'education'],
      language: 'zh-CN'
    },
  })
  @IsOptional()
  @IsObject()
  preferences?: any;

  @ApiPropertyOptional({
    description: '隐私设置',
    example: {
      profileVisibility: 'public',
      showEarnings: false,
      allowDataCollection: true
    },
  })
  @IsOptional()
  @IsObject()
  privacySettings?: any;
}