// Smokes thrown straight from a T spawn. The positions are known, so nobody has to line them up by hand.
// They are not in the app until they are filmed: pc.mjs adds each one with "use".
//
// Spawn positions: setpos.gg, https://github.com/setposgg/cs2-spawns (CC BY 4.0).
// Angles: each smoke's source is the page its angle comes from. They all matched on 23 December 2026, and all
// point at the right marker on our map, but none has been thrown in the game yet.
// The spawn numbers are the ones csnades.gg and nadehub.gg use. facing: where you look when the round starts.
const SPAWNS = {
  1: { at: [1296, 32, -167.96875], facing: 141 }, 2: { at: [1296, -352, -167.96875], facing: 227 },
  3: { at: [1216, -16, -163.96875], facing: 90 }, 4: { at: [1216, -115, -163.96875], facing: 90 },
  5: { at: [1216, -211, -163.96875], facing: 270 }, 6: { at: [1216, -307, -164.814819], facing: 270 },
  7: { at: [1136, 32, -164.788452], facing: 90 }, 8: { at: [1136, -64, -164.499146], facing: 90 },
  9: { at: [1136, -160, -164.430542], facing: 270 }, 10: { at: [1136, -256, -164.836548], facing: 270 },
};

const NADEHUB = (target) => (n) => ["NadeHub", `https://nadehub.gg/mirage/smokes/${target}-from-t-spawn${n}`];
const DK = { 1: "5th", 2: "1st", 3: "4th", 4: "3rd", 5: "2nd" }; // DK Nades counts the spawns in another order
const WINDOW = (n) => (DK[n] ? ["DK Nades", `https://dknades.com/en/maps/mirage/nades/instant-window-smoke-${DK[n]}-respawn`]
  : ["CSNADES", `https://csnades.gg/mirage/smokes/window-from-t-spawn-${n}`]);

// Spawn number: [up or down, left or right]. run: the key you press together with the jump. It can differ for each spawn.
const TARGETS = [
  { id: "window", area: "Mid", name: "Window", source: WINDOW, run: () => "W", angles: {
    1: [-28.996969, -165.8508], 2: [-42.611565, -173.66629], 3: [-44.583965, -165.672256], 4: [-44.461876, -167.666443],
    5: [-46.031891, -170.316223], 6: [-46.432678, -170.927353], 7: [-45.47982, -164.376617], 8: [-42.432495, -166.298752],
    9: [-42.8787, -168.192429], 10: [-27.582813, -171.1586] } },
  { id: "connector", area: "Mid", name: "Connector", source: NADEHUB("connector"), run: (n) => (n === 1 ? "S" : null), angles: {
    1: [-22.301208, -156.927338], 2: [-52.228317, -166.497467], 3: [-49.266479, -156.744354], 4: [-50.485962, -159.314117] } },
  { id: "stairs", area: "A", name: "Stairs", source: NADEHUB("stairs"), run: () => null, angles: {
    2: [-48.177097, -145.93689], 3: [-41.077194, -137.81868], 4: [-44.735992, -139.648254], 5: [-47.219238, -141.792633], 6: [-49.789001, -143.578262] } },
];

// land: this smoke lands in the same place as an app smoke, so it can use that one's landing view.
export const SPAWN_SMOKES = TARGETS.flatMap((t) => Object.entries(t.angles).map(([n, [pitch, yaw]]) => {
  const { at, facing } = SPAWNS[n];
  return {
    id: `${t.id}-spawn-${n}`, area: t.area, name: t.name, from: `Spawn ${n}`, jump: true, run: t.run(Number(n)), land: t.id, source: t.source(n),
    // The map image starts at (-3230, 1713) in the game, and one pixel is 5 units.
    map: { x: Math.round((at[0] + 3230) / 5), y: Math.round((1713 - at[1]) / 5) },
    views: { stand: [...at, 0, facing, 0], aim: [...at, pitch, yaw, 0] },
  };
}));
