import compression from 'compression';
import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import { httpLogger } from '@abaya/logger';
import { corsOptions } from './config/cors';
import { env } from './config/env';
import { apiLimiter } from './config/rate-limit';
import { errorHandler, notFound } from './middleware/error-handler';
import { logger } from './lib/logger';
import { requestId } from './middleware/request-id';
import { adminRouter } from './modules/admin/admin.router';
import { authRouter } from './modules/auth/auth.router';
import { cartRouter } from './modules/cart/cart.router';
import { bundleRouter } from './modules/bundle/bundle.router';
import { categoryRouter } from './modules/category/category.router';
import { checkoutRouter } from './modules/checkout/checkout.router';
import { healthRouter } from './modules/health/health.router';
import { productRouter } from './modules/product/product.router';
import { shippingRouter } from './modules/shipping/shipping.router';
import { userRouter } from './modules/user/user.router';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  // Behind the host's proxy: real client IP for rate limiting. Set per host (see TRUST_PROXY).
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(requestId);
  app.use(httpLogger(logger, { ignorePaths: ['/api/health'] }));
  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));

  const api = Router();
  api.use(apiLimiter);
  api.use('/health', healthRouter);
  api.use('/auth', authRouter);
  api.use('/account', userRouter);
  api.use('/products', productRouter);
  api.use('/categories', categoryRouter);
  api.use('/bundles', bundleRouter);
  api.use('/cart', cartRouter);
  api.use('/shipping-zones', shippingRouter);
  api.use('/checkout', checkoutRouter);
  api.use('/admin', adminRouter);

  app.use('/api', api);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
