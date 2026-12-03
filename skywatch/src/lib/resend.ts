import { Resend } from "resend";

export async function sendOtpEmail(email: string, code: string): Promise<{ devCode?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.OTP_FROM_EMAIL || "SKYWATCH <otp@example.com>";

  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("RESEND_API_KEY is not configured");
    }
    console.warn(`[skywatch] Resend not configured; dev OTP for ${email}: ${code}`);
    return { devCode: code };
  }

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from,
    to: email,
    subject: "Your SKYWATCH verification code",
    text: `Your SKYWATCH code is ${code}. It expires in 10 minutes.`,
    html: `
      <div style="background:#0A0E0D;color:#EDE8DC;font-family:monospace;padding:32px">
        <p style="letter-spacing:.2em;color:#FFB020">SKYWATCH / OTP</p>
        <h1 style="font-family:Georgia,serif;font-size:34px;margin:8px 0 24px">Verify your flight deck</h1>
        <p style="font-size:15px">Your code is:</p>
        <div style="font-size:34px;letter-spacing:.35em;color:#FFB020;margin:16px 0">${code}</div>
        <p style="color:#9AA39B;font-size:13px">Expires in 10 minutes. Never share this code.</p>
      </div>
    `,
  });

  if (error) throw new Error(`Resend error: ${error.message}`);
  return {};
}
