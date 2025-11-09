import { createWSService } from "../services/WSService";

describe("WSService", () => {
    let mockInstance;

    beforeAll(() => {
        vi.useFakeTimers();
        vi.spyOn(global, "setTimeout");
    });

    beforeEach(() => {
        vi.clearAllMocks();
        global.localStorage = {
            store: {},
            getItem(key) {
                return this.store[key];
            },
            setItem(key, value) {
                this.store[key] = value;
            },
            clear() {
                this.store = {};
            },
        };
        localStorage.setItem("player_name", "Agustin");

        global.WebSocket = vi.fn(() => {
            mockInstance = {
                send: vi.fn(),
                close: vi.fn(),
                readyState: 1, // Open
                set onopen(fn) { this._onopen = fn; },
                get onopen() { return this._onopen; },
                set onmessage(fn) { this._onmessage = fn; },
                get onmessage() { return this._onmessage; },
                set onclose(fn) { this._onclose = fn; },
                get onclose() { return this._onclose; },
                set onerror(fn) { this._onerror = fn; },
                get onerror() { return this._onerror; },
            };
            return mockInstance;
        });
    });

    afterAll(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    it("conecta correctamente y emite 'connected'", () => {
        const service = createWSService();
        const onConnected = vi.fn();
        service.on("connected", onConnected);
        service.connect(123);
        mockInstance.onopen?.();
        expect(global.WebSocket).toHaveBeenCalledWith(
            expect.stringContaining("ws://localhost:8000/game/ws/123")
        );
        expect(onConnected).toHaveBeenCalledWith({ gameId: 123 });
        expect(service.isConnected).toBe(true);
    });

    it("emite eventos recibidos por WebSocket", () => {
        const service = createWSService();
        const onMessage = vi.fn();
        service.on("test_event", onMessage);
        service.connect(1);
        mockInstance.onopen?.();
        mockInstance.onmessage?.({
            data: JSON.stringify({ event: "test_event", payload: "hola" }),
        });
        expect(onMessage).toHaveBeenCalledWith({
            event: "test_event",
            payload: "hola",
        });
    });

    it("emite 'error' si falta el nombre del jugador", () => {
        localStorage.clear();
        const service = createWSService();
        const onError = vi.fn();
        service.on("error", onError);
        service.connect(1);
        expect(onError).toHaveBeenCalled();
        expect(global.WebSocket).not.toHaveBeenCalled();
    });

    it("intenta reconectarse si el cierre no fue limpio", () => {
        const service = createWSService();
        service.connect(1);
        mockInstance.onopen?.();
        mockInstance.onclose?.({ wasClean: false, code: 1006, reason: "" });
        expect(setTimeout).toHaveBeenCalled();
        vi.advanceTimersByTime(3000);
        expect(global.WebSocket).toHaveBeenCalledTimes(2);
    });

    it("no se reconecta si el cierre fue limpio", () => {
        const service = createWSService();
        service.connect(1);
        mockInstance.onopen?.();
        mockInstance.onclose?.({ wasClean: true, code: 1000, reason: "OK" });
        expect(setTimeout).not.toHaveBeenCalled();
    });

    it("remueve listeners correctamente con off()", () => {
        const service = createWSService();
        const callback = vi.fn();
        service.on("test", callback);
        service.off("test", callback);
        service.connect(1);
        mockInstance.onopen?.();
        mockInstance.onmessage?.({
            data: JSON.stringify({ event: "test", message: "hi" }),
        });
        expect(callback).not.toHaveBeenCalled();
    });

    it("no envia mensajes si no esta conectado", () => {
        const service = createWSService();
        const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
        service.send({ action: "ping" });
        expect(errorSpy).toHaveBeenCalledWith(
            "❌ WebSocket no conectado para enviar mensaje"
        );
        errorSpy.mockRestore();
    });

    it("desconecta manualmente el WebSocket", () => {
        const service = createWSService();
        service.connect(1);
        mockInstance.onopen?.();
        service.disconnect();
        expect(mockInstance.close).toHaveBeenCalledWith(1000, "Manual disconnect");
        expect(service.isConnected).toBe(false);
    });
});
