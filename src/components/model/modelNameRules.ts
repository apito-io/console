import type { Rule } from "antd/es/form";
import { canonicalizeModelName } from "../../utils/apitoNaming";

/** The same checks wherever a model gets a name: create, rename, duplicate. */
export const modelNameRules: Rule[] = [
  { required: true, message: "Enter a name" },
  { min: 2, message: "Use at least 2 characters" },
  { max: 50, message: "Use at most 50 characters" },
  {
    validator: async (_, value: unknown) => {
      if (!value || typeof value !== "string") return;
      canonicalizeModelName(value);
    },
  },
];
