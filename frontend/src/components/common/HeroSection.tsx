import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Container,
  Typography,
  Button,
  Grid,
  Card,
  CardContent,
  alpha,
} from '@mui/material';
import {
  AutoAwesome as AIIcon,
  TrendingUp as TrendingIcon,
  AccountBalance as BlockchainIcon,
  Groups as CommunityIcon,
} from '@mui/icons-material';
import { motion } from 'framer-motion';

import { useAuth } from '../../contexts/AuthContext';

const HeroSection: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const features = [
    {
      icon: <AIIcon sx={{ fontSize: 40, color: 'primary.main' }} />,
      title: 'AI智能创作',
      description: '一键生成脚本、配音、剪辑，让创作变得简单高效',
    },
    {
      icon: <BlockchainIcon sx={{ fontSize: 40, color: 'secondary.main' }} />,
      title: '数据资产化',
      description: '视频与模型NFT化，实现跨平台授权与收益分配',
    },
    {
      icon: <TrendingIcon sx={{ fontSize: 40, color: 'success.main' }} />,
      title: '透明算法',
      description: '推荐算法公开可调，用户可自主选择内容偏好',
    },
    {
      icon: <CommunityIcon sx={{ fontSize: 40, color: 'warning.main' }} />,
      title: '全民收益',
      description: '观看、标注、算力共享都能获得收益分成',
    },
  ];

  return (
    <Box
      sx={{
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        color: 'white',
        py: { xs: 6, md: 10 },
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Background decorations */}
      <Box
        sx={{
          position: 'absolute',
          top: -100,
          right: -100,
          width: 300,
          height: 300,
          borderRadius: '50%',
          background: alpha('#ffffff', 0.1),
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          bottom: -150,
          left: -150,
          width: 400,
          height: 400,
          borderRadius: '50%',
          background: alpha('#ffffff', 0.05),
        }}
      />

      <Container maxWidth="lg">
        <Grid container spacing={6} alignItems="center">
          {/* Left side - Hero content */}
          <Grid item xs={12} md={6}>
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
            >
              <Typography
                variant="h2"
                sx={{
                  fontWeight: 800,
                  mb: 2,
                  fontSize: { xs: '2.5rem', md: '3.5rem' },
                  lineHeight: 1.2,
                }}
              >
                AI赋能的
                <br />
                <Box component="span" sx={{ color: '#FFD700' }}>
                  视频创作革命
                </Box>
              </Typography>

              <Typography
                variant="h6"
                sx={{
                  mb: 4,
                  opacity: 0.9,
                  lineHeight: 1.6,
                  fontWeight: 400,
                }}
              >
                让每个人都能轻松创作专业视频，实现数据自主权和收益共享。
                用AI技术降低创作门槛，用区块链技术保障创作者权益。
              </Typography>

              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                {user ? (
                  <Button
                    variant="contained"
                    size="large"
                    onClick={() => navigate('/studio')}
                    sx={{
                      bgcolor: 'white',
                      color: 'primary.main',
                      px: 4,
                      py: 1.5,
                      fontSize: '1.1rem',
                      fontWeight: 600,
                      '&:hover': {
                        bgcolor: alpha('#ffffff', 0.9),
                        transform: 'translateY(-2px)',
                      },
                      transition: 'all 0.2s',
                    }}
                  >
                    开始创作
                  </Button>
                ) : (
                  <Button
                    variant="contained"
                    size="large"
                    onClick={() => navigate('/register')}
                    sx={{
                      bgcolor: 'white',
                      color: 'primary.main',
                      px: 4,
                      py: 1.5,
                      fontSize: '1.1rem',
                      fontWeight: 600,
                      '&:hover': {
                        bgcolor: alpha('#ffffff', 0.9),
                        transform: 'translateY(-2px)',
                      },
                      transition: 'all 0.2s',
                    }}
                  >
                    免费注册
                  </Button>
                )}

                <Button
                  variant="outlined"
                  size="large"
                  onClick={() => navigate('/marketplace')}
                  sx={{
                    borderColor: 'white',
                    color: 'white',
                    px: 4,
                    py: 1.5,
                    fontSize: '1.1rem',
                    fontWeight: 600,
                    '&:hover': {
                      borderColor: 'white',
                      bgcolor: alpha('#ffffff', 0.1),
                      transform: 'translateY(-2px)',
                    },
                    transition: 'all 0.2s',
                  }}
                >
                  探索市场
                </Button>
              </Box>

              {/* Stats */}
              <Box
                sx={{
                  display: 'flex',
                  gap: 4,
                  mt: 4,
                  flexWrap: 'wrap',
                }}
              >
                <Box>
                  <Typography variant="h4" sx={{ fontWeight: 700 }}>
                    12K+
                  </Typography>
                  <Typography variant="body2" sx={{ opacity: 0.8 }}>
                    活跃创作者
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="h4" sx={{ fontWeight: 700 }}>
                    500K+
                  </Typography>
                  <Typography variant="body2" sx={{ opacity: 0.8 }}>
                    视频作品
                  </Typography>
                </Box>
                <Box>
                  <Typography variant="h4" sx={{ fontWeight: 700 }}>
                    $2.3M+
                  </Typography>
                  <Typography variant="body2" sx={{ opacity: 0.8 }}>
                    创作者收益
                  </Typography>
                </Box>
              </Box>
            </motion.div>
          </Grid>

          {/* Right side - Features */}
          <Grid item xs={12} md={6}>
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
            >
              <Grid container spacing={3}>
                {features.map((feature, index) => (
                  <Grid item xs={12} sm={6} key={index}>
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6, delay: 0.3 + index * 0.1 }}
                    >
                      <Card
                        sx={{
                          bgcolor: alpha('#ffffff', 0.1),
                          backdropFilter: 'blur(10px)',
                          border: '1px solid',
                          borderColor: alpha('#ffffff', 0.2),
                          color: 'white',
                          height: '100%',
                          '&:hover': {
                            bgcolor: alpha('#ffffff', 0.15),
                            transform: 'translateY(-4px)',
                          },
                          transition: 'all 0.3s',
                        }}
                      >
                        <CardContent sx={{ textAlign: 'center', p: 3 }}>
                          <Box sx={{ mb: 2 }}>
                            {feature.icon}
                          </Box>
                          <Typography
                            variant="h6"
                            gutterBottom
                            sx={{ fontWeight: 600, fontSize: '1rem' }}
                          >
                            {feature.title}
                          </Typography>
                          <Typography
                            variant="body2"
                            sx={{ opacity: 0.9, lineHeight: 1.5 }}
                          >
                            {feature.description}
                          </Typography>
                        </CardContent>
                      </Card>
                    </motion.div>
                  </Grid>
                ))}
              </Grid>
            </motion.div>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
};

export default HeroSection;