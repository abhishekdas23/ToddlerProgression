import { expect, test, type Page } from '@playwright/test';

async function assertUIInvariants(page: Page, sceneLabel: string): Promise<void> {
  const viewport = page.viewportSize();
  expect(viewport, `${sceneLabel}: viewport missing`).not.toBeNull();
  const vw = viewport!.width;
  const vh = viewport!.height;

  // 1. Canvas renders rich non-blank visual pixels
  const canvasVariance = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas.game-canvas');
    if (!canvas) return 0;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 0;
    const data = ctx.getImageData(0, 0, Math.min(200, canvas.width), Math.min(200, canvas.height)).data;
    const firstR = data[0];
    let diffs = 0;
    for (let i = 0; i < data.length; i += 16) {
      if (Math.abs(data[i] - firstR) > 5) diffs++;
    }
    return diffs;
  });
  expect(canvasVariance, `${sceneLabel}: canvas appears blank`).toBeGreaterThan(0);

  // 2. Toddler hitbox minimum size (>= 68x68px), zero clipping, bottom-64px nav dead zone, zero overlap
  const telemetry = await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry());
  const boxes = telemetry.hitboxes;
  expect(boxes.length, `${sceneLabel}: expected interactive hitboxes`).toBeGreaterThan(0);

  for (const box of boxes) {
    expect(box.width, `${sceneLabel} [${box.id}] width >= 68px`).toBeGreaterThanOrEqual(68);
    expect(box.height, `${sceneLabel} [${box.id}] height >= 68px`).toBeGreaterThanOrEqual(68);
    expect(box.x, `${sceneLabel} [${box.id}] clipped left`).toBeGreaterThanOrEqual(0);
    expect(box.y, `${sceneLabel} [${box.id}] clipped top`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `${sceneLabel} [${box.id}] clipped right`).toBeLessThanOrEqual(vw + 2);
    expect(box.y + box.height, `${sceneLabel} [${box.id}] clipped bottom`).toBeLessThanOrEqual(vh + 2);

    if (box.role === 'nav') {
      expect(
        box.y + box.height,
        `${sceneLabel} nav [${box.id}] encroached bottom 64px dead zone`
      ).toBeLessThanOrEqual(vh - 64);
    }
  }

  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const overlapX = a.x < b.x + b.width - 2 && a.x + a.width - 2 > b.x;
      const overlapY = a.y < b.y + b.height - 2 && a.y + a.height - 2 > b.y;
      expect(overlapX && overlapY, `${sceneLabel}: overlap between ${a.id} and ${b.id}`).toBe(false);
    }
  }
}

test.describe('Dino Discovery Island v2 - Full Functional, Storybook UI & Mute Verification Loop', () => {
  test('walks through Island Map, Mute Toggle, Orange Picnic (10->5&5 drag+tap+celebrate), Hop-Line, Seesaw, Sandbox & Persistence', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');
    await page.waitForFunction(() => Boolean(window.__DINO_TEST_API__));
    await page.evaluate(() => {
      window.__DINO_TEST_API__!.resetProfile();
      window.__DINO_TEST_API__!.setSeed(777);
    });

    // --- 1. ISLAND MAP & GLOBAL ONE-TAP MUTE TOGGLE ---
    await assertUIInvariants(page, 'Island Map');
    await page.getByTestId('nav-mute').click();
    expect((await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry())).muted).toBe(true);
    await page.getByTestId('nav-mute').click();
    expect((await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry())).muted).toBe(false);

    // --- 2. DINO'S ORANGE PICNIC: 10 ORANGES -> MOVE 5 INTO DINO'S BAG (DRAG + TAP) -> CELEBRATE ---
    await page.getByTestId('world-orange-picnic').click();
    await page.waitForTimeout(150);
    await assertUIInvariants(page, 'Orange Picnic');

    const picnicStart = await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry());
    expect(picnicStart.picnic?.leftCount).toBe(10);
    expect(picnicStart.picnic?.bagCount).toBe(0);
    expect(picnicStart.picnic?.bagTarget).toBe(5);

    // Drag 3 oranges right across mid-screen from the picnic basket into Dino's bag
    for (let i = 0; i < 3; i++) {
      const state = await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry());
      const startPos = state.picnic!.firstLeftOrangePos!;
      const bagPos = state.picnic!.bagCenter;
      await page.mouse.move(startPos.x, startPos.y);
      await page.mouse.down();
      await page.mouse.move(bagPos.x, bagPos.y, { steps: 6 });
      await page.mouse.up();
      await page.waitForFunction(
        (expectedBag) => (window.__DINO_TEST_API__!.getTelemetry().picnic?.bagCount ?? 0) >= expectedBag,
        i + 1,
        { timeout: 4000 }
      );
      await page.waitForTimeout(180);
    }

    // Tap 2 more oranges to verify intuitive tap-to-fly into Dino's bag -> reaches 5 & 5!
    for (let i = 3; i < 5; i++) {
      const state = await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry());
      const startPos = state.picnic!.firstLeftOrangePos!;
      await page.mouse.click(startPos.x, startPos.y);
      await page.waitForFunction(
        (expectedBag) => (window.__DINO_TEST_API__!.getTelemetry().picnic?.bagCount ?? 0) >= expectedBag,
        i + 1,
        { timeout: 4000 }
      );
      await page.waitForTimeout(380);
    }

    // Verify 5 left on each side AND joyful celebration banner congratulating the child!
    await page.waitForFunction(() => window.__DINO_TEST_API__!.getTelemetry().celebrating === true, null, {
      timeout: 5000,
    });
    const postPicnic = await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry());
    expect(postPicnic.picnic?.leftCount).toBe(5);
    expect(postPicnic.picnic?.bagCount).toBe(5);
    expect(postPicnic.stars).toBeGreaterThanOrEqual(1);
    await expect(page.getByTestId('celebration-banner')).toBeVisible();

    // --- 3. HOP-LINE CANYON: WRONG HOP FEEDBACK -> SCAFFOLD -> SOLVE -> CELEBRATE ---
    await page.getByTestId('nav-home').click();
    await page.getByTestId('world-hop-line').click();
    await page.waitForTimeout(150);
    await assertUIInvariants(page, 'Hop-Line Canyon');

    const starsBeforeHop = (await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry())).stars;
    for (let miss = 0; miss < 2; miss++) {
      await page.getByTestId('hop-pad--1').click();
      await page.waitForFunction(
        () => window.__DINO_TEST_API__!.getTelemetry().phase !== 'SIMULATING_ACTION',
        null,
        { timeout: 5000 }
      );
    }
    const afterMisses = await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry());
    expect(afterMisses.scaffoldLevel).toBeGreaterThanOrEqual(1);

    let guard = 0;
    while (guard < 25) {
      const t = await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry());
      if (t.stars >= starsBeforeHop + 1) break;
      const diff = (t.problem?.targetValue ?? 0) - t.hopCurrentValue;
      if (diff === 0) {
        await page.waitForTimeout(200);
        guard++;
        continue;
      }
      const padId =
        diff >= 10
          ? 'hop-pad-10'
          : diff >= 5
            ? 'hop-pad-5'
            : diff >= 2
              ? 'hop-pad-2'
              : diff > 0
                ? 'hop-pad-1'
                : 'hop-pad--1';
      await page.getByTestId(padId).click();
      await page.waitForFunction(
        () => window.__DINO_TEST_API__!.getTelemetry().phase !== 'SIMULATING_ACTION',
        null,
        { timeout: 5000 }
      );
      guard++;
    }

    const postHop = await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry());
    expect(postHop.stars).toBeGreaterThanOrEqual(starsBeforeHop + 1);
    expect(postHop.celebrating).toBe(true);
    await expect(page.getByTestId('celebration-banner')).toBeVisible();

    // --- 4. VOLCANO SEESAW: SNAP-TO-TEN + MAGNETIC DRAG-AND-DROP + BALANCE ---
    await page.getByTestId('nav-home').click();
    await page.getByTestId('world-volcano-seesaw').click();
    await page.waitForTimeout(200);
    await assertUIInvariants(page, 'Volcano Seesaw');

    const seesawStart = await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry());
    const starsBeforeSeesaw = seesawStart.stars;
    const targetMass = seesawStart.problem!.targetValue;
    expect(targetMass).toBeGreaterThanOrEqual(11);

    for (let i = 0; i < 10; i++) {
      await page.getByTestId('weight-btn-1').click();
    }
    const postSnap = await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry());
    expect(postSnap.snapToTenCount).toBeGreaterThanOrEqual(1);
    expect(postSnap.seesawRightMass).toBe(10);

    const btn1Box = await page.getByTestId('weight-btn-1').boundingBox();
    expect(btn1Box).not.toBeNull();
    await page.mouse.move(btn1Box!.x + btn1Box!.width / 2, btn1Box!.y + btn1Box!.height / 2);
    await page.mouse.down();
    await page.mouse.move(btn1Box!.x + 80, 160, { steps: 6 });
    await page.mouse.up();

    const afterDrag = await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry());
    expect(afterDrag.seesawRightMass).toBe(11);
    const remaining = targetMass - afterDrag.seesawRightMass;
    for (let i = 0; i < remaining; i++) {
      await page.getByTestId('weight-btn-1').click();
    }

    await page.waitForFunction(
      (minStars) => window.__DINO_TEST_API__!.getTelemetry().stars >= minStars,
      starsBeforeSeesaw + 1,
      { timeout: 6000 }
    );

    // Rapid-tap stress test
    for (let i = 0; i < 10; i++) {
      await page.getByTestId('weight-btn-1').click({ delay: 15 });
    }
    const stressState = await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry());
    expect(Number.isNaN(stressState.seesawAngleRad)).toBe(false);

    // --- 5. DINO PHYSICS SANDBOX ---
    await page.getByTestId('nav-home').click();
    await page.getByTestId('world-sandbox').click();
    await page.waitForTimeout(150);
    await assertUIInvariants(page, 'Dino Sandbox');
    await page.getByTestId('sandbox-gravity').click();
    const sandboxState = await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry());
    expect(sandboxState.sandboxGravityMode).toBe('moon');

    // --- 6. PARENT GATE + MUTE & MONTH PERSISTENCE ---
    await page.getByTestId('nav-mute').click();
    await page.evaluate(() => window.__DINO_TEST_API__!.triggerParentGateOpen());
    await expect(page.getByTestId('parent-modal')).toBeVisible();
    await page.getByTestId('select-month-3').click();
    await page.getByTestId('btn-close-parent').click();

    await page.reload();
    await page.waitForFunction(() => Boolean(window.__DINO_TEST_API__));
    const reloaded = await page.evaluate(() => window.__DINO_TEST_API__!.getTelemetry());
    expect(reloaded.month).toBe(3);
    expect(reloaded.muted).toBe(true);
    expect(reloaded.stars).toBeGreaterThanOrEqual(3);

    expect(errors, `Runtime errors detected: ${errors.join('; ')}`).toEqual([]);
  });
});
