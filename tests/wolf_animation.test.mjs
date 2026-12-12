import test from "node:test";
import assert from "node:assert/strict";
import "../js/snow_wolf_animator.js";

const WolfAnimCore = globalThis.WolfAnimCore;

test("ANIMS matches 8x7 master sprite sheet spec (3072x1792, 384x256/cell, foot anchor y=243)", () => {
  assert.equal(WolfAnimCore.SHEET_COLS, 8);
  assert.equal(WolfAnimCore.SHEET_ROWS, 7);
  assert.equal(WolfAnimCore.CELL_WIDTH, 384);
  assert.equal(WolfAnimCore.CELL_HEIGHT, 256);
  assert.equal(WolfAnimCore.FOOT_ANCHOR_X, 192);
  assert.equal(WolfAnimCore.FOOT_ANCHOR_Y, 243);

  const expected = {
    walk_down:    [0, [0, 1, 2, 3]],
    walk_up:      [0, [4, 5, 6, 7]],
    walk_right:   [1, [0, 1, 2, 3]],
    walk_left:    [1, [4, 5, 6, 7]],
    attack_down:  [2, [0, 1, 2, 3]],
    attack_up:    [2, [4, 5, 6, 7]],
    attack_right: [3, [0, 1, 2, 3]],
    attack_left:  [3, [4, 5, 6, 7]],
    wonder:       [4, [0, 1, 2, 3]],
    roar:         [4, [4, 5, 6, 7]],
    eat:          [5, [0, 1, 2, 3]],
    sleep:        [5, [4, 5, 6, 7]],
    work:         [6, [0, 1, 2, 3]],
  };

  assert.equal(Object.keys(WolfAnimCore.ANIMS).length, 13);
  for (const [name, [row, cols]] of Object.entries(expected)) {
    const def = WolfAnimCore.ANIMS[name];
    assert.ok(def, `Missing animation ${name}`);
    assert.equal(def.row, row, `${name} row mismatch`);
    assert.deepEqual(def.cols, cols, `${name} cols mismatch`);
  }
});

test("computeSpriteSlice returns exact pixel coords and clamps out-of-range indices", () => {
  const s1 = WolfAnimCore.computeSpriteSlice(3072, 1792, 4, 2);
  assert.equal(s1.sx, 1536);
  assert.equal(s1.sy, 512);
  assert.equal(s1.sw, 384);
  assert.equal(s1.sh, 256);
  assert.equal(s1.anchorRatioX, 192 / 384);
  assert.equal(s1.anchorRatioY, 243 / 256);

  const clampedHigh = WolfAnimCore.computeSpriteSlice(3072, 1792, 99, 99);
  assert.equal(clampedHigh.sx, 7 * 384);
  assert.equal(clampedHigh.sy, 6 * 256);

  const clampedLow = WolfAnimCore.computeSpriteSlice(3072, 1792, -3, -2);
  assert.equal(clampedLow.sx, 0);
  assert.equal(clampedLow.sy, 0);
});

test("Evolution levels Lv 1-6 select fourLegged and Lv 7-10 select twoLegged", () => {
  assert.equal(WolfAnimCore.clampLevel(0), 1);
  assert.equal(WolfAnimCore.clampLevel(-5), 1);
  assert.equal(WolfAnimCore.clampLevel(15), 10);
  assert.equal(WolfAnimCore.clampLevel(NaN), 1);

  for (let lv = 1; lv <= 6; lv++) {
    assert.equal(WolfAnimCore.getSheetFormForLevel(lv), "fourLegged");
  }
  for (let lv = 7; lv <= 10; lv++) {
    assert.equal(WolfAnimCore.getSheetFormForLevel(lv), "twoLegged");
  }

  assert.equal(WolfAnimCore.didCrossEvolution(6, 7), true);
  assert.equal(WolfAnimCore.didCrossEvolution(5, 8), true);
  assert.equal(WolfAnimCore.didCrossEvolution(5, 6), false);
  assert.equal(WolfAnimCore.didCrossEvolution(7, 8), false);
  assert.equal(WolfAnimCore.didCrossEvolution(7, 6), false);
});

test("resolveDirectionWithHysteresis prevents diagonal jitter near 45 degrees", () => {
  // Moving almost diagonally while previously walking right should stay right
  const stayRight = WolfAnimCore.resolveDirectionWithHysteresis(10, 11, "right", 1);
  assert.equal(stayRight.moveDir, "right");
  assert.equal(stayRight.facing, 1);

  // Moving strongly downward switches to down
  const switchDown = WolfAnimCore.resolveDirectionWithHysteresis(6, 18, "right", 1);
  assert.equal(switchDown.moveDir, "down");

  // While already moving down, mild diagonal stays down
  const stayDown = WolfAnimCore.resolveDirectionWithHysteresis(10, 9.5, "down", 1);
  assert.equal(stayDown.moveDir, "down");

  // Tiny jitter below threshold preserves previous direction
  const tiny = WolfAnimCore.resolveDirectionWithHysteresis(-1.2, 1.5, "up", -1);
  assert.equal(tiny.moveDir, "up");
  assert.equal(tiny.facing, -1);
});

test("resolveCreatureMasterAnim maps idle directions, all emotes, and 4-legged walk stride cleanly", () => {
  // Idle preserves up/down/left/right
  const idleUp = WolfAnimCore.resolveCreatureMasterAnim({ isMoving: false, moveDir: "up", usingBipedSheet: true });
  assert.equal(idleUp.animName, "walk_up");
  assert.equal(idleUp.isIdlePose, true);

  const idleDown = WolfAnimCore.resolveCreatureMasterAnim({ isMoving: false, moveDir: "down", usingBipedSheet: false });
  assert.equal(idleDown.animName, "walk_down");
  assert.equal(idleDown.isIdlePose, true);

  // Four-legged calm walk excludes leap frame 0/4; combat sprint uses all 4 frames
  const calmRight = WolfAnimCore.resolveCreatureMasterAnim({
    isMoving: true,
    moveDir: "right",
    facing: 1,
    usingBipedSheet: false,
    isCombatSprint: false,
  });
  assert.equal(calmRight.animName, "walk_right");
  assert.deepEqual(calmRight.cols, [1, 2, 3]);

  const sprintRight = WolfAnimCore.resolveCreatureMasterAnim({
    isMoving: true,
    moveDir: "right",
    facing: 1,
    usingBipedSheet: false,
    isCombatSprint: true,
  });
  assert.deepEqual(sprintRight.cols, [0, 1, 2, 3]);

  // Previously unmapped actionAnim keys map to dedicated non-walk animations
  const pet = WolfAnimCore.resolveCreatureMasterAnim({ actKey: "wolf_happy_pet", isMoving: false, usingBipedSheet: false });
  assert.equal(pet.animName, "wonder");
  assert.deepEqual(pet.cols, [0, 1, 3]);

  const lightning = WolfAnimCore.resolveCreatureMasterAnim({ actKey: "wolf_attack_lightning", isMoving: false });
  assert.equal(lightning.animName, "roar");

  const pounce = WolfAnimCore.resolveCreatureMasterAnim({ actKey: "wolf_fish_pounce", moveDir: "left", facing: -1 });
  assert.equal(pounce.animName, "attack_left");
  assert.equal(pounce.isOneShot, true);

  const build = WolfAnimCore.resolveCreatureMasterAnim({ actKey: "wolf_build", isMoving: false });
  assert.equal(build.animName, "work");

  // 4-legged attack_up drops misdrawn col 6 -> [4, 5, 7]; 2-legged keeps [4, 5, 6, 7]
  const attackUp4Leg = WolfAnimCore.resolveCreatureMasterAnim({
    actKey: "wolf_attack_bite",
    moveDir: "up",
    facing: 1,
    usingBipedSheet: false,
  });
  assert.equal(attackUp4Leg.animName, "attack_up");
  assert.deepEqual(attackUp4Leg.cols, [4, 5, 7]);

  const attackUp2Leg = WolfAnimCore.resolveCreatureMasterAnim({
    actKey: "wolf_attack_bite",
    moveDir: "up",
    facing: 1,
    usingBipedSheet: true,
  });
  assert.equal(attackUp2Leg.animName, "attack_up");
  assert.deepEqual(attackUp2Leg.cols, [4, 5, 6, 7]);

  // 4-legged walk_down & walk_up lock to 2 same-direction frames by facing (no head-flipping)
  const walkDownLeft4 = WolfAnimCore.resolveCreatureMasterAnim({
    isMoving: true,
    moveDir: "down",
    facing: -1,
    usingBipedSheet: false,
    isCombatSprint: false,
  });
  assert.equal(walkDownLeft4.animName, "walk_down");
  assert.deepEqual(walkDownLeft4.cols, [0, 1]);
  assert.equal(walkDownLeft4.fps, 5.0);

  const walkDownRight4Sprint = WolfAnimCore.resolveCreatureMasterAnim({
    isMoving: true,
    moveDir: "down",
    facing: 1,
    usingBipedSheet: false,
    isCombatSprint: true,
  });
  assert.deepEqual(walkDownRight4Sprint.cols, [2, 3]);
  assert.equal(walkDownRight4Sprint.fps, 6.5);

  const walkUpLeft4 = WolfAnimCore.resolveCreatureMasterAnim({
    isMoving: true,
    moveDir: "up",
    facing: -1,
    usingBipedSheet: false,
    isCombatSprint: false,
  });
  assert.equal(walkUpLeft4.animName, "walk_up");
  assert.deepEqual(walkUpLeft4.cols, [4, 5]);
  assert.equal(walkUpLeft4.fps, 5.0);

  const walkUpRight4Sprint = WolfAnimCore.resolveCreatureMasterAnim({
    isMoving: true,
    moveDir: "up",
    facing: 1,
    usingBipedSheet: false,
    isCombatSprint: true,
  });
  assert.deepEqual(walkUpRight4Sprint.cols, [6, 7]);
  assert.equal(walkUpRight4Sprint.fps, 6.5);

  // 2-legged walk_down & walk_up keep full 4 frames unchanged
  const walkDown2Leg = WolfAnimCore.resolveCreatureMasterAnim({
    isMoving: true,
    moveDir: "down",
    facing: -1,
    usingBipedSheet: true,
    isCombatSprint: false,
  });
  assert.deepEqual(walkDown2Leg.cols, [0, 1, 2, 3]);

  const walkUp2Leg = WolfAnimCore.resolveCreatureMasterAnim({
    isMoving: true,
    moveDir: "up",
    facing: 1,
    usingBipedSheet: true,
    isCombatSprint: false,
  });
  assert.deepEqual(walkUp2Leg.cols, [4, 5, 6, 7]);
});

test("selectFrameIndex is deterministic and clamps one-shot attacks without wrap-around", () => {
  assert.equal(WolfAnimCore.selectFrameIndex({ isIdlePose: true, animTimer: 5, colsLength: 4, fps: 8 }), 0);

  // One-shot attack progresses 0 -> 1 -> 2 -> 3 and holds at 3
  assert.equal(
    WolfAnimCore.selectFrameIndex({ isOneShot: true, actionTimer: 0.0, actionDuration: 0.4, colsLength: 4 }),
    0
  );
  assert.equal(
    WolfAnimCore.selectFrameIndex({ isOneShot: true, actionTimer: 0.25, actionDuration: 0.4, colsLength: 4 }),
    2
  );
  assert.equal(
    WolfAnimCore.selectFrameIndex({ isOneShot: true, actionTimer: 0.99, actionDuration: 0.4, colsLength: 4 }),
    3
  );

  // Looping walk wraps smoothly
  assert.equal(WolfAnimCore.selectFrameIndex({ isOneShot: false, animTimer: 0.5, colsLength: 4, fps: 8 }), 0);
  assert.equal(WolfAnimCore.selectFrameIndex({ isOneShot: false, animTimer: 0.625, colsLength: 4, fps: 8 }), 1);
});

test("resolveProtonConstructor handles direct constructor and UMD default export", () => {
  function FakeProton() {}
  assert.equal(WolfAnimCore.resolveProtonConstructor(FakeProton), FakeProton);
  assert.equal(WolfAnimCore.resolveProtonConstructor({ default: FakeProton }), FakeProton);
  assert.equal(WolfAnimCore.resolveProtonConstructor(null), null);
});
