# Rampline 1v1

The game plus its multiplayer server, ready for Cloudflare's free plan.

## Put it online (nothing to install)

1. On github.com, make a new private repository named `rampline`.
2. On its page choose "uploading an existing file", drag in everything inside this folder, and press "Commit changes".
3. Make a free account at https://dash.cloudflare.com/sign-up
4. In Cloudflare open Workers & Pages, then Create application, then "Import a repository". Connect GitHub and pick `rampline`.
5. Keep the project name `rampline`, leave the build command empty, keep the deploy command `npx wrangler deploy`, and press "Save and Deploy".

Your link appears when the build finishes, like `https://rampline.your-name.workers.dev`. Anyone can open it and play, with no account.

If you do have Node.js 22 or newer, this works instead: `npm install`, `npx wrangler login`, `npx wrangler deploy`.

## Update it later

Upload the changed files to the GitHub repository. Cloudflare rebuilds the site by itself.

## How multiplayer works

- Quick match pairs two waiting players. Their messages go through the server, so strangers never see each other's IP address.
- Friend codes and invite links connect the two players directly when their networks allow it, and fall back to the server when they do not.
- The server stores nothing. There are no accounts, names or chat.
- Each player's own browser decides its hits and damage, so a determined cheater could cheat. Fix that before adding rankings or prizes.

## Files

- `worker.js`: matchmaking and message passing
- `public/`: the game
- `wrangler.jsonc`: Cloudflare settings
