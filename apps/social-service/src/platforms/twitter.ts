import type {
  PlatformAdapter,
  OAuthTokens,
  ConnectionForAdapter,
  PublishPayload,
  PublishResult,
  PostInsights,
  AccountInsights,
  DateRange,
} from "./types";
import { notImplemented } from "./types";

export const twitterAdapter: PlatformAdapter = {
  platform: "twitter",

  getAuthUrl(_state: string, _scopes: string[], _redirectUri: string): string {
    notImplemented("twitter", "getAuthUrl");
  },
  exchangeCode(_code: string, _redirectUri: string): Promise<OAuthTokens> {
    notImplemented("twitter", "exchangeCode");
  },
  refreshAccessToken(_refreshToken: string): Promise<OAuthTokens> {
    notImplemented("twitter", "refreshAccessToken");
  },
  publishPost(_connection: ConnectionForAdapter, _content: PublishPayload): Promise<PublishResult> {
    notImplemented("twitter", "publishPost");
  },
  deletePost(_connection: ConnectionForAdapter, _platformPostId: string): Promise<void> {
    notImplemented("twitter", "deletePost");
  },
  getPostInsights(_connection: ConnectionForAdapter, _platformPostId: string): Promise<PostInsights> {
    notImplemented("twitter", "getPostInsights");
  },
  getAccountInsights(_connection: ConnectionForAdapter, _dateRange: DateRange): Promise<AccountInsights> {
    notImplemented("twitter", "getAccountInsights");
  },
};
