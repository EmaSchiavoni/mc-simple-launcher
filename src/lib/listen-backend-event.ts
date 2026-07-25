import { listen } from "@tauri-apps/api/event";

let listeners: Map<string, {unsubscribe: Function, callbacks: Map<string, Function>}> = new Map();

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
        const unsubscribe = await listen(eventId, e => {
            listeners.get(eventId)?.callbacks.forEach(fn => {fn(e)})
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