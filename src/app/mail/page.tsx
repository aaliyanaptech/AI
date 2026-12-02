import { Suspense } from "react";
import { MailAccountsClient } from "@/components/MailAccountsClient";

export default function MailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0B0B0F] text-xs text-zinc-400">
          Loading Mailboxes &amp; Signature Studio...
        </div>
      }
    >
      <MailAccountsClient />
    </Suspense>
  );
}
