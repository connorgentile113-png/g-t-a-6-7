# G_T_A  6 (7)

An original single-player arcade game set in Port Sol. Rob six shops, jump into a getaway car and outrun the patrols. You keep the take when the escape meter fills. Getting busted or wrecking your ride forfeits the take and costs up to $150.

## Play

[Download the HTML launcher](https://raw.githubusercontent.com/connorgentile113-png/g-t-a-6-7/main/index.html) with **Save link as**, then open the saved file in a WebGL 2 browser. A network connection is required. The launcher fetches the art, fonts and game bundle from this repository through jsDelivr, with GitHub as a fallback. Hardware acceleration is recommended.

You start facing Palm Mart. Walk into the gold circle and hold **E**. When the alarm sounds, return to your red car and tap **E**. Keep moving until the escape bar fills. Tap an orange shop on the map between chases to pick a different robbery.

| Action | Keys |
| --- | --- |
| Walk, turn, drive or reverse | WASD or arrow keys |
| Rob the register on foot | Hold E |
| Enter or exit a slow car | E |
| Sprint | Shift |
| Jump or handbrake | Space |
| Look around | Drag |
| Look back | Hold C |
| Horn | H |
| Open map or place a waypoint | M, then click the map |
| Pause, garage and side jobs | Esc or P |
| Return to the road outside a getaway | R |

On touchscreens use the arrow buttons, tap the radar for the map, and hold **Rob** at the counter. Landscape orientation works best.

The garage offers repairs, paint and an engine upgrade. The pause menu also cycles between robberies, five side jobs and free roam. Cash, the engine tune, completed jobs and robbery progress are stored in the browser when local storage is available. Reloading starts a fresh scene at the saved target.

## Development

Run `npm ci` and `npm run build`. Serve this directory over HTTP and visit `http://localhost:8000/?local` after starting `python3 -m http.server 8000`. This loads the local assets.

The distributed launcher pins its assets to a Git commit. To publish an update, push the built assets first, replace the revision in the launcher with that commit hash, then publish the updated launcher.

Three.js and the bundled fonts are credited in [NOTICES.txt](NOTICES.txt). The illustration was generated for this project. The city, characters, missions and vehicles are original to this game.
