import "./unitDb"; // first: the no-browser tests' throwaway database
import { expect, test } from "@playwright/test";
import { databaseKind, query } from "@/lib/db";
import { listOrders, maskPhone } from "@/lib/print/orders";
import { deleteUser, demoLogin, demoMobileForLogin, getUser, setAccess, setPassword } from "@/lib/users";

/**
 * Part 2 unit tests (docs/access-and-demo-plan.md, 2.8):
 * - demo button availability depends on both SAMPLE_DATABASE_URL and a sample_only user
 * - database constraint and user helpers refuse to edit, delete or reset the demo login
 * - Printouts phone masking hides full numbers and restricts phone search to the last 4 digits
 */

test.describe.configure({ mode: "serial" });

const savedSampleUrl = process.env.SAMPLE_DATABASE_URL;

test.afterEach(() => {
  if (savedSampleUrl === undefined) delete process.env.SAMPLE_DATABASE_URL;
  else process.env.SAMPLE_DATABASE_URL = savedSampleUrl;
});

test("demo login is hidden when SAMPLE_DATABASE_URL is unset or no sample_only user exists", async () => {
  expect(databaseKind()).toBe("pglite");
  delete process.env.SAMPLE_DATABASE_URL;
  expect(await demoMobileForLogin()).toBeNull();

  process.env.SAMPLE_DATABASE_URL = "pglite:./.data/pglite-unit-sample";
  // No sample_only user yet
  expect(await demoLogin()).toBeNull();
  expect(await demoMobileForLogin()).toBeNull();

  await query(
    `INSERT INTO users (mobile, name, role, print_access, expense_access, sample_only, password_hash, created_by)
     VALUES ('9999999999', 'Demo Visitor', 'user', 'read', 'read', true, 'scrypt:aa:bb', 'tests')`,
  );
  expect(await demoLogin()).toBe("9999999999");
  expect(await demoMobileForLogin()).toBe("9999999999");

  // Unsetting SAMPLE_DATABASE_URL hides it again even when the user exists
  delete process.env.SAMPLE_DATABASE_URL;
  expect(await demoMobileForLogin()).toBeNull();
});

test("sample_only user cannot have Printouts write access, be super_admin, or be edited/deleted/reset from the app", async () => {
  const [demo] = await query<{ id: number }>("SELECT id::int AS id FROM users WHERE mobile = '9999999999'");

  // Database constraint rejects Printouts write access or super_admin role for sample_only users
  await expect(
    query("UPDATE users SET print_access = 'write' WHERE id = $1", [demo.id]),
  ).rejects.toThrow();
  await expect(
    query("UPDATE users SET role = 'super_admin', print_access = 'write', expense_access = 'write' WHERE id = $1", [demo.id]),
  ).rejects.toThrow();

  // Expense Tracker write access is allowed via SQL and setAccess, while Printouts write is still refused
  await query("UPDATE users SET expense_access = 'write' WHERE id = $1", [demo.id]);
  expect((await getUser(demo.id))?.expense_access).toBe("write");
  expect(await setAccess(demo.id, { print: "write", expense: "read" })).toBe(false);
  expect(await setAccess(demo.id, { print: "read", expense: "read" })).toBe(true);

  // Password reset and deletion are still refused
  expect(await setPassword(demo.id, "scrypt:cc:dd", "Owner")).toBeNull();
  expect(await deleteUser(demo.id)).toBe(false);

  const after = await getUser(demo.id);
  expect(after).not.toBeNull();
  expect(after?.sample_only).toBe(true);
  expect(after?.print_access).toBe("read");
  expect(after?.expense_access).toBe("read");
  expect(after?.password_hash).toBe("scrypt:aa:bb");
});

test("Printouts masking hides full phone numbers and searches only the last 4 digits", async () => {
  expect(maskPhone("9876504321")).toBe("***4321");
  expect(maskPhone(null)).toBeNull();

  await query(
    `INSERT INTO print_orders (public_id, customer_name, phone, status)
     VALUES ('fedcba9876543210fedcba9876543210', 'Masked Print Customer', '9876504321', 'new')`,
  );

  const maskedPage = await listOrders("all", { masked: true });
  const row = maskedPage.orders.find((o) => o.customer_name === "Masked Print Customer");
  expect(row?.phone).toBe("***4321");

  // Search by last 4 digits succeeds; search by earlier digits does not match when masked
  const byLast4 = await listOrders("all", { search: "4321", masked: true });
  expect(byLast4.orders.some((o) => o.customer_name === "Masked Print Customer")).toBe(true);

  const byPrefix = await listOrders("all", { search: "9876", masked: true });
  expect(byPrefix.orders.some((o) => o.customer_name === "Masked Print Customer")).toBe(false);

  const byPrefixUnmasked = await listOrders("all", { search: "9876", masked: false });
  expect(byPrefixUnmasked.orders.some((o) => o.customer_name === "Masked Print Customer")).toBe(true);
});
