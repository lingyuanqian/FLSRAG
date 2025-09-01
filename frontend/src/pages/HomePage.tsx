import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Typography,
  Box,
  Button,
  Grid,
  Card,
  CardContent,
  CardMedia,
  Chip,
  Tab,
  Tabs,
  CircularProgress,
  Alert,
} from '@mui/material';
import {
  PlayArrow as PlayIcon,
  TrendingUp as TrendingIcon,
  Whatshot as HotIcon,
  Explore as ExploreIcon,
  AutoAwesome as AIIcon,
} from '@mui/icons-material';
import { Helmet } from 'react-helmet-async';
import { useQuery } from 'react-query';

import { videosApi, recommendationsApi } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import VideoCard from '../components/video/VideoCard';
import HeroSection from '../components/common/HeroSection';

const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState(0);

  // Fetch trending videos
  const { data: trendingData, isLoading: trendingLoading } = useQuery(
    'trending-videos',
    () => videosApi.getTrendingVideos({ page: 1, limit: 12 }),
    {
      staleTime: 5 * 60 * 1000, // 5 minutes
    }
  );

  // Fetch personalized recommendations (if logged in)
  const { data: recommendationsData, isLoading: recommendationsLoading } = useQuery(
    ['personalized-recommendations', user?.id],
    () => recommendationsApi.getPersonalizedRecommendations({
      mode: 'growth',
      weights: {
        popularity: 0.3,
        similarity: 0.4,
        social: 0.2,
        freshness: 0.1,
        diversity: 0.2,
      },
      filters: {
        excludeViewed: true,
      },
    }, 12),
    {
      enabled: !!user,
      staleTime: 10 * 60 * 1000, // 10 minutes
    }
  );

  // Fetch latest videos
  const { data: latestData, isLoading: latestLoading } = useQuery(
    'latest-videos',
    () => videosApi.getVideos({ page: 1, limit: 12 }),
    {
      staleTime: 2 * 60 * 1000, // 2 minutes
    }
  );

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const renderVideoGrid = (videos: any[], loading: boolean) => {
    if (loading) {
      return (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress />
        </Box>
      );
    }

    if (!videos || videos.length === 0) {
      return (
        <Alert severity="info" sx={{ my: 4 }}>
          暂无视频内容
        </Alert>
      );
    }

    return (
      <Grid container spacing={3}>
        {videos.map((video) => (
          <Grid item xs={12} sm={6} md={4} lg={3} key={video.id}>
            <VideoCard video={video} />
          </Grid>
        ))}
      </Grid>
    );
  };

  return (
    <>
      <Helmet>
        <title>AI视频创作平台 - 让创作更简单，让收益更透明</title>
        <meta name="description" content="去中心化的AI视频创作平台，提供智能脚本生成、自动剪辑、个性化模型训练等功能。数据归用户所有，算法透明可控，收益公平分配。" />
      </Helmet>

      {/* Hero Section */}
      <HeroSection />

      <Container maxWidth="xl" sx={{ py: 4 }}>
        {/* Navigation Tabs */}
        <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 4 }}>
          <Tabs value={activeTab} onChange={handleTabChange}>
            {user && (
              <Tab
                icon={<AIIcon />}
                label="为你推荐"
                iconPosition="start"
              />
            )}
            <Tab
              icon={<HotIcon />}
              label="热门"
              iconPosition="start"
            />
            <Tab
              icon={<TrendingIcon />}
              label="趋势"
              iconPosition="start"
            />
            <Tab
              icon={<ExploreIcon />}
              label="最新"
              iconPosition="start"
            />
          </Tabs>
        </Box>

        {/* Content based on active tab */}
        <Box>
          {user && activeTab === 0 && (
            <Box>
              <Typography variant="h5" gutterBottom sx={{ fontWeight: 600 }}>
                🎯 专为你推荐
              </Typography>
              <Typography variant="body2" color="text.secondary" paragraph>
                基于你的兴趣和观看历史，智能推荐相关内容
              </Typography>
              {renderVideoGrid(
                recommendationsData?.data?.recommendations || [],
                recommendationsLoading
              )}
            </Box>
          )}

          {((user && activeTab === 1) || (!user && activeTab === 0)) && (
            <Box>
              <Typography variant="h5" gutterBottom sx={{ fontWeight: 600 }}>
                🔥 热门视频
              </Typography>
              <Typography variant="body2" color="text.secondary" paragraph>
                当前最受欢迎的视频内容
              </Typography>
              {renderVideoGrid(
                trendingData?.data?.data || [],
                trendingLoading
              )}
            </Box>
          )}

          {((user && activeTab === 2) || (!user && activeTab === 1)) && (
            <Box>
              <Typography variant="h5" gutterBottom sx={{ fontWeight: 600 }}>
                📈 趋势榜单
              </Typography>
              <Typography variant="body2" color="text.secondary" paragraph>
                正在快速上升的热门内容
              </Typography>
              {renderVideoGrid(
                trendingData?.data?.data || [],
                trendingLoading
              )}
            </Box>
          )}

          {((user && activeTab === 3) || (!user && activeTab === 2)) && (
            <Box>
              <Typography variant="h5" gutterBottom sx={{ fontWeight: 600 }}>
                🆕 最新发布
              </Typography>
              <Typography variant="body2" color="text.secondary" paragraph>
                最新发布的优质视频内容
              </Typography>
              {renderVideoGrid(
                latestData?.data?.data || [],
                latestLoading
              )}
            </Box>
          )}
        </Box>

        {/* Call to Action */}
        {!user && (
          <Box
            sx={{
              textAlign: 'center',
              py: 8,
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              borderRadius: 4,
              color: 'white',
              mt: 6,
            }}
          >
            <Typography variant="h4" gutterBottom sx={{ fontWeight: 700 }}>
              开始你的AI创作之旅
            </Typography>
            <Typography variant="h6" paragraph sx={{ opacity: 0.9 }}>
              加入数万创作者，用AI技术轻松制作专业视频
            </Typography>
            <Box sx={{ display: 'flex', gap: 2, justifyContent: 'center', mt: 4 }}>
              <Button
                variant="contained"
                size="large"
                onClick={() => navigate('/register')}
                sx={{
                  bgcolor: 'white',
                  color: 'primary.main',
                  '&:hover': {
                    bgcolor: 'grey.100',
                  },
                }}
              >
                免费注册
              </Button>
              <Button
                variant="outlined"
                size="large"
                onClick={() => navigate('/marketplace')}
                sx={{
                  borderColor: 'white',
                  color: 'white',
                  '&:hover': {
                    borderColor: 'white',
                    bgcolor: 'rgba(255, 255, 255, 0.1)',
                  },
                }}
              >
                探索市场
              </Button>
            </Box>
          </Box>
        )}

        {/* Features showcase */}
        <Box sx={{ py: 8 }}>
          <Typography variant="h4" align="center" gutterBottom sx={{ fontWeight: 700 }}>
            🚀 平台特色
          </Typography>
          <Typography variant="h6" align="center" color="text.secondary" paragraph>
            领先的AI技术，透明的算法，公平的收益分配
          </Typography>
          
          <Grid container spacing={4} sx={{ mt: 4 }}>
            <Grid item xs={12} md={4}>
              <Card sx={{ height: '100%', textAlign: 'center', p: 3 }}>
                <CardContent>
                  <Box sx={{ fontSize: 48, mb: 2 }}>🤖</Box>
                  <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                    AI创作助手
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    一键生成脚本、配音、剪辑，大幅降低创作门槛
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={4}>
              <Card sx={{ height: '100%', textAlign: 'center', p: 3 }}>
                <CardContent>
                  <Box sx={{ fontSize: 48, mb: 2 }}>🎨</Box>
                  <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                    个性化模型
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    训练专属风格模型，打造独特IP形象，可授权变现
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            <Grid item xs={12} md={4}>
              <Card sx={{ height: '100%', textAlign: 'center', p: 3 }}>
                <CardContent>
                  <Box sx={{ fontSize: 48, mb: 2 }}>💰</Box>
                  <Typography variant="h6" gutterBottom sx={{ fontWeight: 600 }}>
                    透明收益
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    算法公开可调，收益分配透明，数据资产归用户所有
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Box>
      </Container>
    </>
  );
};

export default HomePage;