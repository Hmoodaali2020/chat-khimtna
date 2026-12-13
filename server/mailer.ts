import nodemailer, { type Transporter } from 'nodemailer';

let cachedTransporter: Transporter | null = null;
let cachedKey = '';

export function isSmtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter(): Transporter | null {
  if (!isSmtpConfigured()) return null;
  const host = process.env.SMTP_HOST!.trim();
  const port = Number(process.env.SMTP_PORT) || 587;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = process.env.SMTP_USER!.trim();
  const pass = process.env.SMTP_PASS!;
  const key = `${host}:${port}:${secure}:${user}`;
  if (cachedTransporter && cachedKey === key) return cachedTransporter;
  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
  cachedKey = key;
  return cachedTransporter;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendVerificationEmail(params: {
  to: string;
  displayName: string;
  code: string;
  verifyUrl: string;
  purpose?: 'verify' | 'reset' | 'login';
}): Promise<{ configured: boolean; sent: boolean; error?: string }> {
  const { to, displayName, code, verifyUrl, purpose = 'verify' } = params;
  const transporter = getTransporter();
  if (!transporter) {
    return { configured: false, sent: false };
  }

  const from = (process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@kheimtna.local').trim();
  const safeName = escapeHtml(displayName || 'ضيفنا الكريم');
  const safeCode = escapeHtml(code);
  const safeUrl = escapeHtml(verifyUrl);

  const copy =
    purpose === 'reset'
      ? {
          subtitle: 'استعادة كلمة المرور',
          subject: 'رمز استعادة كلمة المرور - منصة خيمتنا',
          intro: 'تلقّينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك في منصة خيمتنا. استخدم الرمز التالي لإتمام الاستعادة:',
          expiryLabel: 'رمز الاستعادة (صالح لمدة 15 دقيقة)',
          ctaText: '',
        }
      : purpose === 'login'
        ? {
            subtitle: 'تأكيد تسجيل الدخول',
            subject: 'رمز تأكيد الدخول - منصة خيمتنا',
            intro: 'تم طلب تسجيل الدخول إلى حسابك في منصة خيمتنا. أدخل رمز التحقق التالي لإكمال الدخول بأمان:',
            expiryLabel: 'رمز تأكيد الدخول (صالح لمدة 10 دقائق)',
            ctaText: '',
          }
        : {
            subtitle: 'تأكيد البريد الإلكتروني وتوثيق الحساب',
            subject: 'تأكيد البريد الإلكتروني - منصة خيمتنا',
            intro: 'شكراً لتسجيلك في منصة خيمتنا. لإكمال توثيق حسابك والتمكن من تسجيل الدخول، استخدم رمز التحقق التالي أو اضغط على زر التأكيد:',
            expiryLabel: 'رمز التحقق (صالح لمدة 30 دقيقة)',
            ctaText: 'تأكيد البريد الإلكتروني',
          };

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:24px;background:#0d1421;font-family:Tahoma,Arial,sans-serif;color:#f5efe6;direction:rtl;text-align:right;">
  <div style="max-width:520px;margin:0 auto;background:#141f33;border:1px solid #d4af3744;border-radius:16px;padding:28px;">
    <div style="text-align:center;margin-bottom:20px;">
      <div style="font-size:24px;font-weight:bold;color:#d4af37;">خيمتنا · KHEIMTNA</div>
      <div style="font-size:13px;color:#cbd5e1;margin-top:4px;">${copy.subtitle}</div>
    </div>
    <p style="font-size:15px;line-height:1.7;margin:0 0 14px;">مرحباً <strong>${safeName}</strong>،</p>
    <p style="font-size:14px;line-height:1.7;color:#cbd5e1;margin:0 0 18px;">
      ${copy.intro}
    </p>
    <div style="text-align:center;background:#0b111d;border:1px dashed #d4af37;border-radius:12px;padding:16px;margin:18px 0;">
      <div style="font-size:12px;color:#94a3b8;margin-bottom:6px;">${copy.expiryLabel}</div>
      <div style="font-size:30px;letter-spacing:8px;font-weight:bold;color:#f7d774;font-family:monospace;">${safeCode}</div>
    </div>
    ${
      copy.ctaText
        ? `<div style="text-align:center;margin:22px 0;">
      <a href="${safeUrl}" style="display:inline-block;background:#d4af37;color:#0d1421;text-decoration:none;font-weight:bold;padding:12px 28px;border-radius:10px;font-size:14px;">${copy.ctaText}</a>
    </div>`
        : ''
    }
    <p style="font-size:12px;color:#94a3b8;line-height:1.6;margin:16px 0 0;">
      إذا لم تقم بهذا الطلب، يمكنك تجاهل هذه الرسالة بأمان.
    </p>
  </div>
</body>
</html>`;

  try {
    await transporter.sendMail({
      from: `خيمتنا <${from}>`,
      to,
      subject: copy.subject,
      text: `مرحباً ${displayName}، الرمز الخاص بك في خيمتنا هو: ${code}${copy.ctaText ? `\nأو افتح الرابط: ${verifyUrl}` : ''}`,
      html,
    });
    return { configured: true, sent: true };
  } catch (err) {
    console.error('SMTP delivery error:', (err as Error).message);
    return { configured: true, sent: false, error: (err as Error).message };
  }
}
