import { expect, test } from "@playwright/test";
import { signIn } from "./users";

/**
 * Part 2 browser tests (docs/access-and-demo-plan.md, 2.8):
 * - "Try the demo" button signs in as the demo login (9999999999) and lands on /admin/expenses
 * - Demo user sees the Demo banner and sample bookings only; real users see no sample bookings
 * - Demo user sees real Printouts with masked phones (no tel: link, last-4 search only, hidden files, read-only)
 * - Demo Assist runs scripted replies on sample data without calling the model or writing to the real database
 * - Demo login cannot be edited, reset, or removed on Users & roles or My account (UI and server actions)
 */

test("Try the demo signs in, shows the banner and sample data, and keeps real users isolated", async ({ page, browser }) => {
  await page.goto("/login");
  const demoBtn = page.getByRole("button", { name: "Try the demo" });
  await expect(demoBtn).toBeVisible();
  await demoBtn.click();

  // Fills 9999999999 into both inputs, then signs in and opens the Expense Tracker
  await expect(page.getByLabel("Mobile number")).toHaveValue("9999999999");
  await expect(page.getByLabel("Password")).toHaveValue("9999999999");
  await expect(page).toHaveURL(/\/admin\/expenses/);

  // Banner and Demo role pill
  const banner = page.locator(".ap-demobar");
  await expect(banner).toBeVisible();
  await expect(banner).toContainText("Sample data");
  await expect(page.locator(".ap-side .ap-role.is-demo")).toHaveText("Demo");

  // Sample data is shown; real test bookings are hidden
  await page.goto("/admin/expenses/bookings?view=all");
  await expect(page.getByText("Sample Customer Owing").first()).toBeVisible();
  await expect(page.getByText("Sample Customer Paid").first()).toBeVisible();
  await expect(page.getByText("Test Customer One")).toHaveCount(0);
  await expect(page.getByText("Test Customer Two")).toHaveCount(0);

  // Mobile More page also shows the Demo label
  await page.goto("/admin/more");
  await expect(page.locator(".mo-me-text")).toContainText("Demo");

  // Real user sees real bookings and no sample bookings
  const realPage = await browser.newPage();
  await signIn(realPage, "admin");
  await realPage.goto("/admin/expenses/bookings?view=all");
  await expect(realPage.locator(".ap-demobar")).toHaveCount(0);
  await expect(realPage.getByText("Test Customer One").first()).toBeVisible();
  await expect(realPage.getByText("Sample Customer Owing")).toHaveCount(0);
  await expect(realPage.getByText("Sample Customer Paid")).toHaveCount(0);
  await realPage.close();
});

test("demo user sees real Printouts with masked phones, last-4 search only, and hidden files", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(page).toHaveURL(/\/admin\/expenses/);

  await page.goto("/admin/print");
  await expect(page.getByText("Print Test Customer")).toBeVisible();
  await expect(page.getByText("***4321")).toBeVisible();
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
  expect(await page.content()).not.toContain("9876504321");

  // Files are hidden in the demo, and the file route blocks access
  await expect(page.getByText("Hidden in the demo")).toBeVisible();
  const fileRes = await page.request.get("/api/print/file/1");
  expect(fileRes.status()).toBe(403);

  // Search by last 4 digits finds the order; search by earlier digits does not
  const search = page.getByPlaceholder("Order no., name or mobile");
  await search.fill("4321");
  await search.press("Enter");
  await expect(page).toHaveURL(/q=4321/);
  await expect(page.getByText("Print Test Customer")).toBeVisible();

  await search.fill("9876");
  await search.press("Enter");
  await expect(page).toHaveURL(/q=9876/);
  await expect(page.getByText("Print Test Customer")).toHaveCount(0);
});

test("demo Assist answers with scripted replies on sample data and never hits the model or real database", async ({ page, browser }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(page).toHaveURL(/\/admin\/expenses/);

  await page.goto("/admin/assistant");
  const chat = page.locator(".as-page:not(.is-panel)");
  await expect(chat).toContainText("This is a demo: Assist answers a few questions about the sample data.");

  // Demo banner sits above the Assist layout without clipping the header or overflowing the viewport
  const layoutBoxes = await page.evaluate(() => {
    const bar = document.querySelector(".ap-demobar")?.getBoundingClientRect();
    const brand = document.querySelector(".as-history-brand")?.getBoundingClientRect();
    return {
      barBottom: bar?.bottom ?? 0,
      brandTop: brand?.top ?? 0,
      overflow: document.documentElement.scrollHeight - window.innerHeight,
    };
  });
  expect(layoutBoxes.brandTop).toBeGreaterThanOrEqual(layoutBoxes.barBottom - 1);
  expect(layoutBoxes.overflow).toBeLessThanOrEqual(1);

  // Exactly the 4 scripted suggestion chips
  const chips = chat.locator(".as-suggest button");
  await expect(chips).toHaveCount(4);
  await chips.filter({ hasText: "Who owes us money?" }).click();

  // Streams scripted reply with ticked step chip and sample card
  const assistantMsg = chat.locator(".as-msg.is-assistant").last();
  await expect(assistantMsg.locator(".as-step-done")).toHaveCount(1);
  await expect(assistantMsg).toContainText("Here's who still owes us money");
  await expect(assistantMsg.locator(".as-card")).toContainText("Sample Customer Owing");
  await expect(assistantMsg.locator(".as-card")).toContainText("₹15,000");

  // An unscripted prompt with [fail:500] never reaches the fake/real model
  const box = chat.getByLabel("Your question");
  await box.fill("[fail:500] Tell me a joke");
  await box.press("Enter");
  await expect(chat.locator(".as-msg.is-assistant").last()).toContainText("This is a demo, so I only answer a few questions.");

  // Nothing was saved to chats or usage in the database
  await page.reload();
  await expect(chat.getByText("Demo mode: scripted replies only — nothing is sent to Google.")).toBeVisible();
  await expect(chat.locator(".as-history li")).toHaveCount(0);
  await expect(chat.getByText("Your chats will show here.")).toBeVisible();

  // Owner's usage page confirms nothing was logged for Demo Visitor
  const ownerPage = await browser.newPage();
  await signIn(ownerPage, "owner");
  await ownerPage.goto("/admin/assistant/usage");
  await expect(ownerPage.getByRole("heading", { name: "Assistant usage" })).toBeVisible();
  await expect(ownerPage.locator("main")).not.toContainText("Demo Visitor");
  await ownerPage.close();
});

test("demo login is locked on Users & roles and My account, including server actions", async ({ page, browser }) => {
  // 1. Demo user cannot change its own password on My account (UI + bypassing locked SubmitButton)
  await page.goto("/login");
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(page).toHaveURL(/\/admin\/expenses/);

  await page.goto("/admin/account");
  await expect(page.getByText("The demo login's password stays as it is, for the next visitor.")).toBeVisible();
  await page.getByRole("button", { name: "Update password" }).click({ force: true });
  await expect(page.getByText("The demo login's password can't be changed")).toBeVisible();

  await page.locator('input[name="current"]').fill("9999999999");
  await page.locator('input[name="password"]').fill("newpass123");
  await page.locator('input[name="confirm"]').fill("newpass123");
  await page.evaluate(() => {
    const form = document.querySelector<HTMLFormElement>(".ap-account-form");
    form?.querySelector("[data-locked]")?.removeAttribute("data-locked");
    form?.requestSubmit();
  });
  await expect(page.getByText("The demo login can't be changed or removed")).toBeVisible();

  // 2. Owner sees Demo login with only Edit access (no Reset password or Remove), and server actions block Printouts write, reset, and remove
  const ownerPage = await browser.newPage();
  await signIn(ownerPage, "owner");
  await ownerPage.goto("/admin/users");

  const demoRow = ownerPage.locator(".ap-user", { hasText: "Demo Visitor" });
  await expect(demoRow).toContainText("Demo login · password and removal locked");
  await expect(demoRow.getByRole("button")).toHaveCount(1);
  await expect(demoRow.getByRole("button", { name: "Edit access" })).toBeVisible();

  // Super admin can edit Expense Tracker access on the demo login; Printouts Read & write is disabled
  await demoRow.getByRole("button", { name: "Edit access" }).click();
  const demoModal = ownerPage.locator(".xp-modal");
  await expect(demoModal.locator('input[name="print_access"][value="write"]')).toBeDisabled();
  await demoModal.locator('.ap-access-mod:has-text("Expense Tracker") label.is-write').click();
  await demoModal.getByRole("button", { name: "Save access" }).click();
  await expect(ownerPage.getByText("Demo Visitor's access is saved")).toBeVisible();
  await expect(demoRow.getByLabel("Demo Visitor's access")).toContainText("Read & write");

  // Restore Expense Tracker back to Read only
  await demoRow.getByRole("button", { name: "Edit access" }).click();
  await ownerPage.locator('.xp-modal .ap-access-mod:has-text("Expense Tracker") label.is-read').click();
  await ownerPage.locator(".xp-modal").getByRole("button", { name: "Save access" }).click();
  await expect(ownerPage.getByText("Demo Visitor's access is saved")).toBeVisible();

  // Tampering with Edit access on Demo Visitor to send print_access=write is refused on the server
  await demoRow.getByRole("button", { name: "Edit access" }).click();
  await ownerPage.locator(".xp-modal form").evaluate((form) => {
    const input = form.querySelector<HTMLInputElement>('input[name="print_access"][value="write"]');
    if (input) {
      input.disabled = false;
      input.checked = true;
    }
    (form as HTMLFormElement).requestSubmit();
  });
  await expect(ownerPage.getByText("The demo login can't have Read & write on Printouts: Printouts shows real orders.")).toBeVisible();

  // Tamper with Test Viewer's Reset password and Remove forms to target Demo Visitor
  const viewerRow = ownerPage.locator(".ap-user", { hasText: "Test Viewer" });
  const resetControls = await viewerRow.getByRole("button", { name: "Reset password" }).getAttribute("aria-controls");
  const viewerId = Number(resetControls?.replace("reset-", ""));
  const demoId = viewerId + 1;

  await viewerRow.getByRole("button", { name: "Reset password" }).click();
  const resetForm = ownerPage.locator(`#reset-${viewerId}`);
  await resetForm.locator('input[name="password"]').fill("hacked1234");
  await resetForm.evaluate((form, id) => {
    const input = form.querySelector<HTMLInputElement>('input[name="id"]');
    if (input) input.value = String(id);
    (form as HTMLFormElement).requestSubmit();
  }, demoId);
  await expect(ownerPage.getByText("The demo login can't be changed or removed")).toBeVisible();

  // Remove form tampered to Demo Visitor's id
  await ownerPage.goto("/admin/users");
  await ownerPage.locator(".ap-user", { hasText: "Test Viewer" }).locator('form input[name="id"]').evaluate((input, id) => {
    const el = input as HTMLInputElement;
    el.value = String(id);
    el.form?.requestSubmit();
  }, demoId);
  await expect(ownerPage.getByText("The demo login can't be changed or removed")).toBeVisible();
  await expect(ownerPage.locator(".ap-user", { hasText: "Demo Visitor" })).toBeVisible();
  await expect(ownerPage.locator(".ap-user", { hasText: "Test Viewer" })).toBeVisible();

  await ownerPage.close();
});

test("Add user opens a dedicated screen on desktop and mobile, validates inline, and creates a user", async ({ page }) => {
  await signIn(page, "owner");
  await page.goto("/admin/users");

  // Desktop: header link opens /admin/users/new
  await page.getByRole("link", { name: "Add user" }).click();
  await expect(page).toHaveURL(/\/admin\/users\/new$/);
  await expect(page.getByRole("heading", { name: "Add a user" })).toBeVisible();

  // Duplicate mobile stays on the page with an inline error and keeps typed values
  await page.getByLabel("Full name").fill("Duplicate User");
  await page.getByLabel("Mobile number").fill("9000000002");
  await page.locator('input[name="password"]').fill("password123");
  await page.getByRole("button", { name: "Add user" }).click();
  await expect(page.getByText("A user with that mobile number already exists.")).toBeVisible();
  await expect(page.getByLabel("Full name")).toHaveValue("Duplicate User");

  // Valid new user redirects back to Users & roles with the new row
  await page.getByLabel("Full name").fill("New Screen User");
  await page.getByLabel("Mobile number").fill("9888888888");
  await page.getByRole("button", { name: "Add user" }).click();
  await expect(page).toHaveURL(/\/admin\/users$/);
  await expect(page.getByText("New Screen User can now sign in")).toBeVisible();
  const newRow = page.locator(".ap-user", { hasText: "New Screen User" });
  await expect(newRow).toBeVisible();

  // Clean up the test user
  await newRow.getByRole("button", { name: "Remove" }).click();
  await page.locator(".xp-modal").getByRole("button", { name: "Remove" }).click();
  await expect(newRow).toHaveCount(0);

  // Mobile: floating "+" link opens /admin/users/new with no tab bar and Cancel goes back
  await page.setViewportSize({ width: 390, height: 844 });
  const fab = page.getByRole("link", { name: "Add user" });
  await expect(fab).toBeVisible();
  const box = await fab.boundingBox();
  expect(box && box.y + box.height <= 844 && box.x + box.width <= 390).toBe(true);
  await fab.click();
  await expect(page).toHaveURL(/\/admin\/users\/new$/);
  await expect(page.locator(".ap-tabbar")).toBeHidden();
  await page.getByRole("link", { name: "Cancel" }).click();
  await expect(page).toHaveURL(/\/admin\/users$/);
});
