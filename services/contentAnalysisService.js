/**
 * Content Analysis Service
 * Analyzes user's synced content to extract patterns and insights
 */

/**
 * Analyze user's synced content to identify successful patterns
 * @param {Array} syncedVideos - Array of synced video objects
 * @returns {Object} Analysis results with insights and recommendations
 */
function analyzeUserContent(syncedVideos) {
  if (!syncedVideos || syncedVideos.length === 0) {
    return {
      topPerformingFormats: [],
      topTopics: [],
      commonHashtags: [],
      averagePerformanceScore: 0,
      bestPublishingTimes: [],
      topPerformingVideos: [],
      recommendations: ['Connect your platform and sync content to get personalized recommendations!'],
      totalVideos: 0
    };
  }

  // Sort by performance score (descending)
  const sortedVideos = [...syncedVideos].sort((a, b) => b.performanceScore - a.performanceScore);
  const topVideos = sortedVideos.slice(0, 10); // Top 10 performing videos

  // 1. Analyze Content Formats
  const formatCounts = {};
  const formatPerformance = {};

  syncedVideos.forEach(video => {
    const format = video.contentFormat || 'General';

    // Count occurrences
    formatCounts[format] = (formatCounts[format] || 0) + 1;

    // Track total performance per format
    if (!formatPerformance[format]) {
      formatPerformance[format] = { total: 0, count: 0, avgScore: 0 };
    }
    formatPerformance[format].total += video.performanceScore || 0;
    formatPerformance[format].count += 1;
  });

  // Calculate average performance per format
  Object.keys(formatPerformance).forEach(format => {
    formatPerformance[format].avgScore = Math.round(
      formatPerformance[format].total / formatPerformance[format].count
    );
  });

  const topPerformingFormats = Object.entries(formatPerformance)
    .map(([format, data]) => ({
      format,
      count: formatCounts[format],
      avgScore: data.avgScore
    }))
    .sort((a, b) => b.avgScore - a.avgScore)
    .slice(0, 5);

  // 2. Analyze Topics
  const topicCounts = {};
  const topicPerformance = {};

  syncedVideos.forEach(video => {
    const topics = video.detectedTopics || [];
    topics.forEach(topic => {
      topicCounts[topic] = (topicCounts[topic] || 0) + 1;

      if (!topicPerformance[topic]) {
        topicPerformance[topic] = { total: 0, count: 0, avgScore: 0 };
      }
      topicPerformance[topic].total += video.performanceScore || 0;
      topicPerformance[topic].count += 1;
    });
  });

  // Calculate average performance per topic
  Object.keys(topicPerformance).forEach(topic => {
    topicPerformance[topic].avgScore = Math.round(
      topicPerformance[topic].total / topicPerformance[topic].count
    );
  });

  const topTopics = Object.entries(topicPerformance)
    .map(([topic, data]) => ({
      topic,
      count: topicCounts[topic],
      avgScore: data.avgScore
    }))
    .sort((a, b) => b.avgScore - a.avgScore)
    .slice(0, 10);

  // 3. Analyze Hashtags
  const hashtagCounts = {};
  const hashtagPerformance = {};

  syncedVideos.forEach(video => {
    const hashtags = video.hashtags || [];
    hashtags.forEach(hashtag => {
      hashtagCounts[hashtag] = (hashtagCounts[hashtag] || 0) + 1;

      if (!hashtagPerformance[hashtag]) {
        hashtagPerformance[hashtag] = { total: 0, count: 0, avgScore: 0 };
      }
      hashtagPerformance[hashtag].total += video.performanceScore || 0;
      hashtagPerformance[hashtag].count += 1;
    });
  });

  // Calculate average performance per hashtag
  Object.keys(hashtagPerformance).forEach(hashtag => {
    hashtagPerformance[hashtag].avgScore = Math.round(
      hashtagPerformance[hashtag].total / hashtagPerformance[hashtag].count
    );
  });

  const commonHashtags = Object.entries(hashtagPerformance)
    .map(([hashtag, data]) => ({
      hashtag,
      count: hashtagCounts[hashtag],
      avgScore: data.avgScore
    }))
    .sort((a, b) => b.avgScore - a.avgScore)
    .slice(0, 10);

  // 4. Calculate Average Performance Score
  const totalScore = syncedVideos.reduce((sum, video) => sum + (video.performanceScore || 0), 0);
  const averagePerformanceScore = Math.round(totalScore / syncedVideos.length);

  // 5. Analyze Publishing Times
  const hourCounts = {};
  const hourPerformance = {};

  topVideos.forEach(video => {
    if (!video.publishedAt) return;

    const publishDate = new Date(video.publishedAt);
    const hour = publishDate.getHours();

    hourCounts[hour] = (hourCounts[hour] || 0) + 1;

    if (!hourPerformance[hour]) {
      hourPerformance[hour] = { total: 0, count: 0, avgScore: 0 };
    }
    hourPerformance[hour].total += video.performanceScore || 0;
    hourPerformance[hour].count += 1;
  });

  // Calculate average performance per hour
  Object.keys(hourPerformance).forEach(hour => {
    hourPerformance[hour].avgScore = Math.round(
      hourPerformance[hour].total / hourPerformance[hour].count
    );
  });

  const bestPublishingTimes = Object.entries(hourPerformance)
    .map(([hour, data]) => ({
      hour: parseInt(hour),
      count: hourCounts[hour],
      avgScore: data.avgScore
    }))
    .sort((a, b) => b.avgScore - a.avgScore)
    .slice(0, 3)
    .map(item => item.hour);

  // 6. Generate Recommendations
  const recommendations = generateRecommendations(
    topPerformingFormats,
    topTopics,
    commonHashtags,
    averagePerformanceScore,
    syncedVideos,
    topVideos
  );

  return {
    topPerformingFormats,
    topTopics,
    commonHashtags,
    averagePerformanceScore,
    bestPublishingTimes,
    topPerformingVideos: topVideos.slice(0, 5).map(v => ({
      title: v.title,
      performanceScore: v.performanceScore,
      viewCount: v.viewCount,
      contentFormat: v.contentFormat
    })),
    recommendations,
    totalVideos: syncedVideos.length
  };
}

/**
 * Generate actionable recommendations based on analysis
 * @param {Array} topFormats - Top performing formats
 * @param {Array} topTopics - Top performing topics
 * @param {Array} commonHashtags - Common hashtags
 * @param {Number} avgScore - Average performance score
 * @param {Array} allVideos - All synced videos
 * @param {Array} topVideos - Top performing videos
 * @returns {Array} Array of recommendation strings
 */
function generateRecommendations(topFormats, topTopics, commonHashtags, avgScore, allVideos, topVideos) {
  const recommendations = [];

  // Recommendation 1: Best Performing Format
  if (topFormats.length > 0) {
    const bestFormat = topFormats[0];
    const avgScoreDiff = bestFormat.avgScore - avgScore;

    if (avgScoreDiff > 10) {
      recommendations.push(
        `🎯 Your ${bestFormat.format} content performs ${avgScoreDiff}% better than average. Create more ${bestFormat.format} videos!`
      );
    } else {
      recommendations.push(
        `🎯 Your top format is ${bestFormat.format}. Consider focusing on this style.`
      );
    }
  }

  // Recommendation 2: Video Length Analysis
  const avgDuration = topVideos.reduce((sum, v) => sum + (v.duration || 0), 0) / topVideos.length;
  if (avgDuration > 0) {
    const minutes = Math.round(avgDuration / 60);
    if (minutes < 5) {
      recommendations.push(`⏱️ Your top videos are short-form (${minutes} min avg). Keep content concise!`);
    } else if (minutes > 15) {
      recommendations.push(`⏱️ Your audience loves long-form (${minutes} min avg). In-depth content works!`);
    } else {
      recommendations.push(`⏱️ Your sweet spot is ${minutes}-minute videos. Maintain this length.`);
    }
  }

  // Recommendation 3: Topics to Focus On
  if (topTopics.length > 0) {
    const topTopicNames = topTopics.slice(0, 3).map(t => t.topic).join(', ');
    recommendations.push(`📌 Double down on: ${topTopicNames}`);
  }

  // Recommendation 4: Hashtag Strategy
  if (commonHashtags.length > 0) {
    const topHashtags = commonHashtags.slice(0, 3).map(h => h.hashtag).join(', ');
    recommendations.push(`#️⃣ Your winning hashtags: ${topHashtags}`);
  }

  // Recommendation 5: Consistency Check
  const videosLast30Days = allVideos.filter(v => {
    if (!v.publishedAt) return false;
    const publishDate = new Date(v.publishedAt);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    return publishDate >= thirtyDaysAgo;
  }).length;

  if (videosLast30Days < 4) {
    recommendations.push(`📅 Post more consistently! You had ${videosLast30Days} videos last month. Aim for 1-2 per week.`);
  } else if (videosLast30Days > 12) {
    recommendations.push(`🔥 Great consistency with ${videosLast30Days} videos last month! Keep it up!`);
  }

  // Recommendation 6: Engagement Rate
  const avgEngagement = allVideos.reduce((sum, v) => {
    const views = v.viewCount || 0;
    const engagement = ((v.likeCount || 0) + (v.commentCount || 0));
    return sum + (views > 0 ? (engagement / views) * 100 : 0);
  }, 0) / allVideos.length;

  if (avgEngagement < 3) {
    recommendations.push(`💬 Engagement is low (${avgEngagement.toFixed(1)}%). Try CTAs: "Comment your thoughts!" or "Like if you agree!"`);
  } else if (avgEngagement > 5) {
    recommendations.push(`💬 Excellent engagement (${avgEngagement.toFixed(1)}%)! Your audience is highly interactive.`);
  }

  return recommendations;
}

module.exports = {
  analyzeUserContent,
  generateRecommendations
};
