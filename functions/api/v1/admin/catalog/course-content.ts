import { adminEndpoint } from "../../../../lib/catalog/auth";
import { createHandlers } from "../../../../lib/catalog/course-content";

export const onRequestGet = adminEndpoint(["catalog.read"], (dependencies, request) =>
  createHandlers(dependencies).GET(request),
);
export const onRequestPut = adminEndpoint(["catalog.write"], (dependencies, request) =>
  createHandlers(dependencies).PUT(request),
);
export const onRequestPost = adminEndpoint(["catalog.write"], (dependencies, request) =>
  createHandlers(dependencies).POST(request),
);
export const onRequestDelete = adminEndpoint(["catalog.write"], (dependencies, request) =>
  createHandlers(dependencies).DELETE(request),
);
