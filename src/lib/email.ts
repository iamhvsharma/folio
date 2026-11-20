import { Resend } from "resend";

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

/** Sends a plain-text email via Resend; without RESEND_API_KEY it's printed to the server log (dev). */
export async function sendEmail({ to, subject, text }: { to: string; subject: string; text: string }) {
  if (!resend) {
    console.log(`\n✉️  Email to ${to} — ${subject}\n${text}\n`);
    return;
  }
  const { error } = await resend.emails.send({ from: process.env.EMAIL_FROM ?? "Folio <onboarding@resend.dev>", to, subject, text });
  if (error) throw new Error(error.message);
}
