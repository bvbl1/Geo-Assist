import { expect, test, type Page } from "@playwright/test";

/** Demo accounts are seeded by the mock backend (src/mocks/db/catalog.ts). */
async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("student01@geoassist.local");
  await page.getByLabel("Пароль").fill("Student-demo-2026!");
  await page.getByRole("button", { name: "Войти" }).last().click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
});

test("protected route redirects to login and back", async ({ page }) => {
  await page.goto("/experiments");
  await expect(page).toHaveURL(/\/login\?returnTo=/);
  await page.getByLabel("Пароль").fill("Student-demo-2026!");
  await page.getByRole("button", { name: "Войти" }).last().click();
  await expect(page).toHaveURL(/\/experiments$/);
  await expect(page.getByRole("heading", { name: "Наборы тест-кейсов" })).toBeVisible();
});

test("assistant keeps dialog context and asks a clarifying question", async ({ page }) => {
  await login(page);
  await page.getByRole("link", { name: "NL-ассистент" }).first().click();
  const input = page.getByPlaceholder(/Например/);

  await input.fill("Найди кафе рядом с AITU");
  await input.press("Enter");
  await expect(page.getByText("намерение v1")).toBeVisible();

  await input.fill("а теперь в пределах 500 м");
  await input.press("Enter");
  await expect(page.getByText("намерение v2")).toBeVisible();
  await expect(page.getByText(/radius_m=500/)).toBeVisible();

  await page.getByRole("button", { name: "Новый диалог" }).click();
  await input.fill("Кафе рядом с университетом");
  await input.press("Enter");
  await expect(page.getByText("Уточните, какой объект вы имеете в виду")).toBeVisible();
  await page.getByRole("button", { name: "Astana IT University" }).click();
  await expect(page.getByText(/Ищу: кафе/).last()).toBeVisible();
});

test("experiment run updates cases and notifies", async ({ page }) => {
  await login(page);
  await page.goto("/experiments/suite-baseline");
  await page.getByRole("button", { name: /Запустить прогон/ }).click();
  await expect(page.getByText(/Прогон завершён: \d+\/19 пройдено/).first()).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: /Уведомления/ }).first()).toContainText(/\d/);
});
