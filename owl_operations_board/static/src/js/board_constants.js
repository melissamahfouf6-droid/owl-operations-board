export const STAGES = [
    { id: "backlog", label: "Backlog" },
    { id: "ready", label: "Ready" },
    { id: "in_progress", label: "In progress" },
    { id: "blocked", label: "Blocked" },
    { id: "done", label: "Done" },
];

export const NEXT_STAGE = {
    backlog: { id: "ready", label: "Mark ready" },
    ready: { id: "in_progress", label: "Start" },
    in_progress: { id: "done", label: "Complete" },
    blocked: { id: "in_progress", label: "Resume" },
    done: null,
};

export const PRIORITIES = [
    { id: "low", label: "Low" },
    { id: "normal", label: "Normal" },
    { id: "high", label: "High" },
    { id: "urgent", label: "Urgent" },
];

export const ITEM_FIELDS = [
    "id",
    "name",
    "reference",
    "priority",
    "stage",
    "user_id",
    "sla_deadline",
    "blocker_reason",
    "tag_ids",
    "note",
    "is_overdue",
];

export function rpcMessage(error) {
    const data = error && error.data;
    if (data && data.message) {
        return data.message;
    }
    if (error && error.message && error.message !== "Odoo Server Error") {
        return error.message;
    }
    return "The board could not reach the server.";
}

export function priorityLabel(id) {
    const match = PRIORITIES.find((item) => item.id === id);
    return match ? match.label : id;
}

export function formatDeadline(value) {
    if (!value) {
        return "No SLA";
    }
    const date = new Date(value.replace(" ", "T") + "Z");
    if (Number.isNaN(date.getTime())) {
        return value;
    }
    return date.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export function toLocalInput(value) {
    if (!value) {
        return "";
    }
    const date = new Date(value.replace(" ", "T") + "Z");
    if (Number.isNaN(date.getTime())) {
        return "";
    }
    const pad = (part) => String(part).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromLocalInput(value) {
    if (!value) {
        return false;
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return false;
    }
    const pad = (part) => String(part).padStart(2, "0");
    return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:00`;
}
