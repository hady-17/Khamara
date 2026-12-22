import type { ApiSuccess, LoyaltyCard, Profile } from '@abaya/shared';
import type { RequestHandler } from 'express';
import { currentUser } from '../../middleware/auth';
import { getCard } from '../loyalty/loyalty.service';

export const getProfile: RequestHandler = (req, res) => {
  res.json({ data: currentUser(req) } satisfies ApiSuccess<Profile>);
};

export const getLoyalty: RequestHandler = async (req, res) => {
  const data = await getCard(currentUser(req).id);
  res.json({ data } satisfies ApiSuccess<LoyaltyCard>);
};
