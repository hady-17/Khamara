import { notFound } from 'next/navigation';

/** Sends unknown addresses to the store's own 404 page, in the right language. */
export default function UnknownPage() {
  notFound();
}
