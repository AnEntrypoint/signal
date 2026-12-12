import { createDataSession } from 'wireweave/data.js';
import { createFSM } from 'wireweave/fsm.js';
import { NostrAuth } from 'wireweave/auth.js';
import { RelayPool } from 'wireweave/relay-pool.js';
import * as NostrTools from 'nostr-tools';
import * as xstate from 'xstate';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function startRoom({ room, relays, initial, onRemote, log = () => {} }) {
  const auth = new NostrAuth({ nostrTools: NostrTools });
  auth.generateKey();
  const pool = new RelayPool({
    verifyEvent: NostrTools.verifyEvent,
    ...(relays ? { relays, fallbackRelays: [], autoRotate: false } : {}),
  });
  pool.connect();
  const session = createDataSession({
    fsm: createFSM(xstate),
    xstate,
    relayPool: pool,
    auth,
    namespace: 'signal-port',
    iceServers: [],
  });
  let current = initial;
  let authored = false;
  session.addEventListener('data', (e) => {
    let msg;
    try {
      msg = JSON.parse(decoder.decode(new Uint8Array(e.detail.data)));
    } catch (err) {
      log('bad room message: ' + err.message);
      return;
    }
    if (msg.k === 'state') {
      current = msg;
      authored = true;
      onRemote(msg);
    }
  });
  session.addEventListener('peer-open', (e) => {
    if (authored) session.send(e.detail.peerPubkey, encoder.encode(JSON.stringify(current)));
  });
  session.addEventListener('peer-error', (e) => log('peer error ' + (e.detail && e.detail.message)));
  session.connect(room).catch((err) => log('connect failed: ' + err.message));
  return {
    publish(s) {
      authored = true;
      current = { k: 'state', ...s };
      session.broadcast(encoder.encode(JSON.stringify(current)));
    },
    peers() {
      return session.getParticipants ? session.getParticipants().length : 0;
    },
  };
}
