# Project Metro — UI Prototype

## Run the PC browser preview
1. Install Node.js LTS.
2. Open this folder in VS Code.
3. Run `npm install`.
4. Run `npm run web`.
5. Open the localhost URL printed by Expo.

Run `npm run typecheck` for a TypeScript check.

## Current prototype behaviour
- React Native / Expo UI with Poppins typography.
- Browser map powered by Leaflet and OpenStreetMap tiles.
- Browser foreground location permission and live position updates.
- Expandable bottom sheet and destination picker.
- Simulated station progression and alert previews.
- English / Telugu labels and ticket scanner visual mock.

## Prototype limitations
- Metro stations, fares, timetables and route progression are sample/demo data.
- Browser map uses OpenStreetMap public tiles; follow the tile usage policy.
- Android map component is currently a fallback placeholder; native map integration is not included in this PC-focused build.
- Background location, real notifications, ticket QR scanning and live Hyderabad Metro service data are not implemented.

`MetroMap.ts` is a TypeScript resolution fallback. Expo uses `MetroMap.web.tsx` for web and `MetroMap.native.tsx` for native platforms.
