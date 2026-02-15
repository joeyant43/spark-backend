const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const { body, validationResult } = require('express-validator');
const winston = require('winston');

// Load environment variables
dotenv.config();

// Configure logger
const logger = winston.createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
});

// NEW: Import AI services
const { generateAIContentIdeas } = require('./services/aiService');
const { analyzeUserContent } = require('./services/contentAnalysisService');

const app = express();
const PORT = process.env.PORT || 3001;

// Security Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    }
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  }
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// CORS configuration
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
  : ['http://localhost:3000', 'http://localhost:8081'];

app.use(cors({
  origin: function(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      logger.warn(`Blocked CORS request from origin: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));

// Body parser and sanitization
app.use(express.json({ limit: '10mb' }));
app.use(mongoSanitize());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Spark Backend API is running',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Trending API endpoints
app.get('/api/trends', async (req, res) => {
  try {
    const { platform, niche } = req.query;

    // Mock trending data for now
    // TODO: Replace with real API calls to TikTok, YouTube, Instagram, Twitch
    const trendingData = getMockTrendingData(platform, niche);

    res.json({
      success: true,
      data: trendingData,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Error fetching trends:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch trending data',
      message: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message
    });
  }
});

// Get trending hashtags
app.get('/api/trends/hashtags', async (req, res) => {
  try {
    const { platform } = req.query;

    // Mock hashtag data
    const hashtags = getMockHashtags(platform);

    res.json({
      success: true,
      data: hashtags,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Error fetching hashtags:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch hashtags',
      message: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message
    });
  }
});

// Mock data generator (replace with real API calls later)
function getMockTrendingData(platform, niche) {
  const trends = [
    {
      id: 1,
      title: 'Behind the Scenes Content',
      description: 'Show your creative process',
      platform: platform || 'TikTok',
      category: niche || 'Lifestyle',
      popularity: 95,
      hashtags: ['#BehindTheScenes', '#Creator'],
      isLive: false,
    },
    {
      id: 2,
      title: '🔴 LIVE Q&A Session',
      description: 'Answer viewer questions in real-time',
      platform: platform || 'Twitch',
      category: niche || 'Gaming',
      popularity: 92,
      hashtags: ['#LIVE', '#QandA'],
      isLive: true,
    },
    {
      id: 3,
      title: 'Day in the Life Vlog',
      description: 'Show your daily routine as a creator',
      platform: platform || 'YouTube',
      category: niche || 'Lifestyle',
      popularity: 88,
      hashtags: ['#DayInTheLife', '#Vlog'],
      isLive: false,
    },
  ];

  return trends.filter((trend) => {
    if (platform && trend.platform !== platform) return false;
    if (niche && trend.category !== niche) return false;
    return true;
  });
}

function getMockHashtags(platform) {
  const hashtags = {
    TikTok: ['#TikTokLIVE', '#ForYou', '#FYP', '#Trending', '#Viral'],
    YouTube: ['#YouTubeShorts', '#Subscribe', '#Trending', '#LIVE'],
    Instagram: ['#InstaLive', '#Reels', '#Explore', '#Trending'],
    Twitch: ['#TwitchLIVE', '#TwitchStreamer', '#Gaming', '#JustChatting'],
  };

  return hashtags[platform] || hashtags.TikTok;
}

// NEW: AI Content Analysis & Idea Generation Endpoint
app.post('/api/ai/analyze-and-generate', async (req, res) => {
  try {
    const { syncedVideos, userPreferences } = req.body;

    console.log(`🤖 AI Analysis Request - Videos: ${syncedVideos?.length || 0}`);

    // Step 1: Analyze user's synced content
    const analysis = analyzeUserContent(syncedVideos || []);

    console.log(`📊 Analysis Complete - Avg Score: ${analysis.averagePerformanceScore}/100`);

    // Step 2: Generate personalized ideas using AI
    const ideas = await generateAIContentIdeas({
      platform: userPreferences?.platform || ['YouTube'],
      niche: userPreferences?.niche || ['General'],
      style: userPreferences?.style || ['Energetic'],
      goal: userPreferences?.goal || ['Grow audience'],
      trendingVideos: analysis.topPerformingVideos || [],
      maxIdeas: 15,
      userInsights: analysis, // Pass analysis insights to AI
      targetAudienceAge: userPreferences?.targetAudienceAge || null, // NEW: Phase 4
      stylePreferences: userPreferences?.stylePreferences || null // NEW: Phase 4
    });

    console.log(`✨ Generated ${ideas.length} personalized ideas`);

    res.json({
      success: true,
      analysis,
      ideas,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error('❌ AI analysis error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to analyze content and generate ideas',
      message: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message
    });
  }
});

// User authentication endpoints (placeholder for future implementation)
app.post('/api/auth/register', async (req, res) => {
  res.status(501).json({
    success: false,
    message: 'Authentication not implemented yet',
  });
});

app.post('/api/auth/login', async (req, res) => {
  res.status(501).json({
    success: false,
    message: 'Authentication not implemented yet',
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);

  res.status(err.status || 500).json({
    success: false,
    error: process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message,
    ...(process.env.NODE_ENV !== 'production' && { stack: err.stack })
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Not found',
    message: `Cannot ${req.method} ${req.path}`
  });
});

// Start server
const server = app.listen(PORT, () => {
  logger.info(`🚀 Spark Backend API running on http://localhost:${PORT}`);
  logger.info(`📊 Health check: http://localhost:${PORT}/health`);
  logger.info(`🔥 Trends API: http://localhost:${PORT}/api/trends`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Graceful shutdown
const gracefulShutdown = (signal) => {
  logger.info(`${signal} received. Closing server gracefully...`);
  server.close(() => {
    logger.info('Server closed. Process terminating...');
    process.exit(0);
  });

  // Force shutdown after 10 seconds
  setTimeout(() => {
    logger.error('Forced shutdown due to timeout');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
