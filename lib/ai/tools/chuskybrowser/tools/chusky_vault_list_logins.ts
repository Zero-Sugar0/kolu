import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_vault_list_logins = tool({
  description:
    "List the saved site logins for this user: site, label and id. Never returns usernames or passwords. Use the id with chusky_vault_fill_login.",
  execute: async (input) => callChusky("chusky_vault_list_logins", input),
  inputSchema: z.object({}),
});
