// Copyright (c) 2026 BetterLMS Authors
// SPDX-License-Identifier: LicenseRef-MPL-2.0NA-1.3

import { allocateSimId, getSimState } from "../mockData/stateStore";
import { ACADEMIC_RPC_HANDLERS, type RpcHandler, type RpcParams } from "./moodleAcademicHandlers";
import { SOCIAL_RPC_HANDLERS } from "./moodleSocialHandlers";

const VIEW_LOG_FUNCTIONS = new Set([
  "core_course_view_course",
  "mod_resource_view_resource",
  "mod_url_view_url",
  "mod_page_view_page",
  "mod_folder_view_folder",
  "mod_assign_view_assign",
  "mod_book_view_book",
  "mod_forum_view_forum",
  "mod_forum_view_forum_discussion",
]);

const HANDLER_MAP: Record<string, RpcHandler> = {
  ...ACADEMIC_RPC_HANDLERS,
  ...SOCIAL_RPC_HANDLERS,
  core_webservice_get_site_info: (_params, state) => state.siteInfo,
  core_files_get_unused_draft_itemid: () => ({ itemid: allocateSimId() }),
  core_user_get_users_by_field: (_params, state) => [
    {
      id: state.siteInfo.userid,
      username: state.siteInfo.username,
      fullname: state.siteInfo.fullname,
      email: `${state.siteInfo.username}@student.itk.ac.id`,
      department: "Informatika",
      institution: "Institut Teknologi Kalimantan",
      city: "Balikpapan",
      country: "ID",
      description: "<p>Mahasiswa aktif Informatika ITK (Mode Simulasi).</p>",
      profileimageurl: state.siteInfo.userpictureurl,
      firstaccess: Math.floor(Date.now() / 1000) - 86400 * 320,
      lastaccess: Math.floor(Date.now() / 1000) - 120,
      customfields: [
        { name: "Angkatan", shortname: "angkatan", value: "2022" },
      ],
    },
  ],
  core_user_update_picture: (_params, state) => ({
    success: true,
    profileimageurl: state.siteInfo.userpictureurl,
  }),
};

export function routeMockMoodleCall(wsfunction: string, params: RpcParams): unknown {
  if (VIEW_LOG_FUNCTIONS.has(wsfunction)) {
    return { status: true, warnings: [] };
  }
  const handler = HANDLER_MAP[wsfunction];
  if (!handler) {
    console.warn(`[BetterLMS Sim] Unhandled Moodle RPC: ${wsfunction}`, params);
    return {};
  }
  return handler(params, getSimState());
}
