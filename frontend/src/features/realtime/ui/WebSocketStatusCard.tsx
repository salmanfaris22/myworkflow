import { ConnectionDot } from "@/shared/ui/ConnectionDot/ConnectionDot";
import { Icon } from "@/shared/ui";
import { useRealtimeStatusOptional } from "../model/RealtimeProvider";
import { wsUrl } from "../lib/wsUrl";

type ServerWsInfo = {
  connectedClients?: number;
  connectedUsers?: string[];
};

type Props = {
  serverWs?: ServerWsInfo;
  onRefresh?: () => void;
};

export function WebSocketStatusCard({ serverWs, onRefresh }: Props) {
  const rt = useRealtimeStatusOptional();
  const endpoint = wsUrl()?.replace(/token=[^&]+/, "token=…") ?? "—";

  const clientOk = rt?.status === "connected";
  const status = rt?.status ?? "offline";

  return (
    <div className="card p-[18px]">
      <div className="flex items-center gap-2 mb-3">
        <Icon name="FiWifi" size={15} />
        <h3 className="font-semibold txt flex-1">WebSocket (live updates)</h3>
        {onRefresh && (
          <button type="button" className="btn !py-1 !px-2 text-[11px]" onClick={onRefresh}>
            <Icon name="FiRefreshCw" size={12} />
          </button>
        )}
      </div>

      <div className="space-y-3">
        <div className="surface2 border bd rounded-xl p-3">
          <div className="text-[11px] uppercase font-bold muted mb-2">Your browser</div>
          <div className="flex items-center justify-between gap-2">
            <ConnectionDot status={status} size={9} showLabel />
            {rt && status !== "connected" && (
              <button type="button" className="btn btn-primary !py-1 !px-2 text-[11px]" onClick={rt.reconnect}>
                Reconnect now
              </button>
            )}
          </div>
          {rt?.lastError && status !== "connected" && (
            <div className="text-[12px] mt-2" style={{ color: "#e5484d" }}>
              {rt.lastError}
              {rt.reconnectAttempt > 0 && (
                <span className="muted"> · attempt {rt.reconnectAttempt}</span>
              )}
            </div>
          )}
          {clientOk && (
            <div className="text-[12px] text-[#30a46c] mt-2">Receiving live chat & board updates</div>
          )}
        </div>

        <div className="surface2 border bd rounded-xl p-3">
          <div className="text-[11px] uppercase font-bold muted mb-2">API server</div>
          <div className="flex justify-between text-[13px] py-1">
            <span className="muted">Connected clients</span>
            <span className="font-semibold txt font-mono">{serverWs?.connectedClients ?? 0}</span>
          </div>
          {serverWs?.connectedUsers && serverWs.connectedUsers.length > 0 && (
            <div className="text-[12px] muted mt-1 break-all">
              {serverWs.connectedUsers.join(", ")}
            </div>
          )}
        </div>

        <div className="text-[11px] muted break-all">
          <span className="font-semibold">Endpoint:</span> {endpoint}
        </div>
      </div>
    </div>
  );
}
