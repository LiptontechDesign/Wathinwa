# Wathinwa shopping list

A mobile shopping checklist for the family celebration in Nyeri. Open index.html using any static web server. In Vercel, import this repository with the Other preset, root directory ./ and no build step.

The shopping quantities are fixed. Enter a total or switch to unit price, then tick the item to count it as spent. Tapping a product image opens a larger reference. Product images are illustrative and packaging may differ.

Without a private family link, prices and checkmarks remain in browser local storage. Export the CSV from the menu to keep a separate record. No live shopping progress is stored in this repository.

## Shared family list (Vercel)

1. Deploy this repository on Vercel. Connect a **private** Vercel Blob store to the project's production environment. Do not create a public store or place storage credentials in frontend code.
2. Add a production environment variable named `WATHINWA_SHARE_TOKEN` containing a randomly generated URL-safe secret of at least 24 characters (for example, generate one with Node.js crypto using 32 random bytes encoded as base64url). Redeploy after configuring both the store and token.
3. On the phone with the latest existing shopping progress, open the site's URL followed by `#share=YOUR_SECRET`. The first authorized visit initializes the empty shared list using that phone's current shopping progress. Once connected, forward the same private link to family members only. Never publish it. Each connected phone automatically waits for updates and polls every 15 seconds while the page is visible; new edits are sent immediately after a short typing delay. When the connection is unavailable, changes are queued locally and retried.
4. Confirm the status shows “Shared · up to date” and test from two different devices before using it. The unshared ordinary link retains the original local-only behavior. Anyone with the family link can change the shared list; rotate the secret if its link is disclosed.

The server merges per-item edits and uses conditional writes to prevent overwriting another phone's different-item changes. If two people edit the same item, the last accepted edit wins. Reset affects all connected phones; the undo backup is local to the phone that reset the list.
