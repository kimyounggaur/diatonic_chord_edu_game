import { test, expect, type Page } from '@playwright/test';

// Software WebGL keeps this integration check usable on headless Linux runners.
test.use({ serviceWorkers: 'block', launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE, args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } });

async function openCodex(page: Page) {
  const trigger = page.getByRole('button', { name: /왕국 도감/ });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '왕국 도감', exact: true });
  await expect(dialog).toBeVisible();
  return { trigger, dialog };
}

async function beginWithPoster(page: Page) {
  await page.getByRole('button', { name: '모험 시작하기', exact: true }).click();
  await expect(page.getByRole('heading', { name: '조표 문 열기', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '복원 시작하기', exact: true }).click();
  await expect(page.getByRole('heading', { name: '흩어진 음계 조각을 모아요', exact: true })).toBeVisible();
}

test('왕국 도감의 36종 그림과 GLB가 모두 열리고 작은 화면에서도 선택할 수 있다', async ({ page, request }) => {
  await page.goto('/');
  const { dialog } = await openCodex(page);
  const images = new Set<string>();
  for (const [label, count] of [['동료', 7], ['건물·시설', 7], ['소품', 10], ['지역', 3], ['장식', 9]] as const) {
    await dialog.getByRole('tab', { name: label, exact: true }).click();
    const thumbnails = dialog.locator('.asset-codex-thumbnails img');
    await expect(thumbnails).toHaveCount(count);
    const sources = await thumbnails.evaluateAll(elements => elements.map(element => (element as HTMLImageElement).getAttribute('src')!));
    sources.forEach(source => images.add(source));
  }
  expect(images.size).toBe(36);
  for (const png of images) {
    const picture = await request.get(png);
    expect(picture.ok(), png).toBeTruthy();
    expect((await picture.body()).subarray(1, 4).toString(), png).toBe('PNG');
    const model = await request.get(png.replace(/\.png$/, '.glb'));
    expect(model.ok(), png).toBeTruthy();
    const bytes = await model.body();
    expect(bytes.subarray(0, 4).toString(), png).toBe('glTF');
    expect(bytes.readUInt32LE(8), png).toBe(bytes.byteLength);
  }
  const rect = await dialog.boundingBox();
  expect(rect!.x).toBeGreaterThanOrEqual(0);
  expect(rect!.x + rect!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(rect!.y + rect!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
});

test('실제 3D 모델이 열리고 회전·확대 후 다른 항목으로 전환하며 초점을 복원한다', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/remaster.html');
  const { trigger, dialog } = await openCodex(page);
  const model = dialog.locator('.model-stage');
  await expect(model).toHaveAttribute('data-model-state', 'ready', { timeout: 30_000 });
  const canvas = model.locator('canvas');
  const before = await canvas.screenshot();
  await dialog.getByRole('button', { name: '오른쪽으로 회전', exact: true }).click();
  await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
  await dialog.getByRole('button', { name: '모델 확대', exact: true }).click();
  await dialog.getByRole('button', { name: '처음 시점으로', exact: true }).click();
  await dialog.getByRole('button', { name: '테르티', exact: true }).click();
  await expect(model).toHaveAttribute('data-asset', 'characters/02_terti');
  await expect(model).toHaveAttribute('data-model-state', 'ready', { timeout: 30_000 });
  const lost = await model.locator('canvas').evaluate(element => {
    const context = (element as HTMLCanvasElement).getContext('webgl2');
    const extension = context?.getExtension('WEBGL_lose_context');
    extension?.loseContext();
    return Boolean(extension);
  });
  expect(lost, 'WebGL context loss extension is available').toBe(true);
  await expect(model).toHaveAttribute('data-model-state', 'fallback');
  await expect(model.locator('.model-poster')).toBeVisible();
  await dialog.getByRole('button', { name: '왕국 도감 닫기', exact: true }).focus();
  await page.keyboard.press('Shift+Tab');
  expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  expect(errors).toEqual([]);
});

test('모델 요청이 실패해도 PNG가 보이고 임무를 시작할 수 있다', async ({ page }) => {
  await page.route('**/*.glb', route => route.abort('failed'));
  await page.goto('/');
  const model = page.locator('.model-stage').first();
  await model.scrollIntoViewIfNeeded();
  await expect(model).toHaveAttribute('data-model-state', 'fallback', { timeout: 30_000 });
  await expect(model.locator('.model-poster')).toBeVisible();
  expect(await model.locator('.model-poster').evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await beginWithPoster(page);
});

test('WebGL을 쓸 수 없는 환경에서도 그림과 학습 조작을 사용할 수 있다', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (...args: Parameters<typeof original>) {
      if (String(args[0]).includes('webgl')) return null;
      return original.apply(this, args);
    } as typeof original;
  });
  await page.goto('/');
  const model = page.locator('.model-stage').first();
  await model.scrollIntoViewIfNeeded();
  await expect(model).toHaveAttribute('data-model-state', 'fallback', { timeout: 30_000 });
  await expect(model.locator('.model-poster')).toBeVisible();
  const { dialog } = await openCodex(page);
  await expect(dialog.getByText('그림으로 감상하기', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await beginWithPoster(page);
});
