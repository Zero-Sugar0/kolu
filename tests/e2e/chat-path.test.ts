import { expect, type Page, test } from "@playwright/test";

// The composer is in the server HTML, so it can be visible before React
// hydrates. A fill that lands before hydration is wiped when the controlled
// input mounts empty. The composer focuses itself only after that mount.
async function openHydratedChat(page: Page) {
  await page.goto("/chat");
  const input = page.getByTestId("multimodal-input");
  await expect(input).toBeVisible();
  await expect(input).toBeEditable();
  await expect(input).toBeFocused();
  return input;
}

test.describe("Chat path", () => {
  test("chat page shows the input and send button", async ({ page }) => {
    await openHydratedChat(page);
    await expect(page.getByTestId("send-button")).toBeVisible();
  });

  test("owner can type a message", async ({ page }) => {
    const input = await openHydratedChat(page);
    await input.fill("What is on the calendar today?");
    await expect(input).toHaveValue("What is on the calendar today?");
  });
});
