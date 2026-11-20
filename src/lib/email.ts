import { Resend } from "resend";

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

/**
 * Sends a plain-text email via Resend; without RESEND_API_KEY it's printed to the server log (dev).
 * Throws on failure; the error's `name` is Resend's code (e.g. "daily_quota_exceeded").
 */
export async function sendEmail({ to, subject, text }: { to: string; subject: string; text: string }) {
  if (!resend) {
    console.log(`\n✉️  Email to ${to} — ${subject}\n${text}\n`);
    return;
  }
  const { error } = await resend.emails.send({ from: process.env.EMAIL_FROM ?? "Folio <onboarding@resend.dev>", to, subject, text });
  if (error) throw Object.assign(new Error(error.message), { name: error.name });
}

/** True when Resend refused because the plan's daily or monthly sending quota is used up. */
export const isQuotaError = (e: unknown) =>
  e instanceof Error && ["daily_quota_exceeded", "monthly_quota_exceeded"].includes(e.name);
