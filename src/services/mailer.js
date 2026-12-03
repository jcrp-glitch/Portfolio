'use strict';
const nodemailer = require('nodemailer');
const env = require('../config/env');

let transport;
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
function getTransport() {
  if (!env.SMTP_HOST) throw Object.assign(new Error('SMTP is not configured'), { code: 'SMTP_NOT_CONFIGURED' });
  if (!transport) {
    transport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } } : {}),
    });
  }
  return transport;
}

async function sendContact({ name, email, message, recipient, subjectTemplate, bodyTemplate }) {
  const values = { name, email, message };
  const interpolate = (template) => String(template || '').replace(/\{\{(name|email|message)\}\}/g, (_, key) => values[key]);
  const subject = interpolate(subjectTemplate || 'New portfolio message from {{name}}').replace(/[\r\n]+/g, ' ').slice(0, 180);
  const template = String(bodyTemplate || '');
  const intro = interpolate(template);
  const text = template.includes('{{message}}') ? intro : `${intro}\n\nName: ${name}\nEmail: ${email}\n\nMessage:\n${message}`;
  const introBlock = template.includes('{{message}}') ? '' : `<p style="margin:8px 0 0;color:#a3a3a3;font-size:14px;line-height:1.6;">${escapeHtml(intro).replace(/\r?\n/g, '<br>')}</p>`;
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeMessage = escapeHtml(message).replace(/\r?\n/g, '<br>');
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background:#080808;color:#f4f4f4;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:620px;margin:0 auto;border:1px solid #292929;border-radius:18px;background:#101010;overflow:hidden;">
    <tr><td style="padding:24px 28px;border-bottom:1px solid #292929;">
      <p style="margin:0;color:#a3a3a3;font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;">Portfolio <span style="color:#f4f4f4;">/</span> Contact</p>
      <h1 style="margin:14px 0 0;color:#f4f4f4;font-size:24px;line-height:1.25;font-weight:700;">You have a new message</h1>
      ${introBlock}
    </td></tr>
    <tr><td style="padding:22px 28px 8px;">
      <p style="margin:0 0 7px;color:#8d8d8d;font-size:10px;font-weight:bold;letter-spacing:1.6px;text-transform:uppercase;">From</p>
      <p style="margin:0;color:#f4f4f4;font-size:17px;font-weight:600;line-height:1.5;">${safeName}</p>
      <p style="margin:3px 0 0;font-size:14px;line-height:1.6;"><a href="mailto:${safeEmail}" style="color:#c7c7c7;text-decoration:underline;">${safeEmail}</a></p>
    </td></tr>
    <tr><td style="padding:18px 28px 26px;">
      <p style="margin:0 0 10px;color:#8d8d8d;font-size:10px;font-weight:bold;letter-spacing:1.6px;text-transform:uppercase;">Message</p>
      <div style="padding:17px 18px;border:1px solid #303030;border-radius:12px;background:#080808;color:#e5e5e5;font-size:15px;line-height:1.75;word-break:break-word;">${safeMessage}</div>
      <a href="mailto:${safeEmail}" style="display:inline-block;margin-top:20px;padding:11px 17px;border-radius:999px;background:#f4f4f4;color:#111;text-decoration:none;font-size:13px;font-weight:bold;">Reply to ${safeName}</a>
    </td></tr>
    <tr><td style="padding:15px 28px;border-top:1px solid #292929;color:#777;font-size:11px;line-height:1.5;">Sent from your portfolio contact form.</td></tr>
  </table>
</body></html>`;
  const targets = [...new Set(['pinesjohnclarencer@gmail.com', recipient].filter(Boolean))];
  return getTransport().sendMail({
    from: env.SMTP_FROM || env.SMTP_USER,
    to: targets,
    replyTo: email,
    subject,
    text,
    html,
  });
}

module.exports = { sendContact };
