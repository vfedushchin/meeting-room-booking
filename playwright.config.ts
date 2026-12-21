import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:5197/meeting-room-booking/";
export default defineConfig({
  testDir: "./e2e",
  use: { baseURL, channel: process.env.PW_CHANNEL, trace: "retain-on-failure" },
  projects: [320, 800, 1280].map((width) => ({
    name: String(width),
    use: { viewport: { width, height: 800 }, hasTouch: width === 320 },
  })),
  webServer: {
    command:
      (process.env.ROOMLY_PREBUILT === "1" ? "" : "npm run build && ") +
      "npm run preview -- --host 127.0.0.1 --port 5197 --strictPort",
    url: baseURL,
    env: { VITE_BASE_PATH: "/meeting-room-booking/" },
  },
});
