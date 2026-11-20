import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { getOverview } from "@/lib/queries";
import { getUser } from "@/lib/user";

export const GET = route(async () => NextResponse.json(await getOverview(await getUser())));
