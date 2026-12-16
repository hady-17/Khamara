-- Items stay in the cart after their stock hold ends. NULL = not holding stock.
ALTER TABLE "cart_items" ALTER COLUMN "hold_expires_at" DROP NOT NULL;
