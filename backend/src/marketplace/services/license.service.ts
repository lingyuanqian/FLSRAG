import { Injectable, BadRequestException } from '@nestjs/common';
import { LicenseType, LicenseStatus } from '@prisma/client';

import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class LicenseService {
  constructor(private prisma: PrismaService) {}

  async createLicense(data: {
    type: LicenseType;
    price: number;
    licensorId: string;
    videoId?: string;
    modelId?: string;
    commercialUse?: boolean;
    derivativeWorks?: boolean;
    attribution?: boolean;
    exclusivity?: boolean;
    territory?: string;
    duration?: number;
    maxUsage?: number;
  }) {
    // Set default license terms based on type
    const licenseTerms = this.getLicenseTerms(data.type);

    return this.prisma.license.create({
      data: {
        type: data.type,
        commercialUse: data.commercialUse ?? licenseTerms.commercialUse,
        derivativeWorks: data.derivativeWorks ?? licenseTerms.derivativeWorks,
        attribution: data.attribution ?? licenseTerms.attribution,
        exclusivity: data.exclusivity ?? false,
        territory: data.territory,
        duration: data.duration,
        price: data.price,
        maxUsage: data.maxUsage,
        status: LicenseStatus.ACTIVE,
        licensorId: data.licensorId,
        videoId: data.videoId,
        modelId: data.modelId,
        expiresAt: data.duration ? new Date(Date.now() + data.duration * 24 * 60 * 60 * 1000) : undefined,
      },
      include: {
        licensor: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatar: true,
          },
        },
        video: data.videoId ? {
          select: {
            id: true,
            title: true,
            thumbnail: true,
          },
        } : undefined,
        model: data.modelId ? {
          select: {
            id: true,
            name: true,
            type: true,
          },
        } : undefined,
      },
    });
  }

  async getUserLicenses(userId: string, pagination: any) {
    const { page = 1, limit = 20 } = pagination;
    const skip = (page - 1) * limit;

    // Get licenses purchased by user
    const [licenses, total] = await Promise.all([
      this.prisma.transaction.findMany({
        where: {
          userId,
          type: 'LICENSE_PURCHASE',
          status: 'COMPLETED',
        },
        skip,
        take: limit,
        include: {
          license: {
            include: {
              video: {
                select: {
                  id: true,
                  title: true,
                  thumbnail: true,
                },
              },
              model: {
                select: {
                  id: true,
                  name: true,
                  type: true,
                },
              },
              licensor: {
                select: {
                  id: true,
                  username: true,
                  displayName: true,
                  avatar: true,
                },
              },
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.transaction.count({
        where: {
          userId,
          type: 'LICENSE_PURCHASE',
          status: 'COMPLETED',
        },
      }),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: licenses.map(t => t.license),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async getLicenseUsage(licenseId: string) {
    const license = await this.prisma.license.findUnique({
      where: { id: licenseId },
      include: {
        video: true,
        model: true,
      },
    });

    if (!license) {
      throw new BadRequestException('许可证不存在');
    }

    // Calculate usage statistics
    const usageStats = {
      totalUsage: license.usageCount,
      maxUsage: license.maxUsage,
      remainingUsage: license.maxUsage ? license.maxUsage - license.usageCount : null,
      isExpired: license.expiresAt ? new Date() > license.expiresAt : false,
      daysRemaining: license.expiresAt 
        ? Math.max(0, Math.ceil((license.expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
        : null,
    };

    return {
      license,
      usage: usageStats,
    };
  }

  async revokeLicense(licenseId: string, licensorId: string) {
    const license = await this.prisma.license.findUnique({
      where: { id: licenseId },
    });

    if (!license) {
      throw new BadRequestException('许可证不存在');
    }

    if (license.licensorId !== licensorId) {
      throw new BadRequestException('只能撤销自己发放的许可证');
    }

    return this.prisma.license.update({
      where: { id: licenseId },
      data: {
        status: LicenseStatus.REVOKED,
      },
    });
  }

  async recordUsage(licenseId: string) {
    const license = await this.prisma.license.findUnique({
      where: { id: licenseId },
    });

    if (!license) {
      throw new BadRequestException('许可证不存在');
    }

    if (license.status !== LicenseStatus.ACTIVE) {
      throw new BadRequestException('许可证不可用');
    }

    if (license.expiresAt && new Date() > license.expiresAt) {
      throw new BadRequestException('许可证已过期');
    }

    if (license.maxUsage && license.usageCount >= license.maxUsage) {
      throw new BadRequestException('许可证使用次数已达上限');
    }

    return this.prisma.license.update({
      where: { id: licenseId },
      data: {
        usageCount: {
          increment: 1,
        },
      },
    });
  }

  private getLicenseTerms(type: LicenseType) {
    const terms = {
      PLATFORM_ONLY: {
        commercialUse: false,
        derivativeWorks: false,
        attribution: true,
      },
      PERSONAL_USE: {
        commercialUse: false,
        derivativeWorks: true,
        attribution: true,
      },
      COMMERCIAL_USE: {
        commercialUse: true,
        derivativeWorks: true,
        attribution: true,
      },
      DERIVATIVE_WORKS: {
        commercialUse: false,
        derivativeWorks: true,
        attribution: true,
      },
      EXCLUSIVE: {
        commercialUse: true,
        derivativeWorks: true,
        attribution: false,
      },
    };

    return terms[type] || terms.PLATFORM_ONLY;
  }
}