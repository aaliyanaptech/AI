export type MailProviderId =
  | "gmail"
  | "yahoo"
  | "hostinger"
  | "outlook"
  | "zoho"
  | "icloud"
  | "resend"
  | "custom_smtp";

export interface MailProviderPreset {
  id: MailProviderId;
  name: string;
  shortName: string;
  transport: "smtp" | "resend";
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  emailPlaceholder: string;
  passwordLabel: string;
  passwordPlaceholder: string;
  badgeColor: string;
  setupSteps: string[];
  helpUrl?: string;
}

export const MAIL_PROVIDER_PRESETS: MailProviderPreset[] = [
  {
    id: "gmail",
    name: "Google / Gmail",
    shortName: "Gmail",
    transport: "smtp",
    smtpHost: "smtp.gmail.com",
    smtpPort: 465,
    smtpSecure: true,
    emailPlaceholder: "yourname@gmail.com",
    passwordLabel: "Google 16-Char App Password",
    passwordPlaceholder: "xxxx xxxx xxxx xxxx",
    badgeColor: "text-red-300 border-red-500/30 bg-red-500/10",
    setupSteps: [
      "Enable 2-Step Verification on your Google Account (myaccount.google.com/security).",
      "Open App Passwords (myaccount.google.com/apppasswords) and generate a password for 'Mail'.",
      "Use your full Gmail address as Username and paste the 16-character App Password (not your login password).",
    ],
    helpUrl: "https://myaccount.google.com/apppasswords",
  },
  {
    id: "hostinger",
    name: "Hostinger Email",
    shortName: "Hostinger",
    transport: "smtp",
    smtpHost: "smtp.hostinger.com",
    smtpPort: 465,
    smtpSecure: true,
    emailPlaceholder: "sales@yourdomain.com",
    passwordLabel: "Hostinger Mailbox Password",
    passwordPlaceholder: "Your Hostinger email password",
    badgeColor: "text-violet-300 border-violet-500/30 bg-violet-500/10",
    setupSteps: [
      "In Hostinger hPanel, open Emails -> Manage -> Email Accounts and confirm the exact mailbox password (do NOT use your Hostinger hPanel login password).",
      "Check Configuration Settings in hPanel: use smtp.hostinger.com (Hostinger Mail) OR smtp.titan.email (if your plan uses Titan Business Email), both on Port 465 SSL.",
      "Ensure Third-Party / SMTP access is enabled in Webmail settings, and use your full email address as SMTP Username.",
    ],
  },
  {
    id: "yahoo",
    name: "Yahoo Mail",
    shortName: "Yahoo",
    transport: "smtp",
    smtpHost: "smtp.mail.yahoo.com",
    smtpPort: 465,
    smtpSecure: true,
    emailPlaceholder: "yourname@yahoo.com",
    passwordLabel: "Yahoo App Password",
    passwordPlaceholder: "16-char Yahoo app password",
    badgeColor: "text-purple-300 border-purple-500/30 bg-purple-500/10",
    setupSteps: [
      "Open Yahoo Account Security -> Turn on 2-Step Verification.",
      "Click 'Generate app password', select 'Other App', and copy the generated password.",
      "Use your full @yahoo.com email as Username with smtp.mail.yahoo.com (Port 465 SSL).",
    ],
    helpUrl: "https://login.yahoo.com/account/security",
  },
  {
    id: "outlook",
    name: "Outlook / Office 365",
    shortName: "Outlook",
    transport: "smtp",
    smtpHost: "smtp.office365.com",
    smtpPort: 587,
    smtpSecure: false,
    emailPlaceholder: "you@outlook.com",
    passwordLabel: "Password / App Password",
    passwordPlaceholder: "Microsoft account or app password",
    badgeColor: "text-sky-300 border-sky-500/30 bg-sky-500/10",
    setupSteps: [
      "Use smtp.office365.com on Port 587 with STARTTLS encryption (SSL unchecked).",
      "For Microsoft 365 business accounts, ensure 'Authenticated SMTP' is enabled in Admin Center.",
      "If 2FA is active, generate an App Password from Microsoft Account Security.",
    ],
  },
  {
    id: "zoho",
    name: "Zoho Mail",
    shortName: "Zoho",
    transport: "smtp",
    smtpHost: "smtp.zoho.com",
    smtpPort: 465,
    smtpSecure: true,
    emailPlaceholder: "hello@yourdomain.com",
    passwordLabel: "Zoho Password / App Password",
    passwordPlaceholder: "Zoho SMTP password",
    badgeColor: "text-amber-300 border-amber-500/30 bg-amber-500/10",
    setupSteps: [
      "Enable IMAP/SMTP access in Zoho Mail Settings -> Mail Accounts.",
      "Use smtp.zoho.com (or smtppro.zoho.com for custom domains) on Port 465 SSL.",
      "If 2FA is enabled on Zoho, create an App-Specific Password under Zoho Accounts -> Security.",
    ],
  },
  {
    id: "icloud",
    name: "iCloud Mail",
    shortName: "iCloud",
    transport: "smtp",
    smtpHost: "smtp.mail.me.com",
    smtpPort: 587,
    smtpSecure: false,
    emailPlaceholder: "yourname@icloud.com",
    passwordLabel: "Apple App-Specific Password",
    passwordPlaceholder: "xxxx-xxxx-xxxx-xxxx",
    badgeColor: "text-zinc-200 border-zinc-400/30 bg-zinc-400/10",
    setupSteps: [
      "Sign in to appleid.apple.com -> Sign-In and Security -> App-Specific Passwords.",
      "Generate a new password for 'LeadForge Mail' and paste it below.",
      "Use your full @icloud.com email on smtp.mail.me.com Port 587 (STARTTLS).",
    ],
  },
  {
    id: "resend",
    name: "Resend API",
    shortName: "Resend",
    transport: "resend",
    smtpHost: "",
    smtpPort: 443,
    smtpSecure: true,
    emailPlaceholder: "alex@yourdomain.com",
    passwordLabel: "Resend API Key",
    passwordPlaceholder: "re_xxxxxxxxxxxxx",
    badgeColor: "text-emerald-300 border-emerald-500/30 bg-emerald-500/10",
    setupSteps: [
      "Verify your sending domain in Resend Dashboard (resend.com/domains).",
      "Generate an API Key with 'Sending access' and paste it below.",
      "Enter a From Email address matching your verified Resend domain.",
    ],
    helpUrl: "https://resend.com/api-keys",
  },
  {
    id: "custom_smtp",
    name: "Custom SMTP / cPanel",
    shortName: "Custom SMTP",
    transport: "smtp",
    smtpHost: "",
    smtpPort: 465,
    smtpSecure: true,
    emailPlaceholder: "info@yourdomain.com",
    passwordLabel: "SMTP Password",
    passwordPlaceholder: "Your mailbox SMTP password",
    badgeColor: "text-orange-300 border-orange-500/30 bg-orange-500/10",
    setupSteps: [
      "Works with cPanel, Namecheap Private Email, GoDaddy, Mailgun SMTP, Brevo, Amazon SES, or any mail server.",
      "Enter your outgoing SMTP host (e.g., mail.yourdomain.com), port (465 for SSL or 587 for STARTTLS), and credentials.",
      "Click 'Verify Connection' to test the live SMTP handshake immediately.",
    ],
  },
];

export function getMailProviderPreset(id: string): MailProviderPreset {
  return (
    MAIL_PROVIDER_PRESETS.find((p) => p.id === id) ??
    MAIL_PROVIDER_PRESETS[MAIL_PROVIDER_PRESETS.length - 1]
  );
}
