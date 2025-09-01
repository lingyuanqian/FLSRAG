import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Box,
  Container,
  Typography,
  Link,
  Grid,
  IconButton,
  Divider,
} from '@mui/material';
import {
  GitHub as GitHubIcon,
  Twitter as TwitterIcon,
  Discord as DiscordIcon,
  Telegram as TelegramIcon,
} from '@mui/icons-material';

const Footer: React.FC = () => {
  return (
    <Box
      component="footer"
      sx={{
        bgcolor: 'grey.900',
        color: 'white',
        py: 6,
        mt: 'auto',
      }}
    >
      <Container maxWidth="lg">
        <Grid container spacing={4}>
          {/* Company Info */}
          <Grid item xs={12} md={4}>
            <Typography variant="h6" gutterBottom sx={{ fontWeight: 700 }}>
              🎬 AI视频平台
            </Typography>
            <Typography variant="body2" color="grey.300" paragraph>
              去中心化的AI视频创作与分发平台，让每个人都能轻松创作专业视频，
              实现数据自主权和收益共享。
            </Typography>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <IconButton color="inherit" size="small">
                <GitHubIcon />
              </IconButton>
              <IconButton color="inherit" size="small">
                <TwitterIcon />
              </IconButton>
              <IconButton color="inherit" size="small">
                <DiscordIcon />
              </IconButton>
              <IconButton color="inherit" size="small">
                <TelegramIcon />
              </IconButton>
            </Box>
          </Grid>

          {/* Platform */}
          <Grid item xs={12} sm={6} md={2}>
            <Typography variant="h6" gutterBottom>
              平台
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Link component={RouterLink} to="/" color="grey.300" underline="hover">
                首页
              </Link>
              <Link component={RouterLink} to="/marketplace" color="grey.300" underline="hover">
                市场
              </Link>
              <Link component={RouterLink} to="/studio" color="grey.300" underline="hover">
                创作工厂
              </Link>
              <Link component={RouterLink} to="/trending" color="grey.300" underline="hover">
                热门内容
              </Link>
            </Box>
          </Grid>

          {/* Creators */}
          <Grid item xs={12} sm={6} md={2}>
            <Typography variant="h6" gutterBottom>
              创作者
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Link href="#" color="grey.300" underline="hover">
                创作指南
              </Link>
              <Link href="#" color="grey.300" underline="hover">
                模型训练
              </Link>
              <Link href="#" color="grey.300" underline="hover">
                收益分析
              </Link>
              <Link href="#" color="grey.300" underline="hover">
                版权保护
              </Link>
            </Box>
          </Grid>

          {/* Support */}
          <Grid item xs={12} sm={6} md={2}>
            <Typography variant="h6" gutterBottom>
              支持
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Link href="#" color="grey.300" underline="hover">
                帮助中心
              </Link>
              <Link href="#" color="grey.300" underline="hover">
                API文档
              </Link>
              <Link href="#" color="grey.300" underline="hover">
                开发者社区
              </Link>
              <Link href="#" color="grey.300" underline="hover">
                联系我们
              </Link>
            </Box>
          </Grid>

          {/* Legal */}
          <Grid item xs={12} sm={6} md={2}>
            <Typography variant="h6" gutterBottom>
              法律
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Link href="#" color="grey.300" underline="hover">
                用户协议
              </Link>
              <Link href="#" color="grey.300" underline="hover">
                隐私政策
              </Link>
              <Link href="#" color="grey.300" underline="hover">
                版权政策
              </Link>
              <Link href="#" color="grey.300" underline="hover">
                社区准则
              </Link>
            </Box>
          </Grid>
        </Grid>

        <Divider sx={{ my: 4, borderColor: 'grey.700' }} />

        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 2,
          }}
        >
          <Typography variant="body2" color="grey.400">
            © 2024 AI视频平台. 保留所有权利.
          </Typography>
          
          <Box sx={{ display: 'flex', gap: 3 }}>
            <Typography variant="body2" color="grey.400">
              🌍 中文 (简体)
            </Typography>
            <Typography variant="body2" color="grey.400">
              💰 总交易额: $2,345,678
            </Typography>
            <Typography variant="body2" color="grey.400">
              👥 活跃创作者: 12,345
            </Typography>
          </Box>
        </Box>
      </Container>
    </Box>
  );
};

export default Footer;