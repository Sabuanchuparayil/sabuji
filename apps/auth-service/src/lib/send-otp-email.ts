import {
  emailWrapper,
  emailHeading,
  emailParagraph,
  emailCodeBlock,
  emailMutedText,
  resolveMailerConfig,
  sendTransactionalEmail,
} from "@sabuji/shared";
import { resolveSetting } from "./platform-settings";
import { sendActionEmail } from "./send-action-email";

export async function sendSignupOtpEmail(to: string, otp: string): Promise<boolean> {
  const sent = await sendActionEmail({
    slug: "signup_otp",
    to,
    variables: { otp },
  }).catch(() => false);
  if (sent) return true;

  const mailer = await resolveMailerConfig(resolveSetting);
  if (!mailer.ready) {
    if (process.env.NODE_ENV === "production") {
      console.error("[email] Cannot send OTP:", mailer.missing.join(", "));
    }
    return false;
  }

  const content = [
    emailHeading("Verify your email"),
    emailParagraph("Enter this code to complete your signup:"),
    emailCodeBlock(otp),
    emailMutedText("This code expires in 10 minutes. If you didn't sign up, ignore this email."),
  ].join("");

  const result = await sendTransactionalEmail(mailer, {
    to,
    subject: `${otp} is your ${mailer.brand} verification code`,
    html: emailWrapper(content, { brand: mailer.brand, preheader: `${otp} — your verification code` }),
  });
  if (!result.ok) console.error("[email] OTP send error:", result.error);
  return result.ok;
}
