# Wildlings Cards

## Publish on GitHub Pages
1. Create a repository and upload all files from this folder to its root.
2. Settings → Pages → Deploy from a branch → `main`, `/ (root)` → Save.
3. Open the address shown there. On a phone use "Add to Home screen".

The game is saved in the browser. Use Settings → Backup to move it to another device.
The collection has 360 species across twelve elements. The Battle screen has 13 routes, including two guaranteed legendary boss duels. Coin transfers between players are not part of the game; trade coins can be earned in battles and spent on card listings.

## Trades with Supabase
1. In Supabase, open Authentication → Providers and enable Anonymous sign-ins.
2. Open SQL Editor and run all of `supabase-setup.sql`. If you already ran an earlier copy, run this updated file again to remove the unused coin transfer functions and account codes.
3. Keep `supabase-config.js` with the project URL and publishable key in the site files. A publishable key is intended for browser use; never use a service-role or secret key here.
4. Publish/redeploy the site, then open Trades. Each browser gets an anonymous trade account. The first connection seeds its trade wallet from that browser's current coin balance.

Trade coins are a separate server-side balance after first connection. Listings escrow the card in the trade database; cancelling returns it. The game save remains local to each browser, so players should keep a backup. Anonymous trade accounts are tied to the browser and cannot be recovered if browser storage is cleared.

## Accounts
1. Run `supabase-accounts.sql` once in the Supabase SQL Editor.
2. In Authentication → Providers → Email keep Email enabled and turn **Confirm email** off.
3. In the game open Account and create an account. There is no password reset in the game.

## Friend duels
Run `supabase-duels.sql` once in the Supabase SQL Editor. In the game open Battle, choose a team, then one player creates a room and the other types its code. Duels give no coins or XP. Teams are sent by each player's device, so this is meant for playing with friends.
