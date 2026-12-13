import { Events } from "@wailsio/runtime";

let listeners: Map<string, { unsubscribe: () => void; callbacks: Map<string, Function> }> = new Map();

function stopListening(eventId: string, callbackId: string) {
    if (!listeners.has(eventId))
        return;

    listeners.get(eventId)?.callbacks.delete(callbackId);

    if (listeners.get(eventId)?.callbacks.size === 0) {
        listeners.get(eventId)?.unsubscribe();
        listeners.delete(eventId);
    }
}

export async function startListening(eventId: string, callback: Function): Promise<Function> {
    const callbackUID = (Date.now().toString(36) + Math.random().toString(36).slice(2, 6));

    if (listeners.has(eventId)) {
        listeners.get(eventId)!.callbacks.set(callbackUID, callback);
    } else {
        // Wails delivers the payload as WailsEvent.data. The Tauri listeners
        // used to receive { payload }, so keep that shape for all callers.
        const unsubscribe = Events.On(eventId, (event) => {
            listeners.get(eventId)?.callbacks.forEach(fn => { fn({ payload: event.data }) })
        })

        listeners.set(
            eventId,
            {
                unsubscribe,
                callbacks: new Map([[callbackUID, callback]])
            }
        );
    }

    return () => {
        stopListening(eventId, callbackUID);
    }
}
