/**
 * Shared Sabuji email template system.
 *
 * Provides a consistent branded wrapper for all transactional emails across
 * services, including logo, header, footer with legal/unsubscribe info,
 * and responsive design.
 */

const BRAND_COLOR = "#4f46e5";
const BRAND_GRADIENT = "linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)";
const TEXT_PRIMARY = "#1e293b";
const TEXT_SECONDARY = "#475569";
const TEXT_MUTED = "#94a3b8";
const BORDER_COLOR = "#e2e8f0";
const BG_COLOR = "#f8fafc";

export interface EmailTemplateOptions {
  brand?: string;
  logoUrl?: string;
  appUrl?: string;
  preheader?: string;
  showFooter?: boolean;
  footerAddress?: string;
  unsubscribeUrl?: string;
}

export const CTA_BUTTON_STYLE =
  `display:inline-block;background:${BRAND_COLOR};color:#ffffff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:600;font-size:15px;`;

export function ctaButton(href: string, label: string): string {
  return `<a href="${href}" style="${CTA_BUTTON_STYLE}">${label}</a>`;
}

export function emailWrapper(content: string, options: EmailTemplateOptions = {}): string {
  const {
    brand = "Sabuji",
    logoUrl,
    appUrl = "https://www.sabujipro.com",
    preheader,
    showFooter = true,
    footerAddress = "Sabuji — Social Media Management Platform",
    unsubscribeUrl,
  } = options;

  const preheaderHtml = preheader
    ? `<span style="display:none;font-size:1px;color:#f8fafc;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${preheader}</span>`
    : "";

  const logoSection = logoUrl
    ? `<img src="${logoUrl}" alt="${brand}" style="height:36px;width:auto;display:block;" />`
    : `<span style="font-size:22px;font-weight:700;color:${BRAND_COLOR};letter-spacing:-0.5px;">${brand}</span>`;

  const footerHtml = showFooter
    ? `
      <tr>
        <td style="padding:0 32px 32px;">
          <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
            <tr>
              <td style="border-top:1px solid ${BORDER_COLOR};padding-top:24px;">
                <p style="margin:0 0 8px;font-size:12px;color:${TEXT_MUTED};line-height:1.5;text-align:center;">
                  ${footerAddress}
                </p>
                <p style="margin:0;font-size:12px;color:${TEXT_MUTED};line-height:1.5;text-align:center;">
                  ${appUrl ? `<a href="${appUrl}" style="color:${TEXT_MUTED};text-decoration:underline;">Visit ${brand}</a>` : ""}
                  ${unsubscribeUrl ? ` &middot; <a href="${unsubscribeUrl}" style="color:${TEXT_MUTED};text-decoration:underline;">Unsubscribe</a>` : ""}
                </p>
                <p style="margin:8px 0 0;font-size:11px;color:${TEXT_MUTED};line-height:1.4;text-align:center;">
                  This is a transactional email. You are receiving it because of activity on your ${brand} account.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    `
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>${brand}</title>
  <!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
  <style>
    body, table, td { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; }
    a { color: ${BRAND_COLOR}; }
    @media only screen and (max-width: 600px) {
      .email-container { width: 100% !important; max-width: 100% !important; }
      .email-content { padding: 24px 16px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${BG_COLOR};-webkit-font-smoothing:antialiased;">
  ${preheaderHtml}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${BG_COLOR};">
    <tr>
      <td style="padding:40px 16px;">
        <table class="email-container" role="presentation" width="560" cellpadding="0" cellspacing="0" style="margin:0 auto;max-width:560px;background:#ffffff;border-radius:12px;border:1px solid ${BORDER_COLOR};overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="padding:28px 32px 20px;border-bottom:1px solid ${BORDER_COLOR};">
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
                <tr>
                  <td>
                    ${appUrl ? `<a href="${appUrl}" style="text-decoration:none;">${logoSection}</a>` : logoSection}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Content -->
          <tr>
            <td class="email-content" style="padding:32px;">
              ${content}
            </td>
          </tr>
          <!-- Footer -->
          ${footerHtml}
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function emailHeading(text: string): string {
  return `<h1 style="margin:0 0 16px;font-size:22px;font-weight:700;color:${TEXT_PRIMARY};line-height:1.3;">${text}</h1>`;
}

export function emailParagraph(text: string): string {
  return `<p style="margin:0 0 16px;font-size:15px;color:${TEXT_SECONDARY};line-height:1.6;">${text}</p>`;
}

export function emailMutedText(text: string): string {
  return `<p style="margin:16px 0 0;font-size:13px;color:${TEXT_MUTED};line-height:1.5;">${text}</p>`;
}

export function emailDivider(): string {
  return `<hr style="border:none;border-top:1px solid ${BORDER_COLOR};margin:24px 0;" />`;
}

export function emailCodeBlock(code: string): string {
  return `<div style="font-size:36px;font-weight:700;letter-spacing:8px;color:${BRAND_COLOR};text-align:center;margin:24px 0;padding:16px;background:#f1f5f9;border-radius:8px;">${code}</div>`;
}

export function emailStatsTable(rows: Array<{ label: string; value: string | number }>): string {
  const rowsHtml = rows
    .map(
      (r, i) =>
        `<tr><td style="color:${TEXT_SECONDARY};padding:10px 0;${i < rows.length - 1 ? `border-bottom:1px solid ${BORDER_COLOR};` : ""}">${r.label}</td><td style="color:${TEXT_PRIMARY};font-weight:600;text-align:right;padding:10px 0;${i < rows.length - 1 ? `border-bottom:1px solid ${BORDER_COLOR};` : ""}">${r.value}</td></tr>`
    )
    .join("");
  return `<table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;">${rowsHtml}</table>`;
}

export function emailAlertBox(message: string, type: "info" | "warning" | "error" = "info"): string {
  const colors = {
    info: { bg: "#eff6ff", border: "#bfdbfe", text: "#1e40af" },
    warning: { bg: "#fffbeb", border: "#fde68a", text: "#92400e" },
    error: { bg: "#fef2f2", border: "#fecaca", text: "#991b1b" },
  };
  const c = colors[type];
  return `<div style="padding:12px 16px;background:${c.bg};border:1px solid ${c.border};border-radius:8px;margin:16px 0;"><p style="margin:0;font-size:14px;color:${c.text};line-height:1.5;">${message}</p></div>`;
}
