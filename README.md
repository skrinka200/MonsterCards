# Wildlings Cards

## Publish on GitHub Pages
1. Create a repository and upload all files from this folder to its root.
2. Settings → Pages → Deploy from a branch → `main`, `/ (root)` → Save.
3. Open the address shown there. On a phone use "Add to Home screen".

The game is saved in the browser. Use Settings → Backup to move it to another device.
The collection has 90 species across nine elements. Trade listing and coin transfer use in-game full-screen forms. The trade account shows a unique code for receiving coins, and transfers ask for confirmation before sending.

## Trades with Supabase
1. In Supabase, open Authentication → Providers and enable Anonymous sign-ins.
2. Open SQL Editor and run all of `supabase-setup.sql`. If you already ran an earlier copy, run this updated file again to add account codes and coin transfers.
3. Keep `supabase-config.js` with the project URL and publishable key in the site files. A publishable key is intended for browser use; never use a service-role or secret key here.
4. Publish/redeploy the site, then open Trades. Each browser gets an anonymous trade account. The first connection seeds its trade wallet from that browser's current coin balance.

Trade coins are a separate server-side balance after first connection. Listings escrow the card in the trade database; cancelling returns it. The Account screen shows a unique code players can use to send coins to each other. The game save remains local to each browser, so players should keep a backup. Anonymous trade accounts are tied to the browser and cannot be recovered if browser storage is cleared.
