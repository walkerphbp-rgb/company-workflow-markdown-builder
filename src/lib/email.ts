import "server-only";

const RESEND_ENDPOINT = "https://api.resend.com/emails";

export async function sendVerificationEmail(to: string, token: string, requestOrigin: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  const appUrl = process.env.APP_URL || requestOrigin;
  if (!apiKey || !from) throw new Error("EMAIL_NOT_CONFIGURED");

  let baseUrl: URL;
  try {
    baseUrl = new URL(appUrl);
  } catch {
    throw new Error("EMAIL_CONFIGURATION_INVALID");
  }
  if (baseUrl.protocol !== "https:" && process.env.NODE_ENV === "production") {
    throw new Error("EMAIL_CONFIGURATION_INVALID");
  }
  const verificationUrl = new URL("/verify", baseUrl);
  verificationUrl.hash = new URLSearchParams({ token }).toString();

  const response = await fetch(RESEND_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Verify your Company Workspace email",
      text: `Verify your email address by opening this link: ${verificationUrl.toString()}\n\nThis link expires in 24 hours and can only be used once.`,
      html: `<p>Verify your email address to activate your Company Workspace account.</p><p><a href="${verificationUrl.toString()}">Verify email address</a></p><p>This link expires in 24 hours and can only be used once.</p>`
    }),
    signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) throw new Error("EMAIL_DELIVERY_FAILED");
}
