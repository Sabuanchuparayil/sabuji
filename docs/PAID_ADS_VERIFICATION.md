# Paid ads live verification

Google Ads and TikTok Ads are campaign-level. The app creates a paused campaign, waits for approval, then enables it. Ad groups, ads, and creatives stay in Google Ads or TikTok Ads Manager. Both platforms stay hidden until the dashboard flags below are `true`.

## Google Ads

- [ ] Google Ads developer token is approved for a test or basic-access account.
- [ ] social-service has `GOOGLE_ADS_DEVELOPER_TOKEN`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_ADS_REDIRECT_URI`.
- [ ] Set `GOOGLE_ADS_LOGIN_CUSTOMER_ID` when the token belongs to a manager account.
- [ ] BFF has `NEXT_PUBLIC_ENABLE_ADS_GOOGLE=true`.
- [ ] From the ads dashboard, connect Google Ads and pick a customer.
- [ ] Create a campaign. It is stored as paused Search, including when the objective is conversions.
- [ ] Request launch, then approve it. The Google Ads campaign becomes enabled.
- [ ] Change the daily budget in the app and confirm the amount in Google Ads.
- [ ] Pause from the app and confirm the Google Ads campaign is paused.
- [ ] `POST /internal/cron/ad-sync` on clients-service, then confirm impressions update in the campaign view.

## TikTok Ads

- [ ] TikTok Marketing API app is approved, with a sandbox or production advertiser.
- [ ] social-service has `TIKTOK_ADS_APP_ID`, `TIKTOK_ADS_SECRET`, and `TIKTOK_ADS_REDIRECT_URI`.
- [ ] BFF has `NEXT_PUBLIC_ENABLE_ADS_TIKTOK=true`.
- [ ] Connect TikTok Ads and pick an advertiser. This is separate from TikTok Login Kit used for publishing.
- [ ] Create a campaign. It is created disabled, with a daily budget.
- [ ] Approve launch and confirm the campaign is enabled in TikTok Ads Manager.
- [ ] Edit the budget, pause the campaign, and confirm both changes in TikTok Ads Manager.
- [ ] Run the same ad-sync cron and confirm spend and impressions update.

## Until the accounts are approved

Leave both `NEXT_PUBLIC_ENABLE_ADS_*` flags unset. The connect buttons stay hidden. Meta campaigns keep the existing ad set and creative flow.
