import { NextRequest, NextResponse } from "next/server";
import { prisma, DEMO_USER_EMAIL } from "@/lib/prisma";

interface MemoryLocation {
  id: string;
  name: string;
  city: string;
  country: string | null;
  latitude: number;
  longitude: number;
  isPrimary: boolean;
  createdAt: string;
}

const memoryLocations: MemoryLocation[] = [
  {
    id: "loc-sf",
    name: "San Francisco",
    city: "San Francisco",
    country: "United States",
    latitude: 37.7749,
    longitude: -122.4194,
    isPrimary: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: "loc-nyc",
    name: "New York",
    city: "New York",
    country: "United States",
    latitude: 40.7128,
    longitude: -74.006,
    isPrimary: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: "loc-ldn",
    name: "London",
    city: "London",
    country: "United Kingdom",
    latitude: 51.5072,
    longitude: -0.1276,
    isPrimary: false,
    createdAt: new Date().toISOString(),
  },
];

async function getOrCreateDemoUserId(): Promise<string | null> {
  if (!prisma) return null;
  try {
    const user = await prisma.user.upsert({
      where: { email: DEMO_USER_EMAIL },
      update: {},
      create: {
        email: DEMO_USER_EMAIL,
        name: "AeroPulse User",
        alertPreference: {
          create: {
            aqiThreshold: 120,
            sensitivities: ["Outdoor Athlete"],
            notificationsEnabled: true,
          },
        },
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
      const locations = await prisma.savedLocation.findMany({
        where: { userId },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
      });
      return NextResponse.json({ locations, storage: "postgres" });
    } catch {
      // Fall through to memory store
    }
  }

  return NextResponse.json({ locations: memoryLocations, storage: "memory" });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, city, country, latitude, longitude, isPrimary } = body;

    if (!name || typeof latitude !== "number" || typeof longitude !== "number") {
      return NextResponse.json(
        { error: "name, latitude, and longitude are required" },
        { status: 400 }
      );
    }

    const userId = await getOrCreateDemoUserId();
    if (prisma && userId) {
      try {
        if (isPrimary) {
          await prisma.savedLocation.updateMany({
            where: { userId },
            data: { isPrimary: false },
          });
        }
        const location = await prisma.savedLocation.upsert({
          where: {
            userId_latitude_longitude: {
              userId,
              latitude,
              longitude,
            },
          },
          update: {
            name,
            city: city || name,
            country: country ?? null,
            isPrimary: Boolean(isPrimary),
          },
          create: {
            userId,
            name,
            city: city || name,
            country: country ?? null,
            latitude,
            longitude,
            isPrimary: Boolean(isPrimary),
          },
        });
        return NextResponse.json({ location, storage: "postgres" }, { status: 201 });
      } catch {
        // Fall through
      }
    }

    const existing = memoryLocations.find(
      (l) =>
        Math.abs(l.latitude - latitude) < 0.01 &&
        Math.abs(l.longitude - longitude) < 0.01
    );
    if (existing) {
      if (isPrimary) {
        memoryLocations.forEach((l) => (l.isPrimary = false));
        existing.isPrimary = true;
      }
      return NextResponse.json({ location: existing, storage: "memory" });
    }

    if (isPrimary) {
      memoryLocations.forEach((l) => (l.isPrimary = false));
    }

    const created: MemoryLocation = {
      id: `loc-${Date.now()}`,
      name,
      city: city || name,
      country: country ?? null,
      latitude,
      longitude,
      isPrimary: Boolean(isPrimary),
      createdAt: new Date().toISOString(),
    };
    memoryLocations.unshift(created);
    return NextResponse.json({ location: created, storage: "memory" }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Location id is required" }, { status: 400 });
  }

  const userId = await getOrCreateDemoUserId();
  if (prisma && userId) {
    try {
      await prisma.savedLocation.deleteMany({
        where: { id, userId },
      });
      return NextResponse.json({ deleted: true, storage: "postgres" });
    } catch {
      // Fall through
    }
  }

  const idx = memoryLocations.findIndex((l) => l.id === id);
  if (idx >= 0) {
    memoryLocations.splice(idx, 1);
  }
  return NextResponse.json({ deleted: true, storage: "memory" });
}
