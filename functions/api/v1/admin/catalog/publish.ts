import { adminEndpoint } from "../../../../lib/catalog/auth";
import { createHandlers } from "../../../../lib/catalog/publish";

export const onRequestPost = adminEndpoint(["catalog.publish"], (dependencies, request) =>
  createHandlers(dependencies).POST(request),
);
