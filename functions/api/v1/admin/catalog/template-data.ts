import { adminEndpoint } from "../../../../lib/catalog/auth";
import { createHandlers } from "../../../../lib/catalog/template-data";
export const onRequestGet = adminEndpoint(["catalog.read"], (dependencies, request) =>
  createHandlers(dependencies).GET(request),
);
