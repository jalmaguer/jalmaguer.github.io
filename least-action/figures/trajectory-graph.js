// The graph of height against time: its unit conversions and its drawing.

import {
    FONT, SIDE_MARGIN, TEXT_INSET, TICK_GAP, drawLine,
} from "./drawing.js";

export const MAX_HEIGHT = 10; // m, top of the graph

// Layout, in CSS pixels. This graph is at the top of the canvas.
export const TRAJECTORY_GRAPH = {
    height: 360,
    top: 28,         // space above the plot
    bottom: 52,      // space below the plot
    titleGap: 10,    // from the title down to the plot
    timeTickGap: 16, // from the ground line down to the time numbers
    timeTitleGap: 34,
    endRadius: 5,    // fixed end points
    pointRadius: 11, // movable points
};
const PLOT_HEIGHT =
    TRAJECTORY_GRAPH.height - TRAJECTORY_GRAPH.top - TRAJECTORY_GRAPH.bottom;

// Returns functions that convert between physics units and canvas pixels, for a
// canvas of the given width showing times from 0 to duration (s).
export function createScales(width, duration) {
    const plotWidth = width - SIDE_MARGIN.left - SIDE_MARGIN.right;

    return {
        toX(time) {
            return SIDE_MARGIN.left + (time / duration) * plotWidth;
        },
        // y increases downward on a canvas, so greater heights have smaller y.
        toY(metres) {
            const fromTop = 1 - metres / MAX_HEIGHT;
            return TRAJECTORY_GRAPH.top + fromTop * PLOT_HEIGHT;
        },
        toHeight(y) {
            const fromTop = (y - TRAJECTORY_GRAPH.top) / PLOT_HEIGHT;
            return (1 - fromTop) * MAX_HEIGHT;
        },
    };
}

function drawDot(context, x, y, radius) {
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
    context.fill();
}

function drawAxes(context, scales, times) {
    const { toX, toY } = scales;
    const duration = times.at(-1);

    context.font = FONT;
    context.fillStyle = "#666";
    context.lineWidth = 1;

    context.textAlign = "right";
    context.textBaseline = "middle";
    for (let metres = 0; metres <= MAX_HEIGHT; metres += 2) {
        context.strokeStyle = metres === 0 ? "#999" : "#e5e5e5";
        drawLine(context, toX(0), toY(metres), toX(duration), toY(metres));
        context.fillText(metres, toX(0) - TICK_GAP, toY(metres));
    }

    context.textAlign = "center";
    context.textBaseline = "top";
    for (const time of times) {
        context.fillText(time, toX(time), toY(0) + TRAJECTORY_GRAPH.timeTickGap);
    }
    context.fillText(
        "time (s)", toX(duration / 2), toY(0) + TRAJECTORY_GRAPH.timeTitleGap);

    context.textAlign = "left";
    context.textBaseline = "bottom";
    context.fillText(
        "height (m)", TEXT_INSET,
        TRAJECTORY_GRAPH.top - TRAJECTORY_GRAPH.titleGap);
}

// The first and last points are fixed. The ones between are movable.
function drawTrajectory(context, scales, times, heights) {
    const { toX, toY } = scales;
    const last = times.length - 1;

    context.strokeStyle = "#0b5cad";
    context.lineWidth = 3;
    context.beginPath();
    times.forEach((time, i) => {
        context.lineTo(toX(time), toY(heights[i]));
    });
    context.stroke();

    context.fillStyle = "#222";
    for (const i of [0, last]) {
        drawDot(
            context, toX(times[i]), toY(heights[i]),
            TRAJECTORY_GRAPH.endRadius);
    }

    context.fillStyle = "#0b5cad";
    for (let i = 1; i < last; i++) {
        drawDot(
            context, toX(times[i]), toY(heights[i]),
            TRAJECTORY_GRAPH.pointRadius);
    }
}

export function drawTrajectoryGraph(context, { scales, times, heights }) {
    drawAxes(context, scales, times);
    drawTrajectory(context, scales, times, heights);
}
