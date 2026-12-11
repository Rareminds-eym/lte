import { adminEndpoint } from "../../../../lib/catalog/auth";
import { createHandlers } from "../../../../lib/catalog/upload";
export const onRequestPost = adminEndpoint(["catalog.write"], (dependencies, request) =>
  createHandlers(dependencies).POST(request),
);
