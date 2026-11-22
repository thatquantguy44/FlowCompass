import { proxySourcesUses } from "@/lib/server/sourcesUsesProxy";
export const runtime = "nodejs";
export const POST = (request:Request) => proxySourcesUses(request,"solve");
