import { proxyLaneCosts } from "@/lib/server/sourcesUsesProxy";
export const runtime = "nodejs";
export const POST = (request:Request) => proxyLaneCosts(request,"resilience");
