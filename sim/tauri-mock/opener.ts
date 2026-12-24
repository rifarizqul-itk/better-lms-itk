import { emitSimNativeEvent } from "../simConfig";

export async function openUrl(url: string): Promise<void> {
  emitSimNativeEvent({
    kind: "browser",
    title: "External Browser (Simulasi)",
    detail: `Tautan tertahan di mode isolasi: ${url}`,
  });
}
