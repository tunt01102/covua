import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Copy, Check, Globe, Loader2, LogIn, Swords, Wifi, X } from "lucide-react";

import type { Faction } from "../core/types";
import {
  formatLanAddress,
  getDesktopLan,
  type LanDiscoveredHost,
  type LanHostInfo,
  type LanNetworkStatus,
  type LanProbeFailure,
} from "../net/desktopLan";
import { OnlineClient, relayAvailable, type ConnectionStatus } from "../net/onlineClient";
import { isValidRoomCode, normaliseRoomCode, type SeatPreference } from "../net/protocol";
import { Crest } from "./Heraldry";

export interface OnlineSession {
  client: OnlineClient;
  code: string;
  color: Faction;
}

interface OnlineLobbyProps {
  /** Fires once a seat is confirmed by the relay. */
  onSeated: (session: OnlineSession) => void;
  onClose: () => void;
}

const CLOCKS: { label: string; value: number | null }[] = [
  { label: "None", value: null },
  { label: "5 min", value: 5 },
  { label: "10 min", value: 10 },
  { label: "15 min", value: 15 },
];

const STATUS_COPY: Record<ConnectionStatus, string> = {
  idle: "",
  connecting: "Sending a rider to the relay...",
  connected: "Connected",
  reconnecting: "The line went quiet - riding back...",
  closed: "Disconnected",
  error: "The relay refused the request",
};

/**
 * SAME-WI-FI (LAN) COPY - desktop app only.
 * Every user-visible string the LAN flow adds lives in the three constants
 * below, so they can be localised in one place.
 */
const LAN_COPY = {
  title: "WI-FI DUEL",
  hostTab: "Host",
  joinTab: "Join",
  hostButton: "Host on this Wi-Fi",
  hostBusy: "Opening the hall...",
  hostFailed: "Could not start hosting on this computer. Check that the firewall allows incoming connections.",
  advertiseFailed: "Hosting works, but this computer could not announce itself. Ask your opponent to type the address below.",
  hostedHint: "Players on the same Wi-Fi see this hall in their Join list.",
  addressTitle: "OR TELL YOUR OPPONENT TO TYPE",
  noAddress: "This computer is not connected to a network.",
  vpnTag: "VPN",
  copyAddress: "Copy address",
  addressCopied: "Address copied",
  discoveredTitle: "Halls on this Wi-Fi",
  searching: "Searching this network for open halls...",
  joinHost: "Join",
  incompatible: "Different game version",
  hostedBy: "on",
  manualTitle: "Or enter the host's address",
  manualPlaceholder: "192.168.1.20:8787",
  manualHint: "The host sees this address on their screen. The port can be left out when it is 8787.",
  connectButton: "Connect",
  connecting: "Riding to the hall...",
  unreachable: "Could not reach that computer. Check that both are on the same Wi-Fi and the address is right.",
  blocked:
    "macOS is blocking this app from the local network, so other players cannot be found or reached. " +
    "Allow it in System Settings > Privacy & Security > Local Network, then try again.",
  offline: "This computer is not connected to a Wi-Fi or wired network.",
} as const;

/** Why asking a LAN host for its open hall failed. */
const LAN_PROBE_ERRORS: Record<LanProbeFailure, string> = {
  "bad-address": "That does not look like an address. Use the form 192.168.1.20 or 192.168.1.20:8787.",
  unreachable: LAN_COPY.unreachable,
  "not-a-host": "That computer answered, but it is not hosting a game.",
  "bad-version": "That host runs a different version of the game. Update both to the same version.",
  "no-room": "That host has no hall waiting for an opponent right now.",
};

/** Key used for the "joining" spinner when the address was typed by hand. */
const MANUAL_JOIN_ID = "manual";

function readStoredName(): string {
  try {
    return localStorage.getItem("kg.online.name") ?? "";
  } catch {
    return "";
  }
}

function readInviteCode(): string {
  try {
    const raw = new URLSearchParams(window.location.search).get("room");
    if (!raw) return "";
    const clean = normaliseRoomCode(raw);
    return isValidRoomCode(clean) ? clean : "";
  } catch {
    return "";
  }
}

export function OnlineLobby({ onSeated, onClose }: OnlineLobbyProps) {
  const invite = useMemo(readInviteCode, []);
  const [tab, setTab] = useState<"host" | "join">(invite ? "join" : "host");
  const [name, setName] = useState(readStoredName);
  const [seat, setSeat] = useState<SeatPreference>("random");
  const [clock, setClock] = useState<number | null>(10);
  const [code, setCode] = useState(invite);
  const [status, setStatus] = useState<ConnectionStatus>("idle");
  const [detail, setDetail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hosted, setHosted] = useState<{ code: string; color: Faction } | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  /** Desktop shell bridge. Null in a plain browser: the lobby stays online-only. */
  const lan = useMemo(getDesktopLan, []);
  const [lanHost, setLanHost] = useState<LanHostInfo | null>(null);
  const [lanHosts, setLanHosts] = useState<LanDiscoveredHost[]>([]);
  const [address, setAddress] = useState("");
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [lanNetwork, setLanNetwork] = useState<LanNetworkStatus>("unknown");
  const stopHostOnDispose = useRef(false);
  const nameRef = useRef(name);
  useEffect(() => {
    nameRef.current = name;
  }, [name]);

  const client = useMemo(() => new OnlineClient(), []);
  /** Static deployments (GitHub Pages) ship no relay - warn before a click. */
  const noRelay = useMemo(() => !relayAvailable(), []);
  const seatedRef = useRef(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The lobby owns the client only until a seat is confirmed; after that the
  // shell takes it over. Disposing here would kill a live game, so the guard
  // is a ref rather than state.
  useEffect(() => {
    const offStatus = client.on("status", (payload) => {
      setStatus(payload.status);
      setDetail(payload.detail);
      if (payload.status === "connected") setError(null);
    });

    const offSeated = client.on("seated", ({ code: roomCode, color }) => {
      setHosted({ code: roomCode, color });
      setBusy(false);
      setError(null);
      // A hosted room waits in the lobby so the code can be read and shared;
      // a joiner goes straight to the board.
      const state = client.getSeat();
      if (state && tabRef.current === "join") {
        seatedRef.current = true;
        onSeated({ client, code: roomCode, color });
        return;
      }
      // LAN host: the hall exists now, so it can be announced on the network.
      if (lan && tabRef.current === "host") {
        lan
          .announce({ name: nameRef.current.trim() || "Challenger", code: roomCode })
          .then(setLanHost)
          .catch(() => setError(LAN_COPY.advertiseFailed));
      }
    });

    const offFailed = client.on("failed", ({ code: failure, message }) => {
      setError(lan && failure === "unreachable" ? LAN_COPY.unreachable : message);
      setBusy(false);
      setJoiningId(null);
    });

    return () => {
      offStatus();
      offSeated();
      offFailed();
      if (copyTimer.current) clearTimeout(copyTimer.current);
      if (!seatedRef.current) client.dispose();
    };
  }, [client, lan, onSeated]);

  // The seated handler needs the CURRENT tab without re-subscribing each render.
  const tabRef = useRef(tab);
  useEffect(() => {
    tabRef.current = tab;
  }, [tab]);

  // Once a hosted room has a second player the relay sends state; the host
  // enters the board when it sees two players seated.
  useEffect(() => {
    if (!hosted) return;
    const off = client.on("state", (state) => {
      if (state.players.length < 2 || seatedRef.current) return;
      seatedRef.current = true;
      // The hall is full: stop advertising it. The relay itself keeps running
      // until the client is disposed (see the onDispose hook in `host`).
      void lan?.unannounce().catch(() => {});
      onSeated({ client, code: hosted.code, color: hosted.color });
    });
    return off;
  }, [client, hosted, lan, onSeated]);

  // LAN discovery runs only while the Join tab is on screen.
  useEffect(() => {
    if (!lan || tab !== "join" || hosted) return;
    let live = true;
    const off = lan.onHosts((found) => {
      if (live) setLanHosts(found);
    });
    lan
      .startBrowse()
      .then((found) => {
        if (live) setLanHosts(found);
      })
      .catch(() => {
        /* discovery unavailable - the manual address field still works */
      });
    return () => {
      live = false;
      off();
      void lan.stopBrowse().catch(() => {});
    };
  }, [lan, tab, hosted]);

  // macOS can silently refuse the app access to the local network. Keep
  // measuring while a LAN screen is up, so the warning appears - and clears
  // again the moment the player allows it - without a restart.
  useEffect(() => {
    if (!lan || (tab !== "join" && !hosted)) return;
    let live = true;
    const measure = (): void => {
      lan
        .checkLocalNetwork()
        .then((result) => {
          if (live) setLanNetwork(result.localNetwork);
        })
        .catch(() => {});
    };
    measure();
    const timer = setInterval(measure, 3000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [lan, tab, hosted]);

  const lanWarning =
    lanNetwork === "blocked" ? LAN_COPY.blocked : lanNetwork === "offline" ? LAN_COPY.offline : null;

  const persistName = useCallback((value: string) => {
    setName(value);
    try {
      localStorage.setItem("kg.online.name", value);
    } catch {
      /* private mode */
    }
  }, []);

  const host = useCallback(() => {
    setError(null);
    setBusy(true);
    const playerName = name.trim() || "Challenger";
    if (!lan) {
      client.host(playerName, seat, clock);
      return;
    }
    // Desktop: start the relay inside the app, then open the hall on it
    // through loopback. Other players reach it on this machine's LAN address.
    lan
      .startHost()
      .then((info) => {
        if (!stopHostOnDispose.current) {
          stopHostOnDispose.current = true;
          // Runs when the host leaves the match or closes the lobby - or at
          // once, if the lobby was closed while the relay was starting.
          client.onDispose(() => void lan.stopHost().catch(() => {}));
        }
        setLanHost(info);
        client.setUrl(info.url);
        client.host(playerName, seat, clock);
      })
      .catch(() => {
        setError(LAN_COPY.hostFailed);
        setBusy(false);
      });
  }, [client, lan, name, seat, clock]);

  /** Joins a LAN host, discovered or typed: ask it for its open hall, then sit. */
  const joinLan = useCallback(
    (target: string, id: string) => {
      if (!lan) return;
      setError(null);
      setBusy(true);
      setJoiningId(id);
      lan
        .probe(target)
        .then((result) => {
          if (result.ok === false) {
            setError(LAN_PROBE_ERRORS[result.reason]);
            setBusy(false);
            setJoiningId(null);
            return;
          }
          client.setUrl(result.url);
          client.join(name.trim() || "Challenger", result.code);
        })
        .catch(() => {
          setError(LAN_COPY.unreachable);
          setBusy(false);
          setJoiningId(null);
        });
    },
    [client, lan, name],
  );

  const join = useCallback(() => {
    const clean = normaliseRoomCode(code);
    if (!isValidRoomCode(clean)) {
      setError("A hall code is five letters and numbers.");
      return;
    }
    setError(null);
    setBusy(true);
    client.join(name.trim() || "Challenger", clean);
  }, [client, name, code]);

  const copyCode = useCallback(() => {
    if (!hosted) return;
    const primary = lanHost?.addresses[0];
    // A LAN hall has no shareable web link - the address is what gets typed.
    const share =
      lanHost && primary
        ? formatLanAddress(primary.address, lanHost.port)
        : `${window.location.origin}${window.location.pathname}?room=${hosted.code}`;
    void navigator.clipboard
      ?.writeText(share)
      .then(() => {
        setCopied(true);
        if (copyTimer.current) clearTimeout(copyTimer.current);
        copyTimer.current = setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => setError("Could not reach the clipboard - copy the code by hand."));
  }, [hosted, lanHost]);

  const connecting = status === "connecting" || status === "reconnecting";

  return (
    <div className="mc-menu pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-center overflow-hidden px-5 py-6">
      <div className="mc-slate mc-goldleaf mc-rise flex max-h-full w-full min-h-0 max-w-md flex-col p-5 sm:p-6">
        <div className="mb-4 flex shrink-0 items-center justify-between">
          <h2 className="mc-display flex items-center gap-2 text-sm tracking-[0.28em] text-[#f0dfb6]">
            {lan ? <Wifi size={15} /> : <Globe size={15} />} {lan ? LAN_COPY.title : "ONLINE DUEL"}
          </h2>
          <button type="button" className="mc-chip px-2 py-1.5" onClick={onClose} aria-label="Close">
            <X size={14} />
          </button>
        </div>
        {noRelay && !lan ? (
          <p className="mb-3 shrink-0 rounded border border-[#8a6d3b]/40 bg-[#3a2d18]/40 px-3 py-2 text-xs leading-relaxed text-[#d9c489]">
            This hosted build has no relay server, so online duels cannot connect here.
            Computer and 2 Players work fully. For online play, run the game locally with
            its relay (see the repository README).
          </p>
        ) : null}

        {hosted ? (
          <div className="mc-fade space-y-5">
            <div className="text-center">
              <p className="mc-display mb-2 text-[0.62rem] tracking-[0.3em] text-[#a89268]">
                YOUR HALL CODE
              </p>
              <p className="mc-display mc-title-glow text-5xl tracking-[0.35em] text-[#f4e3bd]">
                {hosted.code}
              </p>
              <div className="mc-rule mx-auto mt-3 w-40" />
            </div>

            <button
              type="button"
              className="mc-btn flex w-full items-center justify-center gap-2 py-3"
              onClick={copyCode}
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {lan
                ? copied
                  ? LAN_COPY.addressCopied
                  : LAN_COPY.copyAddress
                : copied
                  ? "Link copied"
                  : "Copy invite link"}
            </button>

            {lan ? (
              <div className="space-y-2 text-center" data-testid="lan-host-info">
                {lanWarning ? (
                  <p
                    className="rounded border border-[#8a6d3b]/40 bg-[#3a2d18]/40 px-3 py-2 text-left text-xs leading-relaxed text-[#d9c489]"
                    data-testid="lan-warning"
                  >
                    {lanWarning}
                  </p>
                ) : null}
                <p className="text-xs italic text-[#9c8b6c]">{LAN_COPY.hostedHint}</p>
                <p className="mc-display pt-1 text-[0.62rem] tracking-[0.3em] text-[#a89268]">
                  {LAN_COPY.addressTitle}
                </p>
                {lanHost && lanHost.addresses.length > 0 ? (
                  <ul className="space-y-1" data-testid="lan-host-addresses">
                    {lanHost.addresses.map((entry, index) => (
                      <li
                        key={`${entry.iface}-${entry.address}`}
                        className={
                          index === 0 && !entry.tunnel
                            ? "mc-display select-text text-xl tracking-[0.12em] text-[#f4e3bd]"
                            : "select-text text-xs text-[#9c8b6c]"
                        }
                      >
                        {formatLanAddress(entry.address, lanHost.port)}
                        {entry.tunnel ? ` (${LAN_COPY.vpnTag})` : ""}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#d98a6a]">{LAN_COPY.noAddress}</p>
                )}
                {error ? <p className="text-xs text-[#d98a6a]">{error}</p> : null}
              </div>
            ) : null}

            <div className="flex items-center justify-center gap-2 text-sm text-[#b7a88a]">
              <Crest faction={hosted.color} size={18} active />
              You command the {hosted.color === "w" ? "Ivory" : "Obsidian"} army
            </div>

            <div className="flex items-center justify-center gap-2 text-xs italic text-[#9c8b6c]">
              <Loader2 size={13} className="animate-spin" />
              Awaiting your opponent...
            </div>
          </div>
        ) : (
          <>
            <div className="mb-5 grid shrink-0 grid-cols-2 gap-2">
              <button
                type="button"
                className="mc-chip flex items-center justify-center gap-1.5 px-1 py-3"
                data-active={tab === "host"}
                data-testid="lobby-tab-host"
                onClick={() => setTab("host")}
              >
                <Swords size={14} /> {lan ? LAN_COPY.hostTab : "Host"}
              </button>
              <button
                type="button"
                className="mc-chip flex items-center justify-center gap-1.5 px-1 py-3"
                data-active={tab === "join"}
                data-testid="lobby-tab-join"
                onClick={() => setTab("join")}
              >
                <LogIn size={14} /> {lan ? LAN_COPY.joinTab : "Join"}
              </button>
            </div>

            <div className="mc-scroll -mr-2 min-h-0 flex-auto space-y-5 overflow-y-auto pr-2">
              <div>
                <p className="mc-display mb-2 text-[0.62rem] tracking-[0.3em] text-[#a89268]">
                  Your name
                </p>
                <input
                  className="mc-input w-full px-3 py-2.5 text-sm"
                  value={name}
                  maxLength={20}
                  placeholder="Challenger"
                  onChange={(event) => persistName(event.target.value)}
                />
              </div>

              {tab === "host" ? (
                <div className="mc-fade space-y-5">
                  <div>
                    <p className="mc-display mb-2 text-[0.62rem] tracking-[0.3em] text-[#a89268]">
                      Your banner
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {(["w", "b", "random"] as SeatPreference[]).map((option) => (
                        <button
                          key={option}
                          type="button"
                          className="mc-chip flex items-center justify-center gap-1.5 py-2.5"
                          data-active={seat === option}
                          onClick={() => setSeat(option)}
                        >
                          {option !== "random" ? (
                            <Crest faction={option} size={16} active={seat === option} />
                          ) : null}
                          {option === "w" ? "Ivory" : option === "b" ? "Obsidian" : "Random"}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <p className="mc-display mb-2 text-[0.62rem] tracking-[0.3em] text-[#a89268]">
                      Hourglass
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {CLOCKS.map((option) => (
                        <button
                          key={option.label}
                          type="button"
                          className="mc-chip py-2.5"
                          data-active={clock === option.value}
                          onClick={() => setClock(option.value)}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : lan ? (
                <div className="mc-fade space-y-4">
                  {lanWarning ? (
                    <p
                      className="rounded border border-[#8a6d3b]/40 bg-[#3a2d18]/40 px-3 py-2 text-xs leading-relaxed text-[#d9c489]"
                      data-testid="lan-warning"
                    >
                      {lanWarning}
                    </p>
                  ) : null}
                  <div>
                    <p className="mc-display mb-2 text-[0.62rem] tracking-[0.3em] text-[#a89268]">
                      {LAN_COPY.discoveredTitle}
                    </p>
                    {lanHosts.length === 0 ? (
                      <p
                        className="flex items-center gap-2 text-xs italic text-[#9c8b6c]"
                        data-testid="lan-searching"
                      >
                        <Loader2 size={13} className="animate-spin" />
                        {LAN_COPY.searching}
                      </p>
                    ) : (
                      <ul className="space-y-2" data-testid="lan-host-list">
                        {lanHosts.map((found) => (
                          <li key={found.id}>
                            <button
                              type="button"
                              className="mc-chip flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left disabled:opacity-50"
                              data-testid="lan-host-item"
                              disabled={busy || !found.compatible}
                              onClick={() => joinLan(formatLanAddress(found.host, found.port), found.id)}
                            >
                              <span className="min-w-0">
                                <span className="block truncate text-sm text-[#f0dfb6]">{found.name}</span>
                                <span className="block truncate text-[0.7rem] text-[#9c8b6c]">
                                  {found.computer ? `${LAN_COPY.hostedBy} ${found.computer} - ` : ""}
                                  {formatLanAddress(found.host, found.port)}
                                </span>
                              </span>
                              <span className="flex shrink-0 items-center gap-1.5 text-xs">
                                {joiningId === found.id ? (
                                  <Loader2 size={13} className="animate-spin" />
                                ) : (
                                  <LogIn size={13} />
                                )}
                                {found.compatible ? LAN_COPY.joinHost : LAN_COPY.incompatible}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <p className="mc-display mb-2 text-[0.62rem] tracking-[0.3em] text-[#a89268]">
                      {LAN_COPY.manualTitle}
                    </p>
                    <input
                      className="mc-input w-full px-3 py-2.5 text-sm"
                      data-testid="lan-address-input"
                      value={address}
                      maxLength={64}
                      placeholder={LAN_COPY.manualPlaceholder}
                      inputMode="url"
                      autoCapitalize="off"
                      autoCorrect="off"
                      spellCheck={false}
                      onChange={(event) => setAddress(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && address.trim() && !busy) {
                          joinLan(address, MANUAL_JOIN_ID);
                        }
                      }}
                    />
                    <p className="mt-2 text-xs italic text-[#9c8b6c]">{LAN_COPY.manualHint}</p>
                  </div>
                </div>
              ) : (
                <div className="mc-fade space-y-3">
                  <p className="mc-display mb-2 text-[0.62rem] tracking-[0.3em] text-[#a89268]">
                    Hall code
                  </p>
                  <input
                    className="mc-input mc-display w-full px-3 py-3 text-center text-2xl tracking-[0.4em]"
                    value={code}
                    maxLength={5}
                    placeholder="ABCDE"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    spellCheck={false}
                    onChange={(event) => setCode(normaliseRoomCode(event.target.value))}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") join();
                    }}
                  />
                  <p className="text-xs italic text-[#9c8b6c]">
                    Ask your opponent for the five-character code from their hall.
                  </p>
                </div>
              )}
            </div>

            <div className="mc-panel-foot shrink-0">
              {error ? (
                <p className="mt-4 text-center text-xs text-[#d98a6a]">{error}</p>
              ) : connecting ? (
                <p className="mt-4 text-center text-xs italic text-[#9c8b6c]">
                  {detail ?? STATUS_COPY[status]}
                </p>
              ) : null}

              <button
                type="button"
                className="mc-btn mc-btn-primary mt-4 flex w-full items-center justify-center gap-2 py-3.5 text-sm disabled:opacity-50"
                data-testid="lobby-primary"
                disabled={
                  busy ||
                  (tab === "join" && (lan ? address.trim().length === 0 : !isValidRoomCode(code)))
                }
                onClick={
                  tab === "host" ? host : lan ? () => joinLan(address, MANUAL_JOIN_ID) : join
                }
              >
                {busy ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />{" "}
                    {lan ? (tab === "host" ? LAN_COPY.hostBusy : LAN_COPY.connecting) : "Opening the hall..."}
                  </>
                ) : tab === "host" ? (
                  <>
                    <Swords size={16} /> {lan ? LAN_COPY.hostButton : "Open a hall"}
                  </>
                ) : lan ? (
                  <>
                    <LogIn size={16} /> {LAN_COPY.connectButton}
                  </>
                ) : (
                  <>
                    <LogIn size={16} /> Ride to the hall
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
