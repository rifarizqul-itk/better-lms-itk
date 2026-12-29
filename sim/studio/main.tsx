// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import React from "react";
import ReactDOM from "react-dom/client";
import { StudioApp } from "./StudioApp";
import "./studio.css";

ReactDOM.createRoot(document.getElementById("studio-root") as HTMLElement).render(
  <React.StrictMode>
    <StudioApp />
  </React.StrictMode>
);
