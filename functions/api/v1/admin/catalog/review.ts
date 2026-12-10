import { adminEndpoint } from "../../../../lib/catalog/auth";
import { createHandlers } from "../../../../lib/catalog/review";

export const onRequestGet = adminEndpoint(["catalog.read"], (dependencies, request) =>
  createHandlers(dependencies).GET(request),
);
export const onRequestPatch = adminEndpoint(["catalog.write"], (dependencies, request) =>
  createHandlers(dependencies).PATCH(request),
);
