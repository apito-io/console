import { useMemo, useState } from "react";
import { Alert, Button, Typography, message } from "antd";
import { LogicCodeEditor } from "./LogicCodeEditor";
import { testFunctionDraft, type DraftTestResult } from "../logicApi";
import { useConsoleExtensions } from "../../../contexts/ConsoleExtensionsContext";

const TENANT_ERROR_CODES = new Set([
  "TENANT_REQUIRED",
  "TENANT_NOT_FOUND",
  "TENANT_NOT_ACTIVE",
  "TENANT_SCOPE_FORBIDDEN",
  "TENANT_DB_NOT_READY",
]);

type Props = {
  functionName: string;
  source: string;
  tenantId: string;
  onTenantIdChange: (v: string) => void;
  saved: boolean;
};

export function FunctionTestPanel({
  functionName,
  source,
  tenantId,
  onTenantIdChange,
  saved,
}: Props) {
  const { LogicTenantPicker, logicTenantRequired } = useConsoleExtensions();
  const [payloadText, setPayloadText] = useState('{\n  "limit": 10\n}');
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<DraftTestResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const tenantMissing = Boolean(logicTenantRequired && !tenantId.trim());

  const tenantAlert = useMemo(() => {
    if (!result?.error_class || !TENANT_ERROR_CODES.has(result.error_class)) {
      return null;
    }
    return {
      code: result.error_class,
      message: result.error || result.error_class,
    };
  }, [result]);

  const resultJson = useMemo(() => {
    if (!result) return "";
    // Keep stable tenant errors in the Alert; omit raw internals from JSON when classified.
    const payload: Record<string, unknown> = {
      ok: result.ok,
      duration_ms: result.duration_ms,
      invocation_id: result.invocation_id,
      response: result.response,
      logs: result.logs,
    };
    if (result.error_class && TENANT_ERROR_CODES.has(result.error_class)) {
      payload.error_class = result.error_class;
    } else {
      payload.error = result.error;
      payload.error_class = result.error_class;
    }
    return JSON.stringify(payload, null, 2);
  }, [result]);

  const onRun = async () => {
    if (!saved) {
      message.warning("Save the draft once before testing so the function exists on the project.");
      return;
    }
    if (tenantMissing) {
      message.warning("Select a tenant to test this function");
      return;
    }
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(payloadText) as Record<string, unknown>;
      setParseError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid JSON";
      setParseError(msg);
      message.error(`Request JSON: ${msg}`);
      return;
    }
    setTesting(true);
    try {
      const out = await testFunctionDraft({
        name: functionName,
        source,
        payload,
        tenantId: tenantId.trim() || undefined,
      });
      setResult(out);
      if (out.ok) message.success(`Draft test ok (${out.duration_ms ?? "?"}ms)`);
      else if (out.error_class && TENANT_ERROR_CODES.has(out.error_class)) {
        message.error(out.error || "Select a tenant to test this function");
      } else {
        message.error(out.error || "Draft test failed");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Draft test failed";
      setResult({ ok: false, error: msg });
      message.error(msg);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="logic-stack">
      <Typography.Text type="secondary">
        Runs the code in the editor, saved or not, against real data.
      </Typography.Text>
      {LogicTenantPicker ? (
        <div>
          <p className="logic-label">Tenant{logicTenantRequired ? " (required)" : ""}</p>
          <LogicTenantPicker
            value={tenantId}
            onChange={onTenantIdChange}
            required={logicTenantRequired}
          />
        </div>
      ) : null}
      {tenantAlert ? (
        <Alert type="warning" showIcon title={tenantAlert.message} description={tenantAlert.code} />
      ) : null}
      <div className="logic-split">
        <div>
          <p className="logic-label">Request (JSON)</p>
          <LogicCodeEditor
            value={payloadText}
            onChange={setPayloadText}
            language="json"
            height="240px"
            ariaLabel="Test request JSON"
          />
          {parseError ? <Typography.Text type="danger">{parseError}</Typography.Text> : null}
        </div>
        <div>
          <p className="logic-label">Result</p>
          <LogicCodeEditor
            value={resultJson}
            onChange={() => undefined}
            language="json"
            height="240px"
            readOnly
            ariaLabel="Test result JSON"
          />
        </div>
      </div>
      <div>
        <Button loading={testing} onClick={onRun} disabled={tenantMissing}>
          {tenantMissing ? "Choose a tenant first" : "Run test"}
        </Button>
      </div>
    </div>
  );
}
