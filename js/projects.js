window.PORTFOLIO_DATA = {
  flagship: [
    {
      id: 'nexus',
      index: '01',
      name: 'Nexus AI',
      shortCode: 'NEXUS.AI',
      tagline: 'Intelligent Autonomous Agent',
      category: 'AI',
      version: 'v2.4.0',
      themeName: 'Cyan Neon',
      moodLabel: 'NEXUS AI // CYAN',
      focusStat: 'Autonomous AI',
      windowTitle: 'nexus-ai://agent-runtime.live',
      accent: '#06b6d4',
      accentBright: '#22d3ee',
      accentRgb: '6, 182, 212',
      summary:
        'An intelligent autonomous agent architecture engineered for multi-step reasoning, deterministic tool orchestration, and low-latency memory retrieval.',
      tags: ['Autonomous Agents', 'DAG Planner', 'Streaming LLM'],
      metrics: [
        { label: 'Latency', value: '142 ms' },
        { label: 'Tool Accuracy', value: '98.4%' },
        { label: 'Throughput', value: '1.2k ops/s' },
      ],
      slides: [
        'MODULE 01 // NEURAL EXECUTION GRAPH',
        'MODULE 02 // MEMORY VECTOR ROUTER',
        'MODULE 03 // SANDBOX TOOL TELEMETRY',
      ],
      stack: [
        { name: 'TypeScript', role: 'Orchestration Runtime' },
        { name: 'Python / FastAPI', role: 'Inference Gateway' },
        { name: 'WebSockets', role: 'Token & Event Stream' },
        { name: 'pgvector', role: 'Episodic Memory Index' },
        { name: 'Docker Sandbox', role: 'Isolated Tool Execution' },
      ],
      architecture: [
        { step: '01. Intent Decomposer', detail: 'Converts open-ended goals into a typed Directed Acyclic Graph (DAG) with rollback checkpoints.' },
        { step: '02. Context Router', detail: 'Hybrid BM25 + dense vector retrieval injects only verified memory slices within a strict token budget.' },
        { step: '03. Guarded Executor', detail: 'Runs parallel tool calls in ephemeral containers with schema validation and automatic retry policies.' },
      ],
      demoControls: {
        prompt: 'Simulate autonomous task graph execution and inspect live node confidence scores.',
        actionLabel: 'Pulse Reasoning Wave',
        statusText: '7 active reasoning nodes synchronized across 3 tool workers.',
      },
      codeSnippet: `const agent = new NexusAgent({
  planner: "dag-v2",
  memory: new VectorStore({ dim: 1536 }),
  guardrails: { maxSteps: 12, strictSchema: true }
});

for await (const event of agent.stream("Audit cluster latency")) {
  telemetry.emit(event.nodeId, event.confidence);
}`,
      repoUrl: 'https://github.com/dehshat/portfolio-website',
    },
    {
      id: 'aether',
      index: '02',
      name: 'Aether Cloud',
      shortCode: 'AETHER.MESH',
      tagline: 'Distributed Storage Mesh',
      category: 'Web3',
      version: 'v1.9.2',
      themeName: 'Violet Pulse',
      moodLabel: 'AETHER CLOUD // VIOLET',
      focusStat: 'Distributed Mesh',
      windowTitle: 'aether-cloud://mesh-topology.live',
      accent: '#8b5cf6',
      accentBright: '#a855f7',
      accentRgb: '139, 92, 246',
      summary:
        'A zero-trust distributed storage mesh using erasure coding, content-addressed routing, and peer-to-peer replication across edge regions.',
      tags: ['Erasure Coding', 'P2P Mesh', 'Zero-Trust'],
      metrics: [
        { label: 'Availability', value: '99.995%' },
        { label: 'Edge Nodes', value: '64 Active' },
        { label: 'Shard Redundancy', value: '12 + 4 RS' },
      ],
      slides: [
        'MODULE 01 // ORBITAL SHARD TOPOLOGY',
        'MODULE 02 // REED-SOLOMON RECONSTRUCTION',
        'MODULE 03 // ZERO-KNOWLEDGE PROOF VERIFIER',
      ],
      stack: [
        { name: 'Go / libp2p', role: 'Peer Discovery & Gossip' },
        { name: 'Rust', role: 'Reed-Solomon Erasure Core' },
        { name: 'gRPC / QUIC', role: 'Encrypted Multiplex Transport' },
        { name: 'IPFS CID', role: 'Content-Addressed Integrity' },
        { name: 'Prometheus', role: 'Mesh Health Telemetry' },
      ],
      architecture: [
        { step: '01. Client-Side Chunking', detail: 'Files are encrypted with AES-256-GCM and split into verifiable content-addressed shards before leaving the device.' },
        { step: '02. Kademlia DHT Routing', detail: 'Shards are placed across geographically diverse peers with latency-aware rebalancing.' },
        { step: '03. Self-Healing Audit', detail: 'Background Merkle proofs detect offline nodes and automatically reconstruct missing parity blocks.' },
      ],
      demoControls: {
        prompt: 'Trigger a live shard replication burst across the orbital peer-to-peer mesh.',
        actionLabel: 'Broadcast Shard Sync',
        statusText: 'Merkle root verified • 16/16 erasure shards healthy across 4 regions.',
      },
      codeSnippet: `const mesh = await AetherMesh.connect({ transport: "quic" });
const receipt = await mesh.put(encryptedStream, {
  erasure: { dataShards: 12, parityShards: 4 },
  replication: "geo-balanced"
});
console.log("Verified CID:", receipt.cid);`,
      repoUrl: 'https://github.com/dehshat/portfolio-website',
    },
    {
      id: 'cyberv',
      index: '03',
      name: 'Cyber-V',
      shortCode: 'CYBER.V',
      tagline: 'Real-Time Vision Analytics',
      category: 'AI',
      version: 'v3.1.0',
      themeName: 'Amber Signal',
      moodLabel: 'CYBER-V // AMBER',
      focusStat: 'Vision Analytics',
      windowTitle: 'cyber-v://optical-hud.stream',
      accent: '#f59e0b',
      accentBright: '#fb923c',
      accentRgb: '245, 158, 11',
      summary:
        'Edge-accelerated computer vision analytics pipeline delivering 60 FPS multi-object tracking, spatial heatmaps, and anomaly detection in real time.',
      tags: ['Computer Vision', 'WebGPU', 'Edge Telemetry'],
      metrics: [
        { label: 'Frame Rate', value: '60 FPS' },
        { label: 'mAP@50', value: '94.2%' },
        { label: 'Edge Footprint', value: '48 MB' },
      ],
      slides: [
        'MODULE 01 // LIDAR & BOUNDING BOX HUD',
        'MODULE 02 // TRAJECTORY PREDICTION VECTOR',
        'MODULE 03 // ANOMALY ALERT PIPELINE',
      ],
      stack: [
        { name: 'ONNX / TensorRT', role: 'Quantized INT8 Inference' },
        { name: 'WebGPU / Canvas', role: 'Zero-Copy HUD Overlay' },
        { name: 'Python / OpenCV', role: 'Optical Flow & Calibration' },
        { name: 'WebRTC', role: 'Sub-100ms Video Ingestion' },
        { name: 'Redis Streams', role: 'Event Alert Fanout' },
      ],
      architecture: [
        { step: '01. Low-Latency Capture', detail: 'Ingests multi-camera WebRTC feeds directly into ring buffers without CPU frame copies.' },
        { step: '02. Fused Detection & Tracking', detail: 'Combines INT8 object detection with Kalman-filter ByteTrack IDs to eliminate box flicker.' },
        { step: '03. Spatial Rule Engine', detail: 'Evaluates geofences, dwell-time thresholds, and vector anomalies with instant operator HUD overlays.' },
      ],
      demoControls: {
        prompt: 'Trigger a radar sweep recalibration and lock onto moving optical targets.',
        actionLabel: 'Recalibrate Optical Sweep',
        statusText: '4 tracked targets locked • Mean inference time 11.4 ms/frame.',
      },
      codeSnippet: `const pipeline = CyberV.createPipeline({
  model: "yolov10-int8.onnx",
  tracker: "bytetrack-kalman",
  targetFps: 60
});

pipeline.onFrame((detections) => hud.renderOverlay(detections));`,
      repoUrl: 'https://github.com/dehshat/portfolio-website',
    },
    {
      id: 'synthos',
      index: '04',
      name: 'SynthOS',
      shortCode: 'SYNTH.OS',
      tagline: 'Web-Based Modular Kernel',
      category: 'Systems',
      version: 'v0.9.8',
      themeName: 'Emerald Matrix',
      moodLabel: 'SYNTHOS // EMERALD',
      focusStat: 'Web Kernel',
      windowTitle: 'synthos://kernel-shell.wasm',
      accent: '#10b981',
      accentBright: '#34d399',
      accentRgb: '16, 185, 129',
      summary:
        'A browser-native modular microkernel powered by WebAssembly, SharedArrayBuffer IPC, a virtual filesystem, and hot-swappable process schedulers.',
      tags: ['WebAssembly', 'Microkernel', 'Virtual FS'],
      metrics: [
        { label: 'Cold Boot', value: '180 ms' },
        { label: 'IPC Bandwidth', value: '4.8 GB/s' },
        { label: 'Kernel Core', value: '92 KB' },
      ],
      slides: [
        'MODULE 01 // MEMORY PAGE ALLOCATOR',
        'MODULE 02 // WASM PROCESS SCHEDULER',
        'MODULE 03 // VIRTUAL FILE SYSTEM SHELL',
      ],
      stack: [
        { name: 'Rust → WASM', role: 'Microkernel & Syscalls' },
        { name: 'Web Workers', role: 'Preemptive Process Isolation' },
        { name: 'SharedArrayBuffer', role: 'Zero-Copy Ring IPC' },
        { name: 'OPFS', role: 'Persistent Virtual Disk' },
        { name: 'TypeScript', role: 'Compositor & Shell UI' },
      ],
      architecture: [
        { step: '01. Capability Microkernel', detail: 'Minimal Rust/WASM supervisor handles memory arenas, capability tokens, and message passing.' },
        { step: '02. Lock-Free Ring IPC', detail: 'Worker-isolated processes exchange frames over Atomics-synchronized shared ring buffers.' },
        { step: '03. Hot-Plug Subsystems', detail: 'Audio DSP, terminal shells, and virtual network drivers load dynamically as signed WASM modules.' },
      ],
      demoControls: {
        prompt: 'Allocate a fresh WASM memory block and inspect the live kernel oscilloscope.',
        actionLabel: 'Spawn Kernel Process',
        statusText: 'PID #4092 active • 128 memory pages mapped • 0 page faults.',
      },
      codeSnippet: `const kernel = await SynthOS.boot({ memoryPages: 256 });
const proc = await kernel.spawn("/bin/dsp-synth.wasm", {
  caps: ["ipc:ring", "fs:read"],
  priority: "realtime"
});
kernel.ipc.subscribe(proc.pid, (frame) => scope.draw(frame));`,
      repoUrl: 'https://github.com/dehshat/portfolio-website',
    },
  ],

  gridProjects: [
    {
      id: 'nexus',
      name: 'Nexus AI',
      category: 'AI',
      tagline: 'Intelligent Autonomous Agent',
      description: 'Multi-step DAG agent runtime with vector memory checkpoints and sandboxed tool orchestration.',
      accent: '#06b6d4',
      stack: ['TypeScript', 'FastAPI', 'pgvector'],
      flagshipIndex: 0,
    },
    {
      id: 'aether',
      name: 'Aether Cloud',
      category: 'Web3',
      tagline: 'Distributed Storage Mesh',
      description: 'Zero-trust peer-to-peer storage network powered by Reed-Solomon erasure coding and QUIC transport.',
      accent: '#8b5cf6',
      stack: ['Go', 'Rust', 'libp2p'],
      flagshipIndex: 1,
    },
    {
      id: 'cyberv',
      name: 'Cyber-V',
      category: 'AI',
      tagline: 'Real-Time Vision Analytics',
      description: '60 FPS edge computer vision pipeline with Kalman tracking, optical flow, and WebGPU HUD overlays.',
      accent: '#f59e0b',
      stack: ['ONNX', 'WebGPU', 'WebRTC'],
      flagshipIndex: 2,
    },
    {
      id: 'synthos',
      name: 'SynthOS',
      category: 'Systems',
      tagline: 'Web-Based Modular Kernel',
      description: 'Browser-native WASM microkernel featuring lock-free SharedArrayBuffer IPC and OPFS virtual storage.',
      accent: '#10b981',
      stack: ['Rust', 'WASM', 'Web Workers'],
      flagshipIndex: 3,
    },
    {
      id: 'pulseboard',
      name: 'PulseStream Studio',
      category: 'Full-Stack',
      tagline: 'Collaborative Telemetry Workspace',
      description: 'Real-time multiplayer observability workspace built with CRDT state sync, edge workers, and streaming charts.',
      accent: '#38bdf8',
      stack: ['Next.js', 'WebSockets', 'ClickHouse'],
      flagshipIndex: 0,
    },
    {
      id: 'veritas-zk',
      name: 'Veritas ZK Relay',
      category: 'Web3',
      tagline: 'Zero-Knowledge Identity Bridge',
      description: 'Privacy-preserving credential verification layer generating client-side Groth16 proofs in under 800ms.',
      accent: '#c084fc',
      stack: ['Circom', 'Solidity', 'TypeScript'],
      flagshipIndex: 1,
    },
  ],
};
