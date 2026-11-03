/*
 * QZ Tray ESC/POS bridge stub (capstone).
 * Browser JS cannot talk raw USB to thermal printers — route through QZ Tray on the CWL back-office PC.
 * Demo path: window.print() with 80mm CSS. Production path: QZ Tray + allowlisted printer + cash drawer kick.
 */

export type QzStatus = { ok: boolean; message: string };

export function qzEndpoint(): string {
  const host = process.env.NEXT_PUBLIC_QZ_HOST || "localhost:8181";
  return `http://${host}`;
}

export async function checkQz(): Promise<QzStatus> {
  try {
    const res = await fetch(`${qzEndpoint()}/`, { method: "GET" });
    if (!res.ok) return { ok: false, message: `QZ Tray responded ${res.status} — check allowlist` };
    return { ok: true, message: "QZ Tray reachable — select STAR/ESC-POS printer in QZ dialog" };
  } catch (e: any) {
    return { ok: false, message: "QZ Tray not running on this PC. Demo uses browser print instead." };
  }
}

/** Build minimal ESC/POS text payload (caller sends via QZ Tray print API). */
export function escPosReceipt(lines: string[]): string {
  const ESC = "\x1b";
  const header = `${ESC}@${ESC}a\x01`; // init + center
  const left = `${ESC}a\x00`;
  const cut = `${ESC}d\x04\x1dV\x00`;
  return header + lines.join("\n") + "\n" + left + cut;
}
