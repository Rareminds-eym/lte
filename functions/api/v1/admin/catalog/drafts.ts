import { adminEndpoint } from "../../../../lib/catalog/auth";
import { createHandlers } from "../../../../lib/catalog/drafts";

export const onRequestPost = adminEndpoint(["catalog.write"], (dependencies, request) =>
  createHandlers(dependencies).POST(request),
);
export const onRequestPut = adminEndpoint(["catalog.write"], (dependencies, request) =>
  createHandlers(dependencies).PUT(request),
);
export const onRequestDelete = adminEndpoint(["catalog.write"], (dependencies, request) =>
  createHandlers(dependencies).DELETE(request),
);
