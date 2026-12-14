"use client";

import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Mail,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Send,
  ShieldCheck,
  Trash2,
  Star,
  Loader2,
  ExternalLink,
  PenTool,
  Edit3,
  RefreshCw,
  KeyRound,
  Copy,
  Check,
  X,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  MAIL_PROVIDER_PRESETS,
  getMailProviderPreset,
  type MailProviderId,
} from "@/lib/mail-providers";
import type { OAuthProviderKey } from "@/lib/oauth-mail";
import { readApiJson } from "@/lib/safe-fetch";
import { buildPlainTextSignature } from "@/lib/signature";
import type { IntegrationStatusSummary } from "@/lib/types";
import { Navbar } from "./Navbar";

interface ClientMailAccount {
  id: string;
  label: string;
  provider: MailProviderId;
  authType: "smtp" | "resend" | "oauth2";
  displayName: string;
  email: string;
  replyTo: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  hasPassword: boolean;
  hasResendKey: boolean;
  hasOAuthToken: boolean;
  sigFullName: string;
  sigTitle: string;
  sigCompany: string;
  sigPhone: string;
  sigWebsite: string;
  sigLinkedin?: string;
  sigCustomNote: string;
  sigIncludeHtml: boolean;
  isDefault: boolean;
  isVerified: boolean;
  dailyLimit: number;
  sentToday: number;
  rotationEnabled: boolean;
  warmupEnabled?: boolean;
  warmupStartedAt?: string | null;
  totalSentAllTime?: number;
  totalBounced?: number;
  autoPausedReason?: string | null;
  lastVerifiedAt: string | null;
  lastError: string | null;
}

interface OAuthConfigDTO {
  provider: OAuthProviderKey;
  displayName: string;
  configured: boolean;
  clientId: string;
  hasClientSecret: boolean;
  redirectUri: string;
  consoleUrl: string;
  setupSteps: string[];
}

interface MailboxFormState {
  id?: string;
  label: string;
  provider: MailProviderId;
  authType: "smtp" | "resend" | "oauth2";
  displayName: string;
  email: string;
  replyTo: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  resendApiKey: string;
  sigFullName: string;
  sigTitle: string;
  sigCompany: string;
  sigPhone: string;
  sigWebsite: string;
  sigLinkedin: string;
  sigCustomNote: string;
  sigIncludeHtml: boolean;
  isDefault: boolean;
  dailyLimit: number;
  rotationEnabled: boolean;
  editingHasSecret: boolean;
}

function makeBlankForm(provider: MailProviderId = "hostinger"): MailboxFormState {
  const preset = getMailProviderPreset(provider);
  return {
    label: `${preset.shortName} Mailbox`,
    provider,
    authType: provider === "resend" ? "resend" : "smtp",
    displayName: "",
    email: "",
    replyTo: "",
    smtpHost: preset.smtpHost,
    smtpPort: preset.smtpPort,
    smtpSecure: preset.smtpSecure,
    smtpUser: "",
    smtpPass: "",
    resendApiKey: "",
    sigFullName: "",
    sigTitle: "Founder & Web Strategist",
    sigCompany: "",
    sigPhone: "",
    sigWebsite: "",
    sigLinkedin: "",
    sigCustomNote: "",
    sigIncludeHtml: true,
    isDefault: true,
    dailyLimit: 40,
    rotationEnabled: true,
    editingHasSecret: false,
  };
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
    </svg>
  );
}

function MicrosoftIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 21 21" aria-hidden="true">
      <rect x="1" y="1" width="9" height="9" fill="#F25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
      <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
      <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
    </svg>
  );
}

function YahooIcon() {
  return (
    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-purple-600 text-[10px] font-black text-white">
      Y!
    </span>
  );
}

export function MailAccountsClient() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [accounts, setAccounts] = useState<ClientMailAccount[]>([]);
  const [oauthConfigs, setOauthConfigs] = useState<OAuthConfigDTO[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationStatusSummary | null>(null);
  const [agencyName, setAgencyName] = useState("LeadForge Digital");

  const [activeTab, setActiveTab] = useState<"connect" | "signature">("connect");
  const [showAdvancedSmtp, setShowAdvancedSmtp] = useState(false);
  const [form, setForm] = useState<MailboxFormState>(() => makeBlankForm("hostinger"));
  const [showSecret, setShowSecret] = useState(false);
  const [testRecipient, setTestRecipient] = useState("");

  // OAuth 1-Time Setup Modal state
  const [setupModalProvider, setSetupModalProvider] = useState<OAuthProviderKey | null>(null);
  const [oauthClientId, setOauthClientId] = useState("");
  const [oauthClientSecret, setOauthClientSecret] = useState("");
  const [savingOAuth, setSavingOAuth] = useState(false);
  const [oauthModalError, setOauthModalError] = useState<string | null>(null);
  const [copiedRedirect, setCopiedRedirect] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [checkingDnsEmail, setCheckingDnsEmail] = useState<string | null>(null);
  const [dnsReport, setDnsReport] = useState<{
    domain: string;
    score: number;
    summary: string;
    checks: Array<{
      key: string;
      label: string;
      status: "pass" | "warn" | "fail";
      record: string | null;
      detail: string;
      fixHost?: string;
      fixType?: string;
      fixValue?: string;
    }>;
  } | null>(null);

  const runDnsDeliverabilityCheck = async (emailOrDomain: string) => {
    setCheckingDnsEmail(emailOrDomain);
    setBanner(null);
    try {
      const res = await fetch("/api/mail-accounts/dns-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailOrDomain }),
      });
      const data = (await readApiJson(res)) as {
        report?: typeof dnsReport;
        error?: string;
      };
      if (!res.ok || !data.report) throw new Error(data.error || "DNS check failed");
      setDnsReport(data.report);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Could not check DNS records",
      });
    } finally {
      setCheckingDnsEmail(null);
    }
  };

  const loadAccounts = useCallback(async () => {
    try {
      const res = await fetch("/api/mail-accounts", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load connected mailboxes");
      const data = (await readApiJson(res)) as {
        accounts: ClientMailAccount[];
        oauthConfigs: OAuthConfigDTO[];
        integrations: IntegrationStatusSummary;
        agencyName: string;
      };
      setAccounts(data.accounts);
      setOauthConfigs(data.oauthConfigs ?? []);
      setIntegrations(data.integrations);
      setAgencyName(data.agencyName);
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Could not fetch mailboxes",
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  // Refresh mailbox list automatically when returning from external browser OAuth login
  useEffect(() => {
    const onFocus = () => {
      void loadAccounts();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadAccounts]);

  // Listen for OAuth popup completion messages
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const data = event.data as {
        type?: string;
        ok?: boolean;
        provider?: string;
        email?: string;
        error?: string;
      };
      if (data?.type !== "leadforge-oauth-result") return;
      if (data.ok) {
        setBanner({
          type: "success",
          text: `Connected ${data.email} via ${data.provider?.toUpperCase()} Sign-In! Your mailbox is now Verified & Active.`,
        });
        void loadAccounts();
      } else {
        setBanner({
          type: "error",
          text: data.error || "Sign-in was cancelled or failed.",
        });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [loadAccounts]);

  // Handle full-page redirect callback query params
  useEffect(() => {
    const connected = searchParams.get("oauth_connected");
    const email = searchParams.get("email");
    const oauthErr = searchParams.get("oauth_error");
    const setupNeed = searchParams.get("oauth_setup");

    if (connected) {
      setBanner({
        type: "success",
        text: `Connected ${email || connected} via official ${connected.toUpperCase()} Sign-In! Verified & Active.`,
      });
      void loadAccounts();
      router.replace("/mail", { scroll: false });
    } else if (oauthErr) {
      setBanner({ type: "error", text: oauthErr });
      router.replace("/mail", { scroll: false });
    } else if (setupNeed === "google" || setupNeed === "microsoft" || setupNeed === "yahoo") {
      openOAuthModal(setupNeed);
      router.replace("/mail", { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const openOAuthModal = (provider: OAuthProviderKey) => {
    const existing = oauthConfigs.find((c) => c.provider === provider);
    setOauthClientId(existing?.clientId ?? "");
    setOauthClientSecret("");
    setOauthModalError(null);
    setSetupModalProvider(provider);
  };

  const launchOAuthSignIn = (provider: OAuthProviderKey) => {
    window.location.href = `/api/auth/mail/${provider}`;
  };

  const handleOAuthSignInClick = (provider: OAuthProviderKey) => {
    setBanner(null);
    const cfg = oauthConfigs.find((c) => c.provider === provider);
    if (cfg?.configured) {
      launchOAuthSignIn(provider);
    } else {
      openOAuthModal(provider);
    }
  };

  const handleSaveOAuthAndSignIn = async (e: React.FormEvent, openLoginAfter: boolean) => {
    e.preventDefault();
    if (!setupModalProvider) return;
    setSavingOAuth(true);
    setOauthModalError(null);

    try {
      const res = await fetch("/api/mail-accounts/oauth-config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: setupModalProvider,
          clientId: oauthClientId.trim(),
          clientSecret: oauthClientSecret.trim(),
        }),
      });
      const data = (await readApiJson(res)) as { configs?: OAuthConfigDTO[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Could not save OAuth credentials");
      if (data.configs) setOauthConfigs(data.configs);

      const target = setupModalProvider;
      setSetupModalProvider(null);

      if (openLoginAfter) {
        launchOAuthSignIn(target);
      } else {
        setBanner({
          type: "success",
          text: `${target.toUpperCase()} Sign-In enabled! Click the button above anytime to attach an account in 1 click.`,
        });
      }
    } catch (err) {
      setOauthModalError(err instanceof Error ? err.message : "Failed to save OAuth config");
    } finally {
      setSavingOAuth(false);
    }
  };

  const activePreset = getMailProviderPreset(form.provider);
  const isResend = form.provider === "resend";
  const isEditingOAuth = form.authType === "oauth2";

  const selectProvider = (providerId: MailProviderId) => {
    const preset = getMailProviderPreset(providerId);
    setForm((prev) => ({
      ...prev,
      provider: providerId,
      authType: providerId === "resend" ? "resend" : "smtp",
      label: prev.id ? prev.label : `${preset.shortName} Mailbox`,
      smtpHost: preset.smtpHost,
      smtpPort: preset.smtpPort,
      smtpSecure: preset.smtpSecure,
    }));
    setBanner(null);
  };

  // Auto-detect provider when user types their email
  const handleEmailChange = (nextEmail: string) => {
    const lower = nextEmail.trim().toLowerCase();
    let nextProvider = form.provider;
    let nextHost = form.smtpHost;
    let nextPort = form.smtpPort;
    let nextSecure = form.smtpSecure;

    if (!form.id && form.provider !== "resend") {
      if (lower.endsWith("@gmail.com") || lower.endsWith("@googlemail.com")) {
        nextProvider = "gmail";
        nextHost = "smtp.gmail.com";
        nextPort = 465;
        nextSecure = true;
      } else if (lower.endsWith("@yahoo.com") || lower.endsWith("@ymail.com")) {
        nextProvider = "yahoo";
        nextHost = "smtp.mail.yahoo.com";
        nextPort = 465;
        nextSecure = true;
      } else if (
        lower.endsWith("@outlook.com") ||
        lower.endsWith("@hotmail.com") ||
        lower.endsWith("@live.com")
      ) {
        nextProvider = "outlook";
        nextHost = "smtp.office365.com";
        nextPort = 587;
        nextSecure = false;
      } else if (lower.endsWith("@icloud.com") || lower.endsWith("@me.com")) {
        nextProvider = "icloud";
        nextHost = "smtp.mail.me.com";
        nextPort = 587;
        nextSecure = false;
      } else if (lower.endsWith("@zoho.com") || lower.endsWith("@zohomail.com")) {
        nextProvider = "zoho";
        nextHost = "smtp.zoho.com";
        nextPort = 465;
        nextSecure = true;
      }
    }

    setForm((f) => ({
      ...f,
      email: nextEmail,
      provider: nextProvider,
      smtpHost: nextHost,
      smtpPort: nextPort,
      smtpSecure: nextSecure,
      smtpUser: !f.smtpUser || f.smtpUser === f.email ? nextEmail : f.smtpUser,
    }));
    if (!testRecipient) setTestRecipient(nextEmail);
  };

  const loadAccountIntoForm = (acc: ClientMailAccount, tab: "connect" | "signature" = "connect") => {
    setForm({
      id: acc.id,
      label: acc.label,
      provider: acc.provider,
      authType: acc.authType,
      displayName: acc.displayName,
      email: acc.email,
      replyTo: acc.replyTo,
      smtpHost: acc.smtpHost,
      smtpPort: acc.smtpPort,
      smtpSecure: acc.smtpSecure,
      smtpUser: acc.smtpUser,
      smtpPass: "",
      resendApiKey: "",
      sigFullName: acc.sigFullName,
      sigTitle: acc.sigTitle,
      sigCompany: acc.sigCompany,
      sigPhone: acc.sigPhone,
      sigWebsite: acc.sigWebsite,
      sigLinkedin: acc.sigLinkedin ?? "",
      sigCustomNote: acc.sigCustomNote,
      sigIncludeHtml: acc.sigIncludeHtml,
      isDefault: acc.isDefault,
      dailyLimit: acc.dailyLimit || 40,
      rotationEnabled: acc.rotationEnabled !== false,
      editingHasSecret:
        acc.authType === "oauth2"
          ? acc.hasOAuthToken
          : acc.provider === "resend"
            ? acc.hasResendKey
            : acc.hasPassword,
    });
    setTestRecipient(acc.email);
    setActiveTab(tab);
    setBanner(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    if (!form.email.trim()) {
      setBanner({ type: "error", text: "Please enter your email address." });
      return;
    }

    const inferredDisplay =
      form.displayName.trim() ||
      form.sigFullName.trim() ||
      agencyName ||
      form.email.split("@")[0];

    if (!isEditingOAuth && !form.id) {
      if (isResend && !form.resendApiKey.trim()) {
        setBanner({ type: "error", text: "Please paste your Resend API Key (re_...)." });
        return;
      }
      if (!isResend && (!form.smtpHost.trim() || !form.smtpPass.trim())) {
        setBanner({
          type: "error",
          text: "Please enter your email password (or click Log in with Google / Microsoft / Yahoo above).",
        });
        return;
      }
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/mail-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: form.id,
          label: form.label.trim() || `${activePreset.shortName} (${form.email.split("@")[0]})`,
          provider: form.provider,
          authType: form.authType,
          displayName: inferredDisplay,
          email: form.email.trim(),
          replyTo: form.replyTo.trim(),
          smtpHost: form.smtpHost.trim(),
          smtpPort: form.smtpPort,
          smtpSecure: form.smtpSecure,
          smtpUser: form.smtpUser.trim() || form.email.trim(),
          smtpPass: form.smtpPass,
          resendApiKey: form.resendApiKey,
          sigFullName: form.sigFullName || inferredDisplay,
          sigTitle: form.sigTitle,
          sigCompany: form.sigCompany || agencyName,
          sigPhone: form.sigPhone,
          sigWebsite: form.sigWebsite,
          sigLinkedin: form.sigLinkedin,
          sigCustomNote: form.sigCustomNote,
          sigIncludeHtml: form.sigIncludeHtml,
          isDefault: form.isDefault,
          dailyLimit: form.dailyLimit,
          rotationEnabled: form.rotationEnabled,
        }),
      });
      const data = (await readApiJson(res)) as {
        account?: ClientMailAccount;
        accounts?: ClientMailAccount[];
        integrations?: IntegrationStatusSummary;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Could not attach mailbox");
      if (data.accounts) setAccounts(data.accounts);
      if (data.integrations) setIntegrations(data.integrations);

      if (data.account) {
        loadAccountIntoForm(data.account, activeTab);
        // Immediately run live verification after attaching a new SMTP/Resend mailbox
        if (!isEditingOAuth && activeTab === "connect") {
          setIsVerifying(true);
          try {
            const verifyRes = await fetch("/api/mail-accounts/test", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ mode: "verify", accountId: data.account.id }),
            });
            const verifyData = (await readApiJson(verifyRes)) as { message?: string; error?: string };
            await loadAccounts();
            if (verifyRes.ok) {
              setBanner({
                type: "success",
                text: verifyData.message || `Verified & attached ${data.account.email}!`,
              });
            } else {
              setBanner({
                type: "error",
                text: verifyData.error || "Saved mailbox, but login verification failed.",
              });
            }
          } finally {
            setIsVerifying(false);
          }
          return;
        }
      }

      setBanner({
        type: "success",
        text: `Saved signature & mailbox settings for ${form.email}!`,
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save mailbox",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const runLiveTest = async (mode: "verify" | "send_test", overrideAccountId?: string) => {
    if (mode === "verify") setIsVerifying(true);
    else setIsSendingTest(true);
    setBanner(null);

    try {
      const payload = overrideAccountId
        ? { mode, accountId: overrideAccountId }
        : {
            mode,
            accountId: form.id,
            testTo: mode === "send_test" ? testRecipient.trim() || form.email.trim() : undefined,
            provider: form.provider,
            displayName: form.displayName || form.sigFullName || agencyName,
            email: form.email,
            replyTo: form.replyTo,
            smtpHost: form.smtpHost,
            smtpPort: form.smtpPort,
            smtpSecure: form.smtpSecure,
            smtpUser: form.smtpUser || form.email,
            smtpPass: form.smtpPass,
            resendApiKey: form.resendApiKey,
            sigFullName: form.sigFullName,
            sigTitle: form.sigTitle,
            sigCompany: form.sigCompany,
            sigPhone: form.sigPhone,
            sigWebsite: form.sigWebsite,
            sigLinkedin: form.sigLinkedin,
            sigCustomNote: form.sigCustomNote,
            sigIncludeHtml: form.sigIncludeHtml,
          };

      const res = await fetch("/api/mail-accounts/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await readApiJson(res)) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Verification failed");
      await loadAccounts();
      setBanner({
        type: "success",
        text: data.message || "Mailbox verified successfully!",
      });
    } catch (err) {
      await loadAccounts();
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Connection test failed",
      });
    } finally {
      setIsVerifying(false);
      setIsSendingTest(false);
    }
  };

  const handleSetDefault = async (id: string) => {
    setBanner(null);
    try {
      const res = await fetch(`/api/mail-accounts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ setDefault: true }),
      });
      const data = (await readApiJson(res)) as {
        accounts?: ClientMailAccount[];
        integrations?: IntegrationStatusSummary;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Could not switch default mailbox");
      if (data.accounts) setAccounts(data.accounts);
      if (data.integrations) setIntegrations(data.integrations);
      setBanner({ type: "success", text: "Switched active outreach mailbox." });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to switch mailbox",
      });
    }
  };

  const handleToggleWarmup = async (id: string, nextEnabled: boolean) => {
    setBanner(null);
    try {
      const res = await fetch(`/api/mail-accounts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ warmupEnabled: nextEnabled }),
      });
      const data = (await readApiJson(res)) as {
        accounts?: ClientMailAccount[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Could not toggle auto warmup");
      if (data.accounts) setAccounts(data.accounts);
      setBanner({
        type: "success",
        text: nextEnabled
          ? "4-Week Auto Warmup Ramp-Up enabled (Week 1: 8/day → Week 2: 18/day → Week 3: 28/day → Full)."
          : "Auto Warmup Ramp-Up disabled — using full daily limit.",
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to toggle warmup",
      });
    }
  };

  const handleResumeCircuitBreaker = async (id: string) => {
    setBanner(null);
    try {
      const res = await fetch(`/api/mail-accounts/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeCircuitBreaker: true }),
      });
      const data = (await readApiJson(res)) as {
        accounts?: ClientMailAccount[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Could not resume mailbox");
      if (data.accounts) setAccounts(data.accounts);
      setBanner({
        type: "success",
        text: "Bounce Circuit-Breaker cleared — mailbox resumed for sending.",
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to resume mailbox",
      });
    }
  };

  const handleDelete = async (id: string) => {
    const acc = accounts.find((a) => a.id === id);
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Remove mailbox "${acc?.email || id}"? This permanently deletes its saved SMTP/OAuth connection.`
      )
    ) {
      return;
    }
    setBanner(null);
    try {
      const res = await fetch(`/api/mail-accounts/${id}`, { method: "DELETE" });
      const data = (await readApiJson(res)) as {
        accounts?: ClientMailAccount[];
        integrations?: IntegrationStatusSummary;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Delete failed");
      if (data.accounts) setAccounts(data.accounts);
      if (data.integrations) setIntegrations(data.integrations);
      if (form.id === id) setForm(makeBlankForm("hostinger"));
      setBanner({ type: "success", text: "Mailbox removed." });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Could not delete mailbox",
      });
    }
  };

  const modalConfig = setupModalProvider
    ? oauthConfigs.find((c) => c.provider === setupModalProvider) ?? null
    : null;

  const plainSignaturePreview = buildPlainTextSignature({
    fullName: form.sigFullName,
    title: form.sigTitle,
    company: form.sigCompany,
    phone: form.sigPhone,
    website: form.sigWebsite,
    linkedin: form.sigLinkedin,
    customNote: form.sigCustomNote,
    includeHtml: form.sigIncludeHtml,
  });

  useEffect(() => {
    if (activeTab === "signature" && !form.id && accounts.length > 0) {
      const target = accounts.find((a) => a.isDefault) ?? accounts[0];
      loadAccountIntoForm(target, "signature");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, accounts]);

  const openSignatureTab = () => {
    if (!form.id && accounts.length > 0) {
      const target = accounts.find((a) => a.isDefault) ?? accounts[0];
      loadAccountIntoForm(target, "signature");
      return;
    }
    setActiveTab("signature");
  };

  const startAddNewMailbox = () => {
    setForm({
      ...makeBlankForm("hostinger"),
      isDefault: accounts.length === 0,
    });
    setActiveTab("connect");
    setBanner(null);
  };

  return (
    <div className="obsidian-grid min-h-screen bg-[#0B0B0F]">
      <Navbar integrations={integrations} agencyName={agencyName} />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        {/* Status Banner */}
        {banner && (
          <div
            className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-xs font-medium leading-relaxed ${
              banner.type === "success"
                ? "border-[#10B981]/40 bg-[#10B981]/10 text-emerald-100"
                : "border-red-500/40 bg-red-500/10 text-red-100"
            }`}
          >
            {banner.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        {/* CLEAN RESEND-STYLE CENTERED CONNECT CARD */}
        <section className="relative overflow-hidden rounded-3xl border border-white/[0.09] bg-[#14141B] p-6 shadow-card-subtle sm:p-8">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent" />

          {/* Clean Mode Tabs */}
          <div className="mb-6 flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/[0.09] bg-[#0B0B0F] text-[#F97316]">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-white">
                  Connect Your Mailbox
                </h1>
                <p className="text-xs text-zinc-400">
                  Choose a provider to sign in &amp; attach, then customize your email signature.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {accounts.length > 0 && form.id && (
                <button
                  type="button"
                  onClick={startAddNewMailbox}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25"
                >
                  <span>+ Add New Mailbox</span>
                </button>
              )}
              <div className="flex rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-1">
                <button
                  type="button"
                  onClick={() => setActiveTab("connect")}
                  className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    activeTab === "connect"
                      ? "bg-white/[0.1] text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>{form.id ? "Edit Mailbox" : "Attach Account"}</span>
                </button>
                <button
                  type="button"
                  onClick={openSignatureTab}
                  className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    activeTab === "signature"
                      ? "bg-white/[0.1] text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <PenTool className="h-3.5 w-3.5" />
                  <span>Signature &amp; Test</span>
                </button>
              </div>
            </div>
          </div>

          {activeTab === "connect" ? (
            <div className="mx-auto max-w-2xl space-y-6">
              {/* 1-CLICK SIGN IN BUTTONS (Resend / Linear Style) */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {(
                    [
                      { key: "google" as const, label: "Connect with Google", icon: <GoogleIcon /> },
                      {
                        key: "microsoft" as const,
                        label: "Connect with Outlook",
                        icon: <MicrosoftIcon />,
                      },
                      { key: "yahoo" as const, label: "Connect with Yahoo", icon: <YahooIcon /> },
                    ] as const
                  ).map((item) => {
                    const cfg = oauthConfigs.find((c) => c.provider === item.key);
                    const isReady = Boolean(cfg?.configured);
                    return (
                      <div key={item.key} className="group relative">
                        <button
                          type="button"
                          onClick={() => handleOAuthSignInClick(item.key)}
                          className="flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-white/[0.12] bg-gradient-to-b from-white/[0.06] to-white/[0.02] px-4 text-xs font-semibold text-white shadow-sm transition hover:border-white/25 hover:from-white/[0.11] hover:to-white/[0.05]"
                        >
                          {item.icon}
                          <span>{item.label}</span>
                        </button>
                        <div className="mt-1.5 flex items-center justify-between px-1 text-[10px]">
                          <span className={isReady ? "text-[#34D399]" : "text-zinc-500"}>
                            {isReady ? "● 1-Click Sign-In Ready" : "1-Time App ID Setup"}
                          </span>
                          <button
                            type="button"
                            onClick={() => openOAuthModal(item.key)}
                            className="inline-flex items-center gap-0.5 text-zinc-500 hover:text-zinc-200"
                          >
                            <KeyRound className="h-2.5 w-2.5" />
                            <span>{isReady ? "Keys" : "Setup"}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Clean "or" Divider */}
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-white/[0.08]" />
                <span className="mx-4 shrink-0 text-xs font-medium text-zinc-500">
                  or connect with Email &amp; Password (Hostinger, Resend, cPanel, Zoho)
                </span>
                <div className="flex-grow border-t border-white/[0.08]" />
              </div>

              {/* Minimal Quick Connect Form */}
              <form onSubmit={handleSave} noValidate className="space-y-4">
                {/* Clean Provider Pills */}
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {MAIL_PROVIDER_PRESETS.map((preset) => {
                    const selected = form.provider === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => selectProvider(preset.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? "border-[#F97316] bg-[#F97316]/15 text-[#FB923C]"
                            : "border-white/[0.07] bg-[#0B0B0F] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                        }`}
                      >
                        {preset.shortName}
                      </button>
                    );
                  })}
                </div>

                {/* Quick Hostinger Titan Switch when Hostinger is selected */}
                {form.provider === "hostinger" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#0B0B0F] px-3.5 py-2.5 text-xs">
                    <span className="text-zinc-400">Hostinger Server Type:</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            smtpHost: "smtp.hostinger.com",
                            smtpPort: 465,
                            smtpSecure: true,
                          }))
                        }
                        className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                          form.smtpHost === "smtp.hostinger.com"
                            ? "bg-[#F97316] text-white"
                            : "bg-white/[0.05] text-zinc-400 hover:text-white"
                        }`}
                      >
                        Hostinger Mail (smtp.hostinger.com)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            smtpHost: "smtp.titan.email",
                            smtpPort: 465,
                            smtpSecure: true,
                          }))
                        }
                        className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                          form.smtpHost === "smtp.titan.email"
                            ? "bg-[#F97316] text-white"
                            : "bg-white/[0.05] text-zinc-400 hover:text-white"
                        }`}
                      >
                        Hostinger Titan (smtp.titan.email)
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => handleEmailChange(e.target.value)}
                      placeholder={activePreset.emailPlaceholder}
                      className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B0B0F] px-3.5 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                      {isResend ? "Resend API Key" : activePreset.passwordLabel}
                    </label>
                    <div className="relative">
                      <input
                        type={showSecret ? "text" : "password"}
                        value={isResend ? form.resendApiKey : form.smtpPass}
                        onChange={(e) =>
                          isResend
                            ? setForm((f) => ({ ...f, resendApiKey: e.target.value }))
                            : setForm((f) => ({ ...f, smtpPass: e.target.value }))
                        }
                        placeholder={
                          form.editingHasSecret
                            ? "Saved — leave blank to keep current"
                            : activePreset.passwordPlaceholder
                        }
                        autoComplete="new-password"
                        className="h-11 w-full rounded-xl border border-white/[0.1] bg-[#0B0B0F] pl-3.5 pr-10 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSecret((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-200"
                      >
                        {showSecret ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Collapsible Advanced SMTP Settings */}
                {!isResend && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowAdvancedSmtp((v) => !v)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-zinc-200"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>
                        Server Settings ({form.smtpHost || "custom"}:{form.smtpPort}{" "}
                        {form.smtpSecure ? "SSL" : "TLS"})
                      </span>
                      {showAdvancedSmtp ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>

                    {showAdvancedSmtp && (
                      <div className="mt-3 grid gap-3 rounded-xl border border-white/[0.07] bg-[#0B0B0F] p-3.5 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
                            Sender Display Name
                          </label>
                          <input
                            type="text"
                            value={form.displayName}
                            onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
                            placeholder={agencyName}
                            className="h-9 w-full rounded-lg border border-white/[0.09] bg-[#14141B] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
                            SMTP Host
                          </label>
                          <input
                            type="text"
                            value={form.smtpHost}
                            onChange={(e) => setForm((f) => ({ ...f, smtpHost: e.target.value }))}
                            placeholder="smtp.hostinger.com"
                            className="h-9 w-full rounded-lg border border-white/[0.09] bg-[#14141B] px-3 font-mono text-xs text-white focus:border-[#F97316] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
                            SMTP Username
                          </label>
                          <input
                            type="text"
                            value={form.smtpUser}
                            onChange={(e) => setForm((f) => ({ ...f, smtpUser: e.target.value }))}
                            placeholder={form.email || "you@domain.com"}
                            className="h-9 w-full rounded-lg border border-white/[0.09] bg-[#14141B] px-3 font-mono text-xs text-white focus:border-[#F97316] focus:outline-none"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
                              Port
                            </label>
                            <input
                              type="number"
                              value={form.smtpPort}
                              onChange={(e) => {
                                const p = Number(e.target.value) || 465;
                                setForm((f) => ({
                                  ...f,
                                  smtpPort: p,
                                  smtpSecure: p === 465 ? true : p === 587 ? false : f.smtpSecure,
                                }));
                              }}
                              className="h-9 w-full rounded-lg border border-white/[0.09] bg-[#14141B] px-2.5 font-mono text-xs text-white focus:border-[#F97316] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
                              SSL/TLS
                            </label>
                            <select
                              value={form.smtpSecure ? "ssl" : "starttls"}
                              onChange={(e) =>
                                setForm((f) => ({ ...f, smtpSecure: e.target.value === "ssl" }))
                              }
                              className="h-9 w-full rounded-lg border border-white/[0.09] bg-[#14141B] px-2 text-xs text-white focus:border-[#F97316] focus:outline-none"
                            >
                              <option value="ssl">SSL (465)</option>
                              <option value="starttls">TLS (587)</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid gap-3.5 rounded-xl border border-white/[0.07] bg-[#0B0B0F] p-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                      Daily Safe Send Limit (Warm-Up Cap)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={form.dailyLimit}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          dailyLimit: Math.max(1, Math.min(500, Number(e.target.value) || 40)),
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-white/[0.09] bg-[#14141B] px-3 font-mono text-xs text-white focus:border-[#F97316] focus:outline-none"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center gap-2.5 self-end rounded-lg border border-white/[0.06] bg-[#14141B] px-3 py-2 text-xs text-zinc-300">
                    <input
                      type="checkbox"
                      checked={form.rotationEnabled}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, rotationEnabled: e.target.checked }))
                      }
                      className="h-4 w-4 rounded accent-[#F97316]"
                    />
                    <span>Include in Multi-Mailbox Rotation</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-white/[0.06] bg-[#14141B] px-3 py-2 text-xs text-zinc-300 sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={form.isDefault}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, isDefault: e.target.checked }))
                      }
                      className="h-4 w-4 rounded accent-[#10B981]"
                    />
                    <span>Set as Active Default Sender (uncheck to keep current primary sender unchanged)</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  {form.id && (
                    <button
                      type="button"
                      onClick={startAddNewMailbox}
                      className="h-11 rounded-xl border border-white/10 bg-[#0B0B0F] px-4 text-xs font-semibold text-zinc-300 transition hover:border-white/25 hover:text-white"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={isSaving || isVerifying}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#F97316] px-5 text-xs font-bold uppercase tracking-wider text-white shadow-amber-glow transition hover:bg-orange-500 disabled:opacity-50"
                  >
                    {isSaving || isVerifying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{isVerifying ? "Verifying Login..." : "Connecting..."}</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        <span>
                          {form.id ? "Update & Verify Mailbox" : "Attach & Verify Mailbox"}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            /* SIGNATURE & TEST EMAIL TAB */
            <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-3.5 lg:col-span-6">
                {accounts.length > 0 && (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                      Mailbox for This Signature
                    </label>
                    <select
                      value={form.id ?? ""}
                      onChange={(e) => {
                        const chosen = accounts.find((a) => a.id === e.target.value);
                        if (chosen) loadAccountIntoForm(chosen, "signature");
                      }}
                      className="h-9 w-full rounded-xl border border-white/[0.1] bg-[#0B0B0F] px-3 font-mono text-xs text-white focus:border-[#F97316] focus:outline-none"
                    >
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.email} ({acc.provider.toUpperCase()}
                          {acc.isDefault ? " · Active" : ""})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={form.sigFullName}
                      onChange={(e) => setForm((f) => ({ ...f, sigFullName: e.target.value }))}
                      placeholder="Ali Khan"
                      className="h-9 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                      Role / Title
                    </label>
                    <input
                      type="text"
                      value={form.sigTitle}
                      onChange={(e) => setForm((f) => ({ ...f, sigTitle: e.target.value }))}
                      placeholder="Founder & Web Strategist"
                      className="h-9 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                      Company / Agency
                    </label>
                    <input
                      type="text"
                      value={form.sigCompany}
                      onChange={(e) => setForm((f) => ({ ...f, sigCompany: e.target.value }))}
                      placeholder={agencyName}
                      className="h-9 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                      Phone / WhatsApp
                    </label>
                    <input
                      type="text"
                      value={form.sigPhone}
                      onChange={(e) => setForm((f) => ({ ...f, sigPhone: e.target.value }))}
                      placeholder="+92 300 1234567"
                      className="h-9 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                      Website / Portfolio URL
                    </label>
                    <input
                      type="text"
                      value={form.sigWebsite}
                      onChange={(e) => setForm((f) => ({ ...f, sigWebsite: e.target.value }))}
                      placeholder="https://smartsoftlabs.org"
                      className="h-9 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3 font-mono text-xs text-white focus:border-[#F97316] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                      LinkedIn Profile URL
                    </label>
                    <input
                      type="text"
                      value={form.sigLinkedin}
                      onChange={(e) => setForm((f) => ({ ...f, sigLinkedin: e.target.value }))}
                      placeholder="https://linkedin.com/in/yourprofile"
                      className="h-9 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3 font-mono text-xs text-white focus:border-[#0A66C2] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                      Custom Tagline / P.S. Note
                    </label>
                    <textarea
                      rows={2}
                      value={form.sigCustomNote}
                      onChange={(e) => setForm((f) => ({ ...f, sigCustomNote: e.target.value }))}
                      placeholder="Helping local businesses turn search traffic into booked calls."
                      className="w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] p-2.5 text-xs text-white focus:border-[#F97316] focus:outline-none"
                    />
                  </div>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={form.sigIncludeHtml}
                    onChange={(e) => setForm((f) => ({ ...f, sigIncludeHtml: e.target.checked }))}
                    className="h-3.5 w-3.5 rounded accent-[#F97316]"
                  />
                  <span>Include styled HTML signature card on warm replies &amp; HTML mode</span>
                </label>
                <p className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-[11px] leading-relaxed text-emerald-200/90">
                  <strong>Primary-Inbox Note:</strong> While Pure Plain-Text Mode is ON in{" "}
                  <code className="font-mono">/settings</code>, cold outreach uses a clean 2-line
                  plain-text signature (Name + Title, Company) with zero links/HTML so emails land in
                  Primary Inbox. Your full HTML card is automatically used on warm manual replies!
                </p>

                <button
                  type="submit"
                  disabled={isSaving || !form.email}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#F97316] px-5 py-2.5 text-xs font-bold text-white shadow-amber-glow hover:bg-orange-500 disabled:opacity-50"
                >
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  <span>Save Email Signature</span>
                </button>
              </div>

              {/* Right Preview + Live Test Email */}
              <div className="space-y-4 lg:col-span-6">
                <div className="rounded-xl border border-white/[0.1] bg-white p-4 text-slate-800">
                  <p className="mb-2 border-b border-slate-200 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Live Inbox Signature Preview ({form.email || "Select or attach a mailbox"})
                  </p>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Hi there, I built a custom website preview for your business — would love to
                    walk you through it in 15 minutes.
                  </p>
                  {form.sigIncludeHtml ? (
                    <div className="mt-4 flex gap-3.5">
                      <div className="w-[3px] shrink-0 rounded-full bg-[#F97316]" />
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {form.sigFullName || form.displayName || "Your Full Name"}
                        </p>
                        {(form.sigTitle || form.sigCompany) && (
                          <p className="text-xs text-slate-600">
                            {[form.sigTitle, form.sigCompany].filter(Boolean).join(" · ")}
                          </p>
                        )}
                        {(form.sigPhone || form.sigWebsite || form.sigLinkedin) && (
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold">
                            {form.sigPhone && (
                              <span className="text-[#EA580C]">{form.sigPhone}</span>
                            )}
                            {form.sigPhone && (form.sigWebsite || form.sigLinkedin) && (
                              <span className="text-slate-300">·</span>
                            )}
                            {form.sigWebsite && (
                              <span className="text-[#EA580C]">
                                {form.sigWebsite.replace(/^https?:\/\//i, "").replace(/\/$/, "")}
                              </span>
                            )}
                            {form.sigWebsite && form.sigLinkedin && (
                              <span className="text-slate-300">·</span>
                            )}
                            {form.sigLinkedin && (
                              <span className="text-[#0A66C2]">LinkedIn</span>
                            )}
                          </p>
                        )}
                        {form.sigCustomNote && (
                          <p className="mt-1 text-[11px] italic text-slate-500">
                            {form.sigCustomNote}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <pre className="mt-3 whitespace-pre-wrap border-t border-slate-200 pt-2.5 font-sans text-xs text-slate-600">
                      {plainSignaturePreview || "--\nYour Name"}
                    </pre>
                  )}
                </div>

                <div className="rounded-xl border border-[#10B981]/25 bg-[#0B0B0F] p-4">
                  <p className="text-xs font-bold text-[#34D399]">Send Real Test Email</p>
                  <div className="mt-2.5 flex gap-2">
                    <input
                      type="email"
                      value={testRecipient}
                      onChange={(e) => setTestRecipient(e.target.value)}
                      placeholder={form.email || "you@gmail.com"}
                      className="h-9 flex-1 rounded-lg border border-white/[0.09] bg-[#14141B] px-3 font-mono text-xs text-white focus:border-[#10B981] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isSendingTest || !form.email}
                      onClick={() => runLiveTest("send_test")}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B981] px-3.5 text-xs font-bold text-[#0B0B0F] hover:bg-emerald-400 disabled:opacity-50"
                    >
                      {isSendingTest ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      <span>Send Test</span>
                    </button>
                  </div>
                </div>
              </div>
            </form>
          )}
        </section>

        {/* CONNECTED MAILBOXES SECTION */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#14141B] p-5 shadow-card-subtle">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-[0.15em] text-zinc-400">
              Attached Mailboxes ({accounts.length})
            </h2>
            <span className="text-[11px] text-zinc-500">
              Active mailbox sends all outreach, follow-ups &amp; AI replies
            </span>
          </div>

          {isLoading ? (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="skeleton-shimmer h-24 rounded-xl" />
            </div>
          ) : accounts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/[0.08] bg-[#0B0B0F] py-6 text-center text-xs text-zinc-500">
              No mailbox attached yet. Click Google, Outlook, Yahoo, or connect via Email &amp;
              Password above.
            </p>
          ) : (
            <div className="grid gap-3.5 md:grid-cols-2">
              {accounts.map((acc) => {
                const preset = getMailProviderPreset(acc.provider);
                return (
                  <div
                    key={acc.id}
                    className={`flex flex-col justify-between rounded-xl border p-4 ${
                      acc.isDefault
                        ? "border-[#10B981]/45 bg-[#10B981]/[0.05]"
                        : "border-white/[0.08] bg-[#0B0B0F]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${preset.badgeColor}`}
                          >
                            {preset.shortName}
                          </span>
                          <span className="rounded bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-400">
                            {acc.authType === "oauth2" ? "OAuth" : acc.authType}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {acc.isVerified && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#10B981]/15 px-2 py-0.5 text-[10px] font-semibold text-[#34D399]">
                              <ShieldCheck className="h-3 w-3" />
                              Verified
                            </span>
                          )}
                          {acc.isDefault && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#F97316]/15 px-2 py-0.5 text-[10px] font-semibold text-[#FB923C]">
                              <Star className="h-2.5 w-2.5 fill-[#F97316]" />
                              Active
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="mt-2 text-sm font-bold text-white">{acc.email}</p>
                      <p className="text-[11px] text-zinc-500">
                        {acc.authType === "oauth2"
                          ? "Authenticated via OAuth 2.0 Sign-In"
                          : acc.provider === "resend"
                            ? "Resend API"
                            : `${acc.smtpHost}:${acc.smtpPort} (${acc.smtpSecure ? "SSL" : "TLS"})`}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                        <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-zinc-300">
                          {acc.sentToday ?? 0}/{acc.dailyLimit ?? 40} sent today
                        </span>
                        {acc.rotationEnabled !== false && (
                          <span className="rounded-md border border-sky-400/25 bg-sky-500/10 px-2 py-0.5 text-sky-300">
                            Rotation ON
                          </span>
                        )}
                        {acc.warmupEnabled && (
                          <span className="rounded-md border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-amber-300">
                            4-Wk Warmup ON
                          </span>
                        )}
                        {(acc.totalSentAllTime ?? 0) > 0 && (
                          <span
                            className={`rounded-md border px-2 py-0.5 ${
                              (acc.totalBounced ?? 0) / Math.max(1, acc.totalSentAllTime ?? 1) > 0.03
                                ? "border-red-500/40 bg-red-500/15 text-red-300"
                                : "border-white/10 bg-white/[0.03] text-zinc-400"
                            }`}
                          >
                            {acc.totalBounced ?? 0}/{acc.totalSentAllTime ?? 0} bounced
                          </span>
                        )}
                      </div>
                      {acc.autoPausedReason && (
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/40 bg-red-500/12 px-2.5 py-2 text-[11px] text-red-200">
                          <span>
                            <strong className="font-bold text-red-300">Auto-Paused:</strong>{" "}
                            {acc.autoPausedReason}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleResumeCircuitBreaker(acc.id)}
                            className="rounded-md bg-red-500 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-red-400"
                          >
                            Resume Mailbox
                          </button>
                        </div>
                      )}
                      {acc.lastError && !acc.isVerified && (
                        <p className="mt-1.5 text-[11px] leading-snug text-red-400">
                          {acc.lastError}
                        </p>
                      )}
                    </div>

                    <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-3">
                      {!acc.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(acc.id)}
                          className="rounded-lg bg-[#10B981]/15 px-2.5 py-1 text-[11px] font-semibold text-[#34D399] hover:bg-[#10B981]/25"
                        >
                          Set Active
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleToggleWarmup(acc.id, !acc.warmupEnabled)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                          acc.warmupEnabled
                            ? "border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                            : "border-white/10 bg-white/[0.04] text-zinc-300 hover:bg-white/[0.08]"
                        }`}
                        title="Week 1: 8/day → Week 2: 18/day → Week 3: 28/day → Full limit"
                      >
                        <span>{acc.warmupEnabled ? "Warmup: ON" : "Auto Warmup"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => loadAccountIntoForm(acc, "signature")}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-white/[0.08]"
                      >
                        <PenTool className="h-3 w-3" />
                        <span>Signature</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => loadAccountIntoForm(acc, "connect")}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-white/[0.08]"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>{acc.authType === "oauth2" ? "Limits" : "Edit"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void runDnsDeliverabilityCheck(acc.email)}
                        disabled={checkingDnsEmail === acc.email}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-60"
                      >
                        {checkingDnsEmail === acc.email ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <ShieldCheck className="h-3 w-3" />
                        )}
                        <span>Check DNS</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => runLiveTest("verify", acc.id)}
                        disabled={isVerifying}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-white/[0.08]"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Verify</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(acc.id)}
                        aria-label="Delete mailbox"
                        className="ml-auto rounded-lg p-1 text-zinc-500 hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* LIVE SPF / DKIM / DMARC DOMAIN DELIVERABILITY REPORT */}
          {dnsReport && (
            <div className="mt-5 rounded-2xl border border-white/[0.1] bg-[#0B0B0F] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                    Primary-Inbox DNS Health · {dnsReport.domain}
                  </span>
                  <p className="mt-0.5 text-xs text-zinc-300">{dnsReport.summary}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-xl border px-3 py-1 font-mono text-sm font-extrabold ${
                      dnsReport.score >= 90
                        ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                        : dnsReport.score >= 70
                          ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                          : "border-red-500/40 bg-red-500/15 text-red-300"
                    }`}
                  >
                    {dnsReport.score}/100
                  </span>
                  <button
                    type="button"
                    onClick={() => setDnsReport(null)}
                    className="rounded-lg border border-white/10 px-2 py-1 text-[11px] text-zinc-400 hover:text-white"
                  >
                    Dismiss
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {dnsReport.checks.map((chk) => (
                  <div
                    key={chk.key}
                    className={`rounded-xl border p-3 text-xs ${
                      chk.status === "pass"
                        ? "border-emerald-500/25 bg-emerald-500/[0.05]"
                        : chk.status === "warn"
                          ? "border-amber-500/30 bg-amber-500/[0.06]"
                          : "border-red-500/35 bg-red-500/[0.06]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">{chk.label}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                          chk.status === "pass"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : chk.status === "warn"
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-red-500/20 text-red-300"
                        }`}
                      >
                        {chk.status}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-zinc-300">{chk.detail}</p>
                    {chk.record && (
                      <p className="mt-1.5 break-all rounded-lg bg-black/40 px-2 py-1 font-mono text-[10px] text-zinc-400">
                        {chk.record}
                      </p>
                    )}
                    {chk.fixValue && (
                      <div className="mt-2 rounded-lg border border-white/10 bg-[#14141B] p-2">
                        <div className="flex items-center justify-between text-[10px] font-semibold text-amber-300">
                          <span>
                            Add {chk.fixType} Record (Host: <code>{chk.fixHost}</code>)
                          </span>
                          <button
                            type="button"
                            onClick={() => void navigator.clipboard.writeText(chk.fixValue || "")}
                            className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-white hover:bg-white/20"
                          >
                            Copy Value
                          </button>
                        </div>
                        <p className="mt-1 break-all font-mono text-[10px] text-zinc-200">
                          {chk.fixValue}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>

      {/* 1-TIME OAUTH APP CREDENTIALS MODAL */}
      {setupModalProvider && modalConfig && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-white/[0.1] bg-[#14141B] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#FB923C]">
                  1-Time OAuth Setup (Like Resend / SaaS Login)
                </span>
                <h3 className="mt-0.5 text-lg font-bold text-white">
                  Enable 1-Click Popup for {modalConfig.displayName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSetupModalProvider(null)}
                className="rounded-lg border border-white/10 bg-[#0B0B0F] p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-white/[0.07] bg-[#0B0B0F] p-3.5 text-xs">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-bold text-zinc-200">3-Step One-Time Setup</span>
                <a
                  href={modalConfig.consoleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#FB923C] hover:underline"
                >
                  <span>Open Console</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <ol className="list-decimal space-y-1 pl-4 text-[11px] leading-relaxed text-zinc-400">
                {modalConfig.setupSteps.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ol>

              <div className="mt-3 border-t border-white/[0.06] pt-2.5">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  Authorized Redirect URI (Paste in Provider Console)
                </p>
                <div className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-[#14141B] px-2.5 py-1.5 font-mono text-[11px] text-[#34D399]">
                  <span className="truncate">{modalConfig.redirectUri}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(modalConfig.redirectUri);
                      setCopiedRedirect(true);
                      setTimeout(() => setCopiedRedirect(false), 1600);
                    }}
                    className="shrink-0 text-zinc-400 hover:text-white"
                  >
                    {copiedRedirect ? (
                      <Check className="h-3.5 w-3.5 text-[#10B981]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {oauthModalError && (
              <div className="mt-3 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                {oauthModalError}
              </div>
            )}

            <form
              onSubmit={(e) => handleSaveOAuthAndSignIn(e, true)}
              className="mt-4 space-y-3"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-200">
                  OAuth Client ID
                </label>
                <input
                  type="text"
                  required
                  value={oauthClientId}
                  onChange={(e) => setOauthClientId(e.target.value)}
                  placeholder="Paste Client ID..."
                  className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-200">
                  OAuth Client Secret
                  {modalConfig.hasClientSecret && (
                    <span className="ml-2 font-normal text-emerald-400">
                      (Saved — leave blank to keep existing)
                    </span>
                  )}
                </label>
                <input
                  type="password"
                  required={!modalConfig.hasClientSecret}
                  value={oauthClientSecret}
                  onChange={(e) => setOauthClientSecret(e.target.value)}
                  placeholder="Paste Client Secret..."
                  className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={(e) => handleSaveOAuthAndSignIn(e, false)}
                  disabled={savingOAuth}
                  className="rounded-xl border border-white/10 bg-[#0B0B0F] px-4 py-2 text-xs font-semibold text-zinc-200 hover:text-white"
                >
                  Save Only
                </button>
                <button
                  type="submit"
                  disabled={savingOAuth}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-bold text-white shadow-amber-glow hover:bg-orange-500 disabled:opacity-50"
                >
                  {savingOAuth ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                  <span>Save &amp; Continue to Sign In</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
