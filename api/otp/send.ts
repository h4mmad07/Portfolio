import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

const OWNER_EMAIL = 'mh9456605@gmail.com';
const DEFAULT_APP_URL = 'https://h4mmad07-portfolio.vercel.app';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL;
  if (!url || !serviceKey || !resendKey || !fromEmail) {
    return res.status(503).json({ error: 'Password recovery is temporarily unavailable.' });
  }

  // Keep responses identical for unknown addresses to avoid account enumeration.
  if (email !== OWNER_EMAIL) {
    return res.status(200).json({ success: true, message: 'If the account is eligible, a reset link will be sent.' });
  }

  const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    const { data: allowed, error: limitError } = await supabase.rpc('allow_password_reset_request', { p_email: OWNER_EMAIL });
    if (limitError) throw limitError;
    if (!allowed) return res.status(429).json({ error: 'Please wait before requesting another reset link.' });

    await supabase.from('password_reset_grants')
      .update({ used: true }).eq('email', OWNER_EMAIL).eq('used', false);
    await supabase.from('password_reset_grants')
      .delete().lt('expires_at', new Date().toISOString());

    // The raw token is sent only by email; the database stores only its SHA-256 hash.
    const token = crypto.randomBytes(32).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 10 * 60_000);
    const { error: insertError } = await supabase.from('password_reset_grants').insert({
      email: OWNER_EMAIL,
      token_hash: tokenHash,
      expires_at: expiresAt.toISOString(),
      used: false,
    });
    if (insertError) throw insertError;

    let resetUrl: URL;
    try {
      const baseUrl = new URL(process.env.APP_BASE_URL || DEFAULT_APP_URL);
      if (baseUrl.protocol !== 'https:') throw new Error('Reset links must use HTTPS.');
      resetUrl = new URL('/admin/login', baseUrl);
      resetUrl.hash = new URLSearchParams({ token }).toString();
    } catch {
      await supabase.from('password_reset_grants').update({ used: true }).eq('token_hash', tokenHash);
      return res.status(503).json({ error: 'Password recovery is temporarily unavailable.' });
    }

    const mail = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: fromEmail,
        to: [OWNER_EMAIL],
        subject: 'Reset your portfolio admin password',
        text: `Use this secure link to reset your portfolio admin password: ${resetUrl.toString()}\n\nThe link expires in 10 minutes and can be used once. If you did not request this, ignore this email.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111827"><h2>Reset your admin password</h2><p>A password reset was requested for your portfolio admin account.</p><p><a href="${resetUrl.toString()}" style="display:inline-block;background:#0891b2;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px">Reset password</a></p><p>This link expires in 10 minutes and can be used once. If you did not request this, ignore this email.</p></div>`,
      }),
    });

    if (!mail.ok) {
      await supabase.from('password_reset_grants').update({ used: true }).eq('token_hash', tokenHash);
      console.error('Password recovery email provider rejected a message:', mail.status);
      return res.status(503).json({ error: 'Could not send a reset link. Please try again later.' });
    }

    return res.status(200).json({ success: true, message: 'If the account is eligible, a reset link will be sent.' });
  } catch (error) {
    console.error('Password recovery request failed:', error);
    return res.status(500).json({ error: 'Could not process the request.' });
  }
}
