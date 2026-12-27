import type {
  AdminProductSummary,
  ApiSuccess,
  Paginated,
  ProductDetail,
  adminProductListQuerySchema,
  changeGuardSchema,
  createProductSchema,
  createVariantSchema,
  idParamsSchema,
  productImageInputSchema,
  updateProductImageRequestSchema,
  updateProductRequestSchema,
  updateVariantRequestSchema,
  uploadProductImageQuerySchema,
} from '@abaya/shared';
import type { RequestHandler, Response } from 'express';
import { actorFrom } from '../../lib/audit';
import { HttpError } from '../../lib/http-error';
import { validated } from '../../middleware/validate';
import * as service from './product.admin.service';
import type { imageParamsSchema, variantParamsSchema } from './product.admin.validator';

// Every change answers with the whole product, so the admin screen can just replace its copy.
const send = (res: Response, data: ProductDetail, status = 200) => {
  res.status(status).json({ data } satisfies ApiSuccess<ProductDetail>);
};

export const list: RequestHandler = async (req, res) => {
  const query = validated<typeof adminProductListQuerySchema>(req, 'query');
  res.json((await service.listProducts(query)) satisfies Paginated<AdminProductSummary>);
};

export const get: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  send(res, await service.getProduct(id));
};

export const create: RequestHandler = async (req, res) => {
  const body = validated<typeof createProductSchema>(req, 'body');
  send(res, await service.createProduct(body, actorFrom(req)), 201);
};

export const update: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const { pin, reason, ...changes } = validated<typeof updateProductRequestSchema>(req, 'body');
  send(res, await service.updateProduct(id, changes, { pin, reason }, actorFrom(req)));
};

export const remove: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const guard = validated<typeof changeGuardSchema>(req, 'body');
  await service.deleteProduct(id, guard, actorFrom(req));
  res.status(204).end();
};

export const addVariant: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const body = validated<typeof createVariantSchema>(req, 'body');
  send(res, await service.addVariant(id, body, actorFrom(req)), 201);
};

export const updateVariant: RequestHandler = async (req, res) => {
  const { id, variantId } = validated<typeof variantParamsSchema>(req, 'params');
  const { pin, reason, ...changes } = validated<typeof updateVariantRequestSchema>(req, 'body');
  send(res, await service.updateVariant(id, variantId, changes, { pin, reason }, actorFrom(req)));
};

export const removeVariant: RequestHandler = async (req, res) => {
  const { id, variantId } = validated<typeof variantParamsSchema>(req, 'params');
  const guard = validated<typeof changeGuardSchema>(req, 'body');
  send(res, await service.deleteVariant(id, variantId, guard, actorFrom(req)));
};

export const addImage: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const body = validated<typeof productImageInputSchema>(req, 'body');
  send(res, await service.addImage(id, body, actorFrom(req)), 201);
};

/** The body is the file itself, not a form: fetch(url, { method: 'POST', body: file }). */
export const uploadImage: RequestHandler = async (req, res) => {
  const { id } = validated<typeof idParamsSchema>(req, 'params');
  const { variantId } = validated<typeof uploadProductImageQuerySchema>(req, 'query');
  const file: unknown = req.body; // only a Buffer if the Content-Type was an accepted one
  if (!Buffer.isBuffer(file) || !file.length) {
    throw new HttpError(
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      'Send a JPEG, PNG or WebP file as the request body',
    );
  }
  send(res, await service.uploadImage(id, file, variantId ?? null, actorFrom(req)), 201);
};

export const updateImage: RequestHandler = async (req, res) => {
  const { id, imageId } = validated<typeof imageParamsSchema>(req, 'params');
  const { pin, reason, ...changes } = validated<typeof updateProductImageRequestSchema>(
    req,
    'body',
  );
  send(res, await service.updateImage(id, imageId, changes, { pin, reason }, actorFrom(req)));
};

export const removeImage: RequestHandler = async (req, res) => {
  const { id, imageId } = validated<typeof imageParamsSchema>(req, 'params');
  const guard = validated<typeof changeGuardSchema>(req, 'body');
  send(res, await service.deleteImage(id, imageId, guard, actorFrom(req)));
};
