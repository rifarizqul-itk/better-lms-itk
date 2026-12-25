import { emitSimNativeEvent } from "../simConfig";

export async function relaunch(): Promise<void> {
  emitSimNativeEvent({
    kind: "notification",
    title: "Relaunch Aplikasi (Simulasi)",
    detail: "Aplikasi diminta memulai ulang setelah pembaruan.",
  });
}
