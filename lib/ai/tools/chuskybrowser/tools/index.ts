// biome-ignore-all lint/style/noExportedImports: vendored chuskybrowser index re-exports its tools by name.
import { chusky_actionables } from "./chusky_actionables";
import { chusky_activate } from "./chusky_activate";
import { chusky_ax } from "./chusky_ax";
import { chusky_back } from "./chusky_back";
import { chusky_buy } from "./chusky_buy";
import { chusky_card_enrol } from "./chusky_card_enrol";
import { chusky_card_placeholder } from "./chusky_card_placeholder";
import { chusky_cards } from "./chusky_cards";
import { chusky_checkpoint } from "./chusky_checkpoint";
import { chusky_click } from "./chusky_click";
import { chusky_close_tab } from "./chusky_close_tab";
import { chusky_create_tab } from "./chusky_create_tab";
import { chusky_dismiss_overlays } from "./chusky_dismiss_overlays";
import { chusky_drag } from "./chusky_drag";
import { chusky_evaluate } from "./chusky_evaluate";
import { chusky_export_storage_state } from "./chusky_export_storage_state";
import { chusky_extract } from "./chusky_extract";
import { chusky_forward } from "./chusky_forward";
import { chusky_handoff_release } from "./chusky_handoff_release";
import { chusky_handoff_start } from "./chusky_handoff_start";
import { chusky_images } from "./chusky_images";
import { chusky_import_cookies } from "./chusky_import_cookies";
import { chusky_import_local_storage } from "./chusky_import_local_storage";
import { chusky_init_script } from "./chusky_init_script";
import { chusky_links } from "./chusky_links";
import { chusky_list_downloads } from "./chusky_list_downloads";
import { chusky_list_tabs } from "./chusky_list_tabs";
import { chusky_list_traces } from "./chusky_list_traces";
import { chusky_merchants } from "./chusky_merchants";
import { chusky_mouse_wheel } from "./chusky_mouse_wheel";
import { chusky_navigate } from "./chusky_navigate";
import { chusky_page_state } from "./chusky_page_state";
import { chusky_pay_arm } from "./chusky_pay_arm";
import { chusky_pay_confirm_order } from "./chusky_pay_confirm_order";
import { chusky_pay_disarm } from "./chusky_pay_disarm";
import { chusky_pay_status } from "./chusky_pay_status";
import { chusky_preset_attach } from "./chusky_preset_attach";
import { chusky_preset_set } from "./chusky_preset_set";
import { chusky_presets } from "./chusky_presets";
import { chusky_press } from "./chusky_press";
import { chusky_proxy_set } from "./chusky_proxy_set";
import { chusky_proxy_usage } from "./chusky_proxy_usage";
import { chusky_refresh } from "./chusky_refresh";
import { chusky_screenshot } from "./chusky_screenshot";
import { chusky_scroll } from "./chusky_scroll";
import { chusky_select } from "./chusky_select";
import { chusky_session_status } from "./chusky_session_status";
import { chusky_snapshot } from "./chusky_snapshot";
import { chusky_table_rows } from "./chusky_table_rows";
import { chusky_trace_replay_link } from "./chusky_trace_replay_link";
import { chusky_type } from "./chusky_type";
import { chusky_upload } from "./chusky_upload";
import { chusky_vault_delete_login } from "./chusky_vault_delete_login";
import { chusky_vault_fill_login } from "./chusky_vault_fill_login";
import { chusky_vault_list_logins } from "./chusky_vault_list_logins";
import { chusky_viewer_link } from "./chusky_viewer_link";
import { chusky_viewport } from "./chusky_viewport";
import { chusky_wait } from "./chusky_wait";

export {
  chusky_actionables,
  chusky_activate,
  chusky_ax,
  chusky_back,
  chusky_buy,
  chusky_card_enrol,
  chusky_card_placeholder,
  chusky_cards,
  chusky_checkpoint,
  chusky_click,
  chusky_close_tab,
  chusky_create_tab,
  chusky_dismiss_overlays,
  chusky_drag,
  chusky_evaluate,
  chusky_export_storage_state,
  chusky_extract,
  chusky_forward,
  chusky_handoff_release,
  chusky_handoff_start,
  chusky_images,
  chusky_import_cookies,
  chusky_import_local_storage,
  chusky_init_script,
  chusky_links,
  chusky_list_downloads,
  chusky_list_tabs,
  chusky_list_traces,
  chusky_merchants,
  chusky_mouse_wheel,
  chusky_navigate,
  chusky_page_state,
  chusky_pay_arm,
  chusky_pay_confirm_order,
  chusky_pay_disarm,
  chusky_pay_status,
  chusky_preset_attach,
  chusky_preset_set,
  chusky_presets,
  chusky_press,
  chusky_proxy_set,
  chusky_proxy_usage,
  chusky_refresh,
  chusky_screenshot,
  chusky_scroll,
  chusky_select,
  chusky_session_status,
  chusky_snapshot,
  chusky_table_rows,
  chusky_trace_replay_link,
  chusky_type,
  chusky_upload,
  chusky_vault_delete_login,
  chusky_vault_fill_login,
  chusky_vault_list_logins,
  chusky_viewer_link,
  chusky_viewport,
  chusky_wait,
};

/** Every chuskybrowser tool, keyed by name. Pass this to generateText / streamText. */
export const chuskyTools = {
  chusky_actionables,
  chusky_activate,
  chusky_ax,
  chusky_back,
  chusky_buy,
  chusky_card_enrol,
  chusky_card_placeholder,
  chusky_cards,
  chusky_checkpoint,
  chusky_click,
  chusky_close_tab,
  chusky_create_tab,
  chusky_dismiss_overlays,
  chusky_drag,
  chusky_evaluate,
  chusky_export_storage_state,
  chusky_extract,
  chusky_forward,
  chusky_handoff_release,
  chusky_handoff_start,
  chusky_images,
  chusky_import_cookies,
  chusky_import_local_storage,
  chusky_init_script,
  chusky_links,
  chusky_list_downloads,
  chusky_list_tabs,
  chusky_list_traces,
  chusky_merchants,
  chusky_mouse_wheel,
  chusky_navigate,
  chusky_page_state,
  chusky_pay_arm,
  chusky_pay_confirm_order,
  chusky_pay_disarm,
  chusky_pay_status,
  chusky_preset_attach,
  chusky_preset_set,
  chusky_presets,
  chusky_press,
  chusky_proxy_set,
  chusky_proxy_usage,
  chusky_refresh,
  chusky_screenshot,
  chusky_scroll,
  chusky_select,
  chusky_session_status,
  chusky_snapshot,
  chusky_table_rows,
  chusky_trace_replay_link,
  chusky_type,
  chusky_upload,
  chusky_vault_delete_login,
  chusky_vault_fill_login,
  chusky_vault_list_logins,
  chusky_viewer_link,
  chusky_viewport,
  chusky_wait,
};
