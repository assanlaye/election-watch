import { useMemo } from "react";
import { View } from "react-native";

/**
 * Classic 5×7 LED / scoreboard glyphs (rounded, not boxy).
 * Key tell: "0" is an oval — corners open — matching the reference.
 */
const DIGIT_CORE: Record<string, number[][]> = {
  "0": [
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 0],
  ],
  "1": [
    [0, 0, 1, 0, 0],
    [0, 1, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 0, 1, 0, 0],
    [0, 1, 1, 1, 0],
  ],
  "2": [
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 1, 1, 0],
    [0, 1, 0, 0, 0],
    [1, 0, 0, 0, 0],
    [1, 1, 1, 1, 1],
  ],
  "3": [
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 1, 1, 0],
    [0, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 0],
  ],
  "4": [
    [0, 0, 0, 1, 0],
    [0, 0, 1, 1, 0],
    [0, 1, 0, 1, 0],
    [1, 0, 0, 1, 0],
    [1, 1, 1, 1, 1],
    [0, 0, 0, 1, 0],
    [0, 0, 0, 1, 0],
  ],
  "5": [
    [1, 1, 1, 1, 1],
    [1, 0, 0, 0, 0],
    [1, 1, 1, 1, 0],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 0],
  ],
  "6": [
    [0, 0, 1, 1, 0],
    [0, 1, 0, 0, 0],
    [1, 0, 0, 0, 0],
    [1, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 0],
  ],
  "7": [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 1, 0],
    [0, 0, 1, 0, 0],
    [0, 1, 0, 0, 0],
    [0, 1, 0, 0, 0],
    [0, 1, 0, 0, 0],
  ],
  "8": [
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 0],
  ],
  "9": [
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 1],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 1],
    [0, 0, 0, 0, 1],
    [0, 0, 0, 1, 0],
    [0, 1, 1, 0, 0],
  ],
};

/** Colon: two single LED dots (not stacked pairs). */
const COLON_CORE: number[][] = [
  [0, 0, 0],
  [0, 1, 0],
  [0, 0, 0],
  [0, 0, 0],
  [0, 0, 0],
  [0, 1, 0],
  [0, 0, 0],
];

/**
 * Wrap a glyph in a 1-cell ring of OFF dots so each character sits in a
 * visible LED module (matches the reference “unlit grid around the digit”).
 */
function withSurround(core: number[][], pad = 1): number[][] {
  const rows = core.length;
  const cols = core[0]?.length ?? 0;
  const outRows = rows + pad * 2;
  const outCols = cols + pad * 2;
  const blank = () => Array.from({ length: outCols }, () => 0);
  const grid: number[][] = [];
  for (let r = 0; r < outRows; r++) {
    if (r < pad || r >= pad + rows) {
      grid.push(blank());
      continue;
    }
    const src = core[r - pad]!;
    const row: number[] = [];
    for (let c = 0; c < outCols; c++) {
      if (c < pad || c >= pad + cols) row.push(0);
      else row.push(src[c - pad]!);
    }
    grid.push(row);
  }
  return grid;
}

/** Lit LEDs — bright white. Unlit — clearly visible grey squares. */
const ON = "#F5F5F5";
const OFF = "#3A3A3A";

function MatrixGlyph({
  grid,
  cell,
  gap,
}: {
  grid: number[][];
  cell: number;
  gap: number;
}) {
  return (
    <View style={{ gap }}>
      {grid.map((row, r) => (
        <View key={r} style={{ flexDirection: "row", gap }}>
          {row.map((bit, c) => (
            <View
              key={c}
              style={{
                width: cell,
                height: cell,
                borderRadius: cell / 2,
                backgroundColor: bit ? ON : OFF,
              }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

/**
 * Dot-matrix HH:MM:SS — each digit is a padded LED module so off-dots
 * outline the character size, like the reference hardware display.
 */
export function DotMatrixDisplay({
  value,
  cellSize = 4.25,
  gap = 1.35,
  charGap = 6,
  surround = 0,
}: {
  value: string;
  cellSize?: number;
  gap?: number;
  charGap?: number;
  /** Extra ring of OFF cells around each glyph (1 = reference look). */
  surround?: number;
}) {
  const glyphs = useMemo(() => {
    return value.split("").map((ch) => {
      if (ch === ":") return withSurround(COLON_CORE, surround);
      const core = DIGIT_CORE[ch] ?? DIGIT_CORE["0"]!;
      return withSurround(core, surround);
    });
  }, [value, surround]);

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={value}
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: charGap,
      }}
    >
      {glyphs.map((grid, i) => (
        <MatrixGlyph key={i} grid={grid} cell={cellSize} gap={gap} />
      ))}
    </View>
  );
}
