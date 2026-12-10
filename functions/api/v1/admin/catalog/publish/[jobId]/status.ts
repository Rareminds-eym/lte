import { adminEndpoint } from "../../../../../../lib/catalog/auth";
import { createHandlers } from "../../../../../../lib/catalog/status";
export const onRequestGet = adminEndpoint(["catalog.publish"], (dependencies, request, context) =>
  createHandlers(dependencies).GET(request, {
    params: Promise.resolve({ jobId: context.params["jobId"]! }),
  }),
);
