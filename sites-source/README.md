# ODD OBJECTS Sites

The storefront and admin are separate Next.js projects in `storefront/` and `admin/`. Both use static export.

To move them to a different ChatGPT account or workspace, create a new Site for each project in the destination workspace. Set each Site's own project ID in its hosting manifest and declare `out` as the static directory. Run `npm ci` and `npm run build` from each project root. Publish each build to its corresponding Site and keep Admin access restricted.

The projects use the existing Supabase backend by default. The example environment files document how to point a build at a different Supabase project. Keep service-role keys out of client builds. For a different storefront URL, review the Admin's storefront link and verify storefront and Admin functionality before switching over.
