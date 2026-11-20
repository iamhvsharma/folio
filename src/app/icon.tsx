import { appIcon } from "@/components/app-icon";

export const contentType = "image/png";

// /icon/32 (favicon), /icon/192 and /icon/512 (manifest), /icon/maskable (Android adaptive icon).
export function generateImageMetadata() {
  return [
    { id: "32", size: { width: 32, height: 32 }, contentType },
    { id: "192", size: { width: 192, height: 192 }, contentType },
    { id: "512", size: { width: 512, height: 512 }, contentType },
    { id: "maskable", size: { width: 512, height: 512 }, contentType },
  ];
}

export default async function Icon({ id }: { id: Promise<string> }) {
  const which = await id;
  if (which === "maskable") return appIcon(512, { padded: true });
  return appIcon(Number(which));
}
