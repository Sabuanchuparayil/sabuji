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

export const linkedinAdapter: PlatformAdapter = {
  platform: "linkedin",

  getAuthUrl(_state: string, _scopes: string[], _redirectUri: string): string {
    notImplemented("linkedin", "getAuthUrl");
  },
  exchangeCode(_code: string, _redirectUri: string): Promise<OAuthTokens> {
    notImplemented("linkedin", "exchangeCode");
  },
  refreshAccessToken(_refreshToken: string): Promise<OAuthTokens> {
    notImplemented("linkedin", "refreshAccessToken");
  },
  publishPost(_connection: ConnectionForAdapter, _content: PublishPayload): Promise<PublishResult> {
    notImplemented("linkedin", "publishPost");
  },
  deletePost(_connection: ConnectionForAdapter, _platformPostId: string): Promise<void> {
    notImplemented("linkedin", "deletePost");
  },
  getPostInsights(_connection: ConnectionForAdapter, _platformPostId: string): Promise<PostInsights> {
    notImplemented("linkedin", "getPostInsights");
  },
  getAccountInsights(_connection: ConnectionForAdapter, _dateRange: DateRange): Promise<AccountInsights> {
    notImplemented("linkedin", "getAccountInsights");
  },
};
