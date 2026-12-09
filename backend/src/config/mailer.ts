import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
dotenv.config();

let transporter: nodemailer.Transporter | null = null;

if (process.env.SMTP_HOST && process.env.SMTP_USER) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  console.log('📧 SMTP configuré :', process.env.SMTP_HOST);
} else {
  console.log('📧 SMTP non configuré → les emails seront affichés en console (mode dev)');
}

export async function sendPasswordResetEmail(email: string, resetUrl: string) {
  const html = `
    <!DOCTYPE html>
    <html>
    <body style="margin:0;padding:0;background:#FBF8F3;font-family:Arial,sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#FBF8F3;padding:40px 20px;">
        <tr><td align="center">
          <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,0.08);">
            <tr><td style="background:linear-gradient(135deg,#7C3E1F,#A0522D);padding:32px;text-align:center;">
              <div style="font-size:36px;">🥖</div>
              <h1 style="color:#fff;margin:8px 0 0;font-size:22px;">BoulangerieApp</h1>
            </td></tr>
            <tr><td style="padding:32px;">
              <h2 style="color:#2B1810;margin:0 0 16px;font-size:20px;">Réinitialisation du mot de passe</h2>
              <p style="color:#555;line-height:1.6;">Bonjour,</p>
              <p style="color:#555;line-height:1.6;">
                Vous avez demandé à réinitialiser le mot de passe de votre compte.
                Cliquez sur le bouton ci-dessous pour en définir un nouveau :
              </p>
              <p style="text-align:center;margin:32px 0;">
                <a href="${resetUrl}" style="display:inline-block;padding:14px 32px;background:#7C3E1F;color:#fff;text-decoration:none;border-radius:10px;font-weight:bold;">
                  Réinitialiser mon mot de passe
                </a>
              </p>
              <p style="color:#888;font-size:13px;line-height:1.6;">
                Ce lien expire dans <strong>1 heure</strong> et ne peut être utilisé qu'une seule fois.<br>
                Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.
              </p>
              <hr style="border:none;border-top:1px solid #eee;margin:24px 0;">
              <p style="color:#aaa;font-size:12px;word-break:break-all;">
                Lien direct : ${resetUrl}
              </p>
            </td></tr>
            <tr><td style="background:#F4EDE5;padding:20px;text-align:center;color:#888;font-size:12px;">
              © BoulangerieApp — La plateforme des artisans boulangers
            </td></tr>
          </table>
        </td></tr>
      </table>
    </body>
    </html>
  `;

  if (!transporter) {
    console.log('\n═══════════════════════════════════════════════════════');
    console.log('📧 [MODE DEV] EMAIL DE RESET (SMTP non configuré)');
    console.log('═══════════════════════════════════════════════════════');
    console.log('   To     :', email);
    console.log('   Subject:', 'Réinitialisation de votre mot de passe');
    console.log('   🔗 Lien :', resetUrl);
    console.log('═══════════════════════════════════════════════════════\n');
    return;
  }

  await transporter.sendMail({
    from: process.env.SMTP_FROM || '"BoulangerieApp" <noreply@boulangerie.app>',
    to: email,
    subject: 'Réinitialisation de votre mot de passe — BoulangerieApp',
    html,
  });
}