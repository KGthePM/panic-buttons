// The address phones on the same wifi can reach, or null without a network.
import os from 'node:os';

// Docker, VPNs and virtual machines: no phone can get in that way.
const VIRTUAL = /^(docker|br-|veth|virbr|tailscale|tun|tap|utun|wg|zt|vmnet|vboxnet|awdl|llw|p2p)|virtualbox|vmware|hyper-v|wsl|tailscale|wireguard/i;

export function lanAddress(nets = os.networkInterfaces()) {
  return Object.entries(nets)
    .filter(([name]) => !VIRTUAL.test(name))
    .flatMap(([, list]) => list ?? [])
    // 169.254: plugged in, but nobody gave it an address
    .find((i) => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.'))?.address ?? null;
}
