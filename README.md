# G_T_A  6 (7)

A single-player 3D arcade game set in Port Sol. Six robberies, foot pursuits, patrol cars, and a helicopter share a city with beachfront hotels, parks, downtown towers, and stunt ramps.

## Play

[Save the single HTML launcher](https://raw.githubusercontent.com/connorgentile113-png/g-t-a-6-7/main/index.html) and open it in a browser that supports WebGL 2. Keep an internet connection available. The launcher fetches the artwork, font files, and bundled game from this repository through jsDelivr. It can fall back to GitHub.

Start at Palm Mart. Walk to the gold ring at the register and hold **E**. Return to the red coupe and tap **E** to get in. The robbery pays when the escape meter fills. Getting busted or wrecking your car forfeits the take and costs up to $150.

The map lists each store and its payout. Pick a store between pursuits, click the map to set a waypoint, or use the zoom buttons and drag to explore. The radar shows the route while you drive.

## Controls

| Action | Input |
| --- | --- |
| Move or drive | WASD or arrows |
| Look around | Mouse, or drag when pointer lock is unavailable |
| Capture mouse again | Click the game |
| Release mouse and pause | Esc |
| Pause or resume | P |
| Rob the register | Hold E on foot |
| Enter or exit a slow car | E |
| Sprint | Shift |
| Jump or handbrake | Space |
| Fire the arcade blaster | Click or F on foot |
| Switch between Arc Blaster and Wave Pulse | Q |
| Check behind you | Hold C |
| Horn | H |
| City map | M |
| Recover to road outside a pursuit | R |

Touchscreens have on-screen controls. Drag to look and tap the radar to open the map. Landscape orientation works best.

Police react with a delay and take wider turns at speed. Prolonged pursuits bring reinforcements and air support. The two fictional arcade abilities briefly stun pursuing units and use a shared rechargeable energy meter.

The pause menu has garage repairs, paint, an engine upgrade, five side jobs and free roam. Earnings come from robberies, side jobs and stunt jumps. Money, engine upgrades, completed jobs and robbery progress save locally when browser storage is available. Reloading starts a fresh scene at the saved store.

## Graphics and development

A hardware-accelerated browser is recommended. The game uses 3D character and vehicle models, a panoramic sky, reflective paint, moving spotlights, road reflections, and a rearview camera. Software renderers use lower detail and dynamic resolution and can still run slowly.

Run `npm ci` and `npm run build`. Serve this directory with `python3 -m http.server 8000` and open `http://localhost:8000/?local` for local assets.

To publish an update, push the built assets first, set the revision in the launcher to that commit hash, then publish the launcher. The single-file launcher can also run directly from disk.

See [NOTICES.txt](NOTICES.txt) for Three.js and font licenses. The cover illustration, city texture atlas and sunset panorama were generated for this project.
