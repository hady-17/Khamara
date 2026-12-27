import type { GuestCheckoutInput, LebanonRegion, Order, OrderStatus } from '@abaya/shared';
import type { AdminOrder, OrderEvent } from '../lib/admin';
import type { OrderLine } from '../lib/api';
import { newId } from '../lib/utils';
import { allAccountOrders, replaceAccountOrder } from './account';
import { createOrder } from './index';
import { products } from './products';
import { shippingZones } from './shipping';
import { daysAgo, load, nextOrderNumber, save } from './storage';

// Guest orders, with two months of made-up history so the admin has something to
// show. Orders placed from an account stay with that account (account.ts).

const KEY = 'khamara-mock-guest-orders';

/** What's stored: an order may also carry what only the admin sees. */
type StoredOrder = Order & Partial<Pick<AdminOrder, 'email' | 'cancelReason' | 'events'>>;

type Person = [name: string, region: LebanonRegion, city: string, street: string];
const FIRST_PERSON: Person = ['Rana Mansour', 'Beirut', 'Hamra', 'Makdisi Street, Building 8'];
const PEOPLE: Person[] = [
  FIRST_PERSON,
  ['Maya Saad', 'Mount Lebanon', 'Jounieh', 'Sea Road, Building 21'],
  ['نور الحسن', 'South', 'صيدا', 'شارع رياض الصلح، بناية 5'],
  ['Zeina Fakhoury', 'Beirut', 'Verdun', 'Rachid Karami Street, Building 3'],
  ['هبة يوسف', 'North', 'طرابلس', 'شارع عزمي، بناية 14'],
  ['Dima Rahme', 'Bekaa', 'Zahle', 'Boulevard, Building 40'],
  ['سمر قاسم', 'Nabatieh', 'النبطية', 'الشارع العام، بناية 2'],
  ['Carla Aoun', 'Mount Lebanon', 'Baabda', 'Palace Road, Building 11'],
];

/** The same "random" numbers in every browser, so the mock data is always alike. */
function sequence(seed: number) {
  let state = seed;
  return (below: number) => {
    state = (state * 48271) % 2147483647;
    return state % below;
  };
}

const FLOW: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];

/** How far an order this old has usually got. */
const typicalStatus = (age: number, roll: number): OrderStatus => {
  if (roll === 0) return 'CANCELLED';
  if (age < 1) return 'PENDING';
  if (age < 2) return 'CONFIRMED';
  if (age < 3) return 'PROCESSING';
  return age < 5 ? 'SHIPPED' : 'DELIVERED';
};

function history(): StoredOrder[] {
  const pick = sequence(20261);
  const variants = products.flatMap((p) => p.variants.filter((v) => v.availableQuantity > 1));
  const orders: StoredOrder[] = [];
  let number = 10050;

  for (let day = 59; day >= 0; day--) {
    // Busier towards the weekend, and growing a little over time.
    const weekday = new Date(daysAgo(day)).getDay();
    const count = pick(3) + (weekday >= 4 ? 1 : 0) + (day < 30 ? pick(2) : 0);
    for (let i = 0; i < count; i++) {
      const [fullName, region, city, line1] = PEOPLE[pick(PEOPLE.length)] ?? FIRST_PERSON;
      const zone = shippingZones.find((z) => z.regions.includes(region));
      const variantIds = new Set([0, pick(2)].map(() => variants[pick(variants.length)]?.id ?? ''));
      const status = typicalStatus(day, pick(12));
      // At least an hour old, so an order placed right now is always the newest.
      const placed = daysAgo(day + (1 + pick(10)) / 24);
      orders.push({
        ...createOrder(
          {
            sessionId: 'history',
            shippingZoneId: zone?.id ?? '',
            contact: { fullName, phone: `70 ${100 + pick(900)} ${100 + pick(900)}` },
            address: { region, city, line1 },
          },
          [...variantIds].map((variantId) => ({ variantId, quantity: 1 })),
        ),
        orderNumber: String(number++),
        status,
        createdAt: placed,
        updatedAt: placed,
        cancelReason: status === 'CANCELLED' ? 'Customer changed their mind' : null,
      });
    }
  }
  return orders;
}

const readGuests = () => load<StoredOrder[]>(KEY, history);

/** Directly stores a pre-built order (admin manual order creation). */
export function storeGuestOrder(order: AdminOrder): void {
  save(KEY, [...readGuests(), order]);
}

export function placeGuestOrder(input: GuestCheckoutInput, lines: OrderLine[]): Order {
  const order: StoredOrder = {
    ...createOrder(input, lines),
    orderNumber: nextOrderNumber(),
    email: input.contact.email ?? null,
  };
  save(KEY, [...readGuests(), order]);
  return order;
}

/** The steps an order must have gone through, when they weren't recorded one by one. */
function assumedEvents({ status, createdAt, updatedAt }: Order): OrderEvent[] {
  const event = (toStatus: OrderStatus, at: string): OrderEvent => ({
    id: `${toStatus}-${at}`,
    toStatus,
    note: null,
    createdAt: at,
  });
  const steps = [event('PENDING', createdAt)];
  if (status === 'CANCELLED') return [...steps, event('CANCELLED', updatedAt)];
  for (const [i, step] of FLOW.slice(1, FLOW.indexOf(status) + 1).entries()) {
    // Most of a day apart
    const at = Math.min(Date.parse(createdAt) + (i + 1) * 72_000_000, Date.now());
    steps.push(event(step, new Date(at).toISOString()));
  }
  return steps;
}

/** Every order in the store, newest first. */
export function allOrders(): AdminOrder[] {
  const guests = readGuests().map((order) => ({ order, email: order.email ?? null }));
  const members: { order: StoredOrder; email: string | null }[] = allAccountOrders();
  return [...guests, ...members]
    .map(({ order, email }) => ({
      ...order,
      email,
      cancelReason: order.cancelReason ?? null,
      events: order.events ?? assumedEvents(order),
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function replaceOrder(order: AdminOrder) {
  const guests = readGuests();
  if (!guests.some((o) => o.id === order.id)) return replaceAccountOrder(order);
  save(
    KEY,
    guests.map((o) => (o.id === order.id ? order : o)),
  );
}

export const newEvent = (toStatus: OrderStatus, note: string | null): OrderEvent => ({
  id: newId(),
  toStatus,
  note,
  createdAt: new Date().toISOString(),
});
