/**
 * Brevo transactional email. Skipped (returns false) when BREVO_API_KEY or the
 * sender address is not set.
 */
export async function sendBrevoEmail(to: { email: string; name?: string | null }, subject: string, html: string, text: string): Promise<boolean> {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  if (!apiKey || !senderEmail) return false;
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: senderEmail, name: process.env.BREVO_SENDER_NAME ?? 'Asli ROAS Lab' },
        to: [{ email: to.email, ...(to.name ? { name: to.name } : {}) }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error('Brevo error:', res.status, (await res.text()).slice(0, 300));
    return res.ok;
  } catch (error) {
    console.error('Brevo request failed:', (error as Error).message);
    return false;
  }
}
