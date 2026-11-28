// The physics of a thrown ball whose height changes in straight segments.
// Nothing here touches the page, so it can be tested on its own.

export const MASS = 1;      // kg
export const GRAVITY = 9.8; // m/s²

// Takes the height (m) at each of the times (s). Returns the kinetic and
// potential contributions (J·s) of each segment between them.
//
// Each segment has one speed. Gravity's potential energy changes linearly along
// it, so its average height gives the exact total.
export function sliceScores(heights, times) {
    return heights.slice(1).map((end, i) => {
        const start = heights[i];
        const dt = times[i + 1] - times[i];
        const speed = (end - start) / dt;
        const averageHeight = (start + end) / 2;
        return {
            kinetic: 0.5 * MASS * speed ** 2 * dt,
            potential: MASS * GRAVITY * averageHeight * dt,
        };
    });
}

// Adds up the slices. The action is kinetic minus potential.
export function totalScores(slices) {
    let kinetic = 0;
    let potential = 0;
    for (const slice of slices) {
        kinetic += slice.kinetic;
        potential += slice.potential;
    }
    return { kinetic, potential, action: kinetic - potential };
}
