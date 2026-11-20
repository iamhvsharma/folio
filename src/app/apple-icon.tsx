import { appIcon } from "@/components/app-icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS adds its own rounded mask, so the tile is square.
export default function AppleIcon() {
  return appIcon(180, { rounded: false });
}
