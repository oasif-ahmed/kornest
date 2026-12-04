import * as mediasoup from "mediasoup";
import { normalizeMeetRoomId } from "../../shared/meet";
import { meetLogger } from "../lib/meetLogger";
import { recordMeetWorkerDied } from "../lib/meetMetrics";

// Use any for complex types to avoid module resolution issues in some environments
type Worker = any;
type Router = any;
type WebRtcTransport = any;
type Producer = any;
type Consumer = any;
type RtpCapabilities = any;

function getDevAnnouncedIp(): string {
  if (process.env.MEDIASOUP_DEV_ANNOUNCED_IP?.trim()) {
    return process.env.MEDIASOUP_DEV_ANNOUNCED_IP.trim();
  }
  return "127.0.0.1";
}

function getProductionAnnouncedIp(): string {
  const ip = process.env.MEDIASOUP_ANNOUNCED_IP?.trim();
  if (ip) return ip;
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "MEDIASOUP_ANNOUNCED_IP is required in production. Set it in server .env (see .env.example)."
    );
  }
  return getDevAnnouncedIp();
}

// Configuration for mediasoup
export const config = {
  worker: {
    rtcMinPort: parseInt(process.env.MEDIASOUP_MIN_PORT || "40000"),
    rtcMaxPort: parseInt(process.env.MEDIASOUP_MAX_PORT || "49999"),
    logLevel: "warn" as const,
    logTags: ["info", "ice", "dtls", "rtp", "srtp", "rtcp"] as any[],
  },
  router: {
    mediaCodecs: [
      {
        kind: "audio" as const,
        mimeType: "audio/opus",
        clockRate: 48000,
        // Opus SDP always negotiates 2 channels (RFC 7587); mono is via opusStereo: false on produce.
        channels: 2,
      },
      {
        kind: "video" as const,
        mimeType: "video/VP8",
        clockRate: 90000,
        parameters: {
          "x-google-start-bitrate": 600,
        },
      },
      {
        kind: "video" as const,
        mimeType: "video/H264",
        clockRate: 90000,
        parameters: {
          "packetization-mode": 1,
          "profile-level-id": "42e01f",
          "level-asymmetry-allowed": 1,
          "x-google-start-bitrate": 600,
        },
      },
    ],
  },
  webRtcTransport: {
    listenIps: [
      {
        ip: process.env.MEDIASOUP_LISTEN_IP || "0.0.0.0",
        // Production: set MEDIASOUP_ANNOUNCED_IP to your server's public IP.
        // Development: auto-detect LAN IP (e.g. 192.168.0.249) so http://LAN_IP:8000 works.
        announcedIp:
          process.env.NODE_ENV === "production"
            ? getProductionAnnouncedIp()
            : getDevAnnouncedIp(),
      },
    ],
    initialAvailableOutgoingBitrate: 600_000,
  },
};

class MediasoupService {
  private workers: Worker[] = [];
  private nextWorkerIdx = 0;
  private routers: Map<string, Router> = new Map();
  private transports: Map<string, WebRtcTransport> = new Map();
  private producers: Map<string, Producer> = new Map();
  private consumers: Map<string, Consumer> = new Map();
  private initialized = false;

  async init() {
    if (this.initialized) {
      meetLogger.debug("meet.workers.already_initialized");
      return;
    }

    const numWorkers = parseInt(process.env.MEDIASOUP_WORKER_THREADS || "2");
    for (let i = 0; i < numWorkers; i++) {
      const worker = await mediasoup.createWorker({
        logLevel: config.worker.logLevel,
        logTags: config.worker.logTags,
        rtcMinPort: config.worker.rtcMinPort,
        rtcMaxPort: config.worker.rtcMaxPort,
      });

      worker.on("died", () => {
        recordMeetWorkerDied();
        meetLogger.fatal("meet.worker.died", { workerPid: worker.pid });
        setTimeout(() => process.exit(1), 2000);
      });

      this.workers.push(worker);
    }
    this.initialized = true;
    const announcedIp = config.webRtcTransport.listenIps[0]?.announcedIp ?? "unknown";
    meetLogger.info("meet.workers.initialized", {
      workerCount: this.workers.length,
      announcedIp,
      rtcMinPort: config.worker.rtcMinPort,
      rtcMaxPort: config.worker.rtcMaxPort,
    });
  }

  private ensureWorkersReady() {
    if (this.workers.length === 0) {
      throw new Error(
        "MediaSoup workers are not running. Run: pnpm postinstall   then restart pnpm dev"
      );
    }
  }

  private getNextWorker(): Worker {
    this.ensureWorkersReady();
    const worker = this.workers[this.nextWorkerIdx];
    this.nextWorkerIdx = (this.nextWorkerIdx + 1) % this.workers.length;
    return worker;
  }

  async getOrCreateRouter(roomId: string): Promise<Router> {
    const key = normalizeMeetRoomId(roomId);
    let router = this.routers.get(key);
    if (!router) {
      const worker = this.getNextWorker();
      router = await worker.createRouter({ mediaCodecs: config.router.mediaCodecs });
      this.routers.set(key, router);
      meetLogger.debug("meet.router.created", { roomId: key });
    }
    return router;
  }

  async createWebRtcTransport(roomId: string, userId: string) {
    const normalizedRoomId = normalizeMeetRoomId(roomId);
    const router = await this.getOrCreateRouter(normalizedRoomId);
    const transport = await router.createWebRtcTransport({
      listenIps: config.webRtcTransport.listenIps,
      enableUdp: true,
      enableTcp: true,
      preferUdp: true,
      initialAvailableOutgoingBitrate: config.webRtcTransport.initialAvailableOutgoingBitrate,
    });

    // Attach metadata so we can clean up per user/room later
    transport.appData = {
      ...(transport.appData || {}),
      roomId: normalizedRoomId,
      userId,
    };

    this.transports.set(transport.id, transport);

    meetLogger.debug("meet.sfu.transport_created", {
      roomId: normalizedRoomId,
      userId,
      transportId: transport.id,
    });

    return {
      id: transport.id,
      iceParameters: transport.iceParameters,
      iceCandidates: transport.iceCandidates,
      dtlsParameters: transport.dtlsParameters,
    };
  }

  async connectTransport(transportId: string, dtlsParameters: any) {
    const transport = this.transports.get(transportId);
    if (!transport) throw new Error("Transport not found");
    await transport.connect({ dtlsParameters });
  }

  async restartTransportIce(transportId: string) {
    const transport = this.transports.get(transportId);
    if (!transport) throw new Error("Transport not found");
    const iceParameters = await transport.restartIce();
    return { iceParameters };
  }

  async produce(transportId: string, kind: "audio" | "video", rtpParameters: any, appData: any = {}) {
    const transport = this.transports.get(transportId);
    if (!transport) throw new Error("Transport not found");
    
    const producer = await transport.produce({
      kind,
      rtpParameters,
      appData: {
        ...(appData || {}),
        roomId: appData?.roomId ? normalizeMeetRoomId(appData.roomId) : appData?.roomId,
        userId: appData?.userId,
      },
    });

    producer.on("transportclose", () => {
      console.log(`📡 Producer transport closed: ${producer.id}`);
      this.producers.delete(producer.id);
    });

    producer.on("close", () => {
      console.log(`📡 Producer closed: ${producer.id}`);
      this.producers.delete(producer.id);
    });

    this.producers.set(producer.id, producer);

    meetLogger.info("meet.sfu.produce", {
      roomId: producer.appData?.roomId,
      userId: producer.appData?.userId,
      kind,
      producerId: producer.id,
    });
    
    return producer.id;
  }

  getTransport(transportId: string): WebRtcTransport | undefined {
    return this.transports.get(transportId);
  }

  getConsumer(consumerId: string): Consumer | undefined {
    return this.consumers.get(consumerId);
  }

  getProducersByRoom(roomId: string) {
    const key = normalizeMeetRoomId(roomId);
    const roomProducers: any[] = [];
    this.producers.forEach((producer) => {
      const producerRoom = producer.appData?.roomId;
      if (producerRoom === key && !producer.closed) {
        roomProducers.push({
          producerId: producer.id,
          userId: producer.appData.userId,
          userName: producer.appData.userName,
          kind: producer.appData.kind || producer.kind,
        });
      }
    });
    return roomProducers;
  }

  async consume(
    transportId: string,
    producerId: string,
    rtpCapabilities: RtpCapabilities,
    meta?: { roomId?: string; consumerUserId?: string }
  ) {
    const transport = this.transports.get(transportId);
    if (!transport) throw new Error("Transport not found");

    const producer = this.producers.get(producerId);
    if (!producer) throw new Error("Producer not found");

    const roomId = meta?.roomId
      ? normalizeMeetRoomId(meta.roomId)
      : producer.appData?.roomId
        ? normalizeMeetRoomId(producer.appData.roomId)
        : undefined;
    if (!roomId) {
      throw new Error("Producer missing roomId in appData");
    }

    const router = await this.getOrCreateRouter(roomId);

    if (!router.canConsume({ producerId, rtpCapabilities })) {
      throw new Error("Cannot consume producer");
    }

    const consumerUserId =
      meta?.consumerUserId ?? (transport as any).appData?.userId;

    const consumer = await transport.consume({
      producerId,
      rtpCapabilities,
      paused: true, // Start paused, resume from client
      appData: {
        roomId,
        userId: consumerUserId,
      },
    });

    consumer.on("transportclose", () => {
      this.consumers.delete(consumer.id);
    });

    consumer.on("producerclose", () => {
      console.log(`📡 Consumer's producer closed: ${consumer.id}`);
      transport.emit("producerclose", consumer.id); // Internal emit if needed
      this.consumers.delete(consumer.id);
    });

    consumer.on("close", () => {
      this.consumers.delete(consumer.id);
    });

    this.consumers.set(consumer.id, consumer);

    return {
      id: consumer.id,
      producerId,
      kind: consumer.kind,
      rtpParameters: consumer.rtpParameters,
    };
  }

  async resumeConsumer(consumerId: string) {
    const consumer = this.consumers.get(consumerId);
    if (consumer) await consumer.resume();
  }

  cleanupRoom(roomId: string) {
    const key = normalizeMeetRoomId(roomId);

    this.producers.forEach((producer, id) => {
      if (producer.appData?.roomId === key) {
        try {
          producer.close();
        } catch {
          /* ignore */
        }
        this.producers.delete(id);
      }
    });

    this.consumers.forEach((consumer, id) => {
      const appData = (consumer as { appData?: { roomId?: string } }).appData || {};
      if (appData.roomId === key) {
        try {
          consumer.close();
        } catch {
          /* ignore */
        }
        this.consumers.delete(id);
      }
    });

    this.transports.forEach((transport, id) => {
      const appData = (transport as { appData?: { roomId?: string } }).appData || {};
      if (appData.roomId === key) {
        try {
          transport.close();
        } catch {
          /* ignore */
        }
        this.transports.delete(id);
      }
    });

    const router = this.routers.get(key);
    if (router) {
      try {
        router.close();
      } catch {
        /* ignore */
      }
      this.routers.delete(key);
    }
  }

  /**
   * Clean up all mediasoup entities (producers, consumers, transports) for a given user in a room.
   * This is called when a user leaves a room or disconnects.
   */
  cleanupUser(roomId: string, userId: string) {
    const key = normalizeMeetRoomId(roomId);
    // Close and remove producers
    this.producers.forEach((producer, id) => {
      if (producer.appData?.roomId === key && producer.appData?.userId === userId) {
        try {
          producer.close();
        } catch (e) {
          // ignore
        }
        this.producers.delete(id);
      }
    });

    // Close and remove consumers
    this.consumers.forEach((consumer, id) => {
      const appData = (consumer as any).appData || {};
      if (appData.roomId === key && appData.userId === userId) {
        try {
          consumer.close();
        } catch (e) {
          // ignore
        }
        this.consumers.delete(id);
      }
    });

    // Close and remove transports
    this.transports.forEach((transport, id) => {
      const appData = (transport as any).appData || {};
      if (appData.roomId === key && appData.userId === userId) {
        try {
          transport.close();
        } catch (e) {
          // ignore
        }
        this.transports.delete(id);
      }
    });
  }

  getStats() {
    return {
      workers: this.workers.length,
      routers: this.routers.size,
      transports: this.transports.size,
      producers: this.producers.size,
      consumers: this.consumers.size,
      activeRooms: this.routers.size,
      announcedIp: config.webRtcTransport.listenIps[0]?.announcedIp ?? null,
      rtcPortRange: {
        min: config.worker.rtcMinPort,
        max: config.worker.rtcMaxPort,
      },
    };
  }

  async shutdown() {
    meetLogger.info("meet.shutdown.start", {
      routers: this.routers.size,
      transports: this.transports.size,
      producers: this.producers.size,
      consumers: this.consumers.size,
    });

    for (const roomId of [...this.routers.keys()]) {
      this.cleanupRoom(roomId);
    }

    for (const worker of this.workers) {
      try {
        worker.close();
      } catch {
        /* ignore */
      }
    }

    this.workers = [];
    this.nextWorkerIdx = 0;
    this.initialized = false;

    meetLogger.info("meet.shutdown.complete");
  }
}

export const mediasoupService = new MediasoupService();
