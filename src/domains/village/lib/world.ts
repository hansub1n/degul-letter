// 마을의 처음 모습: 집, 나무, 캐릭터, 굴릴 눈덩이.

import { sculptFromBalls } from "@/domains/snowman";
import type { SavedSnowman } from "../types";
import { PLAYER_RADIUS, WORLD_HEIGHT, WORLD_WIDTH } from "./constants";
import { distance } from "./geometry";
import { addStack, ballHeights, fillLooseBalls, footRadius } from "./rules";
import type { Obstacle, World } from "./types";

export const HOUSE_POSITION = { x: 240, y: 120 };
/** 집 오른쪽 우체통: 마을에 온 편지가 모두 모이는 곳 */
export const MAILBOX_POSITION = { x: 280, y: 132 };
/** 집 문 가운데 발밑 (집 그림에서 문은 집 중심 오른쪽 6칸, 문 아랫단이 집 바닥선) */
export const DOOR_POSITION = { x: HOUSE_POSITION.x + 6, y: HOUSE_POSITION.y };
/** 캐릭터가 마을에 들어와 처음 서는 자리 (집 아래) */
export const SPAWN_POSITION = { x: 240, y: 200 };
/** 시작 자리 둘레에는 눈덩이를 들이지 못하게 비워 둔다 (누가 여기 눈사람을 세우면 다음 사람이 처음부터 갇힌다) */
const SPAWN_FREE_RADIUS = 12;

/** 기본 카메라에서 왼쪽 위 이름 판·오른쪽 위 공유 단추와 겹치지 않게, 윗줄 두 그루([150, 100], [330, 100])는 조금 아래로 두었다. */
export const TREE_POSITIONS: ReadonlyArray<readonly [number, number]> = [
  [44, 60], [88, 104], [36, 170], [70, 250], [40, 330], [92, 420],
  [168, 448], [250, 438], [330, 450], [410, 420], [444, 340], [418, 250],
  [446, 160], [404, 80], [330, 100], [150, 100], [120, 330], [360, 320],
];

function createObstacles(): Obstacle[] {
  const { x, y } = HOUSE_POSITION;
  const house: Obstacle[] = [
    { x, y: y - 10, r: 20, kind: "house" },
    { x: x - 16, y: y - 6, r: 12, kind: "house" },
    { x: x + 16, y: y - 6, r: 12, kind: "house" },
  ];
  const trees: Obstacle[] = TREE_POSITIONS.map(([tx, ty]) => ({ x: tx, y: ty - 2, r: 6, kind: "tree" }));
  const mailbox: Obstacle = { x: MAILBOX_POSITION.x, y: MAILBOX_POSITION.y - 1, r: 4, kind: "tree" };
  return [...house, ...trees, mailbox];
}

/**
 * 마을 처음 모습. 저장된 눈사람(saved)을 먼저 세우고, 남은 빈자리에 굴릴 눈덩이를 뿌린다.
 * myId와 만든 사람이 같으면 내 눈사람이라 부술 수 있다.
 */
export function createWorld(saved: readonly SavedSnowman[] = [], myId: string | null = null): World {
  const world: World = {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    time: 0,
    player: { x: SPAWN_POSITION.x, y: SPAWN_POSITION.y, dir: "down", walking: false, walkTime: 0 },
    stacks: [],
    obstacles: createObstacles(),
    // 큰 눈덩이로 문 앞·우체통 앞을 막으면 말풍선(로그아웃·내 마을·우체통)에 다가갈 수 없어서 비워 둔다.
    // 캐릭터 시작 자리도 비워 둔다 (여기 눈사람을 세우면 다음에 온 사람이 처음부터 갇힌다)
    ballFree: [
      { x: DOOR_POSITION.x, y: DOOR_POSITION.y + 8, r: 14 },
      { x: MAILBOX_POSITION.x, y: MAILBOX_POSITION.y + 6, r: 12 },
      { x: SPAWN_POSITION.x, y: SPAWN_POSITION.y, r: SPAWN_FREE_RADIUS },
    ],
    lift: null,
    push: { targetId: null, time: 0, warned: false },
    spawnTimer: 0,
    nextId: 1,
  };
  for (const s of saved) {
    if (s.balls.length === 0) continue;
    const [first, ...rest] = s.balls;
    const stack = addStack(world, s.x, s.y, { r: first, roll: 0 });
    for (const r of rest) stack.balls.push({ r, roll: 0 });
    stack.finished = true;
    stack.sculpt = s.sculpt ?? sculptFromBalls(stack.balls, ballHeights(stack));
    stack.saved = {
      rowId: s.id,
      mine: myId !== null && s.authorId === myId,
      authorName: s.authorName,
      hasLetter: s.letterId !== null,
      hidden: s.hidden,
    };
  }
  moveOffBlockedSpawn(world);
  fillLooseBalls(world, 40);
  return world;
}

/** 캐릭터가 (x, y)에 서면 눈사람·나무·집에 걸리는지 */
function playerBlocked(world: World, x: number, y: number): boolean {
  const r = PLAYER_RADIUS + 1;
  if (x < r || y < r || x > world.width - r || y > world.height - r) return true;
  return (
    world.obstacles.some((ob) => distance(x, y, ob.x, ob.y) < r + ob.r) ||
    world.stacks.some((s) => distance(x, y, s.x, s.y) < r + footRadius(s))
  );
}

/** 걸어서 빠져나갈 수 있는지 볼 때 쓰는 칸 크기와, "빠져나갔다"고 볼 거리 */
const ESCAPE_STEP = 4;
const ESCAPE_DISTANCE = 100;

/**
 * (x, y)에서 걸어서 ESCAPE_DISTANCE 밖까지 나갈 수 있는지. 눈사람이 빙 둘러싸 틈이 좁으면 자리는 비어 있어도 갇힌다.
 * ESCAPE_STEP 칸으로 이웃 칸을 넓혀 가며(너비 우선 탐색) 막히지 않은 칸만 따라간다.
 */
function canEscape(world: World, x: number, y: number): boolean {
  if (playerBlocked(world, x, y)) return false;
  const seen = new Set<string>(["0,0"]);
  const queue: Array<[number, number]> = [[0, 0]];
  while (queue.length > 0) {
    const [i, j] = queue.shift()!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di;
      const nj = j + dj;
      const key = `${ni},${nj}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const nx = x + ni * ESCAPE_STEP;
      const ny = y + nj * ESCAPE_STEP;
      if (playerBlocked(world, nx, ny)) continue;
      if (Math.hypot(ni, nj) * ESCAPE_STEP >= ESCAPE_DISTANCE) return true;
      queue.push([ni, nj]);
    }
  }
  return false;
}

/**
 * 시작 자리를 비워 두기 전에 세워진 눈사람이 그 자리를 막거나 빙 둘러싸고 있으면(예전 마을),
 * 가장 가까운 "걸어 나갈 수 있는" 빈자리에서 시작한다. 시작 자리에서 바깥으로 원을 넓혀 가며 찾는다.
 */
function moveOffBlockedSpawn(world: World): void {
  const p = world.player;
  if (canEscape(world, p.x, p.y)) return;
  for (let radius = 8; radius <= 160; radius += 4) {
    const steps = Math.max(8, Math.round(radius / 2));
    for (let i = 0; i < steps; i++) {
      // 아래쪽(화면 쪽)부터 찾는다
      const angle = Math.PI / 2 + (i / steps) * Math.PI * 2;
      const x = SPAWN_POSITION.x + Math.cos(angle) * radius;
      const y = SPAWN_POSITION.y + Math.sin(angle) * radius;
      if (canEscape(world, x, y)) {
        p.x = x;
        p.y = y;
        return;
      }
    }
  }
}
