import assert from "node:assert/strict";

const baseUrl = process.env.VERIFY_BASE_URL || "http://127.0.0.1:3100";
const launchQuery = new URLSearchParams({
  courseId: "test-course",
  itemId: "test-item",
  itemType: "courseWork",
  addOnToken: "test-token",
});

const discovery = await fetch(`${baseUrl}/classroom/discovery?${launchQuery}`, {
  redirect: "manual",
});
assert.equal(discovery.status, 200, "Classroom discovery must load");
assert.equal(
  discovery.headers.get("content-security-policy"),
  "frame-ancestors https://classroom.google.com",
  "Classroom pages must only allow the Classroom frame ancestor",
);
assert.match(
  discovery.headers.get("cache-control") || "",
  /no-store/,
  "Classroom pages must not be cached",
);
assert.equal(
  discovery.headers.has("x-clerk-auth-status"),
  false,
  "Classroom pages must not run through Clerk middleware",
);

const context = await fetch(`${baseUrl}/api/classroom/context`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    courseId: "test-course",
    itemId: "test-item",
    itemType: "courseWork",
    addOnToken: "test-token",
    returnTo: "/classroom/discovery",
  }),
});
assert.equal(context.status, 401, "Unsigned Classroom context must be rejected");
const contextBody = await context.json();
assert.equal(contextBody.code, "SIGN_IN_REQUIRED");
assert.match(contextBody.signInUrl, /^\/api\/classroom\/oauth\/start/);

const admin = await fetch(`${baseUrl}/admin`, { redirect: "manual" });
assert.equal(admin.status, 200, "Admin login page must still load");
assert.equal(
  admin.headers.get("x-clerk-auth-status"),
  "signed-out",
  "Admin routes must remain behind Clerk middleware",
);

console.log("Classroom runtime verification passed.");
