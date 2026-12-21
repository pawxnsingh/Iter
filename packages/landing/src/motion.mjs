export const yaw = 0.48,
  tilt = (14 * Math.PI) / 180;
export function layout(width, height) {
  const reach = width * 0.575;
  const scale = Math.max(
    0.1,
    (height - 32 - width * Math.tan(yaw) * Math.sin(tilt)) /
      Math.hypot(264, 16) -
      (width * Math.tan(yaw)) / 12800,
  );
  const pitch = Math.max(width / 76, 54 * Math.cos(yaw) * scale);
  const count = Math.min(
    96,
    1 +
      Math.ceil(
        (2 * reach) /
          Math.max(width / 94, pitch - (54 * reach * Math.sin(yaw)) / 6400),
      ),
  );
  return { width, height, count, pitch, scale: pitch / (54 * Math.cos(yaw)) };
}
export const clampUnit = (x) => Math.min(1, Math.max(0, x));
export function pose(i, frame, progress, travel, scroll) {
  const { pitch, count, width } = frame;
  const arrival = clampUnit((progress - (0.58 * i) / (count - 1)) / 0.42);
  const remaining = (1 - arrival) ** 3;
  const center = i - (count - 1) / 2 - travel;
  const slot = center - count * Math.round(center / count);
  const x = slot + 1.4 * (count - 1) * remaining;
  return {
    x,
    angle: 104 + 170 * scroll + (230 * slot * pitch) / width + 250 * remaining,
    arrival,
  };
}
export const stages = [
  ["Explore", 420],
  ["Plan", 860],
  ["Build", 3940],
  ["Test", 1310],
  ["Ship", 240],
];
// The vertical silhouettes represent work and discarded work, in relative units.
// Dates and the zero line stay aligned as the selected metric changes.
const series = [
  [
    21, 22, 15, 18, 22, 24, 25, 26, 29, 29, 35, 44, 50, 45, 51, 13, 12, 11, 9,
    8, 6, 19, 14, 16, 17, 19, 24,
  ],
  [30, 39, 52, 57, 54, 60, 58, 58, 69, 90, 114],
  [133, 78, 175, 166, 118, 74, 65, 55, 40, 31, 24],
  [
    18, 18, 17, 16, 19, 26, 27, 26, 23, 17, 16, 18, 15, 12, 10, 11, 12, 14, 17,
    19, 6, 8, 17, 12, 21, 30, 57,
  ],
  [70, 19, 17, 19, 20, 12, 25, 10, 44, 39, 33, 29, 23, 19, 18, 12, 5, 5, 8, 7],
];
const loss = [
  [
    3, 2, 7, 4, 2, 0, 0, 2, 1, 0, 4, 4, 10, 27, 27, 70, 68, 58, 49, 38, 28, 0,
    4, 0, 0, 0, 0,
  ],
  [0, 0, 0, 0, 0, 0, 7, 11, 6, 0, 0],
  [0, 74, 0, 3, 12, 21, 10, 0, 0, 0, 0],
  [
    0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 12, 0, 0, 0, 15,
    11, 15,
  ],
  [33, 107, 94, 72, 63, 49, 56, 9, 5, 3, 0, 0, 0, 0, 0, 7, 13, 6, 0, 0],
];
export const phaseWidths = [12, 5, 5, 12, 9];
// Integer apportionment keeps the daily tooltips and their summaries in sync.
function apportion(weights, budget) {
  const sum = weights.reduce((a, b) => a + b, 0);
  let run = 0,
    used = 0;
  return weights.map((weight) => {
    const end = Math.round(((run += weight) * budget) / sum);
    const amount = end - used;
    used = end;
    return amount;
  });
}
const waste = [190, 315, 565, 610, 120];
const daily = series.flatMap((values, group) => {
  const shipped = apportion(values, stages[group][1] - waste[group]);
  const discarded = apportion(loss[group], waste[group]);
  return values.map((positive, i) => {
    const negative = loss[group][i],
      height = positive + negative;
    return {
      group,
      positive,
      negative,
      split: negative / height,
      height: height / 180,
      price: shipped[i] + discarded[i],
      dollars: [shipped[i], discarded[i]],
    };
  });
});
// Fit the illustrative session mix to the three model spend totals.
function mix(weights, targets) {
  const rows = daily.map((d, i) => weights(d, i));
  for (let j = 0; j < 20; j++) {
    const totals = targets.map((_, c) =>
      rows.reduce((sum, row, i) => sum + row[c] * daily[i].price, 0),
    );
    for (const row of rows) {
      const factor = row.reduce(
        (sum, v, c) => sum + (v * targets[c]) / totals[c],
        0,
      );
      row.forEach((v, c) => (row[c] = (v * targets[c]) / totals[c] / factor));
    }
  }
  return rows;
}
const metrics = [
  daily.map((d) => [1 - d.split, d.split]),
  mix(
    (d, i) => {
      const demand = Math.min(
        1,
        d.split * 1.35 + 0.38 * Math.sin(i * 0.16) ** 2,
      );
      return [0, 0.38, 0.64, 0.94].map((center) =>
        Math.exp(-((center - demand) ** 2) * 12),
      );
    },
    [45, 26, 16, 13],
  ),
  mix(
    (d, i) => [
      0.15 + ((i * 13) % 49) / 100,
      0.26 + ((i * 5) % 16) / 100,
      0.1 + ((i * 3) % 23) / 100,
    ],
    [30, 44, 26],
  ),
];
export function columns(mode, stage) {
  return daily.map((d, i) => ({
    ...d,
    day: i + 1,
    shares: metrics[mode][i],
    active: stage === -1 || stage === d.group,
  }));
}
