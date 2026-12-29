/** Shared check for the sprint modules' health routes: right department, no department, and the permission keys. */
import assert from "node:assert/strict";
import express from "express";
import { ACCESS_CATALOG_BY_KEY } from "../auth/accessCatalog.mjs";
import { permissionForRequest } from "../auth/permissions.mjs";

export async function checkModuleHealth(register, { route, module, view, manage }) {
  const app = express();
  app.use((request, _response, next) => {
    const slug = request.get("x-tenant");
    if (slug) request.tenant = { id: `id-${slug}`, slug };
    next();
  });
  register(app, {});
  const server = await new Promise((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  try {
    const call = async (slug) => {
      const response = await fetch(`http://127.0.0.1:${server.address().port}${route}/health`, {
        headers: slug ? { "x-tenant": slug } : {},
      });
      return { status: response.status, json: await response.json() };
    };
    for (const slug of ["tenant-a", "tenant-b"]) {
      assert.deepEqual(await call(slug), { status: 200, json: { ok: true, module, tenant: slug } });
    }
    assert.equal((await call("")).status, 400);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }

  assert.equal(permissionForRequest("GET", `${route}/health`), view);
  assert.equal(permissionForRequest("GET", route), view);
  for (const verb of ["POST", "PUT", "PATCH", "DELETE"]) assert.equal(permissionForRequest(verb, `${route}/abc`), manage);
  assert.ok(ACCESS_CATALOG_BY_KEY.has(view) && ACCESS_CATALOG_BY_KEY.has(manage));
}
