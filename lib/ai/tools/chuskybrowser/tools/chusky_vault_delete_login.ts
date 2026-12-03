import { tool } from "ai";
import { z } from "zod";
import { callChusky } from "../lib/chusky";

export const chusky_vault_delete_login = tool({
  description: "Delete a saved site login for this user.",
  execute: async (input) => callChusky("chusky_vault_delete_login", input),
  inputSchema: z.object({
    loginId: z.string().describe("Login id from chusky_vault_list_logins"),
  }),
});
