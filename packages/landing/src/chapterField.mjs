// Radius profiles for the two chapter illustrations. A band is a row of
// particles on a grid, with the offset measured in cells from the centre.
// Each weight specifies a tint, relative radius and optional square shape.
const compactObserve = {
  weights: {
    a: [0, 0.07],
    b: [0, 0.17],
    c: [0, 0.26],
    d: [1, 0.07],
    e: [1, 0.17],
    f: [1, 0.26],
  },
  rows: [
    [-2.0, -15.5, "bbaaaa............dddeeeeeeedd"],
    [-1.0, -15.5, "ccbbbbbd..ddeeeeeeeefffffefffebb"],
    [0.0, -15.5, "ccccccbeddeeeeeeffffffffffffffbb"],
    [1.0, -15.5, "ccbbbbeeddeeeeeeeffffffeeeeeeebb"],
    [2.0, -15.5, "aaaaaadd..ddddddeeeeeeeeddddddaa"],
  ],
};
const wideObserve = {
  weights: {
    a: [0, 0.07],
    b: [0, 0.17],
    c: [0, 0.26],
    d: [1, 0.07],
    e: [1, 0.17],
    f: [1, 0.26],
    g: [0, 0.32, true],
    h: [2, 0.32, true],
  },
  rows: [
    [
      -2.5,
      -44.5,
      "aaaaa..............dddddddddd.........aaaaeebbbbbaaaa..............aaaaaaaaaaa..d.....d",
    ],
    [
      -1.5,
      -44.5,
      "cbbbbba....ddeddeeeeefffeeeeeebbbbbaabbbbccccccccccbbbbbaaabbaaaaaabbbbbbbbbbbeeeeeeeeeeed",
    ],
    [
      -0.5,
      -44.5,
      "ccccccbeddeeeeeeffffffffffffffbbbbbbbbccccggggggcccccbbbbbbbbbbbbbbbbcccccccccfffffffffeee",
    ],
    [
      0.5,
      -44.5,
      "cccccceeeeeeefeffffhffffffffffbbbbabbbccccgggggcccccccccccbbbbbbbbbbbcccccccccfffhhhhffeee",
    ],
    [
      1.5,
      -44.5,
      "bbbbbbeedeeeeeeeeefffeeeeeeeeebbbaaaaabbbbccccccbbbbbbbbbbbbbbbbaaaabbbbbbbbbbeffffffeeeee",
    ],
    [
      2.5,
      -39.5,
      "ad...ddddddddeeeddddddddeaa........aaabbbbaaaaa.......a.................aaddeeedddddd",
    ],
  ],
};
const compactOptimize = {
  weights: {
    a: [0, 0.0133],
    b: [0, 0.025],
    c: [0, 0.0342],
    d: [0, 0.0392],
    e: [0, 0.0417],
    f: [0, 0.0592],
    g: [0, 0.07],
    h: [0, 0.0875],
    i: [0, 0.1342],
    j: [0, 0.145],
    k: [0, 0.17],
    l: [0, 0.2225],
    m: [1, 0.0508],
    n: [1, 0.0525],
    o: [1, 0.06],
    p: [1, 0.0667],
    q: [1, 0.0958],
    r: [1, 0.1042],
    s: [1, 0.1225],
    t: [1, 0.125],
    u: [1, 0.1283],
    v: [1, 0.1642],
    w: [1, 0.1892],
    x: [1, 0.1958],
    y: [1, 0.2158],
    z: [1, 0.2533],
    A: [2, 0.045, true],
    B: [2, 0.1158, true],
    C: [2, 0.125, true],
  },
  rows: [
    [-22.5, -0.5, "ppp"],
    [-21.5, -2.5, "mmsssm"],
    [-20.5, -3.5, "booooooo"],
    [-13.5, 3.5, "ABqqqo"],
    [-12.5, 3.5, "dtwwwws"],
    [-11.5, 3.5, "dtyzzzv"],
    [-10.5, 3.5, "Atxxxxun"],
    [-9.5, 3.5, "ACrrrppp"],
    [18.5, -5.5, "abbbeeeeeeeb"],
    [19.5, -4.5, "chhhiiiihh"],
    [20.5, -3.5, "fjjjlljj"],
    [21.5, -2.5, "gkkkkkg"],
    [22.5, -1.5, "gkkgg"],
    [23.5, -0.5, "gg"],
  ],
};
const wideOptimize = {
  weights: {
    a: [0, 0.0114],
    b: [0, 0.0157],
    c: [0, 0.0207],
    d: [0, 0.025],
    e: [0, 0.0271],
    f: [0, 0.0293],
    g: [0, 0.0336],
    h: [0, 0.0357],
    i: [0, 0.0429],
    j: [0, 0.0479],
    k: [0, 0.0614],
    l: [0, 0.065],
    m: [0, 0.0657],
    n: [0, 0.0686],
    o: [0, 0.07],
    p: [0, 0.0707],
    q: [0, 0.0821],
    r: [0, 0.0929],
    s: [0, 0.0986],
    t: [0, 0.1036],
    u: [0, 0.1043],
    v: [0, 0.115],
    w: [0, 0.1257],
    x: [0, 0.1493],
    y: [0, 0.15],
    z: [0, 0.1571],
    A: [0, 0.1593],
    B: [0, 0.16],
    C: [0, 0.1614],
    D: [0, 0.165],
    E: [0, 0.17],
    F: [0, 0.1743],
    G: [0, 0.2271],
    H: [0, 0.2429],
    I: [0, 0.2543],
    J: [0, 0.26],
    K: [1, 0.0114],
    L: [1, 0.0121],
    M: [1, 0.025],
    N: [1, 0.0336],
    O: [1, 0.0357],
    P: [1, 0.0429],
    Q: [1, 0.0464],
    R: [1, 0.0529],
    S: [1, 0.0614],
    T: [1, 0.0643],
    U: [1, 0.0657],
    V: [1, 0.07],
    W: [1, 0.0807],
    X: [1, 0.0821],
    Y: [1, 0.0929],
    Z: [1, 0.1064],
    0: [1, 0.1136],
    1: [1, 0.1143],
    2: [1, 0.1257],
    3: [1, 0.1421],
    4: [1, 0.1486],
    5: [1, 0.1621],
    6: [1, 0.165],
    7: [1, 0.17],
    8: [1, 0.1736],
    9: [1, 0.2271],
    "!": [1, 0.2536],
    "@": [1, 0.26],
    $: [0, 0.0271, true],
    "%": [0, 0.0886, true],
    "&": [1, 0.0529, true],
  },
  rows: [
    [-20.0, -0.5, "ooo"],
    [-19.0, -4.5, "oooEEEEoooo"],
    [-18.0, -6.5, "oooEEEEEEEEEoooo"],
    [-17.0, -7.5, "ooEEEJJJJJJEEEEEEooo"],
    [-16.0, -14.5, "oooo..ooEEEJJJJJJJJJJEEEEEEooo"],
    [-15.0, -16.5, "V77EEEooooEEEJJJJJJJJJJEEEEEEEEEoo"],
    [-14.0, -19.5, "SS44999xxxkkkkxxxGGGGGGGGGxxxxxxxxxxkk"],
    [-13.0, -21.5, "NXXX22222Xqqggggqqqwwwwwwwwwqqqqqqqqqqqqggg"],
    [-7.0, -18.5, "RTPPPPii&&&&&&iiiiiiiiiiiiiiiiiiiiii&&&&&&&&iii&&&iib"],
    [-6.0, -18.5, "$Z11QvvvvFFFFFFvvvvvvvvvvvvvvvvvvvW"],
    [-5.0, -18.5, "$Z5UmmDDDIIIIIIDDDDDDDDDmmDDDDDDzrP"],
    [-4.0, -18.5, "$.UVoEEEJJJJJJJEEEooooEEooEEEEEEzYO"],
    [-3.0, -18.5, "$.UVoEEJJJJJJJJJEEooooEEEEEEEEEEzYO"],
    [-2.0, -18.5, "L..V7EEJJJJJJJJEEEooooEEEEEEEEEEzYO"],
    [-1.0, -18.5, "L.U777EJJJJJJEEEEEooooooEEEoEEEEz3O"],
    [
      0.0,
      -44.5,
      "c.........................$.U7777JJJJJJEEEEooooooooooooEEEzYO............................f",
    ],
    [1.0, -18.5, "$Z57777@JJJJJEEEoooooEoooooooEEEzrM"],
    [2.0, -18.5, "P06666!IIIIIDDDDmmnnmDmmmDDDDDDDAsf"],
    [
      3.0,
      -39.5,
      "dd.....dMMMMMMMMMOMMOX888888FFFFvvvvv...j....vvvvvvvvvvpfddddddddddhhhhdddd....d",
    ],
    [
      4.0,
      -37.5,
      "bb.biiiPPPPPPPPTTPPPTTTTTT&&&&iiiiibb.cbbbbiiiiiiiiiiiiiiiiiiiiii&&&iiibbbbb",
    ],
    [11.0, -24.5, "Kaeeiiiiieeeeeea.aaaeeeegheeeaaaaa..aaeeiiiieeeeeea"],
    [12.0, -22.5, "i%%%yyy%%%%%i...ii%%%%tu%%iiiiii...i%%yyy%%%%%i"],
    [13.0, -20.5, "lBBBBBBBBl....lllBBHCCBBllllll...lBBHHBBBll"],
    [14.0, -19.5, "oEEEEEEEo....oooEEJEEEEooEEooo.ooEEEEEoo"],
    [15.0, -16.5, "oooooo......oEEJJEEEEEEEoooooooEoo"],
    [16.0, -11.5, "oo.....oEEEJJEEEEEooooooooo"],
    [17.0, -3.5, "oEEEEEEEEoooo"],
    [18.0, -3.5, "ooEEEooooo"],
    [19.0, -2.5, "ooooo"],
  ],
};

export function paintChapter(ctx, width, height, phase, palette, optimize) {
  const compact = width <= 760;
  const { rows, weights } = optimize
    ? compact
      ? compactOptimize
      : wideOptimize
    : compact
      ? compactObserve
      : wideObserve;
  const pitch = compact ? 12 : 14;
  const scale = optimize ? width / (compact ? 390 : 1265) : 1;
  const spacing = pitch * Math.min(scale, 1.35);
  const lineHeight = optimize
    ? (pitch * height) / (compact ? 653 : 640)
    : pitch;
  for (const [row, offset, pattern] of rows) {
    const y = height / 2 + row * lineHeight;
    for (let i = 0; i < pattern.length; i++) {
      const params = weights[pattern[i]];
      if (!params) continue;
      const [tint, radius, square] = params;
      const x = width / 2 + (offset + i) * spacing;
      const wave =
        phase === 0 ? 0 : Math.sin(phase + row * 0.55 + (offset + i) * 0.24);
      const r = radius * Math.min(pitch, spacing) * (1 + wave * 0.22);
      ctx.fillStyle = palette[tint];
      ctx.beginPath();
      if (square) ctx.rect(x - r, y - r, 2 * r, 2 * r);
      else ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
}
