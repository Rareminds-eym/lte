import { adminEndpoint } from "../../../../lib/catalog/auth";
import { createHandlers } from "../../../../lib/catalog/lifecycle";

export const onRequestPost = adminEndpoint(["catalog.lifecycle"], (dependencies, request) =>
  createHandlers(dependencies).POST(request),
);
