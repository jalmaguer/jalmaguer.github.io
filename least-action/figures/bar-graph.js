// The bars showing what each time slice adds to the action: kinetic bars point
// up and potential bars point down.

import { FONT, TEXT_INSET, TICK_GAP, drawLine } from "./drawing.js";

const BAR_LIMIT = 30; // J·s, the fixed scale in each direction

// Layout, in CSS pixels. Positions named "...Y" are from the graph's top edge.
export const BAR_GRAPH = {
    height: 240,
    titleY: 12,
    kineticLabelY: 30,
    gridY: 46,
    reach: 82,             // from zero to BAR_LIMIT
    potentialLabelGap: 20, // from the bottom of the grid down to the label
    barWidth: 0.65,        // as a fraction of a time slice's width
};

// Marks a bar that is cut off.
const ARROW = { gap: 3, halfWidth: 8, length: 9 };
const CUT_OFF_VALUE_INSET = 10; // from the end of the bar to the value's centre
const CUT_OFF_VALUE_PADDING = 1; // on each side of the value, inside the bar

// Canvas positions for a bar graph whose top edge is at the given y.
function gridPositions(top) {
    const gridTop = top + BAR_GRAPH.gridY;
    return {
        gridTop,
        zero: gridTop + BAR_GRAPH.reach,
        gridBottom: gridTop + 2 * BAR_GRAPH.reach,
    };
}

function drawGrid(context, scales, times, { gridTop, zero, gridBottom }) {
    const { toX } = scales;
    const duration = times.at(-1);

    context.font = FONT;
    context.lineWidth = 1;

    context.textAlign = "right";
    context.textBaseline = "middle";
    for (let value = -BAR_LIMIT; value <= BAR_LIMIT; value += 10) {
        const y = zero - (value / BAR_LIMIT) * BAR_GRAPH.reach;
        context.strokeStyle = "#e5e5e5";
        drawLine(context, toX(0), y, toX(duration), y);
        context.fillStyle = "#666";
        // Both directions are amounts, so neither side is labelled negative.
        context.fillText(Math.abs(value), toX(0) - TICK_GAP, y);
    }

    // Dividers line each slice up with its segment of the trajectory.
    context.strokeStyle = "#e5e5e5";
    for (const time of times) {
        drawLine(context, toX(time), gridTop, toX(time), gridBottom);
    }
}

// Writes a whole number centred at (x, y), shrinking the text if needed to fit.
function drawFittedValue(context, value, x, y, maxWidth) {
    const text = String(Math.round(value));
    context.save(); // so that a smaller font doesn't affect later text
    context.fillStyle = "#fff";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = FONT;
    const scale = Math.min(1, maxWidth / context.measureText(text).width);
    context.font = FONT.replace(/[\d.]+px/, (size) => `${parseFloat(size) * scale}px`);
    context.fillText(text, x, y);
    context.restore();
}

// direction is -1 for bars pointing up and 1 for bars pointing down.
function drawBar(context, { centre, zero, width, value, direction, color }) {
    const length = (Math.min(value, BAR_LIMIT) / BAR_LIMIT) * BAR_GRAPH.reach;
    const end = zero + direction * length;
    context.fillStyle = color;
    context.fillRect(centre - width / 2, Math.min(zero, end), width, length);

    if (value <= BAR_LIMIT) return;

    // The bar is cut off: add an arrow past its end and show its value.
    const base = end + direction * ARROW.gap;
    context.beginPath();
    context.moveTo(centre - ARROW.halfWidth, base);
    context.lineTo(centre + ARROW.halfWidth, base);
    context.lineTo(centre, base + direction * ARROW.length);
    context.fill();

    drawFittedValue(
        context, value, centre, end - direction * CUT_OFF_VALUE_INSET,
        width - 2 * CUT_OFF_VALUE_PADDING);
}

function drawSliceBars(context, { scales, times, slices, colors, zero }) {
    slices.forEach(({ kinetic, potential }, i) => {
        const left = scales.toX(times[i]);
        const right = scales.toX(times[i + 1]);
        const shared = {
            centre: (left + right) / 2,
            width: (right - left) * BAR_GRAPH.barWidth,
            zero,
        };
        drawBar(context, {
            ...shared, value: kinetic, direction: -1, color: colors.kinetic,
        });
        drawBar(context, {
            ...shared, value: potential, direction: 1, color: colors.potential,
        });
    });
}

function drawLabels(context, top, gridBottom, colors) {
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillStyle = "#666";
    context.fillText(
        "each time slice (J·s)", TEXT_INSET, top + BAR_GRAPH.titleY);
    context.fillStyle = colors.kinetic;
    context.fillText("↑ kinetic", TEXT_INSET, top + BAR_GRAPH.kineticLabelY);
    context.fillStyle = colors.potential;
    context.fillText(
        "↓ potential", TEXT_INSET, gridBottom + BAR_GRAPH.potentialLabelGap);
}

// top is the graph's top edge on the canvas. colors has kinetic and potential.
export function drawBarGraph(context, { scales, top, times, slices, colors }) {
    const positions = gridPositions(top);
    const { zero, gridBottom } = positions;

    drawGrid(context, scales, times, positions);
    drawSliceBars(context, { scales, times, slices, colors, zero });

    // The zero line goes on top of the bars.
    context.strokeStyle = "#666";
    drawLine(
        context, scales.toX(0), zero, scales.toX(times.at(-1)), zero);

    drawLabels(context, top, gridBottom, colors);
}
