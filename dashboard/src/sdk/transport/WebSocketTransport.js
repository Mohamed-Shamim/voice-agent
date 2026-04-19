export class WebSocketTransport {
  constructor({
    wsUrl,
    apiKey,
    sessionId,
    stt,
    llm,
    tts,
    greeting,
    onMessage,
    onOpen,
    onClose,
    onError,
  }) {
    this.wsUrl = wsUrl;
    this.apiKey = apiKey;
    this.sessionId = sessionId;
    this.config = { stt, llm, tts, greeting };
    this.onMessage = onMessage;
    this.onOpen = onOpen;
    this.onClose = onClose;
    this.onError = onError;
    this.socket = null;
    this.retries = 0;
  }

  connect() {
    if (!this.wsUrl) throw new Error("wsUrl is required");
    const url = new URL(this.wsUrl);
    if (this.apiKey) url.searchParams.set("api_key", this.apiKey);
    if (this.sessionId) url.searchParams.set("sessionId", this.sessionId);

    // Set provider and greeting config
    if (this.config.stt) url.searchParams.set("stt", this.config.stt);
    if (this.config.llm) url.searchParams.set("llm", this.config.llm);
    if (this.config.tts) url.searchParams.set("tts", this.config.tts);
    if (this.config.greeting)
      url.searchParams.set("greeting", this.config.greeting);

    this.socket = new WebSocket(url.toString());
    this.socket.binaryType = "arraybuffer"; // Important for binary PCM
    this.socket.addEventListener("open", () => {
      this.retries = 0;
      this.onOpen?.();
    });

    this.socket.addEventListener("message", (event) => {
      let data = event.data;
      try {
        data = JSON.parse(data);
      } catch {
        // keep raw payload
      }
      this.onMessage?.(data);
    });

    this.socket.addEventListener("close", (event) => this.onClose?.(event));
    this.socket.addEventListener("error", (error) => this.onError?.(error));
  }

  send(payload) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      throw new Error("WebSocket is not open");
    }

    if (payload instanceof ArrayBuffer || ArrayBuffer.isView(payload)) {
      this.socket.send(payload);
    } else {
      this.socket.send(JSON.stringify(payload));
    }
  }

  patchConfig(update) {
    this.send({ type: "CONFIG_PATCH", payload: update });
  }

  destroy() {
    this.socket?.close();
    this.socket = null;
  }
}
