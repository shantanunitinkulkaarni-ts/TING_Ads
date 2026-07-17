import { getAiChatConfig } from "@/lib/ai-chat";

export type BackendReadiness = {
  service: "ting-core";
  status: "ready" | "needs_configuration";
  checks: {
    supabase: boolean;
    ai: boolean;
    metaOAuth: boolean;
    metaWebhook: boolean;
    cron: boolean;
  };
  missing: string[];
};

export type LaunchReadiness = {
  service: "ting-core";
  status: "needs_configuration" | "ready_for_live_verification";
  environment: BackendReadiness;
  requirements: Array<{
    id: string;
    label: string;
    ready: boolean;
    evidence: string;
  }>;
  liveVerificationRequired: string[];
};

const REQUIRED_ENV = {
  supabase: ["SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"],
  ai: ["AI_API_KEY", "OPENAI_API_KEY", "GLM_API_KEY"],
  metaOAuth: ["META_APP_ID", "META_APP_SECRET", "META_REDIRECT_URI"],
  metaWebhook: ["META_APP_SECRET", "META_WEBHOOK_VERIFY_TOKEN"],
  cron: ["CRON_SECRET"],
} as const;

type EnvMap = Record<string, string | undefined>;

export function buildBackendReadiness(env: EnvMap = process.env): BackendReadiness {
  const checks = {
    supabase: hasEvery(env, REQUIRED_ENV.supabase),
    ai: getAiChatConfig(env as NodeJS.ProcessEnv).configured,
    metaOAuth: hasEvery(env, REQUIRED_ENV.metaOAuth),
    metaWebhook: hasEvery(env, REQUIRED_ENV.metaWebhook),
    cron: hasEvery(env, REQUIRED_ENV.cron),
  };

  return {
    service: "ting-core",
    status: checks.supabase && checks.ai && checks.metaOAuth && checks.metaWebhook && checks.cron
      ? "ready"
      : "needs_configuration",
    checks,
    missing: Object.entries(checks)
      .filter(([, configured]) => !configured)
      .map(([name]) => name),
  };
}

export function buildLaunchReadiness(env: EnvMap = process.env): LaunchReadiness {
  const environment = buildBackendReadiness(env);
  const requirements = [
    {
      id: "auth_database",
      label: "Login, business setup, and data storage",
      ready: environment.checks.supabase,
      evidence: "SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY are configured.",
    },
    {
      id: "ai_chat",
      label: "Real AI chat replies",
      ready: environment.checks.ai,
      evidence: "AI_API_KEY, OPENAI_API_KEY, or GLM_API_KEY is configured.",
    },
    {
      id: "meta_connect",
      label: "Meta OAuth connection",
      ready: environment.checks.metaOAuth,
      evidence: "META_APP_ID, META_APP_SECRET, and META_REDIRECT_URI are configured.",
    },
    {
      id: "meta_leads",
      label: "Meta lead webhook",
      ready: environment.checks.metaWebhook,
      evidence: "META_APP_SECRET and META_WEBHOOK_VERIFY_TOKEN are configured.",
    },
    {
      id: "jobs_reports",
      label: "Background worker for publishing and reporting",
      ready: environment.checks.cron,
      evidence: "CRON_SECRET is configured for cron/mobile job processing.",
    },
  ];

  return {
    service: "ting-core",
    status: requirements.every((item) => item.ready) ? "ready_for_live_verification" : "needs_configuration",
    environment,
    requirements,
    liveVerificationRequired: [
      "Phone OTP login succeeds against the configured Supabase project.",
      "A real AI-key-backed chat response returns source=ai.",
      "Meta OAuth connects a real Page and Ad Account.",
      "PIN confirmation creates a Meta campaign and moves it to in_review/live/failed accurately.",
      "Meta lead webhook receives at least one test lead and it appears in the app.",
      "Insights sync updates spend, clicks, impressions, and cost per lead.",
    ],
  };
}

function hasEvery(env: EnvMap, keys: readonly string[]): boolean {
  return keys.every((key) => Boolean(env[key]?.trim()));
}
