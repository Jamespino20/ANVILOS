/*
TOTP pre-check for the login page.
Auth.js v5 with redirect:false returns only the base "CredentialsSignin"
type — custom authorize codes (TOTP_REQUIRED) do not reach the client.
So the client asks up-front whether the account needs a code, and the
server still verifies the code as the source of truth in authorize().
*/

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, RateLimitError } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const { username } = (await req.json().catch(() => ({}))) as {
      username?: string;
    };
    if (!username || typeof username !== "string") {
      return NextResponse.json({ required: false });
    }
    try {
      await checkRateLimit(
        `totp-status:${getClientIp(req)}`,
        20,
        15,
      );
    } catch (e) {
      if (e instanceof RateLimitError) {
        return NextResponse.json({ required: false }, { status: 429 });
      }
      throw e;
    }
    const user = await prisma.user.findFirst({
      where: {
        OR: [{ username: { equals: username } }, { email: { equals: username } }],
      },
      select: { totpEnabled: true, isActive: true },
    });
    // Unknown or inactive accounts report false — no user enumeration.
    return NextResponse.json({
      required: !!user?.totpEnabled && !!user?.isActive,
    });
  } catch {
    return NextResponse.json({ required: false });
  }
}
