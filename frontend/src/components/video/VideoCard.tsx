import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  CardMedia,
  CardContent,
  Typography,
  Box,
  Avatar,
  IconButton,
  Chip,
  Menu,
  MenuItem,
  Tooltip,
} from '@mui/material';
import {
  PlayArrow as PlayIcon,
  Favorite as FavoriteIcon,
  FavoriteBorder as FavoriteBorderIcon,
  Share as ShareIcon,
  MoreVert as MoreVertIcon,
  Visibility as ViewIcon,
  Comment as CommentIcon,
  MonetizationOn as MoneyIcon,
} from '@mui/icons-material';
import { motion } from 'framer-motion';

import { Video } from '../../types';
import { videosApi } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { formatNumber, formatDuration } from '../../utils/format';

interface VideoCardProps {
  video: Video;
  showCreator?: boolean;
  compact?: boolean;
}

const VideoCard: React.FC<VideoCardProps> = ({ 
  video, 
  showCreator = true, 
  compact = false 
}) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [isLiked, setIsLiked] = useState(video.isLiked || false);
  const [likeCount, setLikeCount] = useState(video.likeCount);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const handleVideoClick = () => {
    navigate(`/video/${video.id}`);
  };

  const handleCreatorClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(`/profile/${video.creator.username}`);
  };

  const handleLike = async (e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (!user) {
      navigate('/login');
      return;
    }

    try {
      if (isLiked) {
        await videosApi.unlikeVideo(video.id);
        setIsLiked(false);
        setLikeCount(prev => prev - 1);
      } else {
        await videosApi.likeVideo(video.id);
        setIsLiked(true);
        setLikeCount(prev => prev + 1);
      }
    } catch (error) {
      console.error('点赞操作失败:', error);
    }
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    // TODO: Implement share functionality
    navigator.clipboard.writeText(`${window.location.origin}/video/${video.id}`);
  };

  const handleMenuClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setAnchorEl(e.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
    >
      <Card
        sx={{
          cursor: 'pointer',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          '&:hover': {
            boxShadow: (theme) => theme.shadows[8],
          },
        }}
        onClick={handleVideoClick}
      >
        {/* Thumbnail */}
        <Box sx={{ position: 'relative' }}>
          <CardMedia
            component="img"
            height={compact ? 120 : 200}
            image={video.thumbnail || '/placeholder-video.jpg'}
            alt={video.title}
            sx={{
              objectFit: 'cover',
            }}
          />
          
          {/* Play overlay */}
          <Box
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: 'rgba(0, 0, 0, 0.3)',
              opacity: 0,
              transition: 'opacity 0.2s',
              '&:hover': {
                opacity: 1,
              },
            }}
          >
            <IconButton
              sx={{
                bgcolor: 'rgba(255, 255, 255, 0.9)',
                '&:hover': {
                  bgcolor: 'white',
                },
              }}
            >
              <PlayIcon sx={{ fontSize: 32 }} />
            </IconButton>
          </Box>

          {/* Duration badge */}
          <Chip
            label={formatDuration(video.duration)}
            size="small"
            sx={{
              position: 'absolute',
              bottom: 8,
              right: 8,
              bgcolor: 'rgba(0, 0, 0, 0.7)',
              color: 'white',
              fontSize: '0.75rem',
            }}
          />

          {/* AI Generated badge */}
          {video.aiGenerated && (
            <Chip
              icon={<AIIcon />}
              label="AI生成"
              size="small"
              color="secondary"
              sx={{
                position: 'absolute',
                top: 8,
                left: 8,
              }}
            />
          )}

          {/* Price badge */}
          {video.price && video.price > 0 && (
            <Chip
              icon={<MoneyIcon />}
              label={`$${video.price}`}
              size="small"
              color="success"
              sx={{
                position: 'absolute',
                top: 8,
                right: 8,
              }}
            />
          )}
        </Box>

        {/* Content */}
        <CardContent sx={{ flex: 1, p: 2 }}>
          {/* Title */}
          <Typography
            variant={compact ? 'body2' : 'h6'}
            sx={{
              fontWeight: 600,
              mb: 1,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              lineHeight: 1.3,
            }}
          >
            {video.title}
          </Typography>

          {/* Creator info */}
          {showCreator && (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                mb: 2,
                cursor: 'pointer',
              }}
              onClick={handleCreatorClick}
            >
              <Avatar
                src={video.creator.avatar}
                alt={video.creator.displayName || video.creator.username}
                sx={{ width: 24, height: 24, mr: 1 }}
              >
                {(video.creator.displayName || video.creator.username)[0].toUpperCase()}
              </Avatar>
              <Typography variant="body2" color="text.secondary">
                {video.creator.displayName || video.creator.username}
              </Typography>
              <Box sx={{ ml: 'auto' }}>
                <Typography variant="caption" color="text.secondary">
                  {video.creator.reputationScore.toFixed(1)}★
                </Typography>
              </Box>
            </Box>
          )}

          {/* Tags */}
          {!compact && video.tags && video.tags.length > 0 && (
            <Box sx={{ mb: 2 }}>
              {video.tags.slice(0, 3).map((tag) => (
                <Chip
                  key={tag}
                  label={tag}
                  size="small"
                  variant="outlined"
                  sx={{ mr: 0.5, mb: 0.5, fontSize: '0.7rem' }}
                />
              ))}
            </Box>
          )}

          {/* Stats */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              mt: 'auto',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <ViewIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                <Typography variant="caption" color="text.secondary">
                  {formatNumber(video.viewCount)}
                </Typography>
              </Box>
              
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <IconButton
                  size="small"
                  onClick={handleLike}
                  sx={{ p: 0 }}
                >
                  {isLiked ? (
                    <FavoriteIcon sx={{ fontSize: 16, color: 'error.main' }} />
                  ) : (
                    <FavoriteBorderIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                  )}
                </IconButton>
                <Typography variant="caption" color="text.secondary">
                  {formatNumber(likeCount)}
                </Typography>
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <CommentIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
                <Typography variant="caption" color="text.secondary">
                  {formatNumber(video.commentCount)}
                </Typography>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <IconButton size="small" onClick={handleShare}>
                <ShareIcon sx={{ fontSize: 16 }} />
              </IconButton>
              
              <IconButton size="small" onClick={handleMenuClick}>
                <MoreVertIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Box>
          </Box>
        </CardContent>

        {/* Context menu */}
        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
        >
          <MenuItem onClick={handleMenuClose}>
            添加到播放列表
          </MenuItem>
          <MenuItem onClick={handleMenuClose}>
            下载
          </MenuItem>
          <MenuItem onClick={handleMenuClose}>
            举报
          </MenuItem>
        </Menu>
      </Card>
    </motion.div>
  );
};

export default VideoCard;