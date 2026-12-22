import { reviewClearance, type Request } from "./clearance";

self.onmessage = ({ data }: MessageEvent<Request>) => {
  self.postMessage(reviewClearance(data));
};
