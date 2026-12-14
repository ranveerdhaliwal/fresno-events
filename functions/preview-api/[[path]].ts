import { proxyPreview } from "../../apps/web/src/lib/preview-api";
export const onRequest = ({ request }: { request: Request }) => proxyPreview(request);
