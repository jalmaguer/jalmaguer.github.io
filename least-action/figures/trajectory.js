// A thrown ball's height over time, drawn as straight segments.
// The end points are fixed on the ground; the reader drags the ones between.
// Bars underneath show what each time slice adds to the action.
// The page must also load trajectory.css.
//
// This file sets up the figure and handles dragging and cleanup. The
// calculations are in physics.js and each graph is drawn by its own module.

import { BAR_GRAPH, drawBarGraph } from "./bar-graph.js";
import { formatValue } from "./drawing.js";
import { sliceScores, totalScores } from "./physics.js";
import {
    MAX_HEIGHT, TRAJECTORY_GRAPH, createScales, drawTrajectoryGraph,
} from "./trajectory-graph.js";

// s: the start, the movable points and the end
const TIMES = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const DURATION = TIMES.at(-1); // s

// CSS pixels. The bar graph goes below the trajectory graph.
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

export default function mount(container, options = {}) {
    // One height per time, including the two fixed ends.
    const heights = TIMES.map(() => 0);
    options.heights?.forEach((value, i) => { heights[i + 1] = value; });
    let width = 0;
    let scales; // unit conversions, which depend on the width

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

    // The colours are defined in trajectory.css.
    function readColors() {
        const styles = getComputedStyle(root);
        return {
            kinetic: styles.getPropertyValue("--trajectory-kinetic"),
            potential: styles.getPropertyValue("--trajectory-potential"),
        };
    }

    function positionHandles() {
        for (const { element, index } of handles) {
            // Don't let grab areas overlap when the points are close together.
            const gap = scales.toX(
                Math.min(
                    TIMES[index] - TIMES[index - 1],
                    TIMES[index + 1] - TIMES[index])) - scales.toX(0);
            element.style.maxWidth = `${gap}px`;
            element.style.left = `${scales.toX(TIMES[index])}px`;
            element.style.top = `${scales.toY(heights[index])}px`;
        }
    }

    function showTotals(slices) {
        const { kinetic, potential, action } = totalScores(slices);
        kineticValue.textContent = formatValue(kinetic);
        potentialValue.textContent = formatValue(potential);
        actionValue.textContent = formatValue(action);
    }

    function draw() {
        if (width === 0) return;
        const slices = sliceScores(heights, TIMES);

        context.clearRect(0, 0, width, CANVAS_HEIGHT);
        drawTrajectoryGraph(context, { scales, times: TIMES, heights });
        drawBarGraph(context, {
            scales,
            top: TRAJECTORY_GRAPH.height,
            times: TIMES,
            slices,
            colors: readColors(),
        });

        positionHandles();
        showTotals(slices);
    }

    function resize() {
        width = canvas.clientWidth;
        scales = createScales(width, DURATION);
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
            handle.grabOffset = scales.toY(heights[index]) - pointerY(event);
        });

        element.addEventListener("pointermove", (event) => {
            if (handle.grabOffset === null) return;
            const target = scales.toHeight(pointerY(event) + handle.grabOffset);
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
