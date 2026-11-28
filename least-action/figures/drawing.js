// Settings and helpers shared by the figure's drawing code.

// Layout, in CSS pixels. Both graphs share the side margins, so they line up.
export const SIDE_MARGIN = { left: 48, right: 20 };
export const TEXT_INSET = 4; // from the left edge to the graph titles
export const TICK_GAP = 8;   // between a graph and the numbers on its left

export const FONT = "13px system-ui, sans-serif";

export function drawLine(context, x1, y1, x2, y2) {
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
}

export function formatValue(value) {
    // Avoid showing "-0.0", and use a true minus sign.
    const rounded = Math.round(value * 10) / 10 || 0;
    return rounded.toFixed(1).replace("-", "−");
}
