/**
 * AI-Powered Content Idea Generator
 * Uses OpenAI API to analyze trending content and generate creative ideas
 */

const fetch = require('node-fetch');

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

/**
 * Generate content ideas using AI based on trending videos and user preferences
 * @param {Object} params - User preferences and trending data
 * @returns {Promise<Array>} Array of AI-generated content ideas
 */
async function generateAIContentIdeas(params) {
  const {
    platform = ['YouTube', 'TikTok'],
    niche = ['Gaming', 'Tech'],
    style = ['Energetic', 'Educational'],
    goal = ['Grow audience'],
    trendingVideos = [],
    maxIdeas = 15,
    userInsights = null, // NEW: User content analysis insights
    targetAudienceAge = null, // NEW: Phase 4 - Target audience age range
    stylePreferences = null // NEW: Phase 4 - Style preference sliders
  } = params;

  try {
    if (!OPENAI_API_KEY) {
      console.warn('OpenAI API key not configured, using fallback generator');
      return generateFallbackIdeas(params);
    }

    // Prepare trending content summary
    const trendingSummary = trendingVideos.slice(0, 10).map((video, i) =>
      `${i + 1}. "${video.title}" (${video.viewCount?.toLocaleString()} views, ${video.category})`
    ).join('\n');

    // NEW: Build user insights section
    let userInsightsSection = '';
    if (userInsights && userInsights.topPerformingFormats && userInsights.topPerformingFormats.length > 0) {
      const topFormats = userInsights.topPerformingFormats.slice(0, 3).map(f => `${f.format} (avg ${f.avgScore}/100)`).join(', ');
      const topTopics = userInsights.topTopics?.slice(0, 5).map(t => t.topic).join(', ') || 'N/A';
      const topHashtags = userInsights.commonHashtags?.slice(0, 5).map(h => h.hashtag).join(', ') || 'N/A';

      userInsightsSection = `
User's Content Performance Analysis (What Works for Them):
- Top Performing Formats: ${topFormats}
- Best Topics: ${topTopics}
- Successful Hashtags: ${topHashtags}
- Average Performance Score: ${userInsights.averagePerformanceScore}/100
- Total Videos Analyzed: ${userInsights.totalVideos}

⚡ IMPORTANT: Generate ideas based on what ALREADY WORKS for this user! Match their proven successful patterns.
`;
    } else {
      userInsightsSection = `
No content history available - generate based on trending content and preferences.
`;
    }

    // NEW: Phase 4 - Build slider preferences section
    let sliderPreferencesSection = '';
    if (targetAudienceAge || stylePreferences) {
      sliderPreferencesSection = '\nContent Customization Preferences:\n';

      if (targetAudienceAge && Array.isArray(targetAudienceAge)) {
        sliderPreferencesSection += `- Target Audience Age: ${targetAudienceAge[0]}-${targetAudienceAge[1]} years old\n`;
      }

      if (stylePreferences) {
        sliderPreferencesSection += `- Content Style Mix:\n`;
        if (stylePreferences.educational) sliderPreferencesSection += `  • Educational: ${stylePreferences.educational}%\n`;
        if (stylePreferences.entertainment) sliderPreferencesSection += `  • Entertainment: ${stylePreferences.entertainment}%\n`;
        if (stylePreferences.inspirational) sliderPreferencesSection += `  • Inspirational: ${stylePreferences.inspirational}%\n`;
        if (stylePreferences.controversial) sliderPreferencesSection += `  • Controversial/Edgy: ${stylePreferences.controversial}%\n`;
      }

      sliderPreferencesSection += '\n⚡ IMPORTANT: Tailor all content ideas to match these specific audience and style preferences!\n';
    }

    const prompt = `You are a creative content strategist for social media creators.

User Profile:
- Platforms: ${platform.join(', ')}
- Niche: ${niche.join(', ')}
- Style: ${style.join(', ')}
- Goals: ${goal.join(', ')}
${sliderPreferencesSection}${userInsightsSection}
Current Trending Content:
${trendingSummary || 'No specific trending data provided'}

Generate ${maxIdeas} unique, actionable content ideas that:
1. Are inspired by current trends but with a unique twist
2. Match the user's niche and style
3. Are optimized for ${platform[0]} (but can work on other platforms)
4. Have high viral potential
5. 70% should focus on LIVE streaming opportunities
6. Use these 8 content formats: POV/Story, React/Commentary, Tutorial/Tips, Niche Mashup, Episodic Series, Collaboration, Community-Driven, Content-with-a-Twist

Return ONLY a JSON array with this exact structure:
[
  {
    "title": "Title of the content idea",
    "description": "Brief description (20-30 words)",
    "category": "Gaming|Lifestyle|Education|Comedy|Tech|Beauty|Fitness",
    "platform": "YouTube|TikTok|Instagram|Twitch",
    "contentFormat": "POV/Story|React/Commentary|Tutorial/Tips|Mashup|Series|Collab|Community|Twist",
    "isLive": true or false,
    "popularity": 75-95,
    "hashtags": ["#hashtag1", "#hashtag2", "#hashtag3"],
    "trendSource": "What trend inspired this (1 sentence)"
  }
]

Be creative, specific, and actionable. Make ideas feel fresh and exciting!`;

    const response = await fetch(OPENAI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini', // Using faster, cheaper model
        messages: [
          {
            role: 'system',
            content: 'You are an expert social media content strategist who generates viral content ideas. Always respond with valid JSON only.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.9, // High creativity
        max_tokens: 2500,
        response_format: { type: 'json_object' }
      })
    });

    const data = await response.json();

    if (data.error) {
      throw new Error(data.error.message);
    }

    // Parse AI response
    const content = data.choices[0].message.content;
    let ideas;

    try {
      const parsed = JSON.parse(content);
      // Handle if AI returns object with 'ideas' key or direct array
      ideas = Array.isArray(parsed) ? parsed : (parsed.ideas || parsed.contentIdeas || []);
    } catch (parseError) {
      console.error('Failed to parse AI response:', parseError);
      return generateFallbackIdeas(params);
    }

    // Add unique IDs and ensure all fields are present
    const processedIdeas = ideas.slice(0, maxIdeas).map((idea, index) => ({
      id: `ai_${Date.now()}_${index}`,
      title: idea.title || `Content Idea ${index + 1}`,
      description: idea.description || 'Creative content opportunity',
      category: idea.category || niche[0],
      platform: idea.platform || platform[0],
      contentFormat: idea.contentFormat || 'Other',
      isLive: idea.isLive || false,
      popularity: idea.popularity || Math.floor(Math.random() * 20) + 75,
      hashtags: idea.hashtags || ['#content', '#creator'],
      trendSource: idea.trendSource || 'AI-generated',
      type: 'ai-generated'
    }));

    return processedIdeas;

  } catch (error) {
    console.error('AI generation error:', error);
    return generateFallbackIdeas(params);
  }
}

/**
 * Fallback idea generator when AI is unavailable
 */
function generateFallbackIdeas(params) {
  const {
    platform = ['YouTube'],
    niche = ['Gaming'],
    style = ['Energetic'],
    maxIdeas = 15,
    trendingVideos = []
  } = params;

  const formats = ['POV/Story', 'React/Commentary', 'Tutorial/Tips', 'Mashup', 'Series', 'Collab', 'Community', 'Twist'];
  const ideas = [];

  // Generate ideas based on trending videos if available
  for (let i = 0; i < Math.min(maxIdeas, trendingVideos.length + 5); i++) {
    const isLive = Math.random() > 0.3; // 70% live streaming
    const format = formats[Math.floor(Math.random() * formats.length)];
    const selectedPlatform = platform[Math.floor(Math.random() * platform.length)];
    const selectedNiche = niche[Math.floor(Math.random() * niche.length)];

    let title, description, hashtags = [];

    if (trendingVideos[i]) {
      const video = trendingVideos[i];
      title = `Your take on: ${video.title.substring(0, 40)}${isLive ? ' - LIVE' : ''}`;
      description = `Create ${format} content inspired by the trending ${video.category} topic`;
      hashtags = video.hashtags?.slice(0, 3) || [`#${selectedNiche}`, '#trending'];
    } else {
      title = `${isLive ? '🔴 LIVE: ' : ''}${format} ${selectedNiche} Content`;
      description = `${style[0]} ${format} content for ${selectedPlatform} focusing on ${selectedNiche}`;
      hashtags = [`#${selectedNiche}`, `#${selectedPlatform}`, '#trending'];
    }

    ideas.push({
      id: `fallback_${Date.now()}_${i}`,
      title,
      description,
      category: selectedNiche,
      platform: selectedPlatform,
      contentFormat: format,
      isLive,
      popularity: Math.floor(Math.random() * 25) + 70,
      hashtags,
      trendSource: trendingVideos[i] ? `Trending: ${trendingVideos[i].title}` : 'Generated based on your preferences',
      type: 'generated'
    });
  }

  return ideas;
}

/**
 * Analyze trending videos and extract insights
 */
function analyzeTrendingVideos(videos) {
  if (!videos || videos.length === 0) {
    return {
      topCategories: [],
      commonHashtags: [],
      averagePopularity: 0,
      liveStreamingPercentage: 0
    };
  }

  const categories = {};
  const hashtags = {};
  let totalPopularity = 0;
  let liveCount = 0;

  videos.forEach(video => {
    // Count categories
    const cat = video.category || 'Other';
    categories[cat] = (categories[cat] || 0) + 1;

    // Count hashtags
    if (video.hashtags) {
      video.hashtags.forEach(tag => {
        hashtags[tag] = (hashtags[tag] || 0) + 1;
      });
    }

    // Sum popularity
    totalPopularity += video.popularity || 0;

    // Count live streams
    if (video.isLive) liveCount++;
  });

  return {
    topCategories: Object.entries(categories)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([cat, count]) => ({ category: cat, count })),
    commonHashtags: Object.entries(hashtags)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([tag, count]) => ({ hashtag: tag, count })),
    averagePopularity: Math.round(totalPopularity / videos.length),
    liveStreamingPercentage: Math.round((liveCount / videos.length) * 100)
  };
}

module.exports = {
  generateAIContentIdeas,
  analyzeTrendingVideos
};
