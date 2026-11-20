import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { nextCookies } from "better-auth/next-js";
import { magicLink } from "better-auth/plugins";
import { db, schema } from "@/db";
import { sendEmail } from "./email";

async function sendMagicLink({ email, url }: { email: string; url: string }) {
  if (!process.env.RESEND_API_KEY) {
    // shortcut: without RESEND_API_KEY the link is printed to the server log (dev only); set the key + EMAIL_FROM for real email.
    console.log(`\n✉️  Folio sign-in link for ${email}:\n${url}\n`);
    return;
  }
  await sendEmail({
    to: email,
    subject: "Your Folio sign-in link",
    text: `Open this link to sign in to Folio:\n\n${url}\n\nIt expires in 10 minutes. If you didn't ask for it, ignore this email.`,
  });
}

const google =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? { google: { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET } }
    : undefined;

export const googleEnabled = !!google;

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  socialProviders: google,
  user: { deleteUser: { enabled: true } }, // deleting the auth user cascades to the reader and all their data
  plugins: [magicLink({ sendMagicLink, expiresIn: 600 }), nextCookies()],
});
