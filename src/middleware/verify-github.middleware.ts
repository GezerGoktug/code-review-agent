import { Request, Response, NextFunction } from 'express';

export const verifyGithubWebhook = (req: Request, res: Response, next: NextFunction): void => {
  const incomingToken = req.headers['x-secret-token'] as string;
  const secret = process.env.WEBHOOK_SECRET;

  if (!secret) {
    res.status(500).json({ error: 'Webhook secret is not configured on server' });
    return;
  }

  if (!incomingToken || incomingToken !== secret) {
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
    return;
  }

  next();
};