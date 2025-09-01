// 用户相关类型
export interface User {
  id: string;
  email: string;
  username: string;
  displayName?: string;
  avatar?: string;
  bio?: string;
  reputationScore: number;
  creditBalance: number;
  totalEarnings: number;
  preferences?: any;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
  updatedAt: string;
  lastActiveAt: string;
  walletAddress?: string;
}

// 视频相关类型
export interface Video {
  id: string;
  title: string;
  description?: string;
  thumbnail?: string;
  videoUrl: string;
  duration: number;
  fileSize: number;
  resolution?: string;
  format?: string;
  contentHash: string;
  transcript?: string;
  tags: string[];
  categories: string[];
  aiGenerated: boolean;
  scriptPrompt?: string;
  styleModel?: string;
  licenseType: LicenseType;
  commercialUse: boolean;
  derivativeWorks: boolean;
  attribution: boolean;
  price?: number;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  shareCount: number;
  downloadCount: number;
  totalRevenue: number;
  status: VideoStatus;
  visibility: Visibility;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  creator: {
    id: string;
    username: string;
    displayName?: string;
    avatar?: string;
    reputationScore: number;
  };
  isLiked?: boolean;
}

// AI模型相关类型
export interface AIModel {
  id: string;
  name: string;
  description?: string;
  type: ModelType;
  version: string;
  modelUrl: string;
  configUrl?: string;
  checkpointUrl?: string;
  trainingDataset?: string;
  baseModel?: string;
  trainingSteps?: number;
  trainingLoss?: number;
  licenseType: LicenseType;
  price?: number;
  subscriptionPrice?: number;
  downloadCount: number;
  callCount: number;
  totalRevenue: number;
  rating?: number;
  ratingCount: number;
  status: ModelStatus;
  visibility: Visibility;
  createdAt: string;
  updatedAt: string;
  creator: {
    id: string;
    username: string;
    displayName?: string;
    avatar?: string;
  };
}

// 许可证相关类型
export interface License {
  id: string;
  type: LicenseType;
  commercialUse: boolean;
  derivativeWorks: boolean;
  attribution: boolean;
  exclusivity: boolean;
  territory?: string;
  duration?: number;
  price: number;
  royaltyRate?: number;
  usageCount: number;
  maxUsage?: number;
  status: LicenseStatus;
  createdAt: string;
  updatedAt: string;
  expiresAt?: string;
  licensor: {
    id: string;
    username: string;
    displayName?: string;
    avatar?: string;
  };
  video?: {
    id: string;
    title: string;
    thumbnail?: string;
  };
  model?: {
    id: string;
    name: string;
    type: ModelType;
  };
}

// 交易相关类型
export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  currency: string;
  paymentMethod?: string;
  paymentId?: string;
  description?: string;
  metadata?: any;
  platformFee: number;
  creatorShare: number;
  status: TransactionStatus;
  createdAt: string;
  updatedAt: string;
  processedAt?: string;
}

// 收益相关类型
export interface Earning {
  id: string;
  type: EarningType;
  amount: number;
  currency: string;
  sourceId?: string;
  sourceType?: string;
  description?: string;
  createdAt: string;
  paidAt?: string;
  video?: {
    id: string;
    title: string;
    thumbnail?: string;
  };
}

// 评论相关类型
export interface Comment {
  id: string;
  content: string;
  parentId?: string;
  createdAt: string;
  updatedAt: string;
  user: {
    id: string;
    username: string;
    displayName?: string;
    avatar?: string;
  };
  replies?: Comment[];
}

// 分页相关类型
export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

// API响应类型
export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  message?: string;
  timestamp: string;
}

// 推荐配置类型
export interface RecommendationConfig {
  mode: 'growth' | 'stable' | 'discovery' | 'friends';
  weights: {
    popularity: number;
    similarity: number;
    social: number;
    freshness: number;
    diversity: number;
  };
  filters: {
    excludeViewed?: boolean;
    minDuration?: number;
    maxDuration?: number;
    categories?: string[];
    languages?: string[];
  };
}

// 枚举类型
export enum LicenseType {
  PLATFORM_ONLY = 'PLATFORM_ONLY',
  PERSONAL_USE = 'PERSONAL_USE',
  COMMERCIAL_USE = 'COMMERCIAL_USE',
  DERIVATIVE_WORKS = 'DERIVATIVE_WORKS',
  EXCLUSIVE = 'EXCLUSIVE',
}

export enum VideoStatus {
  UPLOADING = 'UPLOADING',
  PROCESSING = 'PROCESSING',
  PUBLISHED = 'PUBLISHED',
  PRIVATE = 'PRIVATE',
  DELETED = 'DELETED',
  BANNED = 'BANNED',
}

export enum Visibility {
  PUBLIC = 'PUBLIC',
  PRIVATE = 'PRIVATE',
  UNLISTED = 'UNLISTED',
  FRIENDS_ONLY = 'FRIENDS_ONLY',
}

export enum ModelType {
  LORA = 'LORA',
  STYLE_TRANSFER = 'STYLE_TRANSFER',
  VOICE_CLONE = 'VOICE_CLONE',
  FACE_SWAP = 'FACE_SWAP',
  FILTER = 'FILTER',
  MUSIC = 'MUSIC',
}

export enum ModelStatus {
  TRAINING = 'TRAINING',
  READY = 'READY',
  FAILED = 'FAILED',
  DEPRECATED = 'DEPRECATED',
}

export enum TransactionType {
  LICENSE_PURCHASE = 'LICENSE_PURCHASE',
  MODEL_CALL = 'MODEL_CALL',
  SUBSCRIPTION = 'SUBSCRIPTION',
  EARNING_PAYOUT = 'EARNING_PAYOUT',
  PLATFORM_FEE = 'PLATFORM_FEE',
  REFUND = 'REFUND',
}

export enum TransactionStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
}

export enum LicenseStatus {
  ACTIVE = 'ACTIVE',
  EXPIRED = 'EXPIRED',
  REVOKED = 'REVOKED',
  SUSPENDED = 'SUSPENDED',
}

export enum EarningType {
  VIDEO_VIEW = 'VIDEO_VIEW',
  VIDEO_LICENSE = 'VIDEO_LICENSE',
  MODEL_CALL = 'MODEL_CALL',
  MODEL_LICENSE = 'MODEL_LICENSE',
  REFERRAL = 'REFERRAL',
  ANNOTATION = 'ANNOTATION',
  COMPUTE_SHARE = 'COMPUTE_SHARE',
  PLATFORM_REWARD = 'PLATFORM_REWARD',
}

// 表单类型
export interface LoginForm {
  email: string;
  password: string;
}

export interface RegisterForm {
  email: string;
  username: string;
  password: string;
  displayName?: string;
}

export interface VideoUploadForm {
  title: string;
  description?: string;
  tags: string[];
  categories: string[];
  licenseType: LicenseType;
  commercialUse: boolean;
  derivativeWorks: boolean;
  attribution: boolean;
  price?: number;
  visibility: Visibility;
}

export interface ModelCreationForm {
  name: string;
  description?: string;
  type: ModelType;
  baseModel?: string;
  trainingData: any;
  licenseType: LicenseType;
  price?: number;
  subscriptionPrice?: number;
  visibility: Visibility;
}

// 上传相关类型
export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export interface FileUploadResult {
  id: string;
  url: string;
  thumbnailUrl?: string;
  duration?: number;
  resolution?: string;
  format?: string;
  size: number;
}

// 统计数据类型
export interface UserStats {
  totalVideos: number;
  totalModels: number;
  totalViews: number;
  totalEarnings: number;
  followersCount: number;
  followingCount: number;
}

export interface MarketplaceStats {
  totalVideos: number;
  totalModels: number;
  totalItems: number;
  totalTransactions: number;
  totalRevenue: number;
  activeCreators: number;
}

// 搜索相关类型
export interface SearchFilters {
  type?: 'video' | 'model' | 'user';
  categories?: string[];
  tags?: string[];
  priceRange?: {
    min: number;
    max: number;
  };
  duration?: {
    min: number;
    max: number;
  };
  licenseType?: LicenseType;
  sortBy?: 'relevance' | 'newest' | 'popular' | 'price_low' | 'price_high';
}

export interface SearchResult {
  videos: Video[];
  models: AIModel[];
  users: User[];
  total: number;
}