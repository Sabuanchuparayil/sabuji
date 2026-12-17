/**
 * Common types for platform adapters.
 * Connection shape passed to adapters has decrypted tokens.
 */

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string | null;
  expiresIn?: number;
  tokenExpiresAt?: Date;
  platformUserId?: string;
  accountHandle?: string;
  /** TikTok Marketing API returns every advertiser the token can access. */
  advertiserIds?: string[];
}

export interface ConnectionForAdapter {
  id: string;
  clientId: string;
  agencyId: string;
  platform: string;
  accountName: string;
  accountHandle: string;
  platformUserId: string;
  accessToken: string;
  refreshToken?: string | null;
  tokenExpiresAt?: Date | null;
  metadata?: Record<string, unknown> | null;
}

export interface PublishPayload {
  contentItemId: string;
  caption: string;
  title?: string;
  imageUrl?: string | null;
  videoUrl?: string | null;
  hashtags?: string[];
  platform: string;
}

export interface PublishResult {
  platformPostId: string;
  platformPostUrl?: string;
  /** Non-fatal notices surfaced in logs / future UI when publish degrades */
  warnings?: string[];
}

export interface PostInsights {
  platformPostId: string;
  impressions?: number;
  reach?: number;
  engagement?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  saves?: number;
  clicks?: number;
  /** Instagram / video posts when returned by Graph insights */
  videoViews?: number;
  fetchedAt: Date;
}

export interface DateRange {
  since: Date;
  until: Date;
}

export interface AccountInsights {
  platformUserId: string;
  followers?: number;
  followersDelta?: number;
  impressions?: number;
  reach?: number;
  engagement?: number;
  profileVisits?: number;
  websiteClicks?: number;
  dateRange: DateRange;
  fetchedAt: Date;
}

/** Best-effort audience breakdown (Meta IG / Page when permitted). */
export interface AudienceDemographics {
  /** e.g. { "F.18-24": 12, "M.25-34": 8 } */
  ageGenderPercent?: Record<string, number>;
  topCities?: Array<{ name: string; percent: number }>;
  fetchedAt: Date;
}

export interface TrendParams {
  industry?: string;
  region?: string;
  limit?: number;
}

export interface TrendData {
  trendingHashtags?: string[];
  trendingTopics?: string[];
  contentFormatTrends?: string[];
  audienceBehaviorInsights?: string[];
  competitorMoves?: string[];
  raw?: Record<string, unknown>;
}

export interface AdCampaignPayload {
  name: string;
  objective: string;
  budget: { daily?: number; lifetime?: number; currency: string };
  targeting: Record<string, unknown>;
  schedule?: { startDate: string; endDate?: string };
  specialAdCategories?: string[];
}

export interface PlatformCampaign {
  platformCampaignId: string;
  status: string;
  platformData?: Record<string, unknown>;
}

export interface CampaignInsights {
  platformCampaignId: string;
  impressions: number;
  reach: number;
  spend: number;
  clicks: number;
  conversions?: number;
  fetchedAt: Date;
}

export interface AdSetPayload {
  name: string;
  campaignId: string;
  targeting: {
    geoLocations?: { countries?: string[]; cities?: Array<{ key: string; name?: string }>; regions?: Array<{ key: string }> };
    ageMin?: number;
    ageMax?: number;
    genders?: number[];
    interests?: Array<{ id: string; name?: string }>;
    behaviors?: Array<{ id: string; name?: string }>;
    customAudiences?: Array<{ id: string }>;
    excludedCustomAudiences?: Array<{ id: string }>;
    locales?: number[];
    publisherPlatforms?: string[];
    facebookPositions?: string[];
    instagramPositions?: string[];
  };
  optimizationGoal: string;
  billingEvent: string;
  bidStrategy?: string;
  bidAmount?: number;
  dailyBudget?: number;
  lifetimeBudget?: number;
  startTime?: string;
  endTime?: string;
  status?: string;
}

export interface PlatformAdSet {
  platformAdSetId: string;
  status: string;
  platformData?: Record<string, unknown>;
}

export interface AdCreativePayload {
  name: string;
  objectStorySpec?: {
    pageId: string;
    instagramActorId?: string;
    linkData?: {
      link: string;
      message?: string;
      name?: string;
      description?: string;
      callToAction?: { type: string; value?: { link?: string } };
      imageHash?: string;
    };
    videoData?: {
      videoId: string;
      title?: string;
      message?: string;
      callToAction?: { type: string; value?: { link?: string } };
      imageHash?: string;
    };
    photoData?: {
      imageHash: string;
      caption?: string;
    };
  };
  degreesOfFreedomSpec?: Record<string, unknown>;
  assetFeedSpec?: Record<string, unknown>;
}

export interface PlatformAdCreative {
  platformCreativeId: string;
  platformData?: Record<string, unknown>;
}

export interface AdPayload {
  name: string;
  adSetId: string;
  creativeId: string;
  status?: string;
  trackingSpecs?: Record<string, unknown>;
}

export interface PlatformAd {
  platformAdId: string;
  status: string;
  platformData?: Record<string, unknown>;
}

export interface AdImageUploadResult {
  imageHash: string;
  url?: string;
  platformData?: Record<string, unknown>;
}

export interface AdVideoUploadResult {
  videoId: string;
  thumbnailUrl?: string;
  platformData?: Record<string, unknown>;
}

export interface PlatformAdapter {
  readonly platform: string;
  /** "campaign" platforms launch the campaign only; ads are built in the native ad manager. */
  readonly adLevel?: "campaign" | "full";

  /** Check if the adapter has all required credentials configured. Fast, sync, no I/O. */
  isConfigured(): boolean;

  getAuthUrl(state: string, scopes: string[], redirectUri: string): string;
  exchangeCode(code: string, redirectUri: string, state?: string): Promise<OAuthTokens>;
  refreshAccessToken(refreshToken: string): Promise<OAuthTokens>;

  publishPost(connection: ConnectionForAdapter, content: PublishPayload): Promise<PublishResult>;
  deletePost(connection: ConnectionForAdapter, platformPostId: string): Promise<void>;

  getPostInsights(connection: ConnectionForAdapter, platformPostId: string): Promise<PostInsights>;
  /** Fetch several post insights (sequential; caller limits count). */
  getBatchPostInsights?(connection: ConnectionForAdapter, platformPostIds: string[]): Promise<PostInsights[]>;
  getAccountInsights(connection: ConnectionForAdapter, dateRange: DateRange): Promise<AccountInsights>;
  getAudienceDemographics?(connection: ConnectionForAdapter): Promise<AudienceDemographics>;

  getTrends?(connection: ConnectionForAdapter, params: TrendParams): Promise<TrendData>;

  // ============ Ad Campaign Methods ============
  createCampaign?(connection: ConnectionForAdapter, campaign: AdCampaignPayload): Promise<PlatformCampaign>;
  updateCampaign?(connection: ConnectionForAdapter, campaignId: string, updates: Partial<AdCampaignPayload>): Promise<PlatformCampaign>;
  getCampaignInsights?(connection: ConnectionForAdapter, campaignId: string): Promise<CampaignInsights>;
  /** Best-effort remote snapshot (status + metrics) for the ad-sync worker. */
  syncAdCampaignSnapshot?(connection: ConnectionForAdapter, platformCampaignId: string): Promise<Record<string, unknown> | null>;
  /** Activate a paused campaign on the platform */
  activateCampaign?(connection: ConnectionForAdapter, campaignId: string): Promise<PlatformCampaign>;
  /** Pause an active campaign on the platform */
  pauseCampaign?(connection: ConnectionForAdapter, campaignId: string): Promise<PlatformCampaign>;

  // ============ Ad Set Methods ============
  createAdSet?(connection: ConnectionForAdapter, adSet: AdSetPayload): Promise<PlatformAdSet>;
  updateAdSet?(connection: ConnectionForAdapter, adSetId: string, updates: Partial<AdSetPayload>): Promise<PlatformAdSet>;
  deleteAdSet?(connection: ConnectionForAdapter, adSetId: string): Promise<void>;

  // ============ Ad Creative Methods ============
  createAdCreative?(connection: ConnectionForAdapter, creative: AdCreativePayload): Promise<PlatformAdCreative>;
  uploadAdImage?(connection: ConnectionForAdapter, imageData: Buffer | string, filename?: string): Promise<AdImageUploadResult>;
  uploadAdVideo?(connection: ConnectionForAdapter, videoUrl: string, title?: string): Promise<AdVideoUploadResult>;

  // ============ Ad Methods ============
  createAd?(connection: ConnectionForAdapter, ad: AdPayload): Promise<PlatformAd>;
  updateAd?(connection: ConnectionForAdapter, adId: string, updates: Partial<AdPayload>): Promise<PlatformAd>;
  deleteAd?(connection: ConnectionForAdapter, adId: string): Promise<void>;

  /** Best-effort OAuth revocation before disconnect (platform-specific). */
  revokeAccess?(accessToken: string): Promise<void>;

  /** Reply to a comment (Graph: POST /{comment-id}/comments or IG /{id}/replies). */
  replyToComment?(connection: ConnectionForAdapter, commentId: string, text: string): Promise<{ id: string }>;
  /** Send a Messenger / Page DM (Graph: POST /me/messages). */
  sendDirectMessage?(connection: ConnectionForAdapter, recipientId: string, text: string): Promise<{ id: string }>;
}

export function notImplemented(platform: string, method: string): never {
  throw new Error(`${platform}: ${method} not yet implemented`);
}
