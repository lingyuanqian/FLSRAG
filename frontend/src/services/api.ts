import axios from 'axios';
import toast from 'react-hot-toast';

import { 
  LoginForm, 
  RegisterForm, 
  User, 
  Video, 
  AIModel, 
  PaginationParams,
  PaginatedResponse,
  ApiResponse,
  RecommendationConfig
} from '../types';

// Create axios instance
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:3000/api/v1',
  timeout: 30000,
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('access_token');
      window.location.href = '/login';
    }
    
    if (error.response?.status >= 500) {
      toast.error('服务器错误，请稍后重试');
    }
    
    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  login: (credentials: LoginForm): Promise<ApiResponse<{ user: User; access_token: string }>> =>
    api.post('/auth/login', credentials),
    
  register: (userData: RegisterForm): Promise<ApiResponse<{ user: User; access_token: string }>> =>
    api.post('/auth/register', userData),
    
  getProfile: (): Promise<ApiResponse<User>> =>
    api.get('/auth/profile'),
    
  refreshToken: (): Promise<ApiResponse<{ access_token: string }>> =>
    api.post('/auth/refresh'),
    
  updateProfile: (data: Partial<User>): Promise<ApiResponse<User>> =>
    api.patch('/users/profile', data),
    
  verifyEmail: (userId: string, token: string): Promise<ApiResponse<any>> =>
    api.post('/auth/verify-email', { userId, token }),
    
  resetPassword: (email: string): Promise<ApiResponse<any>> =>
    api.post('/auth/reset-password', { email }),
};

// Users API
export const usersApi = {
  getUsers: (params: PaginationParams): Promise<ApiResponse<PaginatedResponse<User>>> =>
    api.get('/users', { params }),
    
  getUserByUsername: (username: string): Promise<ApiResponse<User>> =>
    api.get(`/users/${username}`),
    
  follow: (userId: string): Promise<ApiResponse<any>> =>
    api.post(`/users/follow/${userId}`),
    
  unfollow: (userId: string): Promise<ApiResponse<any>> =>
    api.delete(`/users/follow/${userId}`),
    
  getFollowers: (userId: string, params: PaginationParams): Promise<ApiResponse<PaginatedResponse<User>>> =>
    api.get(`/users/${userId}/followers`, { params }),
    
  getFollowing: (userId: string, params: PaginationParams): Promise<ApiResponse<PaginatedResponse<User>>> =>
    api.get(`/users/${userId}/following`, { params }),
    
  getUserStats: (): Promise<ApiResponse<any>> =>
    api.get('/users/stats/dashboard'),
    
  getEarnings: (params: PaginationParams): Promise<ApiResponse<PaginatedResponse<any>>> =>
    api.get('/users/earnings/history', { params }),
};

// Videos API
export const videosApi = {
  getVideos: (params: PaginationParams & {
    creatorId?: string;
    tags?: string;
    categories?: string;
  }): Promise<ApiResponse<PaginatedResponse<Video>>> =>
    api.get('/videos', { params }),
    
  getTrendingVideos: (params: PaginationParams): Promise<ApiResponse<PaginatedResponse<Video>>> =>
    api.get('/videos/trending', { params }),
    
  searchVideos: (query: string, params: PaginationParams): Promise<ApiResponse<PaginatedResponse<Video>>> =>
    api.get('/videos/search', { params: { q: query, ...params } }),
    
  getVideo: (id: string): Promise<ApiResponse<Video>> =>
    api.get(`/videos/${id}`),
    
  createVideo: (data: any): Promise<ApiResponse<Video>> =>
    api.post('/videos', data),
    
  updateVideo: (id: string, data: any): Promise<ApiResponse<Video>> =>
    api.patch(`/videos/${id}`, data),
    
  deleteVideo: (id: string): Promise<ApiResponse<any>> =>
    api.delete(`/videos/${id}`),
    
  uploadVideo: (file: File, metadata: any, onProgress?: (progress: number) => void): Promise<ApiResponse<Video>> => {
    const formData = new FormData();
    formData.append('video', file);
    Object.keys(metadata).forEach(key => {
      formData.append(key, typeof metadata[key] === 'object' ? JSON.stringify(metadata[key]) : metadata[key]);
    });

    return api.post('/videos/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(progress);
        }
      },
    });
  },
    
  likeVideo: (id: string): Promise<ApiResponse<any>> =>
    api.post(`/videos/${id}/like`),
    
  unlikeVideo: (id: string): Promise<ApiResponse<any>> =>
    api.delete(`/videos/${id}/like`),
    
  getComments: (id: string, params: PaginationParams): Promise<ApiResponse<PaginatedResponse<any>>> =>
    api.get(`/videos/${id}/comments`, { params }),
    
  addComment: (id: string, content: string, parentId?: string): Promise<ApiResponse<any>> =>
    api.post(`/videos/${id}/comments`, { content, parentId }),
    
  reportVideo: (id: string, reason: string, description?: string): Promise<ApiResponse<any>> =>
    api.post(`/videos/${id}/report`, { reason, description }),
};

// Models API
export const modelsApi = {
  getModels: (params: PaginationParams & {
    type?: string;
    creatorId?: string;
  }): Promise<ApiResponse<PaginatedResponse<AIModel>>> =>
    api.get('/models', { params }),
    
  getModel: (id: string): Promise<ApiResponse<AIModel>> =>
    api.get(`/models/${id}`),
    
  createModel: (data: any): Promise<ApiResponse<AIModel>> =>
    api.post('/models', data),
    
  updateModel: (id: string, data: any): Promise<ApiResponse<AIModel>> =>
    api.patch(`/models/${id}`, data),
    
  deleteModel: (id: string): Promise<ApiResponse<any>> =>
    api.delete(`/models/${id}`),
    
  trainPersonalModel: (data: {
    type: string;
    videoIds?: string[];
    audioSamples?: string[];
    imageUrls?: string[];
    textSamples?: string[];
  }): Promise<ApiResponse<AIModel>> =>
    api.post('/models/train-personal', data),
    
  callModel: (id: string, input: any): Promise<ApiResponse<any>> =>
    api.post(`/models/${id}/call`, { input }),
    
  rateModel: (id: string, rating: number): Promise<ApiResponse<any>> =>
    api.post(`/models/${id}/rate`, { rating }),
};

// Marketplace API
export const marketplaceApi = {
  getMarketplaceItems: (params: PaginationParams & {
    type?: 'video' | 'model';
    category?: string;
    minPrice?: number;
    maxPrice?: number;
    licenseType?: string;
  }): Promise<ApiResponse<PaginatedResponse<any>>> =>
    api.get('/marketplace/items', { params }),
    
  searchMarketplace: (query: string, params: PaginationParams): Promise<ApiResponse<PaginatedResponse<any>>> =>
    api.get('/marketplace/search', { params: { q: query, ...params } }),
    
  getTopSellers: (type?: 'video' | 'model', limit?: number): Promise<ApiResponse<any[]>> =>
    api.get('/marketplace/top-sellers', { params: { type, limit } }),
    
  getMarketplaceStats: (): Promise<ApiResponse<any>> =>
    api.get('/marketplace/stats'),
    
  purchaseLicense: (data: {
    itemId: string;
    itemType: 'video' | 'model';
    licenseType: string;
    paymentMethod?: string;
  }): Promise<ApiResponse<any>> =>
    api.post('/marketplace/purchase', data),
    
  createPaymentIntent: (data: {
    amount: number;
    currency?: string;
    metadata?: any;
  }): Promise<ApiResponse<any>> =>
    api.post('/marketplace/payment/intent', data),
    
  getUserLicenses: (params: PaginationParams): Promise<ApiResponse<PaginatedResponse<any>>> =>
    api.get('/marketplace/licenses', { params }),
    
  getLicenseUsage: (id: string): Promise<ApiResponse<any>> =>
    api.get(`/marketplace/licenses/${id}/usage`),
    
  revokeLicense: (id: string): Promise<ApiResponse<any>> =>
    api.delete(`/marketplace/licenses/${id}`),
    
  getEarnings: (params: PaginationParams): Promise<ApiResponse<PaginatedResponse<any>>> =>
    api.get('/marketplace/earnings', { params }),
    
  generateRevenueReport: (startDate: string, endDate: string): Promise<ApiResponse<any>> =>
    api.get('/marketplace/revenue/report', { params: { startDate, endDate } }),
    
  setupPayoutAccount: (data: {
    email: string;
    country: string;
    businessType?: string;
  }): Promise<ApiResponse<any>> =>
    api.post('/marketplace/payout/setup', data),
};

// Recommendations API
export const recommendationsApi = {
  getPersonalizedRecommendations: (config: RecommendationConfig, limit?: number): Promise<ApiResponse<any>> =>
    api.post('/recommendations/personalized', { config, limit }),
    
  getVideoRecommendations: (videoId: string, limit?: number): Promise<ApiResponse<any>> =>
    api.get(`/recommendations/video/${videoId}`, { params: { limit } }),
    
  getTrendingRecommendations: (params: {
    timeframe?: '1h' | '6h' | '24h' | '7d';
    limit?: number;
  }): Promise<ApiResponse<any>> =>
    api.get('/recommendations/trending', { params }),
    
  updateUserPreferences: (preferences: any): Promise<ApiResponse<any>> =>
    api.patch('/recommendations/preferences', preferences),
    
  getRecommendationExplanation: (videoId: string): Promise<ApiResponse<any>> =>
    api.get(`/recommendations/explain/${videoId}`),
};

// AI Services API (直接调用AI服务)
const aiApi = axios.create({
  baseURL: process.env.REACT_APP_AI_SERVICE_URL || 'http://localhost:8001',
  timeout: 60000, // AI processing may take longer
  headers: {
    'X-API-Key': 'dev-api-key-change-in-production',
  },
});

export const aiServicesApi = {
  generateScript: (data: {
    topic: string;
    style?: string;
    duration?: number;
    language?: string;
    additional_context?: string;
  }): Promise<ApiResponse<any>> =>
    aiApi.post('/text/generate-script', data),
    
  generateTitle: (content: string, style?: string, count?: number): Promise<ApiResponse<any>> =>
    aiApi.post('/text/generate-title', { content, style, count }),
    
  generateDescription: (title: string, script: string, style?: string): Promise<ApiResponse<any>> =>
    aiApi.post('/text/generate-description', { title, script, style }),
    
  synthesizeSpeech: (data: {
    text: string;
    voice_model?: string;
    language?: string;
    speed?: number;
    emotion?: string;
  }): Promise<ApiResponse<any>> =>
    aiApi.post('/speech/synthesize', data),
    
  processVideo: (data: {
    video_url: string;
    tasks: string[];
    options?: any;
  }): Promise<ApiResponse<any>> =>
    aiApi.post('/video/process', data),
    
  autoEditVideo: (videoUrl: string, style?: string, targetDuration?: number): Promise<ApiResponse<any>> =>
    aiApi.post('/video/auto-edit', { 
      video_url: videoUrl, 
      style, 
      target_duration: targetDuration 
    }),
    
  addSubtitles: (videoUrl: string, style?: string, language?: string): Promise<ApiResponse<any>> =>
    aiApi.post('/video/add-subtitles', { 
      video_url: videoUrl, 
      subtitle_style: style, 
      language 
    }),
    
  generateThumbnail: (videoUrl: string, timestamp?: number): Promise<ApiResponse<any>> =>
    aiApi.post('/video/generate-thumbnail', { 
      video_url: videoUrl, 
      timestamp 
    }),
    
  extractFeatures: (videoUrl: string): Promise<ApiResponse<any>> =>
    aiApi.post('/analytics/extract-features', { video_url: videoUrl }),
    
  getAvailableModels: (): Promise<ApiResponse<any>> =>
    aiApi.get('/models/available'),
    
  getSystemStatus: (): Promise<ApiResponse<any>> =>
    aiApi.get('/system/status'),
};

export default api;