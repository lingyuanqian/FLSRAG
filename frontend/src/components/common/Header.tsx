import React, { useState } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  IconButton,
  Avatar,
  Menu,
  MenuItem,
  Box,
  Badge,
  TextField,
  InputAdornment,
  Container,
} from '@mui/material';
import {
  Search as SearchIcon,
  Notifications as NotificationsIcon,
  AccountCircle as AccountCircleIcon,
  VideoCall as VideoCallIcon,
  Store as StoreIcon,
  Dashboard as DashboardIcon,
  Settings as SettingsIcon,
  Logout as LogoutIcon,
} from '@mui/icons-material';
import { ConnectButton } from '@rainbow-me/rainbowkit';

import { useAuth } from '../../contexts/AuthContext';

const Header: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    logout();
    handleMenuClose();
    navigate('/');
  };

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <AppBar position="sticky" elevation={1} sx={{ bgcolor: 'white', color: 'text.primary' }}>
      <Container maxWidth="xl">
        <Toolbar sx={{ px: 0 }}>
          {/* Logo */}
          <Typography
            variant="h6"
            component={RouterLink}
            to="/"
            sx={{
              mr: 4,
              fontWeight: 700,
              textDecoration: 'none',
              color: 'inherit',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            🎬 AI视频平台
          </Typography>

          {/* Navigation */}
          <Box sx={{ display: { xs: 'none', md: 'flex' }, gap: 2, mr: 'auto' }}>
            <Button
              component={RouterLink}
              to="/"
              color="inherit"
              startIcon={<VideoCallIcon />}
            >
              首页
            </Button>
            <Button
              component={RouterLink}
              to="/marketplace"
              color="inherit"
              startIcon={<StoreIcon />}
            >
              市场
            </Button>
            {user && (
              <Button
                component={RouterLink}
                to="/studio"
                color="inherit"
                startIcon={<VideoCallIcon />}
              >
                创作工厂
              </Button>
            )}
          </Box>

          {/* Search */}
          <Box
            component="form"
            onSubmit={handleSearch}
            sx={{ 
              display: { xs: 'none', sm: 'block' },
              mr: 2,
              minWidth: 300,
            }}
          >
            <TextField
              size="small"
              placeholder="搜索视频、创作者、模型..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon />
                  </InputAdornment>
                ),
              }}
              sx={{
                '& .MuiOutlinedInput-root': {
                  borderRadius: 3,
                  bgcolor: 'grey.50',
                },
              }}
              fullWidth
            />
          </Box>

          {/* Right side */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {/* Web3 Connect */}
            <Box sx={{ mr: 1 }}>
              <ConnectButton />
            </Box>

            {user ? (
              <>
                {/* Notifications */}
                <IconButton color="inherit">
                  <Badge badgeContent={3} color="error">
                    <NotificationsIcon />
                  </Badge>
                </IconButton>

                {/* User menu */}
                <IconButton
                  onClick={handleMenuOpen}
                  sx={{ p: 0, ml: 1 }}
                >
                  <Avatar
                    src={user.avatar}
                    alt={user.displayName || user.username}
                    sx={{ width: 32, height: 32 }}
                  >
                    {(user.displayName || user.username)[0].toUpperCase()}
                  </Avatar>
                </IconButton>

                <Menu
                  anchorEl={anchorEl}
                  open={Boolean(anchorEl)}
                  onClose={handleMenuClose}
                  transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                  anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
                  PaperProps={{
                    sx: {
                      mt: 1,
                      minWidth: 200,
                    },
                  }}
                >
                  <MenuItem onClick={() => { navigate(`/profile/${user.username}`); handleMenuClose(); }}>
                    <AccountCircleIcon sx={{ mr: 2 }} />
                    我的主页
                  </MenuItem>
                  <MenuItem onClick={() => { navigate('/dashboard'); handleMenuClose(); }}>
                    <DashboardIcon sx={{ mr: 2 }} />
                    数据面板
                  </MenuItem>
                  <MenuItem onClick={() => { navigate('/studio'); handleMenuClose(); }}>
                    <VideoCallIcon sx={{ mr: 2 }} />
                    创作工厂
                  </MenuItem>
                  <MenuItem onClick={() => { navigate('/settings'); handleMenuClose(); }}>
                    <SettingsIcon sx={{ mr: 2 }} />
                    设置
                  </MenuItem>
                  <MenuItem onClick={handleLogout}>
                    <LogoutIcon sx={{ mr: 2 }} />
                    退出登录
                  </MenuItem>
                </Menu>
              </>
            ) : (
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Button
                  component={RouterLink}
                  to="/login"
                  color="inherit"
                  variant="outlined"
                  size="small"
                >
                  登录
                </Button>
                <Button
                  component={RouterLink}
                  to="/register"
                  variant="contained"
                  size="small"
                  sx={{
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  }}
                >
                  注册
                </Button>
              </Box>
            )}
          </Box>
        </Toolbar>
      </Container>
    </AppBar>
  );
};

export default Header;