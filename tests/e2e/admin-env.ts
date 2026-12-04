/** Test-only admin auth config for the e2e server (dummy values, never real credentials). */
export const E2E_ADMIN = {
  ADMIN_SESSION_SECRET: "e2e-only-session-secret-not-for-production-0123456789",
  ADMIN_GITHUB_IDS: "1001",
  GITHUB_CLIENT_ID: "e2e-client-id",
  GITHUB_CLIENT_SECRET: "e2e-client-secret",
} as const;
