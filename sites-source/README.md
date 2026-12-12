# ODD OBJECTS Sites

The storefront and admin are separate Next.js projects in `storefront/` and `admin/`. Both use static export.

To move them to a different ChatGPT account or workspace, create a new Site for each project in the destination workspace. Set each Site's own project ID in its hosting manifest and declare `out` as the static directory. Run `npm ci` and `npm run build` from each project root. Publish each build to its corresponding Site and keep Admin access restricted.

The projects use the existing Supabase backend by default. The example environment files document how to point a build at a different Supabase project. Keep service-role keys out of client builds. For a different storefront URL, review the Admin's storefront link and verify storefront and Admin functionality before switching over.

## Admin and storefront checks

Run `node --experimental-strip-types --test sites-source/tests/*.test.mjs` from the repository root using Node 22.13 or later. These tests use synthetic data and make no network requests. Run `npm ci`, `npm run typecheck` and `npm run build` in each app directory before releasing a change.

The storefront’s `/admin/` bookmark links to the separate private Admin site. Set `NEXT_PUBLIC_ADMIN_URL` on the storefront build if that site moves. Admin uses `NEXT_PUBLIC_STOREFRONT_URL` for customer resume links, previews and the shop shortcut. Use the public shop origin there. Keep the same Supabase project on both builds.

Release the private Admin build before the storefront build. Check the admin login and customer link using a test order in staging. Order and inventory updates use the last displayed timestamp or stock count. Drop settings compare against a fresh read before saving. The read and save are separate requests, so avoid editing the same drop simultaneously in multiple tabs.
