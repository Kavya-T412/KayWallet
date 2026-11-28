import { formatEther, parseEther } from "viem";

export function shortenAddress(address: string, chars = 4): string {
  if (!address) return "";
  return `${address.slice(0, chars + 2)}...${address.slice(-chars)}`;
}

export function formatBalance(balanceWei: bigint | string, decimals = 4): string {
  const eth = typeof balanceWei === "bigint" ? formatEther(balanceWei) : formatEther(BigInt(balanceWei));
  const [whole, fraction] = eth.split(".");
  if (!fraction) return whole;
  return `${whole}.${fraction.slice(0, decimals)}`;
}

export function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
