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

The clips are not stored here. They play from YouTube, belong to their creators, and each one links to the original.

The Mirage map image belongs to Valve. This project is not connected to Valve.

## Use your own recording

Your own recording looks sharper than YouTube, and has no logos or icons on it. You need [ffmpeg](https://ffmpeg.org) for this.

1. Record the throw in a practice match, at 1440p or 4K if your computer can. Hold still for about 2 seconds where you stand and again where you aim.
2. Make the clip. This keeps seconds 12 to 30 of the recording and saves it as `public/clips/window.mp4`:

   ```bash
   node make-clip.mjs recording.mp4 window 12 30
   ```

3. In `public/smokes.js`, find the smoke with that id. Remove `youtube` and `preload`, add `wide: true` for a normal sideways recording, and change the times in `steps`. Second 0 is now the start of your clip.

Clips stay on your computer: git ignores them.

On a Windows PC, a script can do the throwing, filming and cutting for you. See [capture/PC-GUIDE.md](capture/PC-GUIDE.md).
