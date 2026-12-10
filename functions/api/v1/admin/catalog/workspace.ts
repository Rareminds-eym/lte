import { adminEndpoint } from "../../../../lib/catalog/auth";
import { createHandlers } from "../../../../lib/catalog/workspace";

export const onRequestGet = adminEndpoint(["catalog.read"], (dependencies, request) =>
  createHandlers(dependencies).GET(request),
);
