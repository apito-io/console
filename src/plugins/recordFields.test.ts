import { describe, expect, it } from "vitest";
import {
  parseRecordFieldOptions,
  pluginFieldFormValues,
  pluginFieldsForSubmit,
  type RegisteredRecordField,
} from "./recordFields";

const field = (key: string, extra: Partial<RegisteredRecordField> = {}): RegisteredRecordField => ({
  pluginId: "hc-x",
  entity: "tenant",
  key,
  label: key,
  type: "text",
  ...extra,
});

describe("pluginFieldsForSubmit", () => {
  const fields = [field("seller"), field("share", { type: "number" }), field("approval", { read_only: true })];

  it("sends changed values and null for emptied ones", () => {
    expect(
      pluginFieldsForSubmit(
        fields,
        { "hc-x": { seller: "", share: 12, approval: "changed" } },
        { "hc-x": { seller: "s1", share: 10, approval: "a1" } },
      ),
    ).toEqual({ "hc-x": { seller: null, share: 12 } });
  });

  it("sends nothing when nothing changed", () => {
    expect(pluginFieldsForSubmit(fields, { "hc-x": { seller: "s1" } }, { "hc-x": { seller: "s1" } })).toBeUndefined();
    expect(pluginFieldsForSubmit(fields, undefined, undefined)).toBeUndefined();
    expect(pluginFieldsForSubmit(fields, { "hc-x": { seller: "" } }, undefined)).toBeUndefined();
  });
});

describe("pluginFieldFormValues", () => {
  it("keeps stored values and sets missing fields to undefined", () => {
    const fields = [field("seller"), field("share", { type: "number" })];
    const out = pluginFieldFormValues(fields, { "hc-x": { seller: "s1", other: 1 }, "hc-y": { a: 2 } });
    expect(out).toEqual({ "hc-x": { seller: "s1", other: 1, share: undefined }, "hc-y": { a: 2 } });
    expect("share" in out["hc-x"]).toBe(true);
    expect(pluginFieldFormValues(fields, null)).toEqual({ "hc-x": { seller: undefined, share: undefined } });
  });
});

describe("parseRecordFieldOptions", () => {
  it("reads arrays and wrapped lists", () => {
    expect(parseRecordFieldOptions([{ value: "a", label: "A" }, { value: 2 }, { label: "no value" }])).toEqual([
      { value: "a", label: "A" },
      { value: "2", label: "2" },
    ]);
    expect(parseRecordFieldOptions({ options: [{ value: "b" }] })).toEqual([{ value: "b", label: "b" }]);
    expect(parseRecordFieldOptions({ data: [{ value: "c", label: "C" }] })).toEqual([{ value: "c", label: "C" }]);
    expect(parseRecordFieldOptions("nope")).toEqual([]);
  });
});
