import { NextRequest, NextResponse } from "next/server";
import { prisma, DEMO_USER_EMAIL } from "@/lib/prisma";

interface MemoryPreference {
  aqiThreshold: number;
  sensitivities: string[];
  notificationsEnabled: boolean;
  updatedAt: string;
}

let memoryPreference: MemoryPreference = {
  aqiThreshold: 120,
  sensitivities: ["Outdoor Athlete"],
  notificationsEnabled: true,
  updatedAt: new Date().toISOString(),
};

async function getOrCreateDemoUserId(): Promise<string | null> {
  if (!prisma) return null;
  try {
    const user = await prisma.user.upsert({
      where: { email: DEMO_USER_EMAIL },
      update: {},
      create: {
        email: DEMO_USER_EMAIL,
        name: "AeroPulse User",
      },
    });
    return user.id;
  } catch {
    return null;
  }
}

export async function GET() {
  const userId = await getOrCreateDemoUserId();
  if (prisma && userId) {
    try {
      const pref = await prisma.alertPreference.upsert({
        where: { userId },
        update: {},
        create: {
          userId,
          aqiThreshold: 120,
          sensitivities: ["Outdoor Athlete"],
          notificationsEnabled: true,
        },
      });
      return NextResponse.json({ preference: pref, storage: "postgres" });
    } catch {
      // Fall through
    }
  }

  return NextResponse.json({ preference: memoryPreference, storage: "memory" });
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const aqiThreshold = Math.min(300, Math.max(25, Number(body.aqiThreshold ?? 120)));
    const sensitivities = Array.isArray(body.sensitivities)
      ? body.sensitivities.filter((s: unknown): s is string => typeof s === "string")
      : [];
    const notificationsEnabled = Boolean(body.notificationsEnabled ?? true);

    const userId = await getOrCreateDemoUserId();
    if (prisma && userId) {
      try {
        const pref = await prisma.alertPreference.upsert({
          where: { userId },
          update: {
            aqiThreshold,
            sensitivities,
            notificationsEnabled,
          },
          create: {
            userId,
            aqiThreshold,
            sensitivities,
            notificationsEnabled,
          },
        });
        return NextResponse.json({ preference: pref, storage: "postgres" });
      } catch {
        // Fall through
      }
    }

    memoryPreference = {
      aqiThreshold,
      sensitivities,
      notificationsEnabled,
      updatedAt: new Date().toISOString(),
    };
    return NextResponse.json({ preference: memoryPreference, storage: "memory" });
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }
}
