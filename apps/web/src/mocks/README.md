# Mock data

With `NEXT_PUBLIC_USE_MOCK=true` in the root `.env`, `src/lib/api.ts` answers from this folder
instead of calling the API. Types come from `@abaya/shared`, and filtering, sorting and search
follow the API's rules.

- `products.ts`: the catalogue. Add a product by adding an entry to `SPECS`.
- `categories.ts`, `shipping.ts`: same data as `packages/db/prisma/seed.ts`.
- `bundles.ts`: two sample bundles for the shop, and the admin's own copy of them in localStorage. Changes made in the mock admin stay in the admin, as with shipping zones.
- `audit.ts`: a fixed audit trail for the admin's audit log. Changes made in the mock admin aren't added to it.
- `index.ts`: listing, search and a pretend checkout. Orders aren't saved or sent.

## Photos

`public/images/products` holds stock photos from [Pexels](https://www.pexels.com/license/), used as
stand-ins. Replace them with the store's own photos before launch: the models aren't wearing
Khamara's products.

| Files                                               | Pexels photo ids                       |
| --------------------------------------------------- | -------------------------------------- |
| `ivory-panel-*`                                     | 13776526, 13776525, 13776529, 13776527 |
| `amber-trim-*`                                      | 13791247, 13791249, 13791248, 13791250 |
| `black-crepe-*`                                     | 13791311, 13791306, 13791314           |
| `lace-evening-*`                                    | 13791309, 13791307, 13791312, 13791310 |
| `navy-satin-*`                                      | 13791336, 13791328, 13791333, 13791330 |
| `beaded-trim-*`                                     | 13791329, 13791332, 13791331, 13791335 |
| `sky-satin-*`                                       | 13791569, 13791573, 13791571, 13791570 |
| `emerald-*`                                         | 13996165, 13996217                     |
| `olive-gown-1`                                      | 15751052                               |
| `hijab-sand-1`, `hijab-blush-1`, `hijab-burgundy-1` | 5125334, 8575819, 36211841             |

A photo's page is `https://www.pexels.com/photo/<id>/`.
