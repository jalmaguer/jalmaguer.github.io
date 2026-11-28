// A thrown ball's height over time, drawn as straight segments.
// The end points are fixed on the ground; the reader drags the ones between.
// Bars underneath show what each time slice adds to the action.

const MASS = 1;        // kg
const GRAVITY = 9.8;   // m/s²
const DURATION = 2;    // s
const MAX_HEIGHT = 10; // m, top of the graph
const TIMES = [0, 0.5, 1, 1.5, 2]; // s, evenly spaced

const PATH_HEIGHT = 360; // CSS pixels
const BARS_HEIGHT = 240;
const CHART_HEIGHT = PATH_HEIGHT + BARS_HEIGHT;
const BAR_LIMIT = 30;    // J·s, the fixed scale in each direction
const BAR_REACH = 82;    // CSS pixels from zero to BAR_LIMIT
const BAR_ZERO = PATH_HEIGHT + 128;
const KINETIC_COLOR = "#b45309";
const POTENTIAL_COLOR = "#15803d";
const MARGIN = { top: 28, right: 20, bottom: 52, left: 48 };
const HANDLE_SIZE = 44; // large enough to grab with a finger

// Each segment has one speed. Gravity's potential energy changes linearly along
// it, so its average height gives the exact total.
function sliceScores(heights) {
    return heights.slice(1).map((end, i) => {
        const dt = TIMES[i + 1] - TIMES[i];
        const speed = (end - heights[i]) / dt;
        const averageHeight = (end + heights[i]) / 2;
        return {
            kinetic: 0.5 * MASS * speed ** 2 * dt,
            potential: MASS * GRAVITY * averageHeight * dt,
        };
    });
}

function score(slices) {
    let kinetic = 0;
    let potential = 0;
    for (const slice of slices) {
        kinetic += slice.kinetic;
        potential += slice.potential;
    }
    return { kinetic, potential, action: kinetic - potential };
}

function format(value) {
    // Avoid showing "-0.0", and use a true minus sign.
    const rounded = Math.round(value * 10) / 10 || 0;
    return rounded.toFixed(1).replace("-", "−");
}

function createElement(tag, style, parent) {
    const element = document.createElement(tag);
    Object.assign(element.style, style);
    parent.append(element);
    return element;
}

export default function mount(el, options = {}) {
    // One height per time, including the two fixed ends.
    const heights = TIMES.map(() => 0);
    options.heights?.forEach((value, i) => { heights[i + 1] = value; });
    let width = 0;

    const root = createElement("div", {}, el);
    const chart = createElement("div", { position: "relative" }, root);
    const canvas = createElement("canvas", {
        display: "block",
        width: "100%",
        height: `${CHART_HEIGHT}px`,
    }, chart);
    const context = canvas.getContext("2d");

    // The handles are the only parts that block touch scrolling.
    const handles = TIMES.slice(1, -1).map((time, i) => {
        const element = createElement("div", {
            position: "absolute",
            width: `${HANDLE_SIZE}px`,
            height: `${HANDLE_SIZE}px`,
            borderRadius: "50%",
            cursor: "ns-resize",
            touchAction: "none",
        }, chart);
        // grabOffset is set while this handle is being dragged.
        return { element, index: i + 1, grabOffset: null };
    });

    const readout = createElement("div", {
        display: "grid",
        gridTemplateColumns: "repeat(3, 1fr)",
        gap: "0.5rem",
        textAlign: "center",
        fontVariantNumeric: "tabular-nums",
    }, root);

    function createValue(label, color = "inherit") {
        const box = createElement("div", {}, readout);
        createElement("div", { fontSize: "0.875rem", color: "#666" }, box)
            .textContent = label;
        const value = createElement("div", { fontSize: "1.5rem", color }, box);
        createElement("div", { fontSize: "0.75rem", color: "#666" }, box)
            .textContent = "J·s";
        return value;
    }

    const kineticValue = createValue("kinetic", KINETIC_COLOR);
    const potentialValue = createValue("potential", POTENTIAL_COLOR);
    const actionValue = createValue("action = kinetic − potential");

    function toX(time) {
        const plotWidth = width - MARGIN.left - MARGIN.right;
        return MARGIN.left + (time / DURATION) * plotWidth;
    }

    function toY(metres) {
        const plotHeight = PATH_HEIGHT - MARGIN.top - MARGIN.bottom;
        return MARGIN.top + (1 - metres / MAX_HEIGHT) * plotHeight;
    }

    function toHeight(y) {
        const plotHeight = PATH_HEIGHT - MARGIN.top - MARGIN.bottom;
        return (1 - (y - MARGIN.top) / plotHeight) * MAX_HEIGHT;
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

    function drawAxes() {
        context.font = "13px system-ui, sans-serif";
        context.fillStyle = "#666";
        context.lineWidth = 1;

        context.textAlign = "right";
        context.textBaseline = "middle";
        for (let metres = 0; metres <= MAX_HEIGHT; metres += 2) {
            context.strokeStyle = metres === 0 ? "#999" : "#e5e5e5";
            line(toX(0), toY(metres), toX(DURATION), toY(metres));
            context.fillText(metres, toX(0) - 8, toY(metres));
        }

        context.textAlign = "center";
        context.textBaseline = "top";
        for (const time of TIMES) {
            context.fillText(time, toX(time), toY(0) + 16);
        }
        context.fillText("time (s)", toX(DURATION / 2), toY(0) + 34);

        context.textAlign = "left";
        context.textBaseline = "bottom";
        context.fillText("height (m)", 4, MARGIN.top - 10);
    }

    function drawPath() {
        context.strokeStyle = "#0b5cad";
        context.lineWidth = 3;
        context.beginPath();
        TIMES.forEach((time, i) => {
            context.lineTo(toX(time), toY(heights[i]));
        });
        context.stroke();

        context.fillStyle = "#222";
        dot(toX(0), toY(0), 5);
        dot(toX(DURATION), toY(0), 5);

        context.fillStyle = "#0b5cad";
        for (const { index } of handles) {
            dot(toX(TIMES[index]), toY(heights[index]), 11);
        }
    }

    // direction is -1 for bars pointing up and 1 for bars pointing down.
    function drawBar(centre, barWidth, value, direction, color) {
        const length = (Math.min(value, BAR_LIMIT) / BAR_LIMIT) * BAR_REACH;
        const end = BAR_ZERO + direction * length;
        context.fillStyle = color;
        context.fillRect(
            centre - barWidth / 2, Math.min(BAR_ZERO, end), barWidth, length);

        if (value <= BAR_LIMIT) return;

        // The bar is cut off: add an arrow past its end and show its value.
        const base = end + direction * 3;
        context.beginPath();
        context.moveTo(centre - 8, base);
        context.lineTo(centre + 8, base);
        context.lineTo(centre, base + direction * 9);
        context.fill();

        context.fillStyle = "#fff";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(format(value), centre, end - direction * 10);
    }

    function drawBars(slices) {
        context.font = "13px system-ui, sans-serif";
        context.lineWidth = 1;

        context.textAlign = "right";
        context.textBaseline = "middle";
        for (let value = -BAR_LIMIT; value <= BAR_LIMIT; value += 10) {
            const y = BAR_ZERO - (value / BAR_LIMIT) * BAR_REACH;
            context.strokeStyle = "#e5e5e5";
            line(toX(0), y, toX(DURATION), y);
            context.fillStyle = "#666";
            // Both directions are amounts, so neither side is labelled negative.
            context.fillText(Math.abs(value), toX(0) - 8, y);
        }

        // Dividers line each slice up with its segment of the path.
        context.strokeStyle = "#e5e5e5";
        for (const time of TIMES) {
            line(toX(time), BAR_ZERO - BAR_REACH, toX(time), BAR_ZERO + BAR_REACH);
        }

        slices.forEach(({ kinetic, potential }, i) => {
            const left = toX(TIMES[i]);
            const right = toX(TIMES[i + 1]);
            const centre = (left + right) / 2;
            const barWidth = (right - left) * 0.65;
            drawBar(centre, barWidth, kinetic, -1, KINETIC_COLOR);
            drawBar(centre, barWidth, potential, 1, POTENTIAL_COLOR);
        });

        context.strokeStyle = "#666";
        line(toX(0), BAR_ZERO, toX(DURATION), BAR_ZERO);

        context.textAlign = "left";
        context.textBaseline = "middle";
        context.fillStyle = "#666";
        context.fillText("each time slice (J·s)", 4, PATH_HEIGHT + 12);
        context.fillStyle = KINETIC_COLOR;
        context.fillText("↑ kinetic", 4, PATH_HEIGHT + 30);
        context.fillStyle = POTENTIAL_COLOR;
        context.fillText("↓ potential", 4, BAR_ZERO + BAR_REACH + 20);
    }

    function draw() {
        if (width === 0) return;
        context.clearRect(0, 0, width, CHART_HEIGHT);
        drawAxes();
        drawPath();

        for (const { element, index } of handles) {
            element.style.left = `${toX(TIMES[index]) - HANDLE_SIZE / 2}px`;
            element.style.top = `${toY(heights[index]) - HANDLE_SIZE / 2}px`;
        }

        const slices = sliceScores(heights);
        drawBars(slices);

        const { kinetic, potential, action } = score(slices);
        kineticValue.textContent = format(kinetic);
        potentialValue.textContent = format(potential);
        actionValue.textContent = format(action);
    }

    function resize() {
        width = canvas.clientWidth;
        const ratio = window.devicePixelRatio || 1;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(CHART_HEIGHT * ratio);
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
