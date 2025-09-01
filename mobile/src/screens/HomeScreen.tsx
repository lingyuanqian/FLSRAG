import React, { useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  RefreshControl,
  Dimensions,
  StyleSheet,
} from 'react-native';
import {
  Appbar,
  Text,
  Card,
  Button,
  Chip,
  ActivityIndicator,
  Avatar,
  IconButton,
} from 'react-native-paper';
import { useQuery } from '@tanstack/react-query';
import { FlatGrid } from 'react-native-super-grid';
import Icon from 'react-native-vector-icons/MaterialIcons';

import { useAppSelector } from '../hooks/redux';
import { selectUser } from '../store/slices/authSlice';
import { videosApi, recommendationsApi } from '../services/api';
import VideoCard from '../components/video/VideoCard';
import { spacing, shadows } from '../utils/theme';

const { width } = Dimensions.get('window');

const HomeScreen: React.FC = () => {
  const user = useAppSelector(selectUser);
  const [activeTab, setActiveTab] = useState(user ? 'recommended' : 'trending');
  const [refreshing, setRefreshing] = useState(false);

  // Fetch personalized recommendations
  const { 
    data: recommendationsData, 
    isLoading: recommendationsLoading,
    refetch: refetchRecommendations 
  } = useQuery({
    queryKey: ['recommendations', user?.id],
    queryFn: () => recommendationsApi.getPersonalizedRecommendations({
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
    }, 20),
    enabled: !!user && activeTab === 'recommended',
  });

  // Fetch trending videos
  const { 
    data: trendingData, 
    isLoading: trendingLoading,
    refetch: refetchTrending 
  } = useQuery({
    queryKey: ['trending-videos'],
    queryFn: () => videosApi.getTrendingVideos({ page: 1, limit: 20 }),
    enabled: activeTab === 'trending',
  });

  // Fetch latest videos
  const { 
    data: latestData, 
    isLoading: latestLoading,
    refetch: refetchLatest 
  } = useQuery({
    queryKey: ['latest-videos'],
    queryFn: () => videosApi.getVideos({ page: 1, limit: 20 }),
    enabled: activeTab === 'latest',
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    
    try {
      switch (activeTab) {
        case 'recommended':
          await refetchRecommendations();
          break;
        case 'trending':
          await refetchTrending();
          break;
        case 'latest':
          await refetchLatest();
          break;
      }
    } catch (error) {
      console.error('刷新失败:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const getCurrentData = () => {
    switch (activeTab) {
      case 'recommended':
        return recommendationsData?.data?.recommendations || [];
      case 'trending':
        return trendingData?.data?.data || [];
      case 'latest':
        return latestData?.data?.data || [];
      default:
        return [];
    }
  };

  const getCurrentLoading = () => {
    switch (activeTab) {
      case 'recommended':
        return recommendationsLoading;
      case 'trending':
        return trendingLoading;
      case 'latest':
        return latestLoading;
      default:
        return false;
    }
  };

  const tabs = [
    ...(user ? [{ key: 'recommended', label: '推荐', icon: 'auto-awesome' }] : []),
    { key: 'trending', label: '热门', icon: 'trending-up' },
    { key: 'latest', label: '最新', icon: 'fiber-new' },
  ];

  return (
    <View style={styles.container}>
      {/* Header */}
      <Appbar.Header>
        <Appbar.Content title="🎬 AI视频平台" />
        <Appbar.Action 
          icon="search" 
          onPress={() => {
            // TODO: Navigate to search screen
          }} 
        />
        <Appbar.Action 
          icon="notifications" 
          onPress={() => {
            // TODO: Navigate to notifications
          }} 
        />
      </Appbar.Header>

      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        <ScrollView 
          horizontal 
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabScrollContent}
        >
          {tabs.map((tab) => (
            <Chip
              key={tab.key}
              selected={activeTab === tab.key}
              onPress={() => setActiveTab(tab.key)}
              icon={tab.icon}
              style={[
                styles.tabChip,
                activeTab === tab.key && styles.activeTabChip
              ]}
              textStyle={[
                styles.tabText,
                activeTab === tab.key && styles.activeTabText
              ]}
            >
              {tab.label}
            </Chip>
          ))}
        </ScrollView>
      </View>

      {/* Content */}
      <View style={styles.content}>
        {getCurrentLoading() ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" />
            <Text style={styles.loadingText}>加载中...</Text>
          </View>
        ) : (
          <FlatGrid
            itemDimension={(width - spacing.lg * 3) / 2} // 2 columns
            data={getCurrentData()}
            style={styles.grid}
            spacing={spacing.md}
            renderItem={({ item }) => (
              <VideoCard video={item} compact />
            )}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={handleRefresh}
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Icon name="video-library" size={64} color="#ccc" />
                <Text style={styles.emptyText}>暂无视频内容</Text>
                <Button 
                  mode="outlined" 
                  onPress={handleRefresh}
                  style={styles.retryButton}
                >
                  重试
                </Button>
              </View>
            }
          />
        )}
      </View>

      {/* Floating Action Button for Quick Create */}
      {user && (
        <View style={styles.fabContainer}>
          <Button
            mode="contained"
            icon="add"
            onPress={() => {
              // TODO: Navigate to quick create
            }}
            style={styles.fab}
            labelStyle={styles.fabLabel}
          >
            快速创作
          </Button>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fafafa',
  },
  tabContainer: {
    backgroundColor: '#fff',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  tabScrollContent: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  tabChip: {
    marginRight: spacing.sm,
  },
  activeTabChip: {
    backgroundColor: '#667eea',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
  },
  activeTabText: {
    color: '#fff',
  },
  content: {
    flex: 1,
  },
  grid: {
    flex: 1,
    paddingHorizontal: spacing.md,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: 16,
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    minHeight: 300,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  retryButton: {
    marginTop: spacing.md,
  },
  fabContainer: {
    position: 'absolute',
    bottom: spacing.xl,
    right: spacing.lg,
  },
  fab: {
    borderRadius: 28,
    ...shadows.medium,
  },
  fabLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
});

export default HomeScreen;