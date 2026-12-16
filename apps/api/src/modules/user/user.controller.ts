import type { ApiSuccess, Profile } from '@abaya/shared';
import type { RequestHandler } from 'express';
import { currentUser } from '../../middleware/auth';

export const getProfile: RequestHandler = (req, res) => {
  res.json({ data: currentUser(req) } satisfies ApiSuccess<Profile>);
};
