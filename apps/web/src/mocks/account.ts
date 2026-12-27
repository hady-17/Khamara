import {
  ALL_PERMISSIONS,
  adjustPointsSchema,
  checkoutSchema,
  createAddressSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  type Address,
  type AdjustPointsInput,
  type AuthSession,
  type CheckoutInput,
  type CreateAddressInput,
  type LoginInput,
  type LoyaltyCard,
  type Order,
  type OrderStatus,
  type Profile,
  type RegisterInput,
  type RegisterResult,
  type UpdateProfileInput,
} from '@abaya/shared';
import { ApiRequestError, type OrderLine } from '../lib/api';
import { newId } from '../lib/utils';
import { createOrder } from './index';
import { products } from './products';
import { daysAgo, load, nextOrderNumber, save } from './storage';

// Pretend accounts, kept in this browser's localStorage. Passwords are never
// checked or stored, so nobody's real password ends up here: any password opens
// any account that exists.

type Account = { profile: Profile; addresses: Address[]; orders: Order[]; loyalty: LoyaltyCard };

const STORAGE_KEY = 'khamara-mock-accounts';
const DEMO_EMAIL = 'demo@khamara.test';
const OWNER_EMAIL = 'owner@khamara.test';

function newAccount(email: string, fullName: string): Account {
  return {
    profile: {
      id: newId(),
      email,
      phone: null,
      fullName,
      preferredLocale: 'ar',
      permissions: [],
    },
    addresses: [],
    orders: [],
    loyalty: {
      id: newId(),
      cardNumber: String(Math.floor(1e7 + Math.random() * 9e7)),
      pointsBalance: 0,
      transactions: [],
    },
  };
}

/** A customer with some history, so every account page has something to show. */
function demoAccount(): Account {
  const account = newAccount(DEMO_EMAIL, 'Lina Haddad');
  account.profile.phone = '+96170123456';
  const address: Address = {
    id: newId(),
    label: 'Home',
    line1: 'Sassine Street, Building 12',
    line2: 'Floor 3',
    city: 'Achrafieh',
    region: 'Beirut',
    isDefault: true,
  };
  account.addresses = [address];

  const order = (
    number: number,
    status: OrderStatus,
    days: number,
    pieces: [slug: string, size: string, quantity: number][],
  ): Order => {
    const lines = pieces.map(([slug, size, quantity]) => {
      const variants = products.find((p) => p.slug === slug)?.variants ?? [];
      return { variantId: variants.find((v) => v.size === size)?.id ?? '', quantity };
    });
    return {
      ...createOrder(
        {
          shippingZoneId: 'a0000000-0000-4000-8000-000000000001',
          sessionId: 'demo',
          contact: { fullName: account.profile.fullName, phone: '+96170123456' },
          address,
        },
        lines,
      ),
      orderNumber: String(number),
      status,
      createdAt: daysAgo(days),
      updatedAt: daysAgo(days),
    };
  };
  account.orders = [
    order(10042, 'SHIPPED', 2, [
      ['navy-satin-abaya', '56', 1],
      ['chiffon-hijab', 'One size', 2],
    ]),
    order(10017, 'DELIVERED', 41, [['classic-crepe-abaya', '56', 1]]),
    order(10009, 'CANCELLED', 73, [['beaded-edge-abaya', '54', 1]]),
  ];

  account.loyalty.pointsBalance = 65;
  account.loyalty.transactions = [
    { points: 20, type: 'MANUAL' as const, note: null, createdAt: daysAgo(30) },
    { points: 45, type: 'EARN' as const, note: null, createdAt: daysAgo(40) },
  ].map((tx) => ({ id: newId(), ...tx }));
  return account;
}

/** The store's owner, who can open the admin. */
function ownerAccount(): Account {
  const account = newAccount(OWNER_EMAIL, 'Store Owner');
  account.profile.permissions = [...ALL_PERMISSIONS];
  return account;
}

function readAll(): Account[] {
  const accounts = load(STORAGE_KEY, () => [demoAccount()]);
  // Added separately, for browsers that saved their accounts before there was an admin.
  if (!accounts.some((a) => a.profile.email === OWNER_EMAIL)) {
    accounts.push(ownerAccount());
    writeAll(accounts);
  }
  return accounts;
}

const writeAll = (accounts: Account[]) => save(STORAGE_KEY, accounts);

/** Every account's orders, for the admin. */
export const allAccountOrders = () =>
  readAll().flatMap((a) => a.orders.map((order) => ({ order, email: a.profile.email })));

/** Replaces an order on whichever account it belongs to. */
export const replaceAccountOrder = (order: Order) =>
  writeAll(
    readAll().map((a) => ({ ...a, orders: a.orders.map((o) => (o.id === order.id ? order : o)) })),
  );

/** Runs `change` on one account and saves the result. */
function withAccount<T>(userId: string, change: (account: Account) => T): T {
  const accounts = readAll();
  const account = accounts.find((a) => a.profile.id === userId);
  if (!account) throw new ApiRequestError(401, 'UNAUTHORIZED', 'No such account');
  const result = change(account);
  writeAll(accounts);
  return result;
}

const sessionFor = ({ profile }: Account): AuthSession => ({
  accessToken: 'mock',
  refreshToken: 'mock',
  expiresAt: daysAgo(-365),
  user: profile,
});

export function login(input: LoginInput): AuthSession {
  const { email } = loginSchema.parse(input);
  const account = readAll().find((a) => a.profile.email === email);
  if (!account) throw new ApiRequestError(401, 'INVALID_CREDENTIALS', 'Wrong email or password');
  return sessionFor(account);
}

/** The mock reset link carries the code "mock" and opens the demo account. */
export function resetPassword(input: { tokenHash: string; password: string }): AuthSession {
  const { tokenHash } = resetPasswordSchema.parse(input);
  const account = readAll().find((a) => a.profile.email === DEMO_EMAIL);
  if (tokenHash !== 'mock' || !account) {
    throw new ApiRequestError(
      400,
      'INVALID_RESET_LINK',
      'This reset link is invalid or has expired',
    );
  }
  return sessionFor(account);
}

export function register(input: RegisterInput): RegisterResult {
  const { email, fullName } = registerSchema.parse(input);
  const accounts = readAll();
  // Like the API, which doesn't reveal that an email already has an account.
  if (accounts.some((a) => a.profile.email === email)) return { session: null };
  const account = newAccount(email, fullName);
  writeAll([...accounts, account]);
  return { session: sessionFor(account) };
}

export const updateProfile = (userId: string, input: UpdateProfileInput): Profile =>
  withAccount(userId, (account) => {
    account.profile = { ...account.profile, ...updateProfileSchema.parse(input) };
    return account.profile;
  });

export const getAddresses = (userId: string) => withAccount(userId, (a) => a.addresses);

export const saveAddress = (userId: string, input: CreateAddressInput, id?: string): void =>
  withAccount(userId, (account) => {
    const address = { ...createAddressSchema.parse(input), id: id ?? newId() };
    // There's always exactly one default.
    const others = account.addresses.filter((a) => a.id !== id);
    address.isDefault ||= !others.some((a) => a.isDefault);
    const isKnown = account.addresses.some((a) => a.id === id);
    const next = isKnown
      ? account.addresses.map((a) => (a.id === id ? address : a))
      : [...account.addresses, address];
    account.addresses = next.map((a) =>
      a === address ? a : { ...a, isDefault: a.isDefault && !address.isDefault },
    );
  });

export const deleteAddress = (userId: string, id: string): void =>
  withAccount(userId, (account) => {
    account.addresses = account.addresses.filter((a) => a.id !== id);
    const [first] = account.addresses;
    if (first && !account.addresses.some((a) => a.isDefault)) first.isDefault = true;
  });

export const getOrders = (userId: string) => withAccount(userId, (a) => a.orders);

export const getLoyaltyCard = (userId: string) => withAccount(userId, (a) => a.loyalty);

// ---------- Admin: customer listing ----------

export type CustomerSummary = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  orderCount: number;
  /** Total cents spent (cancelled and returned orders excluded). */
  totalSpent: number;
  pointsBalance: number;
};

export function listCustomerSummaries(q?: string): CustomerSummary[] {
  const countable: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];
  return readAll()
    .filter((a) => a.profile.email !== OWNER_EMAIL && a.profile.permissions.length === 0)
    .map((a) => ({
      id: a.profile.id,
      fullName: a.profile.fullName,
      email: a.profile.email ?? '',
      phone: a.profile.phone,
      orderCount: a.orders.length,
      totalSpent: a.orders
        .filter((o) => countable.includes(o.status))
        .reduce((sum, o) => sum + o.total, 0),
      pointsBalance: a.loyalty.pointsBalance,
    }))
    .filter(
      (c) =>
        !q ||
        [c.fullName, c.email, c.phone ?? ''].join(' ').toLowerCase().includes(q.toLowerCase()),
    );
}

export type CustomerDetail = { profile: Profile; orders: Order[]; loyalty: LoyaltyCard };

export function getCustomerDetail(userId: string): CustomerDetail {
  const accounts = readAll();
  const account = accounts.find((a) => a.profile.id === userId);
  if (!account) throw new ApiRequestError(404, 'NOT_FOUND', 'Customer not found');
  return { profile: account.profile, orders: account.orders, loyalty: account.loyalty };
}

export function adjustCustomerPoints(userId: string, input: AdjustPointsInput): LoyaltyCard {
  const { points, note } = adjustPointsSchema.parse(input);
  return withAccount(userId, (account) => {
    account.loyalty.pointsBalance += points;
    account.loyalty.transactions = [
      {
        id: newId(),
        points,
        type: 'MANUAL',
        note,
        createdAt: new Date().toISOString(),
      },
      ...account.loyalty.transactions,
    ];
    return account.loyalty;
  });
}

export const placeOrder = (userId: string, input: CheckoutInput, lines: OrderLine[]): Order =>
  withAccount(userId, (account) => {
    const parsed = checkoutSchema.parse(input);
    const address =
      'address' in parsed
        ? parsed.address
        : account.addresses.find((a) => a.id === parsed.addressId);
    const { fullName, phone } = account.profile;
    if (!address || !phone) throw new ApiRequestError(400, 'BAD_REQUEST', 'Missing details');

    const { shippingZoneId, notes } = parsed;
    const order = {
      ...createOrder(
        { shippingZoneId, notes, sessionId: userId, address, contact: { fullName, phone } },
        lines,
      ),
      orderNumber: nextOrderNumber(),
    };
    account.orders = [order, ...account.orders];
    return order;
  });

// ---------- Admin: who has a role ----------

export type AccountSummary = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
};

const summary = ({ profile: p }: Account): AccountSummary => ({
  id: p.id,
  fullName: p.fullName,
  email: p.email,
  phone: p.phone,
});

/** The store's owner, who the mock staff list starts with. */
export const ownerSummary = (): AccountSummary =>
  summary(readAll().find((a) => a.profile.email === OWNER_EMAIL) ?? ownerAccount());

export const accountById = (id: string): AccountSummary | undefined => {
  const found = readAll().find((a) => a.profile.id === id);
  return found && summary(found);
};

export const accountByEmail = (email: string): AccountSummary | undefined => {
  const found = readAll().find((a) => a.profile.email?.toLowerCase() === email.toLowerCase());
  return found && summary(found);
};

/** What the account may do in the admin, as of its next sign-in. */
export const setAccountPermissions = (userId: string, permissions: string[]): void =>
  withAccount(userId, (a) => {
    a.profile.permissions = permissions;
  });
