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
