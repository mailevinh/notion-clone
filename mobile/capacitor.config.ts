import type { CapacitorConfig } from "@capacitor/cli";

// The mobile apps are thin shells around the hosted web app: server.url points
// the WebView at the deployed site, so they ship the same UI as web/desktop.
// Replace YOUR-APP.vercel.app with your deployed URL (see docs/DEPLOYMENT.md),
// then run `npx cap sync`.
//
// Note: shipping a remote server.url is fine for sideloaded/internal builds.
// Before submitting to the App Store / Play Store, bundle the web build instead
// (see DEPLOYMENT.md §6) to avoid store-review rejections.
const config: CapacitorConfig = {
  appId: "com.notionclone.app",
  appName: "Notion Clone",
  webDir: "www",
  server: {
    url: "https://YOUR-APP.vercel.app",
    androidScheme: "https",
    iosScheme: "https",
    cleartext: false,
  },
};

export default config;
