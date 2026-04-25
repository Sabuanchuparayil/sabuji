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

export interface PlatformAdapter {
  readonly platform: string;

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
  createCampaign?(connection: ConnectionForAdapter, campaign: AdCampaignPayload): Promise<PlatformCampaign>;
  updateCampaign?(connection: ConnectionForAdapter, campaignId: string, updates: Partial<AdCampaignPayload>): Promise<PlatformCampaign>;
  getCampaignInsights?(connection: ConnectionForAdapter, campaignId: string): Promise<CampaignInsights>;
  /** Best-effort remote snapshot (status + metrics) for the ad-sync worker. */
  syncAdCampaignSnapshot?(connection: ConnectionForAdapter, platformCampaignId: string): Promise<Record<string, unknown> | null>;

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
