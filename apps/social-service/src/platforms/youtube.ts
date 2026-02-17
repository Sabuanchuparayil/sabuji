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

export const youtubeAdapter: PlatformAdapter = {
  platform: "youtube",

  getAuthUrl(_state: string, _scopes: string[], _redirectUri: string): string {
    notImplemented("youtube", "getAuthUrl");
  },
  exchangeCode(_code: string, _redirectUri: string): Promise<OAuthTokens> {
    notImplemented("youtube", "exchangeCode");
  },
  refreshAccessToken(_refreshToken: string): Promise<OAuthTokens> {
    notImplemented("youtube", "refreshAccessToken");
  },
  publishPost(_connection: ConnectionForAdapter, _content: PublishPayload): Promise<PublishResult> {
    notImplemented("youtube", "publishPost");
  },
  deletePost(_connection: ConnectionForAdapter, _platformPostId: string): Promise<void> {
    notImplemented("youtube", "deletePost");
  },
  getPostInsights(_connection: ConnectionForAdapter, _platformPostId: string): Promise<PostInsights> {
    notImplemented("youtube", "getPostInsights");
  },
  getAccountInsights(_connection: ConnectionForAdapter, _dateRange: DateRange): Promise<AccountInsights> {
    notImplemented("youtube", "getAccountInsights");
  },
};
