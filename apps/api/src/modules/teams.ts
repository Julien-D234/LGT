import { Router } from 'express';
import { config } from '../config';
import { authMiddleware } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';

export const teamsRouter = Router();

teamsRouter.use(authMiddleware);

/**
 * Envoie un message sur le canal Teams via l'Incoming Webhook configuré.
 * Sans TEAMS_WEBHOOK_URL : mode log (dev), comme Brevo sans clé API.
 */
export async function sendTeamsMessage(title: string, text: string): Promise<boolean> {
  const url = config.teams.webhookUrl;
  if (!url) {
    console.log(`[teams:dev] ${title} | ${text}`);
    return false;
  }
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        '@type': 'MessageCard',
        '@context': 'https://schema.org/extensions',
        summary: title,
        themeColor: '0072C6',
        title,
        text,
      }),
    });
    if (!res.ok) {
      console.error(`[teams] échec envoi (${res.status}): ${await res.text()}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[teams] erreur réseau:', err);
    return false;
  }
}

teamsRouter.post('/test', requirePermission('settings.manage'), async (_req, res, next) => {
  try {
    const ok = await sendTeamsMessage('Test LGT — intégration Teams', 'Webhook Microsoft Teams configuré correctement.');
    res.json({ configured: !!config.teams.webhookUrl, sent: ok });
  } catch (err) {
    next(err);
  }
});
