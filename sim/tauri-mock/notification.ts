import { emitSimNativeEvent } from "../simConfig";

export enum Importance {
  None = 0,
  Min = 1,
  Low = 2,
  Default = 3,
  High = 4,
}

export enum Visibility {
  Secret = -1,
  Private = 0,
  Public = 1,
}

export class Schedule {
  static at(date: Date, repeating = false, allowWhileIdle = false) {
    return { at: { date, repeating, allowWhileIdle } };
  }
}

export async function isPermissionGranted(): Promise<boolean> {
  return true;
}

export async function requestPermission(): Promise<"granted" | "denied" | "default"> {
  return "granted";
}

export async function createChannel(): Promise<void> {}

export async function cancelAll(): Promise<void> {}

export async function onAction(): Promise<{ unregister: () => Promise<void> }> {
  return { unregister: async () => {} };
}

export function sendNotification(options: { title: string; body?: string } | string): void {
  const title = typeof options === "string" ? options : options.title;
  const detail = typeof options === "string" ? "" : (options.body ?? "");
  emitSimNativeEvent({
    kind: "notification",
    title: `Notifikasi OS (Simulasi): ${title}`,
    detail,
  });
}
