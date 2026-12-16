import { expect, test } from "@playwright/test";

test("the preloader plays once per session", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("preloader")).toHaveAttribute("data-active", "", { timeout: 6000 });
  await expect(page.getByTestId("preloader")).toBeHidden({ timeout: 8000 });
  expect(await page.evaluate(() => window.sessionStorage.getItem("skaurum:preloader-seen"))).toBe(
    "1",
  );
  await page.goto("/about");
  await expect(page.locator('[data-testid="preloader"][data-active]')).toHaveCount(0);
});
