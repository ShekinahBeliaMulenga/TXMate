import "dotenv/config";
import { sendMail, mailConfigurationProblems } from "../lib/email/mailer";
import { verificationEmail } from "../lib/email/templates";
import { explainMailFailure } from "../lib/email/mail-failure";

/** Usage: npx tsx scripts/check-email.ts you@example.com   Sends a real test email and says exactly what failed. */
async function main() {
  const to = process.argv[2];
  if (!to) {
    console.error("Give an address to send to: npx tsx scripts/check-email.ts you@example.com");
    process.exit(1);
  }
  const problems = mailConfigurationProblems();
  if (problems.length) {
    console.error("Email is not configured:\n- " + problems.join("\n- "));
    process.exit(1);
  }
  try {
    await sendMail(to, verificationEmail({ name: "Test", url: `${process.env.BETTER_AUTH_URL ?? "http://localhost:3000"}/verify-email`, expiresInMinutes: 60 }));
    console.log(`Sent. Check the inbox (and spam) of ${to}.`);
  } catch (error) {
    const e = error as { message?: string };
    console.error(`Sending failed: ${e.message ?? error}`);
    console.error(explainMailFailure(error));
    process.exit(1);
  }
}
void main();
