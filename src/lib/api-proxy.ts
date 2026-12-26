import { NextRequest, NextResponse } from "next/server";
import { getApiUrl } from "@/lib/utils";

export async function proxyApiRequest(
  request: NextRequest,
  path: string,
): Promise<NextResponse> {
  try {
    const body =
      request.method === "GET" || request.method === "HEAD"
        ? undefined
        : await request.text();
    const response = await fetch(getApiUrl(path), {
      method: request.method,
      headers: body === undefined ? undefined : {
        "content-type": request.headers.get("content-type") ?? "application/json",
      },
      body,
      cache: "no-store",
    });
    const contentType = response.headers.get("content-type");
    const headers = contentType ? { "content-type": contentType } : undefined;
    const responseBody = await response.text();

    return new NextResponse(
      response.status === 204 || response.status === 304 ? null : responseBody,
      {
        status: response.status,
        headers,
      },
    );
  } catch (error) {
    console.error(`API proxy request failed for ${path}.`, error);
    return NextResponse.json(
      { message: "The API is unavailable. Check that the backend is running." },
      { status: 503 },
    );
  }
}
