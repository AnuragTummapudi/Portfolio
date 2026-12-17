# Anurag Tummapudi

Run `npm ci`, then `npm run dev`. Check changes with `npm run lint` and `npm run build`. Use `npm start` for a local production preview.

The homepage is in [src/app/page.tsx](src/app/page.tsx). The first-visit introduction plays once per tab session. Open a fresh tab to replay it. Deep links and reduced-motion sessions skip the introduction.

## Updating the site

- Edit projects, contact details, jobs, roles, hackathon placements and IPLAuction.fun users in [portfolio.ts](src/data/portfolio.ts).
- Add a WebP file to `public/photos/`, import it in [portfolio.ts](src/data/portfolio.ts), and add it to `memories` with an event name, caption and descriptive alt text. The strip adapts to the number of photos. The album shows the complete frame.
- Site links and screenshots live together in `sites`. Replace the corresponding WebP under `public/projects/` to update both the project and its hover preview. The current captures use a 1440 × 875 desktop viewport. Ari and Quiet Protocol use their repository images. Aisle, ENSwap and Rescu3 show their README pages. The IndusLabs AI logo comes from the [company LinkedIn page](https://in.linkedin.com/company/induslabs-ai).
- Add Markdown files under `content/` and their entries to [writing.ts](src/lib/writing.ts). Match the filename to the slug. Set `draft: true` to hide a post and exclude it from routing. Local images use normal Markdown syntax. A link ending in `.mp4` embeds a video. Fenced code blocks accept a language name for highlighting.
- The header uses Besley, the navigation and supporting text use Switzer, and handwritten captions use Caveat. Switzer is served locally from the variable webfont distributed by [Fontshare](https://www.fontshare.com/fonts/switzer). Besley and Caveat are bundled via Fontsource.
- The forest spring uses two WebP panoramas and an animated canvas. Run `node scripts/landscapes.mjs` to rebuild the coast and both edge masks. See the [artwork notes](ARTWORK.md) for the source images and prompts.

## Day and night

Use the dock, the light through the forest canopy or the sun and moon on the coast to change the theme. The first visit uses light mode. A small script restores the saved `portfolio-theme` from local storage before the page paints.

The first click, tap or keyboard activation starts local sound effects and ambience for the visible scene. Muting with the dock speaker keeps the page quiet on later clicks and visits until sound is enabled again. Tap the fox to send the butterfly flying, or touch the falls, spring, flowers and trees. Navigation, photo and copy controls each have their own sounds. On the coast, try the boat, lighthouse, flowers and horse. Keyboard users can tab through these buttons and activate them with Enter or Space. Reduced motion keeps the scenery still and skips the cloud transition.

## Horse portfolio

The rider and “Explore my other world” open [the ride](/ride) through the cloud transition. In the ride header, Simple view returns to the main introduction. On phones, use the left arrow. The music stops without changing the saved preference. Next serves the static Astro export in `public/ride`. The export works without a second server. The adjacent `Horse_portfolio` source folder is a separate Git repository. After editing its source, run `npm run build:ride` from the portfolio root to refresh the export. The script uses the dependencies installed in that folder and replaces the generated directory.

The cloud transition and ride ambience default to on. Explicitly muting the dock suppresses both ride audio channels. The soundtrack starts on the horse's first forward movement. The race invitation pauses the trail music. Returning to Contact restores the prior playback state unless the visitor changed music during the race. Ambience and Music have independent controls during the ride, and M toggles the music. A browser may require an extra tap for audio when opening the ride directly. Check the supplied track's public hosting rights before deploying.

## Optional environment variables

| Variable                                             | Purpose                                                                                                                     |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`                               | Absolute production origin for shared links. Defaults to the Vercel production domain when available.                       |
| `NEXT_PUBLIC_GAME_URL`                               | Optional override for the default `/ride` destination after the cloud transition. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Server-only credentials for a persistent counter on Vercel. The key is `portfolio:visits`.                                  |

Configure public variables before building. Keep credentials in the hosting provider's environment or in an ignored `.env.local` file.

A visit is a browser session with a rolling 30-minute timeout. An HTTP-only cookie prevents duplicate counts during navigation. The counter filters common crawler user agents and cross-site browser requests. It stores only an aggregate total. A single local server uses the size of an ignored `.visits` file as its counter. On Vercel the counter stays hidden until Redis is configured. Local and hosted totals are independent.
