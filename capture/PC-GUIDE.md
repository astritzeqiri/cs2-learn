# Film the smokes on the Windows PC

This replaces the YouTube clips with your own, and adds 19 new smokes thrown straight from the T spawns. You save three positions for each YouTube smoke; the spawn smokes only need a landing view. The script then does the throw, films it, makes the clip and works out the step times.

**None of this has run on Windows or in CS2 yet.** It was tested on a Mac with a stand-in for the game. Start with Window from T spawn only, and check it before doing the rest.

## Stay safe

- Close FACEIT and any other anti-cheat first.
- Only start CS2 with `node capture/pc.mjs start`. That uses `-insecure`, which keeps you off servers protected by Valve's anti-cheat. The script refuses to press keys in a CS2 that was started any other way.
- Before you play online again, close CS2 and start it from Steam as usual.

## 1. Set up the PC (once)

Run these in PowerShell, then open a new window so they are found:

```powershell
winget install Git.Git
winget install OpenJS.NodeJS.LTS
winget install Gyan.FFmpeg
```

Get the project. Then open the `cs2-learn` folder in Claude's Code tab, or stay in PowerShell:

```powershell
git clone https://github.com/astritzeqiri/cs2-learn.git
cd cs2-learn
```

In CS2, with a normal start:

- Turn on the developer console.
- Use a 16:9 resolution (2560x1440 if you can), **Fullscreen Windowed**, and high graphics settings.
- Check that left click is attack and Space is jump.

Turn off HDR in Windows, or the colours can look washed out. Then close CS2.

## 2. Start

```powershell
node capture/pc.mjs install
node capture/pc.mjs start
node capture/pc.mjs check
```

`install` adds config files to CS2 and keeps a copy of your key binds in `capture/backup`. Run `check` once you are in the map. Every line should say `ok`.

In the map, press **F11** to set up the match: no bots, long rounds, endless smokes. If the keys do nothing, type `exec cs2-learn/keys` in the console.

## 3. Save the positions (you do this)

| Key | What it does |
| --- | --- |
| F9 | Next smoke. The chat says which one, and you get a smoke grenade. |
| F6 | Save the **stand** view: a few steps back, looking at the spot where you throw from. |
| F7 | Save the **aim** view: standing exactly on the spot, crosshair exactly on the target. |
| F8 | Save the **landing** view: somewhere with a clear view of where the smoke lands. |
| F5 | Fly on or off. |

For each smoke:

1. Press **F9** until the chat shows it. The app tells you where to stand and aim.
2. Press **F6** at the stand view.
3. Line it up and press **F7**. Then throw it, to check that it lands right. If it doesn't, line it up again and press **F7** again: the last one counts.
4. Press **F5**, fly to the landing spot and press **F5** again so you stand on the ground. Look at the smoke and press **F8**.

Then read them in. Do this before you close CS2, because its log starts again each time:

```powershell
node capture/pc.mjs spots
```

It lists what is still missing. You can do a few smokes now and the rest later.

## 4. Film

Don't touch the mouse or keyboard while it runs. It takes about 30 seconds for each smoke, plus the time to make the clip.

```powershell
node capture/pc.mjs record window
```

Watch `public/clips/window.mp4`. If the throw is right, switch the app over:

```powershell
node capture/pc.mjs use window
node server.mjs
```

Open the smoke in the app and look at all four steps. When Window is right, do the others with `record all`, then `use` with the ids you want. `record all` films every smoke that is ready and has no clip yet.

### The T spawn smokes

These come with their positions, so you don't line them up. They only need the landing view (F8) of the matching app smoke:

| Save the landing view of | Then you can film |
| --- | --- |
| `window` | `window-spawn-1` to `window-spawn-10` |
| `connector` | `connector-spawn-1` to `connector-spawn-4` |
| `stairs` | `stairs-spawn-2` to `stairs-spawn-6` |

The Window ones are run throws: W and Space together. Connector from spawn 1 uses S instead of W. The rest are normal jump throws.

`node capture/pc.mjs sources` lists the web page each lineup comes from. Open it to see where the crosshair goes, and compare it with your clip. The app shows the same link once a smoke is added. If you save your own aim with F7, the link goes away.

Try one first:

```powershell
node capture/pc.mjs record window-spawn-3
```

If a smoke misses, press F9 until the chat shows it. That also puts you on the spot. Fix the aim, press F7, run `spots` and film it again. `use` adds the smoke to the app.

## 5. Put your keys back

Type `exec cs2-learn/off` in the CS2 console. It clears F5 to F9 and F11. If you used any of those keys before, bind them again. Your old binds are in `capture/backup`.

## For the Claude session on the PC

Read this file, `capture/pc.mjs` and `capture/driver.ps1` first. The plan is the order above, one smoke first. Only the user can save the positions.

Not confirmed yet, so check these with Window before anything else:

| What | If it doesn't work |
| --- | --- |
| `-condebug` writes `game\csgo\console.log` | Copy the console text into a file and run `node capture/pc.mjs spots <file>` |
| `getpos_exact` prints a `setpos` and `setang` line | Look at the real output and fix `parseLog` |
| `noclip`, `slot8`, `say` and `jointeam 2` work in a config file | Fix the lists in `install` |
| `cl_draw_only_deathnotices 1` hides the HUD but keeps the crosshair | Find another way, or leave the HUD on |
| The simulated keys and clicks reach CS2 | Let the user throw. Film with `ffmpeg` or OBS and cut with `make-clip.mjs` |
| The jump throw lands in the same place every time | Change the 30 ms wait in `jumpthrow` in `driver.ps1` |
| The run throws (`jumpthrow W`) go the right distance | Change the 20 ms wait after W in `driver.ps1` |
| The spawn positions and angles in `spawns.mjs` still land right | Try them in the game. Compare with the page from `sources`. Other sites use slightly different angles for Window 3 and 4, so save a better aim with F7 if needed |
| The step times match the picture | Adjust the margins at the end of `film` |

Also:

- `SCREEN=1` films the second monitor. `CS2_DIR` and `STEAM_DIR` set the folders by hand.
- Git ignores the clips. If a smoke is switched over but its clip isn't on another computer, the app has nothing to play there. Look at the total size and ask the user whether to add the clips to git before pushing a changed `smokes.js`.
- Commit `capture/spots.json`, so the positions are not lost.
- `use` gives a new spawn smoke a general aim text. After watching the clip, write what the crosshair is on instead.
- Nadehub also lists Top Mid, Window pixel and Bench smokes from the spawns. They are not in `spawns.mjs`, because the app has no place for them on the map yet.
- Some notes in `smokes.js` say the keys were only read from a clip. Remove the note once the throw is confirmed in the game.
