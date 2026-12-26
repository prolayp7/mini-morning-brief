import { NextRequest } from "next/server";
import { proxyApiRequest } from "@/lib/api-proxy";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  return proxyApiRequest(request, `watchlist/${encodeURIComponent(id)}`);
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  return proxyApiRequest(request, `watchlist/${encodeURIComponent(id)}`);
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const { id } = await params;
  return proxyApiRequest(request, `watchlist/${encodeURIComponent(id)}`);
}
