// Add a smoke: copy an entry, give it a new id, and paste a YouTube video's id (the part after v= or /shorts/).
// Without youtube, the app plays your own file from clips/<id>.mp4.
// x / y: where the smoke lands. stand: where you throw from, r = how exact that is (bigger = rougher).
//   All in pixels of mirage.png (1024 x 1024).
// wide: true for a normal sideways video. Leave it out for a vertical one (YouTube Shorts).
// preload: true loads the clip as soon as the app opens. Only for videos YouTube is slow to start.
// jump: true = jump throw, false = plain left click. run: "W" = press W together with the jump.
// steps: [start second, end second, what to do]. Each step loops just that part of the video.
// source: ["Name", "link"] = the page the lineup comes from. Only for your own clips.
// note: shown on the Throw step when something still needs checking in the game.
// end: where to stop a clip that has no steps. labelBelow: puts the name under the marker.
// Two entries with the same name share one marker; the first one opens.
const RAMP = { x: 803, y: 630, r: 14 }, BIN = { x: 928, y: 337, r: 14 }, APPS = { x: 614, y: 167, r: 12 };
const ROOF = { x: 924, y: 545, r: 28 };
const ROOF_NOTE = "Keys and order read from the clip, not stated in it.";
const SMOKES = [
  { id: "stairs-ramp", area: "A", name: "Stairs", from: "T ramp", x: 530, y: 695, stand: RAMP, jump: true, youtube: "TXSvXW4hDHc", wide: true, steps: {
    stand: [15.8, 20, "Go to the alley above A ramp. Stand against the middle of the door frame."],
    aim: [24, 29.3, "Look up at the gap of sky. Aim at the corner of the roof."],
    throw: [29.3, 32], land: [49.5, 57] } },
  { id: "jungle-ramp", area: "A", name: "Jungle", from: "T ramp", x: 445, y: 625, stand: RAMP, jump: true, youtube: "TXSvXW4hDHc", wide: true, steps: {
    stand: [15.8, 20, "Same spot as Stairs: against the middle of the door frame."],
    aim: [32.2, 33.9, "Look up at the gap of sky. Aim at the wires."],
    throw: [33.8, 35.8], land: [49.5, 57] } },
  { id: "ct", area: "A", name: "CT", from: "T ramp", x: 415, y: 812, stand: RAMP, jump: true, youtube: "GAgYi6teIvE", steps: {
    stand: [0, 1.4, "Go to the alley above A ramp. Stand in the brick corner."],
    aim: [2, 4.2, "Aim at the top right corner of the tall block, just off its edge."],
    throw: [4.6, 6.6], land: [6.7, 9.8] },
    note: "Keys read from the clip, not stated in it." },
  { id: "stairs", area: "A", name: "Stairs", from: "T spawn", x: 530, y: 695, stand: ROOF, jump: true, youtube: "IHYPywK_eKQ", steps: {
    stand: [0, 1.1, "Stand against the wall, under the roof edge. The map spot is rough."],
    aim: [1.6, 2.7, "Aim just right of the third wooden beam under the roof."],
    throw: [2.7, 4], land: [6.6, 9.8] }, note: ROOF_NOTE },
  { id: "jungle", area: "A", name: "Jungle", from: "T spawn", x: 445, y: 625, stand: ROOF, jump: true, youtube: "IHYPywK_eKQ", steps: {
    stand: [0, 1.1, "Same spot as Stairs: against the wall, under the roof edge."],
    aim: [4.6, 5.6, "Aim at the roof edge, straight above the Stairs beam."],
    throw: [5.6, 6.5], land: [6.6, 9.8] }, note: ROOF_NOTE },
  { id: "window", area: "Mid", name: "Window", from: "T spawn", x: 420, y: 468, stand: BIN, jump: true, youtube: "MHorAgQ-_O0", steps: {
    stand: [3.6, 4.9, "Stand tight in the corner of T spawn."],
    aim: [5.8, 7.1, "Aim at the carpet: the bottom middle of its plain yellow part."],
    throw: [6.9, 8.7], land: [0, 3] } },
  { id: "connector", area: "Mid", name: "Connector", from: "T spawn", x: 512, y: 545, stand: BIN, jump: true, youtube: "Z2SvXOA6UW8", steps: {
    stand: [4.3, 6, "Stand in the corner of T spawn, behind the bin."],
    aim: [6.6, 8.6, "Aim at the carpet: the stepped right edge of its yellow part."],
    throw: [8.8, 10.6], land: [0, 2.3] } },
  { id: "short", area: "Mid", name: "Short", from: "T spawn", x: 478, y: 380, stand: BIN, jump: false, youtube: "YPT8aVULUvQ", steps: {
    stand: [1.5, 3.6, "Stand in the corner of T spawn, by the bin."],
    aim: [5.6, 11, "Aim just right of the top of the right antenna."],
    throw: [11.2, 13.4], land: [14, 21.8] },
    note: "Keys read from the clip, not stated in it." },
  { id: "market-window", area: "B", name: "Market window", from: "B apps", x: 260, y: 396, stand: APPS, jump: true, youtube: "UckiRMspdgs", steps: {
    stand: [0.5, 2.3, "Stand in the corner just before B apartments."],
    aim: [6.5, 9, "Aim at the top corner of the tower."],
    throw: [9.2, 11], land: [13.2, 16] },
    note: "Keys read from the clip, not stated in it." },
  { id: "market-door", area: "B", name: "Market door", from: "B apps", x: 178, y: 412, labelBelow: true, stand: APPS, jump: true, youtube: "6k9wWJqHFCc", preload: true, steps: {
    stand: [1, 4, "Stand in the corner just before B apartments."],
    aim: [6, 9.3, "Aim at the right side of the tower, level with its upper windows."],
    throw: [9.3, 12.5], land: [13.5, 24.5] } },
];
