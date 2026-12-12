import type {Metadata} from 'next';
import Link from 'next/link';

export const metadata:Metadata={title:'Store administration',robots:{index:false,follow:false}};

// This public export used to include an independent, older order editor.
// Keep existing bookmarks useful without maintaining a second write path.
const adminUrl=process.env.NEXT_PUBLIC_ADMIN_URL||'https://odd-objects-craft-store-admin.workspace-073240.chatgpt.site/admin/';

export default function AdminLink(){
  return <main className="admin-page">
    <section className="admin-panel">
      <h1>Store administration</h1>
      <p>Sign in to the private admin site to manage orders, inventory and drops.</p>
      <a className="admin-action admin-link-button" href={adminUrl} rel="noreferrer">Open Craft Store Admin</a>
      <p><Link href="/">Back to the shop</Link></p>
    </section>
  </main>;
}
