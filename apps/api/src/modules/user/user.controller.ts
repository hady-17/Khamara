import type {
  Address,
  ApiSuccess,
  LoyaltyCard,
  Profile,
  createAddressSchema,
  idParamsSchema,
  updateAddressSchema,
  updateProfileSchema,
} from '@abaya/shared';
import type { RequestHandler } from 'express';
import { currentUser } from '../../middleware/auth';
import { validated } from '../../middleware/validate';
import { getCard } from '../loyalty/loyalty.service';
import * as addresses from './address.service';
import { updateProfile } from './user.service';

export const getProfile: RequestHandler = (req, res) => {
  res.json({ data: currentUser(req) } satisfies ApiSuccess<Profile>);
};

export const patchProfile: RequestHandler = async (req, res) => {
  const body = validated<typeof updateProfileSchema>(req, 'body');
  const data = await updateProfile(currentUser(req).id, body);
  res.json({ data } satisfies ApiSuccess<Profile>);
};

export const listAddresses: RequestHandler = async (req, res) => {
  const data = await addresses.listAddresses(currentUser(req).id);
  res.json({ data } satisfies ApiSuccess<Address[]>);
};

export const createAddress: RequestHandler = async (req, res) => {
  const body = validated<typeof createAddressSchema>(req, 'body');
  const data = await addresses.createAddress(currentUser(req).id, body);
  res.status(201).json({ data } satisfies ApiSuccess<Address>);
};

export const updateAddress: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const body = validated<typeof updateAddressSchema>(req, 'body');
  const data = await addresses.updateAddress(currentUser(req).id, id, body);
  res.json({ data } satisfies ApiSuccess<Address>);
};

export const deleteAddress: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  await addresses.deleteAddress(currentUser(req).id, id);
  res.status(204).end();
};

export const getLoyalty: RequestHandler = async (req, res) => {
  const data = await getCard(currentUser(req).id);
  res.json({ data } satisfies ApiSuccess<LoyaltyCard>);
};
