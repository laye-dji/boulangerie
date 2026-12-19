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

export async function sendBilanEmail(email: string, tenantNom: string, data: any) {
  const modeLabel =
    data.mode === 'jour' ? 'Journalier'
    : data.mode === 'semaine' ? 'Hebdomadaire (7j)'
    : 'Mensuel (30j)';

  const subtitle =
    data.mode === 'jour'
      ? new Date(data.date).toLocaleDateString('fr-FR', {
          weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
        })
      : `Période : ${data.days} derniers jours`;

  const fmt = (v: number) =>
    new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Math.round(v)) + ' FCFA';

  let bodyHtml = '';

  if (data.mode === 'jour') {
    bodyHtml = `
      <table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;font-size:13px;margin-top:16px;">
        <thead>
          <tr style="background:#FBF6EF;">
            <th style="text-align:left;padding:10px;border-bottom:2px solid #B8461E;">Produit</th>
            <th style="text-align:right;padding:10px;border-bottom:2px solid #B8461E;">Produit</th>
            <th style="text-align:right;padding:10px;border-bottom:2px solid #B8461E;">Vendu</th>
            <th style="text-align:right;padding:10px;border-bottom:2px solid #B8461E;">Invendu</th>
            <th style="text-align:right;padding:10px;border-bottom:2px solid #B8461E;">CA</th>
          </tr>
        </thead>
        <tbody>
          ${data.lignes.map((l: any) => `
            <tr>
              <td style="padding:10px;border-bottom:1px solid #eee;"><strong>${l.produit_nom}</strong></td>
              <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;">${l.quantite_produite}</td>
              <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;">${l.quantite_vendue}</td>
              <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;">${l.quantite_invendue}</td>
              <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;"><strong>${fmt(Number(l.ca_jour))}</strong></td>
            </tr>
          `).join('')}
          <tr style="background:#FBF6EF;font-weight:700;">
            <td style="padding:10px;" colspan="1">TOTAL</td>
            <td style="padding:10px;text-align:right;">${data.totaux.production}</td>
            <td style="padding:10px;text-align:right;">${data.totaux.ventes}</td>
            <td style="padding:10px;text-align:right;">${data.totaux.invendus}</td>
            <td style="padding:10px;text-align:right;">${fmt(data.totaux.ca)}</td>
          </tr>
        </tbody>
      </table>
    `;
  } else {
    bodyHtml = `
      <h3 style="color:#B8461E;font-size:16px;margin-bottom:10px;">Par produit</h3>
      <table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;font-size:13px;">
        <thead>
          <tr style="background:#FBF6EF;">
            <th style="text-align:left;padding:10px;border-bottom:2px solid #B8461E;">Produit</th>
            <th style="text-align:right;padding:10px;border-bottom:2px solid #B8461E;">Production</th>
            <th style="text-align:right;padding:10px;border-bottom:2px solid #B8461E;">Vendus</th>
            <th style="text-align:right;padding:10px;border-bottom:2px solid #B8461E;">Invendus</th>
            <th style="text-align:right;padding:10px;border-bottom:2px solid #B8461E;">CA</th>
          </tr>
        </thead>
        <tbody>
          ${data.produits.map((p: any) => `
            <tr>
              <td style="padding:10px;border-bottom:1px solid #eee;"><strong>${p.nom}</strong></td>
              <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;">${p.production}</td>
              <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;">${p.ventes}</td>
              <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;">${p.invendus}</td>
              <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;"><strong>${fmt(Number(p.ca))}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <h3 style="color:#B8461E;font-size:16px;margin-top:24px;margin-bottom:10px;">Par jour</h3>
      <table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;font-size:13px;">
        <thead>
          <tr style="background:#FBF6EF;">
            <th style="text-align:left;padding:10px;border-bottom:2px solid #B8461E;">Date</th>
            <th style="text-align:right;padding:10px;border-bottom:2px solid #B8461E;">Production</th>
            <th style="text-align:right;padding:10px;border-bottom:2px solid #B8461E;">Ventes</th>
            <th style="text-align:right;padding:10px;border-bottom:2px solid #B8461E;">Invendus</th>
            <th style="text-align:right;padding:10px;border-bottom:2px solid #B8461E;">CA</th>
          </tr>
        </thead>
        <tbody>
          ${[...data.jours].reverse().map((j: any) => `
            <tr>
              <td style="padding:10px;border-bottom:1px solid #eee;">${new Date(j.date).toLocaleDateString('fr-FR')}</td>
              <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;">${j.production}</td>
              <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;">${j.ventes}</td>
              <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;">${j.invendus}</td>
              <td style="padding:10px;border-bottom:1px solid #eee;text-align:right;"><strong>${fmt(Number(j.ca))}</strong></td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  }

  const html = `
    <!DOCTYPE html>
    <html>
    <body style="margin:0;padding:0;background:#FAF6EF;font-family:Arial,sans-serif;">
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#FAF6EF;padding:30px 20px;">
        <tr><td align="center">
          <table width="680" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.08);">
            <tr><td style="background:linear-gradient(135deg,#7C3E1F,#B8461E);padding:28px 32px;">
              <div style="font-size:34px;line-height:1;">🥖</div>
              <h1 style="color:#fff;margin:10px 0 0;font-size:22px;font-family:Georgia,serif;">${tenantNom}</h1>
              <p style="color:rgba(255,255,255,0.85);margin:6px 0 0;font-size:13px;">
                Bilan ${modeLabel} — ${subtitle}
              </p>
            </td></tr>

            <tr><td style="padding:24px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
                <tr>
                  <td style="padding:12px;background:#FBF6EF;border-radius:10px;">
                    <div style="font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.5px;font-weight:700;">Production</div>
                    <div style="font-size:22px;font-weight:700;margin-top:4px;">${data.totaux.production} u.</div>
                  </td>
                  <td width="12"></td>
                  <td style="padding:12px;background:#FBF6EF;border-radius:10px;">
                    <div style="font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.5px;font-weight:700;">Vendus</div>
                    <div style="font-size:22px;font-weight:700;margin-top:4px;color:#2E7D4A;">${data.totaux.ventes} u.</div>
                  </td>
                  <td width="12"></td>
                  <td style="padding:12px;background:#FBF6EF;border-radius:10px;">
                    <div style="font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.5px;font-weight:700;">Invendus</div>
                    <div style="font-size:22px;font-weight:700;margin-top:4px;color:${data.taux_invendus > 15 ? '#C33027' : '#2E7D4A'};">${data.totaux.invendus} u.</div>
                    <div style="font-size:11px;color:#888;margin-top:2px;">${data.taux_invendus.toFixed(1)}%</div>
                  </td>
                  <td width="12"></td>
                  <td style="padding:12px;background:#FBF6EF;border-radius:10px;">
                    <div style="font-size:11px;color:#888;text-transform:uppercase;letter-spacing:0.5px;font-weight:700;">CA</div>
                    <div style="font-size:22px;font-weight:700;margin-top:4px;color:#B8461E;">${fmt(data.totaux.ca)}</div>
                  </td>
                </tr>
              </table>

              ${bodyHtml}
            </td></tr>

            <tr><td style="background:#FBF6EF;padding:16px 32px;text-align:center;color:#888;font-size:11px;">
              © BoulangerieApp — Généré le ${new Date().toLocaleString('fr-FR')}
            </td></tr>
          </table>
        </td></tr>
      </table>
    </body>
    </html>
  `;

  const subject = `Bilan ${modeLabel} — ${tenantNom}`;

  if (!transporter) {
    console.log('\n══════════════════════════════════════════════════');
    console.log('📧 [MODE DEV] EMAIL BILAN (SMTP non configuré)');
    console.log('══════════════════════════════════════════════════');
    console.log('   To     :', email);
    console.log('   Subject:', subject);
    console.log('   Totaux :', JSON.stringify(data.totaux));
    console.log('══════════════════════════════════════════════════\n');
    return;
  }

  await transporter.sendMail({
    from: process.env.SMTP_FROM || '"BoulangerieApp" <noreply@boulangerie.app>',
    to: email,
    subject,
    html,
  });
}