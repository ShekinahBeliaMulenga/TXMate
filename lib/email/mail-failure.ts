/**
 * Turns an email failure into a plain explanation of what is wrong and what to change, for the server log and the
 * check-email script. It only reads the error; it never hides it, and nothing here is shown to the person using the app.
 */
type MailError = { code?: unknown; responseCode?: unknown; name?: unknown; message?: unknown; problems?: unknown };

const NETWORK_CODES = new Set(["ETIMEDOUT", "ECONNECTION", "ECONNREFUSED", "ECONNRESET", "ESOCKET", "ENOTFOUND", "EDNS", "EHOSTUNREACH", "ENETUNREACH"]);

export function explainMailFailure(error: unknown): string {
  const e = (typeof error === "object" && error !== null ? error : {}) as MailError;
  const code = typeof e.code === "string" ? e.code : "";
  const responseCode = typeof e.responseCode === "number" ? e.responseCode : null;

  if (e.name === "MailNotConfiguredError") {
    const problems = Array.isArray(e.problems) ? e.problems.filter((item): item is string => typeof item === "string") : [];
    return `Email settings are incomplete. ${problems.join(" ")}`.trim();
  }
  const message = typeof e.message === "string" ? e.message : "";
  if (/unauthori[sz]ed ip/i.test(message)) {
    return "The mail server accepted the login but blocked this computer's IP address. In Brevo, open Security, then Authorised IPs, and turn off the IP restriction (or add this address). A host such as Render has changing addresses, so turning the restriction off is the usual choice.";
  }
  if (code === "EAUTH" || responseCode === 535 || responseCode === 534) {
    return "The mail server refused the login. Check SMTP_USER and SMTP_PASS. For Gmail, SMTP_USER is the full address and SMTP_PASS is a 16-character App Password for that same account (turn on 2-Step Verification first). The normal Google password is rejected.";
  }
  if (NETWORK_CODES.has(code)) {
    return "This computer could not reach the mail server. Check SMTP_HOST and SMTP_PORT, and that the network allows outgoing mail. Many networks block port 587; try SMTP_PORT=465 with SMTP_SECURE=true. A VPN, firewall or antivirus can also block it.";
  }
  if (code === "ESTREAM" || code === "ETLS" || /tls|ssl/i.test(typeof e.message === "string" ? e.message : "")) {
    return "The secure connection to the mail server failed. Port 465 needs SMTP_SECURE=true; port 587 needs SMTP_SECURE=false (or left empty).";
  }
  if (responseCode !== null && responseCode >= 500) return "The mail server rejected the message. Check that SMTP_FROM is an address this account may send from.";
  return "Email could not be sent. The details follow.";
}
