"use client";

import { useEffect, useRef } from "react";

const width = 54;
const height = 44;

// All drawings use the same pixel grid, including the tack, reins and hooves.
const palette: Record<string, string> = {
  "#": "#171425",
  m: "#342237",
  M: "#664052",
  s: "#683036",
  b: "#9c4430",
  c: "#ca6437",
  l: "#f59953",
  f: "#ffdc9e",
  r: "#ac1932",
  R: "#f43b36",
  t: "#ff8051",
  g: "#ffc350",
  n: "#1b324b",
  d: "#205771",
  a: "#338fa1",
  A: "#81d9ce",
};

const barrel = [
  "....#######.........#######",
  "..##llccccb#########cllcccb#",
  ".#llccccccbsssssbbcccllcccb#",
  "#lcccbbbbbbbbbccccccllccccb#",
  "#cccbbccccbbbccbbccclcccbb#",
  "#ccbbcccccbbbbbbbcbbcccbbb#",
  "#cbbcccbbbbbbbbbbbbbcbbbs#",
  "#bbbbbbbbbbbbbbbbbbbbbbss#",
  "#sbbbbbssbbbbbbbbbsbbbss#",
  ".#ssbbsssssssssssssss###",
  "..#sss###############",
  "...###",
];

const neck = [
  "..........###mm##",
  ".........##m#b##b#",
  "........#Mmm#cbcc#",
  "......##mm##llcccl#",
  ".....#Mm##lccgcflc#",
  "....##m##lccbgc##ll#",
  "..##Mm##lccbbgcc#cl#",
  "..#mm##lcbbbbbgbclll#",
  ".#m###lcbbbbbs#gclbs#",
  "##m#llcbbbbss#.##gf#m#",
  "###lccbbbbss#....#mm##",
  "#llcccbbbss#......##",
  "cccccbbbss#",
  "cccccbbss#",
  "cccbbbss#",
  "cccbbbss#",
  "ccbbbs#",
];

const saddle = [
  "..##########",
  ".#sbbbbbbss##",
  "#gssssssssssg#",
  "#gggggggggggg#",
  "#danndaanaddd#",
  "#ndanddaddan#",
  ".#gggggggggg#",
  "..##########",
];

const rider = [
  ".....#.####",
  "...#####M####",
  "..##mmmMMmm###",
  "..#mMMmm###mm##",
  ".##mmmm########",
  "..#######lcll#",
  "...##ml#llflf#",
  "....#clcllf#l#",
  "....##clcll#l#",
  ".....##ccllll#",
  "....#rRRRccc#",
  "....#RtRRRRRr#",
  "...#AarRRrrr#",
  "..#Aaaan#an#",
  "..#aaadd#nd#",
  ".#aaadddn#na#####",
  ".#addnndd#daagll#",
  ".#ddnnnndn####cc#",
  "#ndnndddn#....##",
  "#bbbbbgfg#",
  "#ndnndddnnd#",
  ".#nnnndddnn#",
  "..####nnnnn#",
  ".....#gggn#",
  ".....#Mmm#",
  ".....#mmm#",
  ".....#mMM###",
  ".....#mmmbcg#",
  ".....########",
];

const scarf = [
  "....ttRRR.........tRRR",
  "..ttRRRRRRRR...ttRRRRR",
  "RRRrr...rRRRRRRRRRRrrr",
  "rRr.......rrRRRRrrr",
];
const tail = [
  ".......######",
  "..##.##MmMmmm#",
  ".###Mmmmmm###",
  "##mmmmm###",
  "##mm##",
  ".##",
];
const restingTail = [
  ".......####",
  ".....##Mmmm#",
  "....#Mmm###",
  "....#mm##",
  "...#Mm##",
  "...#mm#",
  "..#Mm##",
  "..#mm##",
  "..#m#m#",
  ".#mm##",
  ".#m##",
  "##m#",
  "#.#",
];

// Joint positions in a transverse gallop. The far pair leads by two frames.
// A planted hoof shifts six pixels back per frame, matching a 60px stride.
type Leg = [number, number, number, number, number, number];
const rear: Leg[] = [
  [21, 31, 17, 35, 22, 37],
  [22, 31, 19, 35, 25, 39],
  [22, 32, 19, 36, 24, 41],
  [20, 32, 15, 36, 18, 41],
  [17, 32, 12, 35, 12, 41],
  [14, 31, 10, 34, 6, 39],
  [13, 31, 9, 34, 3, 36],
  [13, 31, 9, 34, 4, 34],
  [16, 32, 10, 34, 7, 36],
  [19, 31, 13, 35, 15, 38],
];
const fore: Leg[] = [
  [34, 30, 33, 35, 27, 37],
  [36, 30, 37, 34, 31, 36],
  [38, 30, 42, 32, 37, 35],
  [39, 29, 44, 31, 44, 35],
  [39, 30, 44, 32, 48, 35],
  [38, 31, 42, 34, 46, 39],
  [36, 32, 39, 36, 41, 41],
  [34, 32, 35, 36, 35, 41],
  [32, 32, 30, 36, 29, 41],
  [32, 31, 30, 35, 25, 38],
];

function draw(ctx: CanvasRenderingContext2D, moving: boolean, frame: number) {
  ctx.clearRect(0, 0, width, height);
  function dot(x: number, y: number, color: string, size = 1) {
    ctx.fillStyle = palette[color];
    ctx.fillRect(x, y, size, size);
  }
  function stamp(x: number, y: number, rows: string[], shifts?: number[]) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] !== ".") dot(x + i, y + j + (shifts?.[i] ?? 0), row[i]);
      }
    });
  }
  function line(
    x: number,
    y: number,
    endX: number,
    endY: number,
    color: string,
    size = 1,
  ) {
    const len = Math.max(Math.abs(endX - x), Math.abs(endY - y), 1);
    for (let i = 0; i <= len; i++) {
      dot(
        Math.round(x + ((endX - x) * i) / len),
        Math.round(y + ((endY - y) * i) / len),
        color,
        size,
      );
    }
  }

  const rise = moving ? [-1, 0, 0, -1, -1, 0, 1, 1, 0, -1][frame] : 0;
  const nod = moving ? [0, 0, -1, -1, 0, 0, 1, 1, 1, 0][frame] : 0;
  const seat = moving ? [0, 0, 1, 0, -1, -1, 0, 0, 1, 0][frame] : 0;
  const far = (frame + 2) % 10;
  function leg(
    x: number,
    [kneeX, kneeY, jointX, jointY, hoofX, hoofY]: Leg,
    behind = false,
  ) {
    const y = 26 + rise;
    line(x - 2, y, kneeX - 2, kneeY - 1, "#", 4);
    line(kneeX - 1, kneeY, jointX - 1, jointY, "#", 3);
    line(jointX - 1, jointY, hoofX - 1, hoofY, "#", 3);
    line(x - 1, y, kneeX - 1, kneeY, behind ? "s" : "b", 2);
    line(kneeX, kneeY, jointX, jointY, behind ? "m" : "c");
    line(jointX, jointY, hoofX, hoofY, behind ? "m" : "s");
    if (!behind) dot(hoofX, hoofY, "f");
    stamp(hoofX - 1, hoofY + 1, ["#mm", "####"]);
  }

  const phase = (frame * Math.PI) / 5;
  leg(16, moving ? rear[far] : [19, 32, 16, 36, 18, 41], true);
  leg(33, moving ? fore[far] : [33, 32, 31, 36, 30, 41], true);
  if (moving) {
    stamp(
      0,
      21 + rise,
      tail,
      Array.from({ length: 14 }, (_, i) => Math.round(Math.sin(i / 3 + phase))),
    );
  } else {
    restingTail.forEach((row, j) =>
      stamp(3 - Math.round((j * frame) / 12), 22 + j, [row]),
    );
  }
  stamp(11, 21 + rise, barrel);
  leg(16, moving ? rear[frame] : [17, 32, 13, 36, 12, 41]);
  leg(34, moving ? fore[frame] : [35, 32, 35, 36, 36, 41]);
  stamp(13, 25 + rise, ["cclccb", "ccccc", "cccb", "bbb", "sb"]);
  stamp(28, 12 + rise + nod, neck);
  if (!moving && frame === 2) {
    stamp(36, 11, ["##....#", ".#b###b#"]);
  } else {
    stamp(38, 10 + rise + nod, ["#...#", "#b.#b#"]);
  }
  stamp(18, 21 + rise, saddle);
  line(31, 19 + rise + seat, 37, 24 + rise, "#");
  line(37, 24 + rise, 44, 21 + rise + nod, "#");
  const riderY = 2 + rise + seat;
  // Let the rider lean from the hips while the scarf flutters independently.
  const lean = moving ? 2 : 0;
  rider.forEach((row, j) =>
    stamp(20 + Math.max(0, lean - Math.floor(j / 8)), riderY + j, [row]),
  );
  stamp(
    4 + lean,
    10 + riderY,
    scarf,
    Array.from({ length: 22 }, (_, i) =>
      Math.round(
        (moving ? 2 : 1.4) * Math.sin(i / 4 + phase - 1.8) * (1 - i / 22),
      ),
    ),
  );
}

export function Rider({ moving }: { moving: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number;
    const play = () => {
      window.clearTimeout(timer);
      let i = 0;
      const tick = () => {
        if (reduced.matches) {
          draw(ctx, false, 0);
          return;
        }
        const idle = [0, 1, 2, 1];
        draw(ctx, moving, moving ? i : idle[i]);
        const delay = moving ? 60 : [2400, 120, 150, 140][i];
        i = (i + 1) % (moving ? 10 : idle.length);
        timer = window.setTimeout(tick, delay);
      };
      tick();
    };
    play();
    reduced.addEventListener("change", play);
    return () => {
      window.clearTimeout(timer);
      reduced.removeEventListener("change", play);
    };
  }, [moving]);
  return (
    <canvas
      ref={canvas}
      width={width}
      height={height}
      aria-hidden="true"
      style={{
        display: "block",
        width: "100%",
        height: "auto",
        imageRendering: "pixelated",
      }}
    />
  );
}
