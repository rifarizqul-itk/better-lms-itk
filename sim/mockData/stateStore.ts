// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import type { Session, SiteInfo } from "@/lib/types";
import { getSimConfig, type SimScenario } from "../simConfig";
import { buildActivitiesBundle, type ActivitiesBundle } from "./activitiesData";
import { buildCoursesBundle, type CourseBundle } from "./coursesData";
import { buildSocialBundle, type SocialBundle } from "./socialData";

export interface SimMockState extends CourseBundle, ActivitiesBundle, SocialBundle {
  scenario: SimScenario;
  siteInfo: SiteInfo;
  cachedFileKeys: Set<string>;
  offlineBytes: number;
  nextId: number;
}

const SIM_BASE_URL = "https://sim.kuliah.itk.ac.id";

export function createDemoSession(username = "11221045"): Session {
  const cleanUser = username.trim() || "11221045";
  return {
    baseUrl: SIM_BASE_URL,
    token: `sim-token-${cleanUser}`,
    privatetoken: `sim-private-${cleanUser}`,
    userid: 10001,
    username: cleanUser,
    fullname: "Raka Pratama Wijaya",
    sitename: "E-Learning ITK (Simulasi Lokal)",
    usermaxuploadfilesize: 50 * 1024 * 1024,
  };
}

function createInitialState(scenario: SimScenario): SimMockState {
  const nowSec = Math.floor(Date.now() / 1000);
  const session = createDemoSession();

  const cachedFileKeys = new Set<string>();
  if (scenario === "rich" || scenario === "stress") {
    cachedFileKeys.add("101_2002_RPS_Pemrograman_Web_Lanjut_2026.pdf");
    cachedFileKeys.add("102_2102_Modul_06_Replikasi_dan_CAP_Theorem.pdf");
  }

  return {
    scenario,
    siteInfo: {
      sitename: session.sitename,
      username: session.username,
      fullname: session.fullname,
      userid: session.userid,
      release: "4.1.9 (Simulator)",
      usermaxuploadfilesize: session.usermaxuploadfilesize,
      downloadfiles: 1,
      uploadfiles: 1,
    },
    cachedFileKeys,
    offlineBytes: cachedFileKeys.size * 1_003_170,
    nextId: 50000,
    ...buildCoursesBundle(scenario, nowSec),
    ...buildActivitiesBundle(scenario, nowSec),
    ...buildSocialBundle({ scenario, nowSec }),
  };
}

let activeState: SimMockState | null = null;

export function getSimState(): SimMockState {
  const { scenario } = getSimConfig();
  if (!activeState || activeState.scenario !== scenario) {
    activeState = createInitialState(scenario);
  }
  return activeState;
}

export function resetSimState(): SimMockState {
  const { scenario } = getSimConfig();
  activeState = createInitialState(scenario);
  return activeState;
}

export function allocateSimId(): number {
  const state = getSimState();
  return state.nextId++;
}
