import handler from "@tanstack/react-start/server-entry";
import { createTrackDrawWorker } from "./lib/server/worker";
import { protectDocumentResponse } from "./lib/server/document-response";
export default createTrackDrawWorker({
  async fetch(request: Request) {
    return protectDocumentResponse(request, await handler.fetch(request));
  },
});
