// A thrown ball's height over time, drawn as straight segments.
// The end points are fixed on the ground; the reader drags the ones between.
// Bars underneath show what each time slice adds to the action.
// The page must also load trajectory.css.

import { sliceScores, totalScores } from "./physics.js";

const TIMES = [0, 0.5, 1, 1.5, 2]; // s: the start, movable points and end
const DURATION = TIMES.at(-1);     // s
const MAX_HEIGHT = 10;             // m, top of the trajectory graph
const BAR_LIMIT = 30;              // J·s, the bar scale in each direction

// Layout, in CSS pixels. Both graphs share the side margins, so they line up.
const SIDE_MARGIN = { left: 48, right: 20 };
const TEXT_INSET = 4; // from the left edge to the graph titles
const TICK_GAP = 8;   // between a graph and the numbers on its left

// The trajectory graph is at the top of the canvas.
const TRAJECTORY_GRAPH = {
    height: 360,
    top: 28,         // space above the plot
    bottom: 52,      // space below the plot
    titleGap: 10,    // from the title down to the plot
    timeTickGap: 16, // from the ground line down to the time numbers
    timeTitleGap: 34,
    endRadius: 5,    // fixed end points
    pointRadius: 11, // movable points
};
const TRAJECTORY_PLOT_HEIGHT =
    TRAJECTORY_GRAPH.height - TRAJECTORY_GRAPH.top - TRAJECTORY_GRAPH.bottom;

// The bar graph is below it. Offsets named "...Y" are from its own top edge.
const BAR_GRAPH = {
    height: 240,
    titleY: 12,
    kineticLabelY: 30,
    gridY: 46,
    reach: 82,             // from zero to BAR_LIMIT
    potentialLabelGap: 20, // from the bottom of the grid down to the label
    barWidth: 0.65,        // as a fraction of a time slice's width
};
const BAR_GRID_TOP = TRAJECTORY_GRAPH.height + BAR_GRAPH.gridY;
const BAR_ZERO = BAR_GRID_TOP + BAR_GRAPH.reach;
const BAR_GRID_BOTTOM = BAR_ZERO + BAR_GRAPH.reach;

// Marks a bar that is cut off.
const ARROW = { gap: 3, halfWidth: 8, length: 9 };
const CUT_OFF_VALUE_INSET = 10; // from the end of the bar to the value's centre

const CANVAS_HEIGHT = TRAJECTORY_GRAPH.height + BAR_GRAPH.height;

const TEMPLATE = `
    <div class="trajectory-chart">
        <canvas></canvas>
    </div>
    <div class="trajectory-readout">
        <div>
            <div class="trajectory-label">kinetic</div>
            <div class="trajectory-value trajectory-kinetic" data-value="kinetic"></div>
            <div class="trajectory-unit">J·s</div>
        </div>
        <div>
            <div class="trajectory-label">potential</div>
            <div class="trajectory-value trajectory-potential" data-value="potential"></div>
            <div class="trajectory-unit">J·s</div>
        </div>
        <div>
            <div class="trajectory-label">action = kinetic − potential</div>
            <div class="trajectory-value" data-value="action"></div>
            <div class="trajectory-unit">J·s</div>
        </div>
    </div>
`;

function formatValue(value) {
    // Avoid showing "-0.0", and use a true minus sign.
    const rounded = Math.round(value * 10) / 10 || 0;
    return rounded.toFixed(1).replace("-", "−");
}

export default function mount(container, options = {}) {
    // One height per time, including the two fixed ends.
    const heights = TIMES.map(() => 0);
    options.heights?.forEach((value, i) => { heights[i + 1] = value; });
    let width = 0;

    const root = document.createElement("div");
    root.className = "trajectory-root";
    root.innerHTML = TEMPLATE;
    container.append(root);

    // Look only inside this figure, so that a page can hold more than one.
    const chart = root.querySelector(".trajectory-chart");
    const canvas = root.querySelector("canvas");
    canvas.style.height = `${CANVAS_HEIGHT}px`; // must match the drawing code
    const context = canvas.getContext("2d");

    const kineticValue = root.querySelector('[data-value="kinetic"]');
    const potentialValue = root.querySelector('[data-value="potential"]');
    const actionValue = root.querySelector('[data-value="action"]');

    // There is one handle per movable point, so these depend on TIMES.
    const handles = TIMES.slice(1, -1).map((time, i) => {
        const element = document.createElement("div");
        element.className = "trajectory-handle";
        chart.append(element);
        // grabOffset is set while this handle is being dragged.
        return { element, index: i + 1, grabOffset: null };
    });

    function toX(time) {
        const plotWidth = width - SIDE_MARGIN.left - SIDE_MARGIN.right;
        return SIDE_MARGIN.left + (time / DURATION) * plotWidth;
    }

    function toY(metres) {
        const fromTop = 1 - metres / MAX_HEIGHT;
        return TRAJECTORY_GRAPH.top + fromTop * TRAJECTORY_PLOT_HEIGHT;
    }

    function toHeight(y) {
        const fromTop = (y - TRAJECTORY_GRAPH.top) / TRAJECTORY_PLOT_HEIGHT;
        return (1 - fromTop) * MAX_HEIGHT;
    }

    function line(x1, y1, x2, y2) {
        context.beginPath();
        context.moveTo(x1, y1);
        context.lineTo(x2, y2);
        context.stroke();
    }

    function dot(x, y, radius) {
        context.beginPath();
        context.arc(x, y, radius, 0, 2 * Math.PI);
        context.fill();
    }

    function drawTrajectoryAxes() {
        context.font = "13px system-ui, sans-serif";
        context.fillStyle = "#666";
        context.lineWidth = 1;

        context.textAlign = "right";
        context.textBaseline = "middle";
        for (let metres = 0; metres <= MAX_HEIGHT; metres += 2) {
            context.strokeStyle = metres === 0 ? "#999" : "#e5e5e5";
            line(toX(0), toY(metres), toX(DURATION), toY(metres));
            context.fillText(metres, toX(0) - TICK_GAP, toY(metres));
        }

        context.textAlign = "center";
        context.textBaseline = "top";
        for (const time of TIMES) {
            context.fillText(time, toX(time), toY(0) + TRAJECTORY_GRAPH.timeTickGap);
        }
        context.fillText(
            "time (s)", toX(DURATION / 2), toY(0) + TRAJECTORY_GRAPH.timeTitleGap);

        context.textAlign = "left";
        context.textBaseline = "bottom";
        context.fillText(
            "height (m)", TEXT_INSET,
            TRAJECTORY_GRAPH.top - TRAJECTORY_GRAPH.titleGap);
    }

    function drawTrajectory() {
        context.strokeStyle = "#0b5cad";
        context.lineWidth = 3;
        context.beginPath();
        TIMES.forEach((time, i) => {
            context.lineTo(toX(time), toY(heights[i]));
        });
        context.stroke();

        context.fillStyle = "#222";
        dot(toX(0), toY(0), TRAJECTORY_GRAPH.endRadius);
        dot(toX(DURATION), toY(0), TRAJECTORY_GRAPH.endRadius);

        context.fillStyle = "#0b5cad";
        for (const { index } of handles) {
            dot(
                toX(TIMES[index]), toY(heights[index]),
                TRAJECTORY_GRAPH.pointRadius);
        }
    }

    // direction is -1 for bars pointing up and 1 for bars pointing down.
    function drawBar(centre, barWidth, value, direction, color) {
        const length = (Math.min(value, BAR_LIMIT) / BAR_LIMIT) * BAR_GRAPH.reach;
        const end = BAR_ZERO + direction * length;
        context.fillStyle = color;
        context.fillRect(
            centre - barWidth / 2, Math.min(BAR_ZERO, end), barWidth, length);

        if (value <= BAR_LIMIT) return;

        // The bar is cut off: add an arrow past its end and show its value.
        const base = end + direction * ARROW.gap;
        context.beginPath();
        context.moveTo(centre - ARROW.halfWidth, base);
        context.lineTo(centre + ARROW.halfWidth, base);
        context.lineTo(centre, base + direction * ARROW.length);
        context.fill();

        context.fillStyle = "#fff";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(formatValue(value), centre, end - direction * CUT_OFF_VALUE_INSET);
    }

    function drawBars(slices) {
        // The colours are defined in trajectory.css.
        const styles = getComputedStyle(root);
        const kineticColor = styles.getPropertyValue("--trajectory-kinetic");
        const potentialColor = styles.getPropertyValue("--trajectory-potential");

        context.font = "13px system-ui, sans-serif";
        context.lineWidth = 1;

        context.textAlign = "right";
        context.textBaseline = "middle";
        for (let value = -BAR_LIMIT; value <= BAR_LIMIT; value += 10) {
            const y = BAR_ZERO - (value / BAR_LIMIT) * BAR_GRAPH.reach;
            context.strokeStyle = "#e5e5e5";
            line(toX(0), y, toX(DURATION), y);
            context.fillStyle = "#666";
            // Both directions are amounts, so neither side is labelled negative.
            context.fillText(Math.abs(value), toX(0) - TICK_GAP, y);
        }

        // Dividers line each slice up with its segment of the path.
        context.strokeStyle = "#e5e5e5";
        for (const time of TIMES) {
            line(toX(time), BAR_GRID_TOP, toX(time), BAR_GRID_BOTTOM);
        }

        slices.forEach(({ kinetic, potential }, i) => {
            const left = toX(TIMES[i]);
            const right = toX(TIMES[i + 1]);
            const centre = (left + right) / 2;
            const barWidth = (right - left) * BAR_GRAPH.barWidth;
            drawBar(centre, barWidth, kinetic, -1, kineticColor);
            drawBar(centre, barWidth, potential, 1, potentialColor);
        });

        context.strokeStyle = "#666";
        line(toX(0), BAR_ZERO, toX(DURATION), BAR_ZERO);

        context.textAlign = "left";
        context.textBaseline = "middle";
        context.fillStyle = "#666";
        context.fillText(
            "each time slice (J·s)", TEXT_INSET,
            TRAJECTORY_GRAPH.height + BAR_GRAPH.titleY);
        context.fillStyle = kineticColor;
        context.fillText(
            "↑ kinetic", TEXT_INSET,
            TRAJECTORY_GRAPH.height + BAR_GRAPH.kineticLabelY);
        context.fillStyle = potentialColor;
        context.fillText(
            "↓ potential", TEXT_INSET,
            BAR_GRID_BOTTOM + BAR_GRAPH.potentialLabelGap);
    }

    function draw() {
        if (width === 0) return;
        context.clearRect(0, 0, width, CANVAS_HEIGHT);
        drawTrajectoryAxes();
        drawTrajectory();

        for (const { element, index } of handles) {
            element.style.left = `${toX(TIMES[index])}px`;
            element.style.top = `${toY(heights[index])}px`;
        }

        const slices = sliceScores(heights, TIMES);
        drawBars(slices);

        const { kinetic, potential, action } = totalScores(slices);
        kineticValue.textContent = formatValue(kinetic);
        potentialValue.textContent = formatValue(potential);
        actionValue.textContent = formatValue(action);
    }

    function resize() {
        width = canvas.clientWidth;
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(CANVAS_HEIGHT * ratio);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        draw();
    }

    function pointerY(event) {
        return event.clientY - canvas.getBoundingClientRect().top;
    }

    function addDragListeners(handle) {
        const { element, index } = handle;

        element.addEventListener("pointerdown", (event) => {
            if (event.button !== 0) return;
            event.preventDefault();
            element.setPointerCapture(event.pointerId);
            // Remember where the handle was grabbed so the point doesn't jump.
            handle.grabOffset = toY(heights[index]) - pointerY(event);
        });

        element.addEventListener("pointermove", (event) => {
            if (handle.grabOffset === null) return;
            const target = toHeight(pointerY(event) + handle.grabOffset);
            heights[index] = Math.min(MAX_HEIGHT, Math.max(0, target));
            draw();
        });

        element.addEventListener("lostpointercapture", () => {
            handle.grabOffset = null;
        });
    }

    handles.forEach(addDragListeners);

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    return {
        destroy() {
            observer.disconnect();
            root.remove(); // the handles' listeners go with it
        },
    };
}
