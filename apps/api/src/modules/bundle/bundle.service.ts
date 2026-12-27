import { type Prisma, prisma } from '@abaya/db';
import type { Bundle } from '@abaya/shared';
import { HttpError } from '../../lib/http-error';
import { bundleInclude, toBundle } from './bundle.mapper';

/** The shop shows a bundle that is on, with every product in it on too. */
const shown = {
  isActive: true,
  items: { some: {}, every: { product: { isActive: true } } },
} satisfies Prisma.BundleWhereInput;

/** There are only a handful, so they come in one list. */
const MOST_SHOWN = 100;

export async function listBundles(): Promise<Bundle[]> {
  const bundles = await prisma.bundle.findMany({
    where: shown,
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    take: MOST_SHOWN,
    include: bundleInclude,
  });
  return bundles.map(toBundle);
}

export async function getBundleBySlug(slug: string): Promise<Bundle> {
  const bundle = await prisma.bundle.findFirst({
    where: { ...shown, slug },
    include: bundleInclude,
  });
  if (!bundle) throw HttpError.notFound('Bundle not found');
  return toBundle(bundle);
}
