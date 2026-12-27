import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { customerRouter, loyaltyAdminRouter } from '../customer/customer.router';
import { auditRouter } from '../audit/audit.router';
import { adminBundleRouter } from '../bundle/bundle.admin.router';
import { adminCategoryRouter } from '../category/category.admin.router';
import { inventoryRouter } from '../inventory/inventory.router';
import { adminOrderRouter, dashboardRouter } from '../order/order.admin.router';
import { adminProductRouter } from '../product/product.admin.router';
import { pinRouter } from './pin.router';
import { roleRouter } from '../role/role.router';
import { returnsRouter } from '../returns/returns.router';
import { settingsRouter } from '../settings/settings.router';
import { staffRouter } from '../staff/staff.router';
import { adminShippingRouter } from '../shipping/shipping.admin.router';

/** /api/admin: needs a signed-in user here, and a permission on every route below. */
export const adminRouter = Router();

adminRouter.use(authenticate);
adminRouter.use('/dashboard', dashboardRouter);
adminRouter.use('/products', adminProductRouter);
adminRouter.use('/categories', adminCategoryRouter);
adminRouter.use('/bundles', adminBundleRouter);
adminRouter.use('/inventory', inventoryRouter);
adminRouter.use('/orders', adminOrderRouter);
adminRouter.use('/returns', returnsRouter);
adminRouter.use('/customers', customerRouter);
adminRouter.use('/loyalty', loyaltyAdminRouter);
adminRouter.use('/pin', pinRouter);
adminRouter.use('/shipping-zones', adminShippingRouter);
adminRouter.use('/settings', settingsRouter);
adminRouter.use('/audit-log', auditRouter);
adminRouter.use('/roles', roleRouter);
adminRouter.use('/users', staffRouter);
