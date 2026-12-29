// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import "./bootstrapTauriEnv";
import React, { useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { MotionConfig } from "motion/react";
import App from "@/App";
import "@/index.css";
import "./simOverlay.css";
import { subscribeSimNativeEvents, type SimNativeEvent } from "./simConfig";

function SimNativeToastOverlay() {
  const [events, setEvents] = useState<SimNativeEvent[]>([]);

  useEffect(() => {
    return subscribeSimNativeEvents((ev) => {
      setEvents((prev) => [...prev.slice(-2), ev]);
      window.setTimeout(() => {
        setEvents((prev) => prev.filter((item) => item.id !== ev.id));
      }, 3600);
    });
  }, []);

  if (events.length === 0) return null;

  return (
    <div className="sim-native-toast-stack" role="status" aria-live="polite">
      {events.map((ev) => (
        <div key={ev.id} className="sim-native-toast">
          <div className="sim-native-toast-title">{ev.title}</div>
          {ev.detail && <div className="sim-native-toast-detail">{ev.detail}</div>}
        </div>
      ))}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      <App />
      <SimNativeToastOverlay />
    </MotionConfig>
  </React.StrictMode>
);
