# CS2 Learn: Mirage smokes

A small web app for learning Counter-Strike 2 smokes on Mirage. Open it on your phone, tap a spot on the map and pick a smoke. It shows where to stand, where to aim, which keys to press and where the smoke lands.

## Run it

You need Node.js. There is nothing to install or build.

```bash
node server.mjs
```

It prints one address for this computer and one for your phone. Your phone must be on the same Wi-Fi.

## Add a smoke

Copy an entry in `public/smokes.js`. The comments at the top explain each field.

## Clips and map

The clips are not stored here. They play from YouTube, belong to their creators, and each one links to the original. To use your own clip instead, leave out `youtube` and save it as `public/clips/<id>.mp4`.

The Mirage map image belongs to Valve. This project is not connected to Valve.
