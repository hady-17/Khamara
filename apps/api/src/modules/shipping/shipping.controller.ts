import type { ApiSuccess, ShippingZone } from '@abaya/shared';
import type { RequestHandler } from 'express';
import { listActiveZones } from './shipping.service';

export const list: RequestHandler = async (_req, res) => {
  res.json({ data: await listActiveZones() } satisfies ApiSuccess<ShippingZone[]>);
};
